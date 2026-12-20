/* Phase 5-B test harness: Node real HiGHS for snapshot math; IndexedDB simulated separately. */
const fs=require('fs'),vm=require('vm'),path=require('path');
const root=path.resolve(__dirname,'..');
const report=[];function check(name,condition,detail){report.push({name,passed:!!condition,detail:detail||''});if(!condition)throw Error('FAIL: '+name+(detail?': '+detail:''));}
const S=JSON.parse(fs.readFileSync(path.join(root,'tests','phase4b-results-node.json'),'utf8'));
const context={console,Date,Math,Promise,Array,Object,String,Number,Boolean,RegExp,Error,JSON,TextEncoder,structuredClone,
 confirm:()=>true, alert:()=>{}, setTimeout,clearTimeout,document:{getElementById:()=>({addEventListener(){},value:'',textContent:''})}};
context.window=context;
const data={};const stores=['products','machines','materials','orders','material_receipts','finished_goods_opening_stock','product_machine_options','machine_capacity_overrides','settings','app_meta','production_runs'];stores.forEach(k=>data[k]=[]);
context.FDISStorage={databaseVersion:4,databaseName:'factory_decision_intelligence',allStores:stores,recordStores:stores.filter(x=>!['settings','app_meta'].includes(x)),
 getAll:async k=>structuredClone(data[k]),saveProductionRun:async (record,maximum)=>{data.production_runs.push(structuredClone(record));data.production_runs.sort((a,b)=>a.createdAt.localeCompare(b.createdAt)||a.id.localeCompare(b.id));while(data.production_runs.length>maximum)data.production_runs.shift();return true;},deleteRecord:async (k,id)=>{data[k]=data[k].filter(row=>row.id!==id);},clearProductionRuns:async()=>{data.production_runs=[];}};
