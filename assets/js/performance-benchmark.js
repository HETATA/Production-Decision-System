/* Deterministic synthetic benchmark data only. Never writes factory records. */
(function(root){'use strict';
function synth(pCount,mCount,days,integer){
 if(![[5,3,7],[10,5,14],[20,10,28]].some(x=>x[0]===pCount&&x[1]===mCount&&x[2]===days))throw Error('حجم الاختبار غير معتمد');
 var state=20261220;function rnd(){state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;}
 var startDate='2026-12-20',products=[],machines=[],materials=[],orders=[];
 for(var r=0;r<10;r++)materials.push({id:'R'+r,name:'خامة '+r,unit:'كجم',availableQty:2500+Math.floor(rnd()*2500),unitCost:3+Math.floor(rnd()*8),storageCostPerUnitPerDay:0.001,minStock:0});
 for(var m=0;m<mCount;m++)machines.push({id:'M'+m,name:'ماكينة '+m,availableHoursPerDay:8,availabilityFactor:0.9,efficiencyFactor:0.92,hourlyCost:12+m*2,compatibleProductIds:[]});
 for(var p=0;p<pCount;p++){
  var usage=[];for(var i=0;i<2;i++){var ri=(p*3+i)%10;usage.push({materialId:'R'+ri,qtyPerUnit:0.4+Number((rnd()*0.4).toFixed(2)),scrapRate:2});}
  var ids=machines.map(m=>m.id);products.push({id:'P'+p,name:'منتج '+p,unit:'قطعة',unitKind:'discrete',productionTimeHours:0.16+(p%5)*0.025,holdingCostPerUnitPerDay:0.02,materialRequirements:usage,compatibleMachineIds:ids,salePrice:75+p});
 }
 var count=Math.min(100,Math.max(pCount*4,10));for(var o=0;o<count;o++){
  var pi=o%pCount,offset=1+(o*7+Math.floor(rnd()*days))%(days-1);
  var due=new Date(Date.parse(startDate+'T00:00:00Z')+offset*86400000).toISOString().slice(0,10);
  orders.push({id:'O'+o,orderNo:'BENCH-'+o,productId:'P'+pi,quantity:2+Math.floor(rnd()*14),dueDate:due,latePenalty:1,shortagePenalty:500,unitSalePrice:90+pi,mandatory:false,maxDelayDays:days});
 }
 return {products,machines,materials,orders,material_receipts:[],finished_goods_opening_stock:[],product_machine_options:[],machine_capacity_overrides:[],config:{startDate,days,integerQuantitiesEnabled:!!integer,objectiveMode:'profit',latePenaltyWeight:1,shortagePenaltyWeight:1}};
}
root.FDISBenchmark={generate:synth,sizes:[[5,3,7],[10,5,14],[20,10,28]],defaultTimeLimit:30};
})(typeof window!=='undefined'?window:globalThis);
