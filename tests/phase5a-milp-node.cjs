/* Node smoke test only: temporary hypothetical input numbers are NOT saved or bundled as factory values. */
const fs=require('fs'),path=require('path');
global.window=global;
require('../assets/js/data-tools.js');
require('../assets/js/plan-preparation.js');
require('../assets/js/production-model.js');
require('../libraries/highs/highs-worker.bundle.js');
require('../assets/js/highs-model-adapter.js');
const demo=global.FDISDataTools.createDemoData();
const date=demo.orders.map(o=>o.orderDate).sort()[0];
const opts={startDate:date,days:25,integerQuantitiesEnabled:true,objectiveMode:'profit'};
const db={...demo,planningSettings:{latePenaltyWeight:1,shortagePenaltyWeight:1}};
const missing=global.FDISPlanPreparation.getMissing(db,{...opts,...db.planningSettings},{});
console.log('Missing-input count:',missing.length);
if(!missing.length)throw Error('Demo should ask for missing prices, scrap etc');
const noNumbers=global.FDISPlanPreparation.prepare(db,opts,{});
if(noNumbers.input!==null)throw Error('Expected blocking missing inputs');
const testNumbers=Object.fromEntries(missing.map(x=>[x.id,x.id.endsWith(':short')?1000:0])); // ONLY explicitly in this test; not added to UI/demo
const prepared=global.FDISPlanPreparation.prepare(db,opts,testNumbers);
if(prepared.missing.length||prepared.errors.length)throw Error(JSON.stringify(prepared));
const model=global.FDISProductionModel.build(prepared.input);
console.log('LP model dimensions:',model.metadata);
const {Worker}=require('node:worker_threads');
const w=new Worker(global.FDISHighsAdapter.source(),{eval:true});
const timer=setTimeout(()=>{console.error('Worker timeout');w.terminate();process.exitCode=1},90000);
w.on('message',msg=>{
 if(msg.type==='ready')w.postMessage({type:'solveProductionLP',id:1,lp:model.lp,timeLimit:30});
 if(msg.type==='productionSolved'){
  const a=global.FDISProductionModel.audit(model,msg.result,1e-5);
  const report={status:msg.result.Status,objective:msg.result.ObjectiveValue,feasible:a.feasible,issues:a.issues,missingCount:missing.length,variables:model.metadata.variables,constraints:model.metadata.constraints,mode:'hypothetical test-only values NOT real factory inputs'};
  fs.writeFileSync(path.join(__dirname,'phase5a-milp-node-results.json'),JSON.stringify(report,null,2));console.log(report);
  clearTimeout(timer);w.terminate();if(!a.feasible||msg.result.Status!=='Optimal')process.exitCode=1;
 }
 if(msg.type==='productionError'||msg.type==='fatal'){clearTimeout(timer);console.error(msg);w.terminate();process.exitCode=1;}
});
w.on('error',e=>{clearTimeout(timer);console.error(e);process.exitCode=1;});
