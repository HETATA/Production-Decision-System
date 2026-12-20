/* Phase 5-A: explicit, transient data-entry gate. Never invent omitted financial inputs. */
(function(root){'use strict';
  var STORES=['products','machines','materials','orders','material_receipts','finished_goods_opening_stock','product_machine_options','machine_capacity_overrides'];
  function validNumber(v){return v!==''&&v!==null&&v!==undefined&&Number.isFinite(Number(v));}
  function getMissing(db,config,answers){
    answers=answers||{};
    var fields=[];
    function need(id,label,existing,min,max){
      if(validNumber(existing))return;
      if(Object.prototype.hasOwnProperty.call(answers,id)&&validNumber(answers[id])&&Number(answers[id])>=(min===undefined?0:min)&&(max===undefined||Number(answers[id])<=max))return;
      fields.push({id:id,label:label,min:min===undefined?0:min,max:max===undefined?null:max});
    }
    (db.products||[]).forEach(function(p){
      need('p:'+p.id+':hold','تكلفة تخزين المنتج / يوم: '+p.name,p.holdingCostPerUnitPerDay);
      (p.materialRequirements||[]).forEach(function(r,i){need('bom:'+p.id+':'+i+':scrap','نسبة هالك الخامة (%) للمنتج '+p.name+' / '+(((db.materials||[]).find(function(m){return m.id===r.materialId;})||{}).name||r.materialId),r.scrapRate,0,99.999);});
    });
    (db.materials||[]).forEach(function(m){need('r:'+m.id+':hold','تكلفة تخزين الخامة / يوم: '+m.name,m.storageCostPerUnitPerDay);});
    (db.orders||[]).forEach(function(o){
      var product=(db.products||[]).find(function(p){return p.id===o.productId;});
      if(!validNumber(o.unitSalePrice)&&!(product&&validNumber(product.salePrice)))need('o:'+o.id+':price','سعر بيع وحدة الطلب '+o.orderNo,null);
      if(!validNumber(o.latePenalty)&&!validNumber(config.defaultLatePenaltyPerUnitPerDay))need('o:'+o.id+':late','غرامة تأخير الطلب / وحدة / يوم: '+o.orderNo,null);
      if(!validNumber(o.shortagePenalty)&&!validNumber(config.defaultShortagePenaltyPerUnit))need('o:'+o.id+':short','غرامة العجز / وحدة: '+o.orderNo,null);
    });
    if(!validNumber(config.latePenaltyWeight))need('cfg:late','معامل وزن التأخير',null);
    if(!validNumber(config.shortagePenaltyWeight))need('cfg:short','معامل وزن العجز',null);
    return fields;
  }
  function prepare(db,opts,answers){
    answers=answers||{};
    var cfg=Object.assign({},db.planningSettings||{},opts||{});
    if(!/^\d{4}-\d{2}-\d{2}$/.test(String(cfg.startDate||''))||!Number.isInteger(Number(cfg.days))||Number(cfg.days)<1||Number(cfg.days)>28)throw Error('حدد تاريخ بداية صالحًا وعدد أيام بين 1 و28.');
    var missing=getMissing(db,cfg,answers);if(missing.length) return {missing:missing,input:null};
    var data={};STORES.forEach(function(name){data[name]=JSON.parse(JSON.stringify(db[name]||[]));});
    data.products.forEach(function(p){if(!validNumber(p.holdingCostPerUnitPerDay))p.holdingCostPerUnitPerDay=Number(answers['p:'+p.id+':hold']);
      (p.materialRequirements||[]).forEach(function(r,i){if(!validNumber(r.scrapRate))r.scrapRate=Number(answers['bom:'+p.id+':'+i+':scrap']);});
    });
    data.materials.forEach(function(m){if(!validNumber(m.storageCostPerUnitPerDay))m.storageCostPerUnitPerDay=Number(answers['r:'+m.id+':hold']);});
    data.orders.forEach(function(o){
      if(!validNumber(o.unitSalePrice)&&!validNumber((data.products.find(function(p){return p.id===o.productId;})||{}).salePrice))o.unitSalePrice=Number(answers['o:'+o.id+':price']);
      if(!validNumber(o.latePenalty)&&!validNumber(cfg.defaultLatePenaltyPerUnitPerDay))o.latePenalty=Number(answers['o:'+o.id+':late']);
      if(!validNumber(o.shortagePenalty)&&!validNumber(cfg.defaultShortagePenaltyPerUnit))o.shortagePenalty=Number(answers['o:'+o.id+':short']);
    });
    if(!validNumber(cfg.latePenaltyWeight))cfg.latePenaltyWeight=Number(answers['cfg:late']);
    if(!validNumber(cfg.shortagePenaltyWeight))cfg.shortagePenaltyWeight=Number(answers['cfg:short']);
    cfg.days=Number(cfg.days);cfg.integerQuantitiesEnabled=cfg.integerQuantitiesEnabled===true||cfg.integerQuantitiesEnabled==='true';
    cfg.setupEnabled=cfg.integerQuantitiesEnabled&&(cfg.setupEnabled===true||cfg.setupEnabled==='true');
    data.config=cfg;
    var errors=[];
    data.orders.forEach(function(o){var due=Date.parse(o.dueDate+'T00:00:00Z')-Date.parse(cfg.startDate+'T00:00:00Z');var index=Math.round(due/86400000);if(index<0||index>=cfg.days)errors.push('طلب '+o.orderNo+' موعده خارج فترة التخطيط؛ غير تاريخ البداية أو عدد الأيام.');});
    data.machines.forEach(function(m){if(!validNumber(m.hourlyCost))errors.push('تكلفة ساعة الماكينة ناقصة: '+m.name);});
    data.materials.forEach(function(m){if(!validNumber(m.unitCost))errors.push('سعر وحدة الخامة ناقص: '+m.name);});
    data.products.forEach(function(p){if(!validNumber(p.productionTimeHours)&&!(data.product_machine_options||[]).some(function(e){return e.productId===p.id;}))errors.push('زمن إنتاج المنتج ناقص: '+p.name);});
    data.products.forEach(function(p){if(p.finishedStorageCapacity!=null&&p.finishedStorageCapacity!==''&&(!validNumber(p.finishedStorageCapacity)||Number(p.finishedStorageCapacity)<0))errors.push('سعة تخزين المنتج غير صالحة: '+p.name);});
    data.product_machine_options.forEach(function(pair){if(pair.setupTimeHours!=null&&pair.setupTimeHours!==''&&(!validNumber(pair.setupTimeHours)||Number(pair.setupTimeHours)<0||Number(pair.setupTimeHours)>24))errors.push('زمن إعداد الزوج غير صالح: '+pair.id);});
    data.orders.forEach(function(o){if(!validNumber(o.shortagePenalty)&&!validNumber(cfg.defaultShortagePenaltyPerUnit))errors.push('غرامة العجز غير موجودة: '+o.orderNo);});
    return {missing:[],input:data,errors:errors};
  }
  function penaltyWarnings(input){
    var warnings=[],start=Date.parse(input.config.startDate+'T00:00:00Z');
    input.orders.forEach(function(o){var p=input.products.find(function(x){return x.id===o.productId;});if(!p)return;
      var pairs=input.machines.filter(function(m){return (p.compatibleMachineIds||[]).includes(m.id)||(m.compatibleProductIds||[]).includes(p.id);});
      var machineCosts=pairs.map(function(m){var pair=input.product_machine_options.find(function(a){return a.productId===p.id&&a.machineId===m.id;});var base=pair&&pair.sourceType==='pair_time'?Number(pair.productionTimeHours):pair&&pair.sourceType==='pair_capacity'?1/Number(pair.capacityPerHour):Number(p.productionTimeHours);return base/(Number(m.availabilityFactor||1)*Number(m.efficiencyFactor||1))*Number(m.hourlyCost||0);});
      var maxMachineCost=Math.max.apply(null,machineCosts.length?machineCosts:[0]);var matCost=0;
      (p.materialRequirements||[]).forEach(function(a){var r=input.materials.find(function(x){return x.id===a.materialId;});if(r)matCost+=Number(a.qtyPerUnit)/(1-Number(a.scrapRate)/100)*Number(r.unitCost);});
      var due=Math.round((Date.parse(o.dueDate+'T00:00:00Z')-start)/86400000);
      var maxDelay=Math.min(input.config.days-1-due,o.maxDelayDays==null?input.config.days:Number(o.maxDelayDays));
      var late=Number(o.latePenalty==null?input.config.defaultLatePenaltyPerUnitPerDay:o.latePenalty);
      var shortage=Number(o.shortagePenalty==null?input.config.defaultShortagePenaltyPerUnit:o.shortagePenalty)*Number(input.config.shortagePenaltyWeight);
      var rawHolding=(p.materialRequirements||[]).reduce(function(total,a){var r=input.materials.find(function(z){return z.id===a.materialId;});return total+(r?Number(a.qtyPerUnit)/(1-Number(a.scrapRate)/100)*Number(r.storageCostPerUnitPerDay):0);},0);
      var holding=(Number(p.holdingCostPerUnitPerDay)+rawHolding)*(input.config.days-1);
      var bound=maxMachineCost+matCost+late*Number(input.config.latePenaltyWeight)*Math.max(0,maxDelay)+holding;
      if(shortage<=bound+1e-8)warnings.push('غرامة العجز منخفضة للطلب '+o.orderNo+': الغرامة الموزونة '+shortage.toFixed(2)+' لا تتجاوز الحد التحذيري '+bound.toFixed(2)+'.');
    });return warnings;
  }
  root.FDISPlanPreparation={stores:STORES,getMissing:getMissing,prepare:prepare,penaltyWarnings:penaltyWarnings};
})(typeof window!=='undefined'?window:globalThis);
