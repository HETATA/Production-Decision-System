/* Offline, deterministic UI performance tests; never touches IndexedDB or production data. */
(function(root){'use strict';
var $=id=>document.getElementById(id),busy=false,w=null,watchdog=null,heartbeat=null,runId=0,results=[];
function fmt(v){return Number.isFinite(v)?Number(v.toFixed(2)).toLocaleString('ar-EG',{maximumFractionDigits:2}):'—';}
function update(message,isError){$('benchStatus').textContent=message;$('benchStatus').className='plan-status'+(isError?' plan-error':'');}
function stop(message,failed){runId++;if(w){w.terminate();w=null;}clearTimeout(watchdog);clearInterval(heartbeat);busy=false;$('benchRun').disabled=false;$('benchCancel').disabled=true;if(message)update(message,failed);}
function render(){var tbody=$('benchRows');tbody.replaceChildren();results.forEach(function(r){var tr=document.createElement('tr');[r.size,r.kind,r.buildMs+' ms',r.solveMs===null?'—':r.solveMs+' ms',r.variables+' / '+r.constraints,r.status,r.audit].forEach(function(c){var td=document.createElement('td');td.textContent=c;tr.appendChild(td);});tbody.appendChild(tr);});}
function selected(){var parts=$('benchSize').value.split('x').map(Number);return {p:parts[0],m:parts[1],d:parts[2],kind:$('benchKind').value};}
async function run(){if(busy)return;var spec=selected(),maxSeconds=Number($('benchLimit').value);if(![10,30,60,120].includes(maxSeconds)){update('اختر حدًا زمنيًا صالحًا.',true);return;}
 if(spec.p===20&&spec.kind==='MILP'){
  var ask=(window.FDISAsk||function(message){return Promise.resolve(window.confirm(message));});
  if(!(await ask('اختبار 20×10×28 بالأعداد الصحيحة شديد الصعوبة وقد يتجاوز المهلة. هل تريد تشغيله مع إمكانية الإلغاء؟')))return;
 }
 var input=FDISBenchmark.generate(spec.p,spec.m,spec.d,spec.kind==='MILP');busy=true;$('benchRun').disabled=true;$('benchCancel').disabled=false;var myId=++runId,t0=performance.now(),model,buildMs;
 try{model=FDISProductionModel.build(input);buildMs=performance.now()-t0;w=FDISHighsAdapter.createWorker();}catch(e){stop('تعذر إنشاء النموذج أو عامل الحساب: '+e.message,true);return;}
 var solvingAt=0,beats=0;
 heartbeat=setInterval(function(){if(busy&&myId===runId){beats++;$('benchPulse').textContent='الواجهة تستجيب: '+beats+' نبضة، والحساب داخل Worker.';}},250);
 watchdog=setTimeout(function(){if(myId!==runId)return;results.unshift({size:spec.p+'×'+spec.m+'×'+spec.d,kind:spec.kind,buildMs:fmt(buildMs),solveMs:solvingAt?fmt(performance.now()-solvingAt):null,variables:model.metadata.variables,constraints:model.metadata.constraints,status:'تجاوز حد الأمان',audit:'لم يثبت وجود حل'});render();stop('انتهت المهلة الإضافية دون رد من المحرك. تم إيقاف Worker؛ لا توجد خطة يمكن اعتمادها.',true);},(maxSeconds+15)*1000);
 w.onmessage=function(ev){if(myId!==runId)return;var msg=ev.data;if(msg.type==='ready'){solvingAt=performance.now();update('يجري الحل داخل Worker. يمكن إلغاء العملية في أي لحظة.');w.postMessage({type:'solveProductionLP',id:'bench',lp:model.lp,timeLimit:maxSeconds});}
 else if(msg.type==='productionSolved'){
  var row={size:spec.p+'×'+spec.m+'×'+spec.d,kind:spec.kind,buildMs:fmt(buildMs),solveMs:solvingAt?fmt(performance.now()-solvingAt):null,variables:model.metadata.variables,constraints:model.metadata.constraints,status:msg.result.Status,audit:'لا توجد قيم حل'};
  try{var a=FDISProductionModel.audit(model,msg.result,1e-5);row.audit=a.feasible?'مطابق؛ أكبر مخالفة '+fmt(a.maxViolation):'غير مطابق: '+a.issues.slice(0,2).join('، ');}catch(e){row.audit='لا يمكن التحقق من حل: '+e.message;}
  results.unshift(row);render();var good=row.audit.startsWith('مطابق');stop(good?'انتهى الحساب. الحالة: '+row.status+'. القيود مطابقة.':'انتهى الحساب بالحالة '+row.status+'، دون حل صالح مثبت. لا تعتمد هذه النتيجة.',!good);
 }else if(msg.type==='productionError'||msg.type==='fatal'){stop('تعذّر حساب الأداء: '+(msg.message||'خطأ غير معروف'),true);}};
 w.onerror=function(e){stop('فشل عامل الحساب: '+(e.message||'خطأ غير معروف'),true);};
 update('جارٍ تحميل المحرك في Worker…');
}
$('benchRun').addEventListener('click',run);$('benchCancel').addEventListener('click',function(){if(!busy)return;stop('ألغيت الاختبار. تم إنهاء Worker؛ لا توجد نتيجة محسوبة لهذا التشغيل.',false);});
root.FDISPerformanceView={open:function(){update('اختر الحجم ونوع الحساب والمهلة، ثم شغّل اختبارًا واحدًا. البيانات عشوائية متكررة ولا تُحفظ.');},getStatus:function(){return {busy:busy,uiHeartbeat:$('benchPulse').textContent,results:results.length};}};
})(window);
