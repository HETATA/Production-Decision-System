const fs=require('fs'),path=require('path'),{performance}=require('perf_hooks'),assert=require('assert/strict');
global.window=global;
require('../assets/js/full-demo-factory.js');require('../assets/js/conflict-demo-factory.js');require('../assets/js/plan-preparation.js');require('../assets/js/production-model.js');require('../assets/js/scenario-core.js');require('../libraries/highs/highs-worker.bundle.js');require('../assets/js/highs-model-adapter.js');
const {Worker}=require('worker_threads');
async function solve(lp,limit=20){return new Promise((resolve,reject)=>{let w=new Worker(FDISHighsAdapter.source(),{eval:true}),timer=setTimeout(()=>{w.terminate();reject(Error('watchdog'))},(limit+12)*1000),start=0;function done(e,r){clearTimeout(timer);w.terminate();e?reject(e):resolve(r);}
 w.on('message',m=>{if(m.type==='ready'){start=performance.now();w.postMessage({type:'solveProductionLP',id:'industrial',lp,timeLimit:limit});}if(m.type==='productionSolved')done(null,{result:m.result,solveMs:performance.now()-start});if(m.type==='productionError'||m.type==='fatal')done(Error(m.message));});w.on('error',e=>done(e));});}
async function trial(name,data,integer,setup,limit=20){const opts={startDate:data.meta.startDate,days:data.meta.days,integerQuantitiesEnabled:integer,setupEnabled:setup,objectiveMode:'profit'},prep=FDISPlanPreparation.prepare(data,opts,{});assert.equal(prep.missing.length,0,JSON.stringify(prep.missing));assert.equal(prep.errors.length,0,JSON.stringify(prep.errors));const begin=performance.now(),model=FDISProductionModel.build(prep.input),buildMs=performance.now()-begin,raw=await solve(model.lp,limit),r=raw.result,a=r.Columns&&Object.keys(r.Columns).length?FDISProductionModel.audit(model,r,1e-5):null;let b=a?model.rows.filter(row=>row.sense==='<= '||row.sense==='<=').filter(row=>Math.abs(Object.entries(row.coefs).reduce((x,[key,c])=>x+c*a.values[key],0)-row.rhs)<1e-5).map(row=>row.name):[];const o={name,integer,setup,status:r.Status,objective:r.ObjectiveValue,actualProfit:a?.financials.actualProfit,buildMs,solveMs:raw.solveMs,variables:model.variables.length,rows:model.rows.length,binary:model.metadata.binaryVariables,feasible:a?.feasible,maxViolation:a?.maxViolation,binding:b.length,firstBinding:b.slice(0,10),lateOrders:0,shortOrders:0};if(a){prep.input.orders.forEach((order,i)=>{let due=Math.round((Date.parse(order.dueDate+'T00:00:00Z')-Date.parse(data.meta.startDate+'T00:00:00Z'))/86400000);if((a.values['u_'+i]||0)>1e-6)o.shortOrders++;if(Array.from({length:data.meta.days},(_,t)=>t>due?a.values['q_'+i+'_'+t]||0:0).reduce((x,y)=>x+y,0)>1e-6)o.lateOrders++;});}console.log(JSON.stringify(o));return {report:o,model,prep,a};}
(async()=>{
 const output=[];const start='2026-12-20';
 const first=FDISFullDemoFactory.create(start);
 for(const [int,setup] of [[false,false],[true,false],[true,true]]){let t=await trial('full-garment',first,int,setup,30);output.push(t.report);assert(t.a?.feasible);}
 const conflict=FDISConflictDemoFactory.create(start);
 for(const [int,setup] of [[false,false],[true,false],[true,true]]){let t=await trial('manager-conflict',conflict,int,setup,30);output.push(t.report);assert(t.a?.feasible);}
 const base=await trial('conflict-base',conflict,true,true,30);
 for(const change of [
  {type:'material',id:'c-r-cotton',value:195},
  {type:'receipt',id:'c-r-cotton',value:90,date:'2026-12-22'},
  {type:'machineHours',id:'c-m-fast',value:4,date:'2026-12-20'},
  {type:'order',id:'c-o-01',value:95}]){
   const altered=FDISScenarioCore.alter(base.prep.input,change),startBuild=performance.now(),model=FDISProductionModel.build(altered),buildMs=performance.now()-startBuild,s=await solve(model.lp,25),a=s.result.Columns?FDISProductionModel.audit(model,s.result,1e-5):null;
   let changedX=[];for(let pi=0;pi<altered.products.length;pi++)for(let mi=0;mi<altered.machines.length;mi++)for(let ti=0;ti<altered.config.days;ti++){let k='x_'+pi+'_'+mi+'_'+ti,delta=Number(a.values[k]||0)-Number(base.a.values[k]||0);if(Math.abs(delta)>1e-5)changedX.push({day:ti+1,product:altered.products[pi].code,machine:altered.machines[mi].code,change:delta});}
   let row={change:change.type,status:s.result.Status,actualProfit:a?.financials.actualProfit,objective:s.result.ObjectiveValue,deltaProfit:a?.financials.actualProfit-base.a.financials.actualProfit,buildMs,solveMs:s.solveMs,feasible:a?.feasible,changedProductionCells:changedX.length,productionChanges:changedX.slice(0,5)};console.log(JSON.stringify(row));output.push(row);assert(a?.feasible);
  }
 fs.writeFileSync(path.join(__dirname,'industrial-review-results.json'),JSON.stringify(output,null,2));
})().catch(e=>{console.error(e.stack);process.exitCode=1});