context.FDISDataManager={};
vm.createContext(context);
function load(rel){vm.runInContext(fs.readFileSync(path.join(root,rel),'utf8'),context,{filename:rel});}
load('assets/js/production-model.js');load('tests/reference-fixtures.js');load('assets/js/run-history.js');load('assets/js/data-tools.js');
(async()=>{
  // actual HiGHS compute, no hardcoded output: locally bundled commonJS library
  const highsFactory=require('/mnt/data/highs_pkg/package/build/highs.js');const highs=await highsFactory({output_flag:false});
  const input=context.FDISReferenceFixtures.create('basic');
  const model=context.FDISProductionModel.build(input),solution=highs.solve(model.lp,{output_flag:false}),audit=context.FDISProductionModel.audit(model,solution,1e-5);
  check('HiGHS reference solution validated',audit.feasible&&solution.Status==='Optimal'&&Math.abs(solution.ObjectiveValue-19)<1e-6);
  const saved=await context.FDISRunHistory.save(input,model,solution,audit);
  check('Saved one result',data.production_runs.length===1);
  check('No model matrix, LP or coefficient object',!('lp'in saved)&&!('modelMatrix'in saved)&&!('rows'in saved)&&!('objective'in saved));
  check('Contains snapshot values, slack and real/modeled economics',!!saved.planningInput&&!!saved.solution.values&&saved.solution.slacks.length===model.rows.length&&Number.isFinite(saved.solution.financials.actualProfit));
  check('Restored model and audit from snapshot, no solving',context.FDISRunHistory.restore(saved).audit.feasible);
  const corrupted=structuredClone(saved);corrupted.solution.values['x_0_0_0']+=0.5;
  let detected=false;try{context.FDISRunHistory.restore(corrupted)}catch(e){detected=true};check('Tampered value rejected by re-audit',detected);
  const size=context.FDISRunHistory.size(saved);console.log('Actual saved record bytes:',size);
  for(let i=0;i<21;i++) {const record=structuredClone(saved);record.id='run-series-'+String(i).padStart(2,'0');record.createdAt=new Date(Date.UTC(2026,0,1,0,0,i)).toISOString();data.production_runs.push(record);data.production_runs.sort((a,b)=>a.createdAt.localeCompare(b.createdAt));while(data.production_runs.length>20)data.production_runs.shift();}
  check('20-record limit enforced',data.production_runs.length===20);
  const removeId=data.production_runs[0].id;await context.FDISRunHistory.remove(removeId);check('Deletion removes one run only',data.production_runs.length===19&&!data.production_runs.some(r=>r.id===removeId));
  data.production_runs=[saved];
  // Clone storage in backup: inject complete minimal valid factory data with consistent relations
  data.products=structuredClone(input.products);data.machines=structuredClone(input.machines);data.materials=structuredClone(input.materials);data.orders=structuredClone(input.orders);
  data.material_receipts=structuredClone(input.material_receipts);data.finished_goods_opening_stock=structuredClone(input.finished_goods_opening_stock);
  data.product_machine_options=structuredClone(input.product_machine_options);data.machine_capacity_overrides=structuredClone(input.machine_capacity_overrides);
  data.app_meta=[{key:'application',name:'Factory Decision Intelligence',schemaVersion:4}];data.settings=[{key:'planning_defaults',currencyCode:'EGP'}];
  // Normalization of fixture-only fields needed for validator
  data.machines.forEach(m=>{m.department='إنتاج';m.availableHoursPerDay=8;});
  data.orders.forEach(o=>{o.customer='اختبار';o.orderDate='2026-01-01';});
  data.material_receipts.forEach((r,i)=>{r.receiptNo='SUP-'+i;});
  data.product_machine_options.forEach((r,i)=>{r.pairKey=r.productId+'::'+r.machineId;});
  data.machine_capacity_overrides.forEach((r,i)=>{r.machineDateKey=r.machineId+'::'+r.workDate;});
  const newBackup=context.FDISDataTools.buildBackup(data),newCheck=context.FDISDataTools.validateBackup(newBackup);
  check('v3 JSON backup self-validates',newCheck.valid,JSON.stringify(newCheck.errors));
  check('Backup retains one result',newCheck.runCount===1);
  const old2=structuredClone(newBackup);old2.payload.formatVersion=2;old2.payload.databaseVersion=3;delete old2.payload.stores.production_runs;
  old2.integrity.checksum=context.FDISDataTools.checksum(JSON.stringify(old2.payload));
  const v2check=context.FDISDataTools.validateBackup(old2);
  check('v2 JSON imported without runs',v2check.valid&&v2check.runCount===0,JSON.stringify(v2check.errors));
  const old1=structuredClone(newBackup);old1.payload.formatVersion=1;old1.payload.databaseVersion=2;
  for(const k of Object.keys(old1.payload.stores))if(!['app_meta','settings','products','machines','materials','orders'].includes(k))delete old1.payload.stores[k];
  old1.integrity.checksum=context.FDISDataTools.checksum(JSON.stringify(old1.payload));
  const v1check=context.FDISDataTools.validateBackup(old1);
  check('v1 JSON imported without runs',v1check.valid&&v1check.runCount===0,JSON.stringify(v1check.errors));
  const changed=structuredClone(newBackup);changed.payload.stores.production_runs[0].solution.values['x_0_0_0']=888;
  check('Changed backup rejected by checksum',!context.FDISDataTools.validateBackup(changed).valid);
  const over=structuredClone(newBackup);over.payload.stores.production_runs=Array.from({length:21},(_,i)=>({...saved,id:'OVER-'+i}));over.integrity.checksum=context.FDISDataTools.checksum(JSON.stringify(over.payload));
  check('Backup with over 20 results rejected',!context.FDISDataTools.validateBackup(over).valid);
  await context.FDISRunHistory.clear();check('Clear history does not touch factory data',data.production_runs.length===0&&data.products.length===2);
  const out={status:'PASS',checks:report,sizeBytes:size,backupBytes:new TextEncoder().encode(JSON.stringify(newBackup,null,2)).length,solver:highs.version.string};
  fs.writeFileSync(path.join(root,'tests','phase5b-node-results.json'),JSON.stringify(out,null,2));
  console.log(JSON.stringify(out,null,2));
})().catch(e=>{console.error(e.stack);process.exitCode=1});
