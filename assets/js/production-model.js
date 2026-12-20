/* Phase 4-B: general daily alternative-machine LP/MILP builder. No solver, no preset outputs. */
(function(root){
  'use strict';
  function fail(s){ throw new Error(s); }
  function num(v, label, fallback){ if(v === undefined || v === null || v === '') { if(fallback !== undefined) return fallback; fail('قيمة ناقصة: '+label); } var n=Number(v); if(!Number.isFinite(n)) fail('قيمة غير صالحة: '+label); return n; }
  function dayNum(s){ var x=Date.parse(String(s)+'T00:00:00Z'); if(!Number.isFinite(x)) fail('تاريخ غير صالح: '+s); return Math.round(x/86400000); }
  function round(n){return Number(n.toPrecision(14));}
  function fmt(n){ n=round(n); if(!Number.isFinite(n)) fail('معامل عددي غير منتهٍ'); return String(n); }
  function build(input){
    input = input || {};
    var products=input.products||[], machines=input.machines||[], materials=input.materials||[], orders=input.orders||[];
    var receipts=input.material_receipts||[], opening=input.finished_goods_opening_stock||[], pairOptions=input.product_machine_options||[], overrides=input.machine_capacity_overrides||[];
    var cfg=input.config||{}, integer=!!cfg.integerQuantitiesEnabled, setupEnabled=integer&&cfg.setupEnabled===true, days=num(cfg.days,'أيام التخطيط'), start=dayNum(cfg.startDate);
    if(!Number.isInteger(days)||days<1||days>28) fail('أيام التخطيط يجب أن تكون 1 إلى 28');
    if(!products.length||!machines.length||!orders.length) fail('يلزم منتج وماكينة وطلب واحد على الأقل');
    if(!['profit','cost'].includes(cfg.objectiveMode||'profit')) fail('هدف غير معروف');
    var mode=cfg.objectiveMode||'profit', lw=num(cfg.latePenaltyWeight,'وزن التأخير',1), uw=num(cfg.shortagePenaltyWeight,'وزن العجز',1);
    if(lw<0||uw<0) fail('أوزان الغرامات لا يمكن أن تكون سالبة');
    var byP=new Map(products.map(p=>[p.id,p])),byM=new Map(machines.map(m=>[m.id,m])),byR=new Map(materials.map(r=>[r.id,r]));
    var rows=[],vars=[],objective={}, vmap={}, rowNames=[], colliding=new Set();
    var ledger={revenue:{},machine:{},materials:{},finishedHolding:{},materialHolding:{},late:{},shortage:{}};
    function book(group,name,val){if(val)ledger[group][name]=(ledger[group][name]||0)+val;}
    function variable(name,kind){ if(vmap[name])fail('متغير مكرر '+name); var v={name:name,kind:kind||'continuous'};vars.push(v);vmap[name]=v; return name; }
    function addObjective(name,val){if(val) objective[name]=(objective[name]||0)+val;}
    function row(name,coefs,sense,rhs){ if(colliding.has(name)) fail('قيد مكرر '+name);colliding.add(name); rows.push({name:name,coefs:coefs,sense:sense,rhs:rhs});}
    function term(map,k,v){map[k]=(map[k]||0)+v;}
    function discrete(p){return integer&&(p.unitKind==='discrete'||(!p.unitKind&&/قطعة|حبة|وحدة|piece|pcs|unit/i.test(String(p.unit||''))));}
    function xname(pi,mi,t){return 'x_'+pi+'_'+mi+'_'+t;}
    function iname(pi,t){return 'i_'+pi+'_'+t;}
    function sname(ri,t){return 's_'+ri+'_'+t;}
    function qname(oi,t){return 'q_'+oi+'_'+t;}
    function uname(oi){return 'u_'+oi;}
    var openingMap=new Map(), supplyMap=new Map(), pairMap=new Map(), overridesMap=new Map();
    opening.forEach(o=>{openingMap.set(o.productId,num(o.quantity,'افتتاحي المنتج',0));});
    receipts.forEach(r=>{if(!byR.has(r.materialId))fail('توريد بخامة غير موجودة'); var t=dayNum(r.arrivalDate)-start; if(t>=0&&t<days){var key=r.materialId+'|'+t;supplyMap.set(key,(supplyMap.get(key)||0)+num(r.quantity,'كمية توريد'));}});
    pairOptions.forEach(o=>pairMap.set(o.productId+'|'+o.machineId,o));
    overrides.forEach(o=>overridesMap.set(o.machineId+'|'+(dayNum(o.workDate)-start),o));
    var consumption=new Map();
    products.forEach(p=>{var c=new Map();(p.materialRequirements||[]).forEach(r=>{ if(!byR.has(r.materialId)) fail('خامة غير موجودة بمنتج '+p.name); var a=num(r.qtyPerUnit,'استهلاك خامة');var scrap=num(r.scrapRate,'الهالك',0)/100;if(a<0||scrap<0||scrap>=1)fail('هالك/استهلاك غير صالح'); c.set(r.materialId,(c.get(r.materialId)||0)+a/(1-scrap)); });consumption.set(p.id,c);});
    var machineTime={};var compat={};var setupTime={};
    products.forEach((p,pi)=>machines.forEach((m,mi)=>{
      var yes=(p.compatibleMachineIds||[]).includes(m.id) || (m.compatibleProductIds||[]).includes(p.id);
      if(!yes)return; compat[pi+'|'+mi]=true;
      var av=num(m.availabilityFactor,'التوافر',1),eff=num(m.efficiencyFactor,'الكفاءة',1);
      if(av<=0||av>1||eff<=0||eff>1)fail('معامل التوافر/الكفاءة خارج (0,1]');
      var pair=pairMap.get(p.id+'|'+m.id),base;
      if(pair&&pair.sourceType==='pair_capacity')base=1/num(pair.capacityPerHour,'طاقة الزوج');
      else if(pair&&pair.sourceType==='pair_time')base=num(pair.productionTimeHours,'زمن الزوج');
      else base=num(p.productionTimeHours,'زمن المنتج');
      if(!(base>0))fail('زمن غير موجب لزوج '+p.id+'/'+m.id);
      machineTime[pi+'|'+mi]=base/(av*eff);
      var setup=pair?num(pair.setupTimeHours,'زمن إعداد الزوج',0):0; if(setup<0||setup>24)fail('زمن إعداد غير صالح لزوج '+p.id+'/'+m.id);
      setupTime[pi+'|'+mi]=setup;
    }));
    products.forEach((p,pi)=>{
      if(!machines.some((m,mi)=>compat[pi+'|'+mi])) fail('منتج بلا ماكينة متوافقة: '+p.name);
      for(var t=0;t<days;t++){
        variable(iname(pi,t),discrete(p)?'integer':'continuous');addObjective(iname(pi,t),-num(p.holdingCostPerUnitPerDay,'تكلفة تخزين المنتج',0));book('finishedHolding',iname(pi,t),num(p.holdingCostPerUnitPerDay,'تخزين',0));
        machines.forEach((m,mi)=>{if(!compat[pi+'|'+mi])return;var name=xname(pi,mi,t);variable(name,discrete(p)?'integer':'continuous');
          var mc=machineTime[pi+'|'+mi]*num(m.hourlyCost,'تكلفة ساعة الماكينة',0);
          var rc=0;consumption.get(p.id).forEach((qty,matId)=>{rc+=qty*num(byR.get(matId).unitCost,'تكلفة خامة',0);});
          addObjective(name,-mc-rc);book('machine',name,mc);book('materials',name,rc);
        });
      }
    });
    materials.forEach((r,ri)=>{for(var t=0;t<days;t++){variable(sname(ri,t));addObjective(sname(ri,t),-num(r.storageCostPerUnitPerDay,'تكلفة تخزين خامة',0));book('materialHolding',sname(ri,t),num(r.storageCostPerUnitPerDay,'تخزين خامة',0));}});
    orders.forEach((o,oi)=>{var p=byP.get(o.productId);if(!p)fail('طلب بمنتج غير موجود');var due=dayNum(o.dueDate)-start;
      if(due<0||due>=days)fail('موعد طلب خارج أفق التخطيط: '+o.orderNo);
      var maxDelay=(o.maxDelayDays==null||o.maxDelayDays==='')?days:Math.max(0,num(o.maxDelayDays,'أقصى تأخير'));
      var price=num(o.unitSalePrice,'سعر الطلب',num(p.salePrice,'سعر المنتج',0));
      var late=num(o.latePenalty,'غرامة التأخير',num(cfg.defaultLatePenaltyPerUnitPerDay,'غرامة التأخير الافتراضية',0));
      var short=num(o.shortagePenalty,'غرامة العجز',num(cfg.defaultShortagePenaltyPerUnit,'غرامة العجز الافتراضية',0));
      var u=uname(oi);variable(u,discrete(p)?'integer':'continuous');addObjective(u,-short*uw);book('shortage',u,short);
      var co={};term(co,u,1);
      for(var t=due;t<days&&t<=due+maxDelay;t++){
        var q=qname(oi,t);variable(q,discrete(p)?'integer':'continuous');term(co,q,1);
        addObjective(q,(mode==='profit'?price:0)-late*lw*(t-due));book('revenue',q,price);book('late',q,late*(t-due));
      }
      row('order_'+oi,co,'=',num(o.quantity,'كمية الطلب'));
      if(o.hardConstraint)row('hard_'+oi,{[u]:1},'=',0);
    });
    machines.forEach((m,mi)=>{for(var t=0;t<days;t++){
      var c={};products.forEach((p,pi)=>{if(compat[pi+'|'+mi])term(c,xname(pi,mi,t),machineTime[pi+'|'+mi]);});
      if(!Object.keys(c).length)continue;
      var ov=overridesMap.get(m.id+'|'+t),hours=ov?num(ov.availableHours,'ساعات اليوم'):num(m.availableHoursPerDay,'ساعات الماكينة');
      if(hours<0||hours>24)fail('ساعات غير صالحة');
      if(setupEnabled)products.forEach((p,pi)=>{if(!compat[pi+'|'+mi])return;
        var setup=setupTime[pi+'|'+mi];if(setup<=0)return;
        var x=xname(pi,mi,t), y='y_'+pi+'_'+mi+'_'+t;
        variable(y,'binary');term(c,y,setup);
        var setupCost=setup*num(m.hourlyCost,'تكلفة ساعة الماكينة',0);
        addObjective(y,-setupCost);book('machine',y,setupCost);
        // Safe machine/day bound: time * production + setup <= scheduled hours.
        var upper=Math.max(0,(hours-setup)/machineTime[pi+'|'+mi]);
        row('setup_link_'+pi+'_'+mi+'_'+t,{[x]:1,[y]:-upper},'<=',0);
      });
      row('capacity_'+mi+'_'+t,c,'<=',hours);
    }});
    materials.forEach((r,ri)=>{for(var t=0;t<days;t++){
      var c={};term(c,sname(ri,t),1);if(t)term(c,sname(ri,t-1),-1);
      products.forEach((p,pi)=>{var qty=consumption.get(p.id).get(r.id)||0; if(!qty)return; machines.forEach((m,mi)=>{if(compat[pi+'|'+mi])term(c,xname(pi,mi,t),qty);});});
      var rhs=(t===0?num(r.availableQty,'مخزون خامة'):0)+(supplyMap.get(r.id+'|'+t)||0);
      row('material_'+ri+'_'+t,c,'=',rhs);
    }});
    products.forEach((p,pi)=>{for(var t=0;t<days;t++){
      var c={};term(c,iname(pi,t),1);if(t)term(c,iname(pi,t-1),-1);
      machines.forEach((m,mi)=>{if(compat[pi+'|'+mi])term(c,xname(pi,mi,t),-1);});
      orders.forEach((o,oi)=>{if(o.productId!==p.id)return; var q=qname(oi,t);if(vmap[q])term(c,q,1);});
      row('finished_'+pi+'_'+t,c,'=',t===0?(openingMap.get(p.id)||0):0);
      // Optional finished-goods storage ceiling; blank means no limit.
      if(p.finishedStorageCapacity!==null&&p.finishedStorageCapacity!==undefined&&p.finishedStorageCapacity!==''){
        var ceiling=num(p.finishedStorageCapacity,'سعة تخزين المنتج '+p.name);
        if(ceiling<0)fail('سعة تخزين المنتج لا يمكن أن تكون سالبة: '+p.name);
        row('finished_capacity_'+pi+'_'+t,{[iname(pi,t)]:1},'<=',ceiling);
      }
    }});
    function lin(c){var z=Object.entries(c).filter(([k,v])=>Math.abs(v)>1e-12);return z.length?z.map(([k,v],i)=>(i?(v<0?' - ':' + '):(v<0?'-':''))+fmt(Math.abs(v))+' '+k).join(''):'0';}
    var lp=['Maximize',' objective: '+lin(objective),'Subject To'];rows.forEach(r=>lp.push(' '+r.name+': '+lin(r.coefs)+' '+r.sense+' '+fmt(r.rhs)));
    lp.push('Bounds');vars.forEach(v=>lp.push(' '+v.name+' >= 0'));
    var ints=vars.filter(v=>v.kind==='integer').map(v=>v.name);if(ints.length){lp.push('General');for(var i=0;i<ints.length;i+=12)lp.push(' '+ints.slice(i,i+12).join(' '));}
    var binaries=vars.filter(v=>v.kind==='binary').map(v=>v.name);if(binaries.length){lp.push('Binary');for(var j=0;j<binaries.length;j+=12)lp.push(' '+binaries.slice(j,j+12).join(' '));}
    lp.push('End');
    return {lp:lp.join('\n'),variables:vars,rows:rows,objective:objective,ledger:ledger,config:{lateWeight:lw,shortageWeight:uw},mode:mode,metadata:{days:days,integer:integer,variables:vars.length,constraints:rows.length,integerVariables:ints.length,binaryVariables:binaries.length,setupEnabled:setupEnabled}};
  }
  function audit(model,rawResult,tolerance){
    tolerance=tolerance||1e-6;var cols=rawResult.Columns||{},values={};
    model.variables.forEach(v=>{var c=cols[v.name];if(!c||!Number.isFinite(c.Primal))fail('المحرك لم يرجع قيمة المتغير '+v.name);values[v.name]=c.Primal;});
    var issues=[];model.variables.forEach(v=>{var x=values[v.name];if(x<-tolerance)issues.push('قيمة سالبة: '+v.name);if((v.kind==='integer'||v.kind==='binary')&&Math.abs(x-Math.round(x))>tolerance)issues.push('غير صحيح: '+v.name);});
    if(model.variables.some(v=>v.kind==='binary'&&(values[v.name]>1+tolerance)))issues.push('متغير ثنائي تجاوز 1');
    var maxViolation=0;model.rows.forEach(r=>{var lhs=Object.entries(r.coefs).reduce((s,[k,c])=>s+c*values[k],0),diff=lhs-r.rhs,viol=r.sense==='='?Math.abs(diff):r.sense==='<='?Math.max(0,diff):Math.max(0,-diff);maxViolation=Math.max(maxViolation,viol);if(viol>tolerance)issues.push(r.name+': violation='+viol);});
    var obj=Object.entries(model.objective).reduce((s,[k,c])=>s+c*values[k],0);
    if(Math.abs(obj-rawResult.ObjectiveValue)>tolerance)issues.push('فارق بين دالة الهدف وحسابها: '+obj+' vs '+rawResult.ObjectiveValue);
    var financials={};Object.entries(model.ledger).forEach(([group,terms])=>{financials[group]=Object.entries(terms).reduce((s,[k,c])=>s+c*values[k],0);});
    financials.actualProfit=financials.revenue-financials.machine-financials.materials-financials.finishedHolding-financials.materialHolding-financials.late-financials.shortage;
    financials.weightedValue=(model.mode==='profit'?financials.revenue:0)-financials.machine-financials.materials-financials.finishedHolding-financials.materialHolding-model.config.lateWeight*financials.late-model.config.shortageWeight*financials.shortage;
    if(Math.abs(financials.weightedValue-obj)>tolerance)issues.push('فارق بين القيمة الموزونة ومعادلة الهدف');
    return {feasible:issues.length===0,issues:issues,maxViolation:maxViolation,calculatedObjective:obj,solverObjective:rawResult.ObjectiveValue,financials:financials,values:values};
  }
  root.FDISProductionModel={build:build,audit:audit};
})(typeof window!=='undefined'?window:globalThis);
