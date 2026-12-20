/* Fictional manager-conflict demo. Only data: never saved results or altered solver algorithms. */
(function(root){'use strict';
 function dateAt(start,n){var d=new Date(start+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);}
 function today(){var d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
 function create(startDate){
  var start=startDate||today(),st=new Date().toISOString();
  function record(id,fields){return Object.assign({id:id,createdAt:st,updatedAt:st},fields);}
  // The departments disagree: sales has large early orders, production has scarce hours,
  // warehouse has a strict finished-goods cap and fabric arriving late.
  var materials=[
   record('c-r-cotton',{code:'C-FAB',name:'قطن للخياطة',unit:'متر',availableQty:140,unitCost:42,storageCostPerUnitPerDay:0.03,minStock:0,supplier:'مورد تجريبي'}),
   record('c-r-zip',{code:'C-ZIP',name:'إكسسوارات',unit:'طقم',availableQty:190,unitCost:9,storageCostPerUnitPerDay:0.02,minStock:0,supplier:'مورد تجريبي'})];
  var machines=[record('c-m-fast',{code:'C-M1',name:'خط إنتاج سريع — مدير الإنتاج',department:'خلية بديلة',availableHoursPerDay:7,availabilityFactor:0.92,efficiencyFactor:0.92,hourlyCost:65,compatibleProductIds:['c-p-tee','c-p-shirt']}),
    record('c-m-flex',{code:'C-M2',name:'خط مرن — إنتاج بديل',department:'خلية بديلة',availableHoursPerDay:7,availabilityFactor:0.85,efficiencyFactor:0.9,hourlyCost:85,compatibleProductIds:['c-p-tee','c-p-shirt']})];
  var products=[
   record('c-p-tee',{code:'C-TEE',name:'تيشيرت (أولوية المبيعات)',unit:'قطعة',unitKind:'discrete',salePrice:170,productionTimeHours:0.16,productionCost:92,holdingCostPerUnitPerDay:0.35,finishedStorageCapacity:18,compatibleMachineIds:['c-m-fast','c-m-flex'],materialRequirements:[{materialId:'c-r-cotton',qtyPerUnit:1.1,scrapRate:2},{materialId:'c-r-zip',qtyPerUnit:1,scrapRate:1}]}),
   record('c-p-shirt',{code:'C-SHIRT',name:'قميص (طلب مرتفع الربحية)',unit:'قطعة',unitKind:'discrete',salePrice:250,productionTimeHours:0.25,productionCost:132,holdingCostPerUnitPerDay:0.45,finishedStorageCapacity:12,compatibleMachineIds:['c-m-fast','c-m-flex'],materialRequirements:[{materialId:'c-r-cotton',qtyPerUnit:1.4,scrapRate:3},{materialId:'c-r-zip',qtyPerUnit:1,scrapRate:1}]})];
  var raw=[['01','c-p-tee',74,2,18,320],['02','c-p-shirt',60,4,15,320],['03','c-p-tee',65,6,12,320]];
  var orders=raw.map(function(r){return record('c-o-'+r[0],{orderNo:'C-ORD-'+r[0],customer:'عميل مبيعات تجريبي',productId:r[1],quantity:r[2],orderDate:dateAt(start,0),dueDate:dateAt(start,r[3]),priority:'urgent',mandatory:true,hardConstraint:false,maxDelayDays:r[4],unitSalePrice:r[1]==='c-p-tee'?170:250,latePenalty:15,shortagePenalty:r[5]});});
  var material_receipts=[record('c-receipt-1',{receiptNo:'C-REC-01',materialId:'c-r-cotton',quantity:100,arrivalDate:dateAt(start,4),supplier:'مورد تجريبي'}),record('c-receipt-2',{receiptNo:'C-REC-02',materialId:'c-r-zip',quantity:80,arrivalDate:dateAt(start,5),supplier:'مورد تجريبي'})];
  var product_machine_options=[
   record('c-pair-a',{productId:'c-p-tee',machineId:'c-m-fast',sourceType:'pair_time',productionTimeHours:0.14,setupTimeHours:0.45}),
   record('c-pair-b',{productId:'c-p-shirt',machineId:'c-m-fast',sourceType:'pair_time',productionTimeHours:0.24,setupTimeHours:0.6}),
   record('c-pair-c',{productId:'c-p-tee',machineId:'c-m-flex',sourceType:'pair_time',productionTimeHours:0.16,setupTimeHours:0.4}),
   record('c-pair-d',{productId:'c-p-shirt',machineId:'c-m-flex',sourceType:'pair_time',productionTimeHours:0.23,setupTimeHours:0.7})];
  return {products:products,machines:machines,materials:materials,orders:orders,material_receipts:material_receipts,finished_goods_opening_stock:[],product_machine_options:product_machine_options,machine_capacity_overrides:[],planningSettings:{key:'planning_defaults',latePenaltyWeight:1,shortagePenaltyWeight:1,planningHorizonDays:7,integerQuantitiesEnabled:false},meta:{demo:true,kind:'MANAGER_CONFLICT',name:'مصنع تعارض الإدارات التجريبي',startDate:start,days:7,description:'سيناريو توضيحي: المبيعات تريد تسليمًا مبكرًا؛ الإنتاج مقيد بالساعات؛ المخازن لا تسمح بتكديس البضاعة.'}};
 }
 root.FDISConflictDemoFactory={create:create};
})(typeof window!=='undefined'?window:globalThis);
