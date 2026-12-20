/* Illustrative 14-day, alternative-machine garment production factory. Input data only. */
(function (root) {
  'use strict';
  function dateAt(start, offset) {
    var day = new Date(start + 'T00:00:00Z');
    day.setUTCDate(day.getUTCDate() + offset);
    return day.toISOString().slice(0, 10);
  }
  function today() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function rec(id, obj) { return Object.assign({ id: id, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }, obj); }
  function create(startDate) {
    var start = startDate || today();
    var raw = [
      ['cotton', 'FAB-COT', 'قماش قطني جيرسيه', 'متر', 1450, 64, 0.07, 130],
      ['pique', 'FAB-PIQ', 'قماش بيكيه', 'متر', 650, 78, 0.08, 95],
      ['denim', 'FAB-DEN', 'قماش دنيم أزرق', 'متر', 250, 108, 0.09, 60],
      ['fleece', 'FAB-FLE', 'قماش ميلتون', 'متر', 780, 92, 0.08, 120],
      ['thread', 'TRM-THR', 'خيط خياطة', 'بكرة', 320, 24, 0.01, 30],
      ['extras', 'TRM-ACC', 'إكسسوارات وملصقات تعبئة', 'طقم', 1900, 12, 0.015, 120]
    ];
    var materials = raw.map(function (r) { return rec('full-mat-' + r[0], {
      code:r[1], name:r[2], unit:r[3], availableQty:r[4], unitCost:r[5], storageCostPerUnitPerDay:r[6],
      minStock:r[7], supplier:'مورد افتراضي للتجربة (لا يمثل شركة حقيقية)'
    }); });
    var rawIds = Object.fromEntries(raw.map(function (r) { return [r[0], 'full-mat-' + r[0]]; }));
    // These five cells are alternative end-to-end production resources in MODEL A,
    // not a real cutting -> stitching -> packing routing.
    var machineDefs = [
      ['alpha', 'CELL-A', 'خلية إنتاج متكاملة A', 8, 0.93, 0.88, 116],
      ['beta', 'CELL-B', 'خلية إنتاج متكاملة B', 8, 0.88, 0.86, 112],
      ['gamma', 'CELL-C', 'خلية إنتاج متكاملة C', 8, 0.90, 0.89, 109],
      ['delta', 'CELL-D', 'خلية إنتاج متكاملة D', 8, 0.91, 0.90, 120],
      ['epsilon', 'CELL-E', 'خلية إنتاج متكاملة E', 8, 0.85, 0.87, 104]
    ];
    var specs = [
      // key,code,name,price,default unit production time,reference cost, material recipe, machine compatibility, holding
      ['tee','GAR-101','تيشيرت قطني رجالي',275,0.125,132,[['cotton',1.25,2.1],['thread',0.028,0.9],['extras',1,0.5]],['alpha','beta','delta'],0.35],
      ['polo','GAR-102','بولو بياقة',390,0.170,178,[['pique',1.52,2.8],['thread',0.04,1.2],['extras',1,0.6]],['alpha','gamma'],0.45],
      ['denim','GAR-103','بنطلون دنيم',650,0.215,290,[['denim',1.85,3.2],['thread',0.055,1.4],['extras',1,0.8]],['beta','epsilon'],0.70],
      ['hoodie','GAR-104','هودي ميلتون',590,0.20,285,[['fleece',1.95,3.1],['thread',0.05,1.1],['extras',1,0.5]],['gamma','delta'],0.65],
      ['kids','GAR-105','تيشيرت أطفال',220,0.105,110,[['cotton',0.9,1.6],['thread',0.022,0.8],['extras',1,0.5]],['alpha','epsilon'],0.30],
      ['sweat','GAR-106','سويت شيرت',510,0.18,246,[['fleece',1.65,2.6],['thread',0.045,1.0],['extras',1,0.5]],['gamma','delta','epsilon'],0.52],
      ['short','GAR-107','شورت قطني',315,0.125,151,[['cotton',1.12,2.0],['thread',0.032,0.8],['extras',1,0.5]],['beta','delta'],0.38],
      ['tunic','GAR-108','تونيك بيكيه',430,0.165,205,[['pique',1.55,2.9],['thread',0.038,1.1],['extras',1,0.6]],['alpha','gamma','epsilon'],0.48]
    ];
    var products = specs.map(function (s) { return rec('full-prod-' + s[0], {
      code:s[1], name:s[2], description:'منتج توضيحي — سعر وتكلفة افتراضيان للتجربة فقط', unit:'قطعة', unitKind:'discrete',
      salePrice:s[3], productionCost:s[5], productionTimeHours:s[4], holdingCostPerUnitPerDay:s[8], scrapRate:2,
      compatibleMachineIds:s[7].map(function (m) { return 'full-machine-' + m; }),
      materialRequirements:s[6].map(function (r) { return { materialId:rawIds[r[0]],qtyPerUnit:r[1],scrapRate:r[2] }; })
    }); });
    var machines = machineDefs.map(function (s) { return rec('full-machine-' + s[0], {
      code:s[1],name:s[2],department:'خلايا إنتاج بديلة (نموذج A)',type:'خط إنتاج تجميعي افتراضي',
      capacity:null,capacityUnit:'',availableHoursPerDay:s[3],availabilityFactor:s[4],efficiencyFactor:s[5],
      electricityKwhPerHour:3,hourlyCost:s[6],
      compatibleProductIds:specs.filter(function (p) {return p[7].includes(s[0]);}).map(function (p) {return 'full-prod-'+p[0];}),
      maintenanceNotes:'الخلية تنتج الوحدة كاملة في نموذج A؛ لا تمثل مراحل تصنيع متتابعة.'
    }); });
    var orderSpecs = [
      ['O-01','tee',180,0,5,true,18],['O-02','polo',120,1,4,true,24],
      ['O-03','denim',250,3,6,true,25],['O-04','hoodie',150,4,5,true,30],
      ['O-05','kids',145,5,4,false,14],['O-06','sweat',150,6,4,true,27],
      ['O-07','short',150,7,4,false,18],['O-08','tunic',155,8,4,true,23],
      ['O-09','denim',145,9,4,true,25],['O-10','tee',150,10,3,false,18],
      ['O-11','polo',150,11,2,true,24],['O-12','hoodie',180,13,0,true,30]
    ];
    var priceByKey = Object.fromEntries(specs.map(function(s){return [s[0],s[3]];}));
    var orders = orderSpecs.map(function (s,i) {return rec('full-order-'+s[0],{
      orderNo:'ORD-DEMO-'+String(i+1).padStart(3,'0'),customer:['متجر النخبة','شركة الملابس الموحدة','موزع الدلتا','شبكة محلات تجريبية'][i%4],
      productId:'full-prod-'+s[1],quantity:s[2],orderDate:dateAt(start,0),dueDate:dateAt(start,s[3]),
      priority:s[5]?'urgent':'normal',mandatory:s[5],hardConstraint:false,maxDelayDays:s[4],
      unitSalePrice:priceByKey[s[1]],latePenalty:s[6],shortagePenalty:4000
    });});
    var supplies = [
      ['cotton',480,4],['cotton',650,9],['pique',400,7],['denim',280,3],['denim',140,9],
      ['fleece',260,5],['fleece',420,10],['thread',120,6],['extras',900,8]
    ];
    var material_receipts = supplies.map(function (r,i) {return rec('full-receipt-'+(i+1),{
      receiptNo:'REC-DEMO-'+String(i+1).padStart(3,'0'),materialId:rawIds[r[0]],quantity:r[1],arrivalDate:dateAt(start,r[2]),
      supplier:'مورد افتراضي — تسليم مخطط',notes:'يصبح متاحًا في بداية يوم الوصول'
    });});
    var finished_goods_opening_stock = [['tee',30],['polo',15],['denim',10],['kids',20]].map(function(r){return rec('full-opening-'+r[0],{productId:'full-prod-'+r[0],quantity:r[1]});});
    // One explicit speed/capacity per alternative machine/product pair; other pairs use product time.
    var product_machine_options = [
      rec('full-pair-tee-alpha',{productId:'full-prod-tee',machineId:'full-machine-alpha',sourceType:'pair_capacity',capacityPerHour:9.2}),
      rec('full-pair-denim-beta',{productId:'full-prod-denim',machineId:'full-machine-beta',sourceType:'pair_time',productionTimeHours:0.19}),
      rec('full-pair-kids-epsilon',{productId:'full-prod-kids',machineId:'full-machine-epsilon',sourceType:'pair_capacity',capacityPerHour:11.5})
    ];
    var machine_capacity_overrides = [
      rec('full-override-alpha-6',{machineId:'full-machine-alpha',workDate:dateAt(start,6),availableHours:5.5}),
      rec('full-override-beta-9',{machineId:'full-machine-beta',workDate:dateAt(start,9),availableHours:6}),
      rec('full-override-delta-4',{machineId:'full-machine-delta',workDate:dateAt(start,4),availableHours:6.5})
    ];
    return { products:products,machines:machines,materials:materials,orders:orders,
      material_receipts:material_receipts,finished_goods_opening_stock:finished_goods_opening_stock,
      product_machine_options:product_machine_options,machine_capacity_overrides:machine_capacity_overrides,
      planningSettings:{key:'planning_defaults',latePenaltyWeight:1,shortagePenaltyWeight:1,planningHorizonDays:14},
      meta:{demo:true,kind:'FULL_GARMENT_FACTORY',name:'مصنع ملابس تجريبي كامل',startDate:start,days:14,
        description:'بيانات صناعية اصطناعية لأغراض العرض والاختبار — ليست بيانات مصنع حقيقي'} };
  }
  root.FDISFullDemoFactory={create:create,dateAt:dateAt};
})(typeof window!=='undefined'?window:globalThis);
