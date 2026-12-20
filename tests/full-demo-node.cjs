const fs=require('fs'), path=require('path'), {performance}=require('perf_hooks');
global.window=global;
require('../assets/js/full-demo-factory.js');
require('../assets/js/plan-preparation.js');
require('../assets/js/production-model.js');
require('../libraries/highs/highs-worker.bundle.js');
require('../assets/js/highs-model-adapter.js');
const {Worker}=require('worker_threads');
function solveInWorker(lp,seconds){return new Promise((resolve,reject)=>{const w=new Worker(FDISHighsAdapter.source(),{eval:true});let begun=0;const cutoff=setTimeout(()=>{w.terminate();reject(new Error('Worker watchdog timed out'))},(seconds+20)*1000);function end(){clearTimeout(cutoff);w.terminate();}w.on('message',m=>{if(m.type==='ready'){begun=performance.now();w.postMessage({type:'solveProductionLP',id:'full-demo',lp,timeLimit:seconds});}else if(m.type==='productionSolved'){const time=performance.now()-begun;end();resolve({result:m.result,solveMs:time});}else if(m.type==='productionError'||m.type==='fatal'){end();reject(Error(m.message||'HiGHS failed'));}});w.on('error',e=>{end();reject(e);});});}
const start='2026-12-20';
const demo=FDISFullDemoFactory.create(start);
const report=[];
(async()=>{
 for(const integer of [false,true]){
  const ready=FDISPlanPreparation.prepare(demo,{startDate:start,days:14,integerQuantitiesEnabled:integer,objectiveMode:'profit'},{});
  if(ready.missing.length||ready.errors.length)throw Error('Missing '+JSON.stringify(ready.missing)+' errors '+JSON.stringify(ready.errors));
  const b=performance.now(),model=FDISProductionModel.build(ready.input),built=performance.now()-b;
  const solved=await solveInWorker(model.lp,30),res=solved.result,elapsed=solved.solveMs;
  const audit=res.Columns&&Object.keys(res.Columns).length?FDISProductionModel.audit(model,res,1e-5):null;
  const v=audit?.values||{};
  const due=ready.input.orders.map((o,oi)=>({order:o.orderNo,quantity:o.quantity,fulfilled:Array.from({length:14},(_,t)=>v['q_'+oi+'_'+t]||0).reduce((a,b)=>a+b,0),late:Array.from({length:14},(_,t)=>t>((Date.parse(o.dueDate+'T00:00:00Z')-Date.parse(start+'T00:00:00Z'))/86400000)?v['q_'+oi+'_'+t]||0:0).reduce((a,b)=>a+b,0),shortage:v['u_'+oi]||0,mandatory:o.mandatory}));
  const cap=model.rows.filter(r=>r.name.startsWith('capacity_')).map(r=>({id:r.name,margin:r.rhs-Object.entries(r.coefs).reduce((s,[k,n])=>s+n*(v[k]||0),0),available:r.rhs}));
  const raw=ready.input.materials.map((r,ri)=>({material:r.name,daysZero:Array.from({length:14},(_,t)=>t).filter(t=>(v['s_'+ri+'_'+t]||0)<1e-5)}));
  const warnings=FDISPlanPreparation.penaltyWarnings(ready.input);
  const lowStock=ready.input.materials.flatMap((r,ri)=>Array.from({length:14},(_,t)=>({material:r.name,day:t+1,stock:v['s_'+ri+'_'+t]})).filter(x=>x.stock+1e-6<Number(r.minStock||0)));
  const nearByMachine=ready.input.machines.map((m,mi)=>({machine:m.name,nearFullDays:cap.filter(c=>c.id.startsWith('capacity_'+mi+'_')&&c.available>0&&c.margin/c.available<0.05).length}));
  const entry={mode:integer?'MILP':'LP',status:res.Status,profit:audit?.financials.actualProfit,objective:res.ObjectiveValue,buildMs:built,solveMs:elapsed,variables:model.metadata.variables,integerVariables:model.metadata.integerVariables,constraints:model.metadata.constraints,audit:!!audit?.feasible,maxViolation:audit?.maxViolation,shortageOrders:due.filter(x=>x.shortage>1e-5),lateOrders:due.filter(x=>x.late>1e-5),bindingCapacities:cap.filter(x=>Math.abs(x.margin)<1e-5),nearCapacityDays:cap.filter(x=>x.available>0&&x.margin/x.available<0.05).length,nearByMachine:nearByMachine,lowStockWarnings:lowStock.length,mandatoryShortageWarnings:due.filter(x=>x.mandatory&&x.shortage>1e-5).map(x=>x.order),rawZero:raw.filter(x=>x.daysZero.length),minRawStock:ready.input.materials.map((r,ri)=>({material:r.name,minEndStock:Math.min(...Array.from({length:14},(_,t)=>v['s_'+ri+'_'+t]??NaN))})),penaltyWarnings:warnings};
  report.push(entry); console.log(JSON.stringify(entry));
 }
 fs.writeFileSync(path.join(__dirname,'full-demo-results.json'),JSON.stringify({datasetCounts:{products:demo.products.length,machines:demo.machines.length,materials:demo.materials.length,orders:demo.orders.length},start,results:report},null,2));
})().catch(err=>{console.error(err.stack);process.exitCode=1;});
