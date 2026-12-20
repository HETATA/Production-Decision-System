// Actual readiness implementation running on in-memory datastore; not real IndexedDB.
const path=require('path');
global.window=global;
require('../assets/js/full-demo-factory.js');
const demo=FDISFullDemoFactory.create('2026-12-20');
const mockElements=new Map();
function fake(id){ if(!mockElements.has(id))mockElements.set(id,{id,hidden:false,innerHTML:'',textContent:'',value:'',addEventListener(){},classList:{add(){},remove(){},toggle(){}},querySelector(){return null},querySelectorAll(){return []},setAttribute(){},appendChild(){},focus(){},click(){}});return mockElements.get(id); }
global.document={getElementById:fake,querySelectorAll(){return[]},createElement(){return fake('new-'+Math.random())},body:{appendChild(){}}};
global.FDISStorage={getAll(name){return Promise.resolve(JSON.parse(JSON.stringify(name==='settings'?[demo.planningSettings]:(demo[name]||[]))))},get(store,key){if(store==='settings'&&key==='planning_defaults')return Promise.resolve(demo.planningSettings);return Promise.resolve(null)}};
global.addEventListener=()=>{};
require('../assets/js/data-manager.js');
(async()=>{const check=await global.FDISDataManager.validate();console.log(JSON.stringify({passed:check.passed,errors:check.errors,warnings:check.warnings},null,2));if(!check.passed||check.errors.length||check.warnings.length)process.exitCode=1;
for(const p of demo.products){ const mats=p.materialRequirements.reduce((sum,r)=>{const m=demo.materials.find(x=>x.id===r.materialId); return sum+r.qtyPerUnit/(1-r.scrapRate/100)*m.unitCost},0); const mc=Math.min(...p.compatibleMachineIds.map(id=>{const m=demo.machines.find(x=>x.id===id);const pair=demo.product_machine_options.find(x=>x.productId===p.id&&x.machineId===m.id);const time=pair&&pair.sourceType==='pair_capacity'?1/pair.capacityPerHour:pair&&pair.sourceType==='pair_time'?pair.productionTimeHours:p.productionTimeHours; return time/(m.availabilityFactor*m.efficiencyFactor)*m.hourlyCost;}));if(!(p.salePrice>mats+mc))throw Error('Selling price below real unit cost: '+p.code);}
console.log('Financial consistency: all product selling prices exceed material + lowest available machine cost.');})().catch(e=>{console.error(e);process.exitCode=1});
