/* Runs the SAME patched embedded-WASM worker code with Node worker_threads. */
const {Worker}=require('node:worker_threads');
const path=require('node:path'),fs=require('node:fs');
require('../libraries/highs/highs-worker.bundle.js');
require('../assets/js/highs-model-adapter.js');
require('../assets/js/production-model.js');
require('./reference-fixtures.js');
const target={basic:19,shortage:-85,availability:21.7,integerLP:20,integerMILP:19};
const entries=[];
let script=global.FDISHighsAdapter.source();
const w=new Worker(script,{eval:true});
let done=0,timer=setTimeout(()=>{console.error('TIMEOUT Node worker');w.terminate();process.exitCode=1},60000);
w.on('message',msg=>{
 if(msg.type==='ready'){
  console.log('HiGHS embedded worker ready',msg.version);
  global.FDISReferenceFixtures.names.forEach((name,i)=>{
   const m=global.FDISProductionModel.build(global.FDISReferenceFixtures.create(name));
   w.postMessage({type:'solveProductionLP',id:i,lp:m.lp,timeLimit:30});
  });
 }else if(msg.type==='productionSolved'){
  const name=global.FDISReferenceFixtures.names[msg.id],m=global.FDISProductionModel.build(global.FDISReferenceFixtures.create(name));
  let a=global.FDISProductionModel.audit(m,msg.result,1e-5);
  const pass=msg.result.Status==='Optimal'&&Math.abs(msg.result.ObjectiveValue-target[name])<1e-5&&a.feasible;
  const row={name,expected:target[name],actual:msg.result.ObjectiveValue,status:msg.result.Status,feasible:a.feasible,maxViolation:a.maxViolation,passed:pass};
  entries[msg.id]=row;console.log(JSON.stringify(row));done++;if(done===5)finish();
 }else if(msg.type==='productionError'||msg.type==='fatal'){console.error(msg);clearTimeout(timer);w.terminate();process.exitCode=1;}
});
w.on('error',e=>{console.error(e);clearTimeout(timer);process.exitCode=1;});
function finish(){clearTimeout(timer);fs.writeFileSync(path.join(__dirname,'phase4b-worker-results.json'),JSON.stringify(entries,null,2));w.terminate();if(entries.some(x=>!x.passed))process.exitCode=1;}
