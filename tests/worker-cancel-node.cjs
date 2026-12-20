/* Actual HiGHS Worker test: cancel before completion; verifies main-thread heartbeat. */
const {Worker}=require('node:worker_threads');const fs=require('node:fs');
global.window=global;require('../assets/js/performance-benchmark.js');require('../assets/js/production-model.js');require('../libraries/highs/highs-worker.bundle.js');require('../assets/js/highs-model-adapter.js');
const model=FDISProductionModel.build(FDISBenchmark.generate(10,5,14,true));const w=new Worker(FDISHighsAdapter.source(),{eval:true});let beats=0,canceled=false,gotResult=false;
const pulse=setInterval(()=>beats++,10);const guard=setTimeout(()=>{console.error('timeout');process.exit(2)},8000);
w.on('message',async msg=>{
 if(msg.type==='ready'){
  w.postMessage({type:'solveProductionLP',id:'cancel-test',lp:model.lp,timeLimit:30});
  setTimeout(async()=>{
   canceled=true;await w.terminate();clearInterval(pulse);clearTimeout(guard);
   const result={canceled,beats,gotResult,mainThreadResponsive:beats>=1,workerTerminated:true};
   fs.writeFileSync(require('node:path').join(__dirname,'worker-cancel-results.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result));process.exit(result.mainThreadResponsive?0:1);
  },80);
 }else if(msg.type==='productionSolved')gotResult=true;
});w.on('error',e=>{console.error(e);process.exit(1)});
