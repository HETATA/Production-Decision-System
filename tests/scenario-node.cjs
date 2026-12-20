/* Actual HiGHS.js solver test of all four scenario changes. The expected objective
   is NOT hardcoded. It verifies feasibility, consistency, and no mutation. */
const assert=require('node:assert/strict');
const fs=require('fs'),path=require('path');
const root=path.resolve(__dirname,'..');
global.window=global;
require('../assets/js/production-model.js');
require('../assets/js/scenario-core.js');
require('./reference-fixtures.js');
require('../libraries/highs/highs-worker.bundle.js');
require('../assets/js/highs-model-adapter.js');
const input=global.FDISReferenceFixtures.create('basic');
const before=JSON.stringify(input),model=global.FDISProductionModel.build(input);
const {Worker}=require('node:worker_threads');
async function solve(lp){
 return new Promise((resolve,reject)=>{
  const w=new Worker(global.FDISHighsAdapter.source(),{eval:true});
  const timeout=setTimeout(()=>{w.terminate();reject(Error('Node Worker timeout'));},60000);
  function finish(e,data){clearTimeout(timeout);w.terminate();e?reject(e):resolve(data);}
  w.on('message',msg=>{
   if(msg.type==='ready')w.postMessage({type:'solveProductionLP',id:'scenario-test',lp,timeLimit:30});
   if(msg.type==='productionSolved')finish(null,msg.result);
   if(msg.type==='productionError'||msg.type==='fatal')finish(Error(msg.message||'Solver failed'));
  });
  w.on('error',e=>finish(e));
 });
}
(async()=>{
 const basic=await solve(model.lp),basicAudit=global.FDISProductionModel.audit(model,basic,1e-5);
 assert(basicAudit.feasible);assert.equal(basic.Status,'Optimal');
 const cases=[
  {type:'material',id:input.materials[0].id,value:3},
  {type:'receipt',id:input.materials[0].id,value:1,date:global.FDISScenarioCore.dateAt(input.config.startDate,1)},
  {type:'machineHours',id:input.machines[0].id,value:0.5,date:input.config.startDate},
  {type:'order',id:input.orders[0].id,value:1}
 ];
 const reports=[];
 for(const change of cases){
  const altered=global.FDISScenarioCore.alter(input,change),newModel=global.FDISProductionModel.build(altered),solved=await solve(newModel.lp),audited=global.FDISProductionModel.audit(newModel,solved,1e-5);
  assert.equal(solved.Status,'Optimal',change.type);assert(audited.feasible,change.type+JSON.stringify(audited.issues));
  const b=global.FDISScenarioCore.metrics(input,basicAudit,model),a=global.FDISScenarioCore.metrics(altered,audited,newModel);
  assert(Number.isFinite(a.profit)&&Number.isFinite(b.profit));
  assert(Math.abs(a.weighted-solved.ObjectiveValue)<1e-5);assert.equal(before,JSON.stringify(input),'source must stay unchanged');
  reports.push({change:change.type,status:solved.Status,profit:a.profit,objective:solved.ObjectiveValue,maxViolation:audited.maxViolation,baseProfit:b.profit,delta:a.profit-b.profit,binding:a.binding.length});
 }
 assert.throws(()=>global.FDISScenarioCore.alter(input,{type:'material',id:input.materials[0].id,value:'-1'}),/غير سالب/);
 assert.throws(()=>global.FDISScenarioCore.alter(input,{type:'receipt',id:input.materials[0].id,value:1,date:'1900-01-01'}),/داخل أفق/);
 console.log(JSON.stringify({status:'PASS',cases:reports},null,2));
 fs.writeFileSync(path.join(root,'tests/scenario-node-results.json'),JSON.stringify({status:'PASS',cases:reports},null,2));
})().catch(e=>{console.error(e.stack);process.exitCode=1;});
