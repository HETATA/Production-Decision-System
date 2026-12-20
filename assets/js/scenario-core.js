/* MVP scenario engine: pure, nonpersistent modifications and comparison. */
(function (root) {
  'use strict';
  function clone(v) { return JSON.parse(JSON.stringify(v)); }
  function dateAt(start, t) { return new Date(Date.parse(start+'T00:00:00Z')+86400000*t).toISOString().slice(0,10); }
  function finiteNonnegative(x) { return x!==null&&x!==undefined&&String(x).trim()!==''&&Number.isFinite(Number(x))&&Number(x)>=0; }
  function alter(source, change) {
    if (!source || !source.config || !change) throw Error('المدخلات أو نوع التعديل غير مكتمل.');
    if (!finiteNonnegative(change.value)) throw Error('القيمة الجديدة يجب أن تكون عددًا غير سالب.');
    var input=clone(source), v=Number(change.value), row;
    if(change.type==='material') {
      row=input.materials.find(function(r){return r.id===change.id;});
      if(!row) throw Error('الخامة المختارة غير موجودة.');
      row.availableQty=v;
    } else if(change.type==='receipt') {
      row=input.materials.find(function(r){return r.id===change.id;});
      if(!row) throw Error('الخامة المختارة غير موجودة.');
      if(!/^\d{4}-\d{2}-\d{2}$/.test(change.date||''))throw Error('اختر تاريخ وصول التوريد.');
      var first=Date.parse(input.config.startDate+'T00:00:00Z'),arrive=Date.parse(change.date+'T00:00:00Z');
      if(!Number.isFinite(arrive)||arrive<first||arrive>=first+86400000*Number(input.config.days))throw Error('تاريخ التوريد يجب أن يكون داخل أفق الخطة.');
      input.material_receipts.push({id:'scenario-temp-receipt',receiptNo:'SCENARIO-ONLY',materialId:row.id,quantity:v,arrivalDate:change.date});
    } else if(change.type==='machineHours') {
      row=input.machines.find(function(m){return m.id===change.id;});
      if(!row)throw Error('الماكينة المختارة غير موجودة.');
      if(v>24)throw Error('الساعات اليومية لا تتجاوز 24 ساعة.');
      if(!/^\d{4}-\d{2}-\d{2}$/.test(change.date||''))throw Error('اختر يوم تعديل الماكينة.');
      var t=(Date.parse(change.date+'T00:00:00Z')-Date.parse(input.config.startDate+'T00:00:00Z'))/86400000;
      if(!Number.isInteger(t)||t<0||t>=Number(input.config.days))throw Error('اليوم المختار خارج فترة الخطة.');
      var override=(input.machine_capacity_overrides||[]).find(function(x){return x.machineId===row.id&&x.workDate===change.date;});
      if(override)override.availableHours=v;
      else input.machine_capacity_overrides.push({id:'scenario-temp-capacity',machineId:row.id,workDate:change.date,availableHours:v});
    } else if(change.type==='order') {
      row=input.orders.find(function(o){return o.id===change.id;});
      if(!row)throw Error('الطلب المختار غير موجود.');
      var product=input.products.find(function(p){return p.id===row.productId;});
      if(input.config.integerQuantitiesEnabled&&(product&&product.unitKind==='discrete')&&!Number.isInteger(v))throw Error('في وضع MILP يجب أن تكون كمية الطلب المنفصل عددًا صحيحًا.');
      row.quantity=v;
    } else throw Error('نوع التعديل غير مدعوم.');
    return input;
  }
  function bindingNames(model,audit) {
    var values=audit.values||{};
    var names=[];
    model.rows.forEach(function(row){
      if(row.sense==='=')return;
      var lhs=Object.keys(row.coefs).reduce(function(s,k){return s+row.coefs[k]*Number(values[k]||0);},0);
      if(Math.abs(row.rhs-lhs)<=Math.max(1e-5,1e-7*Math.abs(row.rhs)))names.push(row.name);
    });
    return names;
  }
  function metrics(input,audit,model) {
    var v=audit.values, produced=0,delivered=0,shortage=0,late=0;
    input.products.forEach(function(p,pi){input.machines.forEach(function(m,mi){for(var t=0;t<input.config.days;t++)produced+=Number(v['x_'+pi+'_'+mi+'_'+t]||0);});});
    input.orders.forEach(function(o,oi){shortage+=Number(v['u_'+oi]||0);var d=Math.round((Date.parse(o.dueDate+'T00:00:00Z')-Date.parse(input.config.startDate+'T00:00:00Z'))/86400000);for(var t=d;t<input.config.days;t++){var q=Number(v['q_'+oi+'_'+t]||0);delivered+=q;if(t>d)late+=q*(t-d);}});
    return {profit:audit.financials.actualProfit,weighted:audit.financials.weightedValue,produced:produced,delivered:delivered,shortage:shortage,lateUnitDays:late,binding:bindingNames(model,audit)};
  }
  root.FDISScenarioCore={alter:alter,metrics:metrics,bindingNames:bindingNames,dateAt:dateAt};
})(typeof window!=='undefined'?window:globalThis);
