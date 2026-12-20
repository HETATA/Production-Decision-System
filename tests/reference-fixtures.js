/* Reference inputs only. Expected targets are kept in runner, never substituted for HiGHS output. */
(function(root){
 'use strict';
 function create(which){
  var b=which==='availability'; var short=which==='shortage'; var split=which==='integerLP'||which==='integerMILP';
  var a={id:'A',code:'A',name:'A',unit:'قطعة',unitKind:'discrete',salePrice:10,productionTimeHours:1,holdingCostPerUnitPerDay:0.5,compatibleMachineIds:['M1','M2'],materialRequirements:[{materialId:'R',qtyPerUnit:1.8,scrapRate:10}]};
  var c={id:'B',code:'B',name:'B',unit:'قطعة',unitKind:'discrete',salePrice:9,productionTimeHours:1,holdingCostPerUnitPerDay:0.5,compatibleMachineIds:['M1','M2'],materialRequirements:[{materialId:'R',qtyPerUnit:1,scrapRate:0}]};
  var m1={id:'M1',code:'M1',name:'M1',hourlyCost:2,availableHoursPerDay:0,availabilityFactor:b?0.8:1,efficiencyFactor:b?0.8:1,compatibleProductIds:['A','B']};
  var m2={id:'M2',code:'M2',name:'M2',hourlyCost:3,availableHoursPerDay:0,availabilityFactor:1,efficiencyFactor:1,compatibleProductIds:['A','B']};
  var orders=[{id:'O-A',orderNo:'OA',productId:'A',quantity:2,dueDate:'2026-01-01',unitSalePrice:10,latePenalty:2,shortagePenalty:100,maxDelayDays:1,hardConstraint:false},
    {id:'O-B',orderNo:'OB',productId:'B',quantity:2,dueDate:'2026-01-03',unitSalePrice:9,latePenalty:2,shortagePenalty:100,hardConstraint:false}];
  var capacity=[ [1,2,0],[2,2,0] ]; if(split)capacity[0][0]=1.5;
  var overrides=[];['M1','M2'].forEach((m,mi)=>capacity[mi].forEach((h,ti)=>overrides.push({id:m+'-'+ti,machineId:m,workDate:'2026-01-0'+(ti+1),availableHours:h})));
  var pairs=[{id:'A-M2',productId:'A',machineId:'M2',sourceType:'pair_time',productionTimeHours:2},
             {id:'B-M1',productId:'B',machineId:'M1',sourceType:'pair_time',productionTimeHours:2}];
  if(b)pairs.push({id:'A-M1',productId:'A',machineId:'M1',sourceType:'pair_capacity',capacityPerHour:2.5});
  return {products:[a,c],machines:[m1,m2],materials:[{id:'R',code:'R',name:'R',unit:'كجم',availableQty:4,unitCost:1,storageCostPerUnitPerDay:0}],orders:orders,
   material_receipts:short?[]:[{id:'R-D2',materialId:'R',quantity:2,arrivalDate:'2026-01-02'}],finished_goods_opening_stock:[],product_machine_options:pairs,machine_capacity_overrides:overrides,
   config:{startDate:'2026-01-01',days:3,objectiveMode:'profit',integerQuantitiesEnabled:which==='integerMILP',latePenaltyWeight:1,shortagePenaltyWeight:1}};
 }
 root.FDISReferenceFixtures={create:create,names:['basic','shortage','availability','integerLP','integerMILP']};
})(typeof window!=='undefined'?window:globalThis);
