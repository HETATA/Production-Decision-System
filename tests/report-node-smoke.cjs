/* Real HiGHS solve + report renderer integration with a lightweight DOM double.
   Does NOT claim to be a browser or printed-PDF test. */
const assert=require('node:assert/strict');
const {Worker}=require('node:worker_threads');
const nodes={};
function make(){return {innerHTML:'',hidden:false,disabled:false,value:'current',options:[],textContent:'',addEventListener(){},querySelectorAll(){return []}};}
global.document={getElementById(id){return nodes[id]||(nodes[id]=make());}};
global.window=global;
global.FDISRunHistory={list:async()=>[]};
global.FDISStorage={get:async()=>null};
require('../assets/js/production-model.js');
require('../assets/js/plan-preparation.js');
require('../assets/js/visual-charts.js');
require('../assets/js/report-view.js');
require('../libraries/highs/highs-worker.bundle.js');
require('../assets/js/highs-model-adapter.js');
require('./reference-fixtures.js');
async function solve(lp){return new Promise((resolve,reject)=>{const w=new Worker(FDISHighsAdapter.source(),{eval:true});const timer=setTimeout(()=>{w.terminate();reject(Error('Timeout'))},20000);w.on('message',m=>{if(m.type==='ready')w.postMessage({type:'solveProductionLP',id:1,lp,timeLimit:10});if(m.type==='productionSolved'){clearTimeout(timer);w.terminate();resolve(m.result);}if(m.type==='fatal'||m.type==='productionError'){clearTimeout(timer);w.terminate();reject(Error(m.message));}});w.on('error',reject);});}
(async()=>{const input=FDISReferenceFixtures.create('basic');const model=FDISProductionModel.build(input);const raw=await solve(model.lp);const audit=FDISProductionModel.audit(model,raw,1e-5);assert.equal(raw.Status,'Optimal');assert.equal(audit.feasible,true);assert.equal(raw.ObjectiveValue,19);
  FDISReportView.setCurrent({raw,input,model,audit,createdAt:new Date().toISOString()});await FDISReportView.generate();
  const out=nodes.reportPrintable.innerHTML;assert.equal(nodes.reportPrintable.hidden,false,nodes.reportStatus.textContent);assert(out.includes('خطة محسوبة — غير معتمدة للتنفيذ'));assert(out.includes('الربح الحقيقي'));assert(out.includes('HiGHS.js'));assert(out.includes('binding')||out.includes('Binding'));assert(out.includes('<svg'));assert(out.includes('خطة الإنتاج اليومية'));assert(out.includes('الطلبات والتسليم'));assert(out.includes('الخامات والمخزون'));
  // Exercise saved-run source as a second input path, using the actual re-validation logic.
  global.FDISStorage={get:async()=>null};
  require('../assets/js/run-history.js');
  const packed=FDISRunHistory.pack(input,model,raw,audit);
  global.FDISRunHistory.list=async()=>[packed];
  nodes.reportSource.value=packed.id; await FDISReportView.generate();
  assert.equal(nodes.reportPrintable.hidden,false,nodes.reportStatus.textContent);
  assert(nodes.reportPrintable.innerHTML.includes('الربح الحقيقي'));
  console.log(JSON.stringify({savedRun:'PASS',id:packed.id,svgCount:(nodes.reportPrintable.innerHTML.match(/<svg/g)||[]).length}));
  console.log(JSON.stringify({result:'PASS',hiGHS:raw.Status,profit:audit.financials.actualProfit,reportChars:out.length,svgCount:(out.match(/<svg/g)||[]).length,sections:(out.match(/class="report-section/g)||[]).length}));
})().catch(e=>{console.error(e.stack);process.exitCode=1;});
