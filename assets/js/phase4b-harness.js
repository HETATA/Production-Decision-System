/* Five acceptance tests: all actual results come from HiGHS.js worker. */
(function(){'use strict';
 var cases=[
  {id:'basic',title:'المثال الأساسي',expected:19},
  {id:'shortage',title:'(أ) نقص الخامة',expected:-85},
  {id:'availability',title:'(ب) التوافر والكفاءة على M1 فقط',expected:21.7},
  {id:'integerLP',title:'(ج) المتغيرات المستمرة LP',expected:20},
  {id:'integerMILP',title:'(ج) الأعداد الصحيحة MILP',expected:19}
 ];
 var body=document.getElementById('testBody'), status=document.getElementById('status'), button=document.getElementById('runButton'),copy=document.getElementById('copyButton');
 var worker=null,position=0,records=[],models=[],ready=false;
 function show(s){status.textContent=s;}
 function fmt(x){return Number.isFinite(x)?Number(x.toFixed(7)).toLocaleString('en-US',{maximumFractionDigits:7}):'—';}
 function escape(s){return String(s).replace(/[&<>\"]/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[x]));}
 function render(){
  body.innerHTML=cases.map((c,i)=>{var r=records[i];return '<tr><td>'+escape(c.title)+'</td><td>'+fmt(c.expected)+'</td><td>'+(r?fmt(r.actual):'—')+'</td><td>'+(r?escape(r.status):'لم يُشغّل')+'</td><td>'+(r?escape(r.constraintCheck):'—')+'</td></tr>';}).join('');
  document.getElementById('details').textContent=records.filter(Boolean).map((r,i)=>JSON.stringify(r)).join('\n');
 }
 function finish(){
  if(worker){worker.terminate();worker=null;}
  button.disabled=false;copy.disabled=false;
  show(records.every(r=>r&&r.passed)?'اكتملت الحالات الخمس بنجاح بعد الحل الفعلي والتحقق من القيود.':'انتهت الاختبارات مع وجود فشل؛ انسخ التقرير وأرسله للمراجعة.');
 }
 function handleResult(data){
  var c=cases[position];try{
   var audit=FDISProductionModel.audit(models[position],data.result,1e-5);
   var matches=Math.abs(data.result.ObjectiveValue-c.expected)<=1e-5;
   var passed=data.result.Status==='Optimal'&&matches&&audit.feasible;
   records[position]={case:c.id,expected:c.expected,actual:data.result.ObjectiveValue,status:passed?'نجح':'فشل',solverStatus:data.result.Status,
     constraintCheck:audit.feasible?'مطابق':'مخالفة',maxViolation:audit.maxViolation,objectiveFirst:matches,
     actualProfit:audit.financials.actualProfit,weightedObjective:audit.financials.weightedValue,
     issues:audit.issues,variables:Object.fromEntries(Object.entries(audit.values).filter(([k,v])=>Math.abs(v)>1e-7)),passed:passed};
  }catch(error){ records[position]={case:c.id,expected:c.expected,actual:null,status:'فشل',constraintCheck:'خطأ',error:error.message,passed:false};}
  position++;render();if(position===cases.length)finish();else sendNext();
 }
 function sendNext(){
  var c=cases[position];show('جارٍ حل '+c.title+' بواسطة HiGHS…');
  try {models[position]=FDISProductionModel.build(FDISReferenceFixtures.create(c.id));worker.postMessage({type:'solveProductionLP',id:position,lp:models[position].lp,timeLimit:30});}
  catch(e){records[position]={case:c.id,expected:c.expected,status:'فشل',constraintCheck:'خطأ',error:e.message,passed:false};position++;render();if(position===cases.length)finish();else sendNext();}
 }
 button.addEventListener('click',function(){
  if(worker)worker.terminate();position=0;models=[];records=[];render();button.disabled=true;copy.disabled=true;
  show('جارٍ إنشاء Blob Worker وتحميل HiGHS 1.16.1 داخله…');
  try {worker=FDISHighsAdapter.createWorker();}catch(error){show('تعذر إنشاء المحرك: '+error.message);button.disabled=false;return;}
  worker.onmessage=function(e){var m=e.data;
   if(m.type==='ready'){ready=true;sendNext();}
   else if(m.type==='productionSolved'){if(m.id!==position){show('خطأ في ترتيب الاستجابة');finish();return;}handleResult(m);}
   else if(m.type==='productionError'||m.type==='fatal'){records[position]={case:cases[position]&&cases[position].id,status:'فشل',constraintCheck:'خطأ',error:m.message,original:m.stack,passed:false};render();show('تعذر حل الحالة: '+m.message);finish();}
  };
  worker.onerror=function(e){show('تعذر تشغيل Worker: '+(e.message||'خطأ غير معروف'));finish();};
 });
 copy.addEventListener('click',function(){var txt=JSON.stringify({browser:navigator.userAgent,origin:location.protocol,version:'HiGHS 1.16.1',results:records},null,2);
  function fallback(){var ta=document.createElement('textarea');ta.value=txt;document.body.appendChild(ta);ta.select();try{document.execCommand('copy');show('تم نسخ تقرير الاختبارات.');}catch(e){show('تعذر النسخ التلقائي؛ حدد التقرير وانسخه يدويًا.');}ta.remove();}
  if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(txt).then(()=>show('تم نسخ تقرير الاختبارات.'),fallback);else fallback();
 });
 render();
})();
