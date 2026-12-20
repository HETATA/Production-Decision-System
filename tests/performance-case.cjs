/* One fresh process per solver benchmark to isolate crashes and memory. */
const path=require('node:path');const {performance}=require('node:perf_hooks');
global.window=global;require('../assets/js/performance-benchmark.js');require('../assets/js/production-model.js');require('../libraries/highs/highs-worker.bundle.js');require('../assets/js/highs-model-adapter.js');
const [p,m,d,kind,limit]=process.argv.slice(2),maxSeconds=Number(limit||30),input=FDISBenchmark.generate(Number(p),Number(m),Number(d),kind==='MILP');
const t0=performance.now(),model=FDISProductionModel.build(input),buildMs=performance.now()-t0;
const {Worker}=require('node:worker_threads');const init0=performance.now(),w=new Worker(FDISHighsAdapter.source(),{eval:true});let solveAt=0,finished=false;
function finish(obj,code=0){if(finished)return;finished=true;clearTimeout(hardTimeout);console.log(JSON.stringify({size:`${p}x${m}x${d}`,kind,seed:20261220,timeLimitSeconds:maxSeconds,variables:model.metadata.variables,integerVariables:model.metadata.integerVariables,constraints:model.metadata.constraints,lpBytes:Buffer.byteLength(model.lp),buildMs:Number(buildMs.toFixed(2)),...obj}));w.terminate();process.exit(code);}
const hardTimeout=setTimeout(()=>finish({status:'PROCESS_TIMEOUT',solverMs:null,audit:null,reason:'انتهى حد أمان عملية الاختبار قبل رد Solver'},1),(maxSeconds+25)*1000);
w.on('message',msg=>{
 if(msg.type==='ready'){solveAt=performance.now();w.postMessage({type:'solveProductionLP',id:'perf',lp:model.lp,timeLimit:maxSeconds});}
 else if(msg.type==='productionSolved'){
  const r=msg.result,solverMs=performance.now()-solveAt;
  let audit=null;try{const a=FDISProductionModel.audit(model,r,1e-5);audit={feasible:a.feasible,maxViolation:a.maxViolation,issues:a.issues.slice(0,4),objective:a.calculatedObjective};}catch(e){audit={feasible:false,reason:String(e.message)}}
  finish({status:r.Status,solverMs:Number(solverMs.toFixed(2)),workerStartupMs:Number((solveAt-init0).toFixed(2)),objective:Number.isFinite(r.ObjectiveValue)?r.ObjectiveValue:null,audit},audit?.feasible?0:0);
 }else if(msg.type==='productionError'||msg.type==='fatal')finish({status:'ERROR',error:msg.message,solverMs:solveAt?performance.now()-solveAt:null,audit:null},1);
});
w.on('error',e=>finish({status:'WORKER_ERROR',error:e.message,solverMs:null,audit:null},1));
