/* Six benchmarks in isolated child processes with hard, tree-wide watchdog. */
const {spawn}=require('node:child_process');const fs=require('node:fs');const path=require('node:path');
const cases=[[5,3,7],[10,5,14],[20,10,28]],seconds=Number(process.argv[2]||30),rows=[];
if(![10,30,60,120].includes(seconds))throw Error('الحد يجب أن يكون 10 أو 30 أو 60 أو 120 ثانية');
function run(p,m,d,kind){return new Promise(resolve=>{
 const c=spawn(process.execPath,[path.join(__dirname,'performance-case.cjs'),p,m,d,kind,seconds],{cwd:path.join(__dirname,'..'),detached:process.platform!=='win32',stdio:['ignore','pipe','pipe']});
 let stdout='',stderr='',done=false;
 function kill(){try{if(process.platform==='win32')c.kill('SIGKILL');else process.kill(-c.pid,'SIGKILL');}catch(e){}}
 const deadline=setTimeout(()=>{kill();finish({size:`${p}x${m}x${d}`,kind,status:'HARD_TIMEOUT_NO_REPLY',timeLimitSeconds:seconds,hardLimitSeconds:seconds+15,reason:'لم يصل رد من Solver خلال مهلة الأمان؛ لا يمكن إثبات حل صالح'});},(seconds+15)*1000);
 function finish(entry){if(done)return;done=true;clearTimeout(deadline);resolve(entry);}
 c.stdout.on('data',b=>stdout+=b.toString());c.stderr.on('data',b=>stderr+=b.toString());
 c.on('error',e=>finish({size:`${p}x${m}x${d}`,kind,status:'PROCESS_ERROR',error:e.message}));
 c.on('close',code=>{if(done)return;let entry;try{entry=JSON.parse(stdout.trim().split('\n').at(-1));}catch(e){entry={size:`${p}x${m}x${d}`,kind,status:'ERROR',error:stderr.slice(-400)||stdout.slice(-400)};}entry.exitCode=code;finish(entry);});
 });}
(async()=>{for(const [p,m,d] of cases)for(const kind of ['LP','MILP']){
 const entry=await run(p,m,d,kind);rows.push(entry);console.log(JSON.stringify(entry));fs.writeFileSync(path.join(__dirname,'performance-results.json'),JSON.stringify({generatedAt:new Date().toISOString(),benchmarkTimeLimitSeconds:seconds,cases:rows},null,2));
}})().catch(e=>{console.error(e);process.exitCode=1});
