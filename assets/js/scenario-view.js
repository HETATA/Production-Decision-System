/* Two-run scenario MVP. Only reads production_runs; does not write IndexedDB. */
(function(root){'use strict';
var $=id=>document.getElementById(id), rows=[],baseline=null,worker=null,busy=false,watchdog=null;
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));}
function tidy(n,d){var r=Number(Number(n).toFixed(d==null?2:d));return Object.is(r,-0)?0:r;}
function fmt(n,d){return Number.isFinite(n)?tidy(n,d).toLocaleString('ar-EG',{maximumFractionDigits:d==null?2:d}):'—';}
function dmy(iso){var p=String(iso||'').slice(0,10).split('-');return p.length===3?p[2]+'/'+p[1]+'/'+p[0]:String(iso||'');}
function status(msg,bad){$('scenarioStatus').textContent=msg;$('scenarioStatus').className='plan-status'+(bad?' plan-error':'');}
function updateTargets(){
 if(!baseline)return;
 var kind=$('scenarioKind').value,i=baseline.input;
 var collection=kind==='material'||kind==='receipt'?i.materials:kind==='machineHours'?i.machines:i.orders;
 $('scenarioTarget').innerHTML=collection.map(function(v){return '<option value="'+esc(v.id)+'">'+esc(v.name||v.orderNo||v.id)+'</option>';}).join('');
 var withDate=kind==='receipt'||kind==='machineHours';$('scenarioDateLabel').hidden=!withDate;
 $('scenarioValueLabel').firstChild.textContent=({material:'رصيد الخامة الابتدائي الجديد',receipt:'كمية التوريد الإضافي',machineHours:'ساعات الماكينة الجديدة في هذا اليوم',order:'الكمية الجديدة للطلب'})[kind];
 $('scenarioValue').value='';
}
function choose(){
 var rec=rows.find(r=>r.id===$('scenarioBaseline').value);baseline=null;$('scenarioCompare').hidden=true;
 if(!rec){status('اختر خطة أساسية محفوظة وصالحة.',true);return;}
 try{
  var restored=FDISRunHistory.restore(rec);
  if(!['Optimal','Feasible','Time Limit','Time limit reached'].includes(restored.raw.Status))throw Error('خطة الأساس ليست نتيجة قابلة للمقارنة.');
  baseline={record:rec,input:restored.input,model:restored.model,audit:restored.audit,result:restored.raw};
  var cfg=restored.input.config;$('scenarioDate').min=cfg.startDate;$('scenarioDate').max=FDISScenarioCore.dateAt(cfg.startDate,cfg.days-1);$('scenarioDate').value=cfg.startDate;
  updateTargets();status('الخطة الأساسية موثقة؛ تعديلات السيناريو مؤقتة ولن تغير السجل المحفوظ.');
 }catch(e){status('تعذر التحقق من الخطة الأساسية: '+e.message,true);}
}
function end(){clearTimeout(watchdog);watchdog=null;if(worker){worker.terminate();worker=null;}busy=false;$('scenarioRun').disabled=false;$('scenarioCancel').disabled=true;if($('scenarioProgress'))$('scenarioProgress').hidden=true;}
function display(nextInput,nextModel,nextAudit,nextResult,change){
 var a=FDISScenarioCore.metrics(baseline.input,baseline.audit,baseline.model);
 var b=FDISScenarioCore.metrics(nextInput,nextAudit,nextModel);
 var names=[['الربح الحقيقي','profit'],['الهدف الموزون','weighted'],['الإنتاج','produced'],['التسليم','delivered'],['العجز','shortage'],['التأخير (وحدة × يوم)','lateUnitDays'],['عدد القيود Binding','binding']];
 var cell=(x,key)=>key==='binding'?x.binding.length:x[key];
 $('scenarioMetrics').innerHTML='<thead><tr><th>المؤشر</th><th>الخطة الأساسية</th><th>السيناريو</th><th>الفرق</th></tr></thead><tbody>'+names.map(function(pair){var before=cell(a,pair[1]),after=cell(b,pair[1]);return '<tr><td>'+esc(pair[0])+'</td><td>'+fmt(before)+'</td><td>'+fmt(after)+'</td><td>'+(Math.abs(after-before)<1e-9?'٠':fmt(after-before))+'</td></tr>';}).join('')+'</tbody>';
 var oldBinding=new Set(a.binding),newBinding=new Set(b.binding);
 var added=b.binding.filter(k=>!oldBinding.has(k)),released=a.binding.filter(k=>!newBinding.has(k));
 $('scenarioBinding').innerHTML='<p><strong>قيود أصبحت Binding:</strong> '+(added.length?esc(added.join('، ')):'لا يوجد')+'</p><p><strong>قيود لم تعد Binding:</strong> '+(released.length?esc(released.join('، ')):'لا يوجد')+'</p>';
 var changedProduction=[];
 nextInput.products.forEach(function(p,pi){nextInput.machines.forEach(function(m,mi){for(var t=0;t<nextInput.config.days;t++){
  var key='x_'+pi+'_'+mi+'_'+t,old=Number(baseline.audit.values[key]||0),newValue=Number(nextAudit.values[key]||0);
  if(Math.abs(newValue-old)>1e-5)changedProduction.push([dmy(FDISScenarioCore.dateAt(nextInput.config.startDate,t)),p.name,m.name,fmt(old),fmt(newValue),fmt(newValue-old)]);
 }})});
 $('scenarioProduction').innerHTML='<thead><tr><th>التاريخ</th><th>المنتج</th><th>الماكينة</th><th>أساسي</th><th>معدل</th><th>الفرق</th></tr></thead><tbody>'+(changedProduction.length?changedProduction.map(function(row){return '<tr>'+row.map(x=>'<td>'+esc(x)+'</td>').join('')+'</tr>';}).join(''):'<tr><td colspan="6">لم تتغير كميات الإنتاج.</td></tr>')+'</tbody>';
 $('scenarioComparisonNote').textContent='الأساس: '+baseline.result.Status+' / المعدل: '+nextResult.Status+' — كلتا الخطتين اجتازتا فحص القيود. التعديل: '+change.type+'. لا تحفظ نتائج السيناريو.';
 $('scenarioCompare').hidden=false;if(root.FDISVisualCharts)root.FDISVisualCharts.scenario(a,b);
}
async function run(){
 if(busy)return;if(!baseline){status('اختر خطة أساسية أولًا.',true);return;}
 var change={type:$('scenarioKind').value,id:$('scenarioTarget').value,date:$('scenarioDate').value,value:$('scenarioValue').value};
 try{
  var modified=FDISScenarioCore.alter(baseline.input,change),newModel=FDISProductionModel.build(modified);
  // All numeric inputs come from saved, validated baseline plus an explicit user edit.
  busy=true;$('scenarioRun').disabled=true;$('scenarioCancel').disabled=false;if($('scenarioProgress'))$('scenarioProgress').hidden=false;$('scenarioCompare').hidden=true;watchdog=setTimeout(function(){if(busy){end();status('انتهت مهلة الأمان دون العثور على حل قابل للتحقق؛ لا توجد مقارنة صالحة.',true);}},45000);
  status('يجري HiGHS حساب السيناريو المعدّل دون تغيير قاعدة البيانات…');
  worker=FDISHighsAdapter.createWorker();
  worker.onmessage=function(ev){var msg=ev.data;
   if(msg.type==='ready')worker.postMessage({type:'solveProductionLP',id:'scenario-MVP',lp:newModel.lp,timeLimit:30});
   else if(msg.type==='productionSolved'){
    try{
     var result=msg.result;
     if(!['Optimal','Feasible','Time Limit','Time limit reached'].includes(result.Status))throw Error('لم يجد المحرك حلًا صالحًا، الحالة: '+result.Status);
     if((result.Status==='Time Limit'||result.Status==='Time limit reached')&&(!result.Columns||!Object.keys(result.Columns).length))throw Error('انتهى الحد الزمني دون إيجاد حل ممكن؛ لن نعرض مقارنة مضللة.');
     var audit=FDISProductionModel.audit(newModel,result,1e-5);
     if(!audit.feasible)throw Error('الحل المعدّل لا يحترم القيود: '+audit.issues.slice(0,3).join(' | '));
     display(modified,newModel,audit,result,change);
     status(result.Status==='Optimal'?'السيناريو وصل إلى حل أمثل وفحص القيود مطابق.':'السيناريو أعاد حلًا صالحًا غير مثبت المثالية؛ فحص القيود مطابق.');
    }catch(error){status('تعذرت المقارنة: '+error.message+' | التفاصيل الفنية: '+String(error.stack||''),true);}finally{end();}
   }else if(msg.type==='productionError'||msg.type==='fatal'){status('فشل حساب السيناريو: '+(msg.message||'خطأ غير معروف')+' | التفاصيل الفنية: '+(msg.stack||''),true);end();}
  };
  worker.onerror=function(e){status('تعطل عامل الحساب: '+(e.message||'خطأ غير معروف'),true);end();};
 }catch(e){status('تعذر تجهيز السيناريو: '+e.message+' | التفاصيل الفنية: '+String(e.stack||''),true);end();}
}
async function open(){try{
 rows=await FDISRunHistory.list();var selector=$('scenarioBaseline');
 selector.innerHTML='<option value="">اختر خطة محفوظة</option>'+rows.map(function(r){return '<option value="'+esc(r.id)+'">'+esc(new Date(r.createdAt).toLocaleString('ar-EG'))+' — '+esc(r.solver.status)+'</option>';}).join('');
 baseline=null;$('scenarioCompare').hidden=true;$('scenarioTarget').innerHTML='';
 status(rows.length?'اختر إحدى الخطط المحفوظة كأساس للمقارنة.':'لا توجد خطة محفوظة؛ اذهب إلى خطة الإنتاج، شغّل HiGHS واحفظ خطة أولًا.',!rows.length);
 }catch(e){status('تعذر قراءة الخطط المحفوظة: '+e.message,true);}}
$('scenarioBaseline').addEventListener('change',choose);
$('scenarioKind').addEventListener('change',updateTargets);
$('scenarioRun').addEventListener('click',run);$('scenarioCancel').addEventListener('click',function(){if(busy){end();status('ألغيت حساب السيناريو؛ بيانات المصنع لم تتغير.');}});
root.FDISScenarioView={open:open};
})(window);
