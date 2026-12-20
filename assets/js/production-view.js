/* Phase 5-A: live HiGHS plan, no writes. Numbers displayed only from model/solver outputs. */
(function(root){'use strict';
var E=function(id){return document.getElementById(id);};
var snapshot=null,answers={},worker=null,model=null,busy=false,lastResult=null,lastVerified=null,watchdog=null;
function html(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function tidy(v,d){var r=Number(Number(v).toFixed(d==null?2:d));return Object.is(r,-0)?0:r;}
function n(v,d){return Number.isFinite(v)?tidy(v,d).toLocaleString('ar-EG',{maximumFractionDigits:d==null?2:d}):'—';}
function dateAt(date,index){var t=Date.parse(date+'T00:00:00Z')+index*86400000;return new Date(t).toISOString().slice(0,10);}
function dmy(iso){var p=String(iso||'').slice(0,10).split('-');return p.length===3?p[2]+'/'+p[1]+'/'+p[0]:String(iso||'');}
function status(message,error){E('planStatus').textContent=message;E('planStatus').className='plan-status'+(error?' plan-error':'');}
function stopWorker(){clearTimeout(watchdog);watchdog=null;if(worker){worker.terminate();worker=null;}busy=false;E('planRun').disabled=false;E('planCancel').disabled=true;if(E('planProgress'))E('planProgress').hidden=true;}
function opts(){return {startDate:E('planStartDate').value,days:E('planDays').value,integerQuantitiesEnabled:E('planInteger').value,setupEnabled:E('planSetup').checked,objectiveMode:'profit'};}
async function load(){var db={};await Promise.all(FDISPlanPreparation.stores.map(async function(store){db[store]=await FDISStorage.getAll(store);}));var settings=await FDISStorage.get('settings','planning_defaults');db.planningSettings=settings||{};return db;}
function collect(){document.querySelectorAll('[data-plan-value]').forEach(function(input){if(input.value.trim()!==''&&Number.isFinite(Number(input.value)))answers[input.dataset.planValue]=Number(input.value);else delete answers[input.dataset.planValue];});}
function renderMissing(fields){var card=E('planMissingCard'),target=E('planMissingFields');card.hidden=!fields.length;
 target.innerHTML=fields.map(function(f){var value=Object.prototype.hasOwnProperty.call(answers,f.id)?answers[f.id]:'';return '<label class="plan-input-item"><span>'+html(f.label)+'</span><input type="number" step="any" min="'+html(f.min)+'" '+(f.max===null?'':'max="'+html(f.max)+'"')+' data-plan-value="'+html(f.id)+'" value="'+html(value)+'" placeholder="مطلوب — لا توجد قيمة افتراضية"></label>';}).join('');
 target.querySelectorAll('input').forEach(function(input){input.addEventListener('input',collect);});
}
function checkInputs(){collect();var prepared=FDISPlanPreparation.prepare(snapshot,opts(),answers);renderMissing(prepared.missing);return prepared;}
async function check(){try{lastVerified=null;E("planSaveRun").hidden=true;snapshot=await load();var result=checkInputs();E('planResults').hidden=true;
 if(result.missing.length){status('يوجد '+result.missing.length+' حقلًا رقميًا ناقصًا. أدخل قيمك الحقيقية أسفل الصفحة قبل تشغيل HiGHS.',true);E('planMissingCard').scrollIntoView({behavior:'smooth',block:'nearest'});return;}
 if(result.errors&&result.errors.length){status('لا يمكن التشغيل: '+result.errors.join(' | '),true);return;}
 var built=FDISProductionModel.build(result.input);status('البيانات مستوفاة للمدخلات المطلوبة. النموذج جاهز: '+built.metadata.variables+' متغير و'+built.metadata.constraints+' قيد. لم يتم تشغيل HiGHS بعد.');
 }catch(error){status('فحص البيانات تعذّر: '+error.message,true);}}
function table(id,headers,rows){var el=E(id);el.innerHTML='<thead><tr>'+headers.map(function(h){return '<th>'+html(h)+'</th>';}).join('')+'</tr></thead><tbody>'+(rows.length?rows.map(function(row){return '<tr>'+row.map(function(x){return '<td>'+html(x)+'</td>';}).join('')+'</tr>';}).join(''):'<tr><td colspan="'+headers.length+'">لا توجد بيانات في هذا القسم لهذا التشغيل.</td></tr>')+'</tbody>';}
function render(result,input,m,audit){var v=audit.values,d=input.config.days, tol=1e-6;function value(key){return Number(v[key]||0);}var money=audit.financials;
 var totalProduction=0,totalDelivery=0,totalShortage=0,lateUnits=0;
 var production=[],orders=[],materials=[],finished=[],binding=[],warnings=FDISPlanPreparation.penaltyWarnings(input);
 input.products.forEach(function(p,pi){for(var t=0;t<d;t++){var produced=0;input.machines.forEach(function(machine,mi){var x=value('x_'+pi+'_'+mi+'_'+t);if(x>tol){produced+=x;totalProduction+=x;
   var row=m.rows.find(function(r){return r.name==='capacity_'+mi+'_'+t;});var use=row?Object.keys(row.coefs).reduce(function(s,k){return s+row.coefs[k]*value(k);},0):0;
   var setupKey='y_'+pi+'_'+mi+'_'+t; var setupSpent=row.coefs[setupKey]?row.coefs[setupKey]*value(setupKey):0;
   production.push([dmy(dateAt(input.config.startDate,t)),machine.name,p.name,n(x),n(row.coefs['x_'+pi+'_'+mi+'_'+t]*x),n(setupSpent),n(use),n(row.rhs),row.rhs>0?n(100*use/row.rhs,1)+'٪':'—']);
 }});finished.push([dmy(dateAt(input.config.startDate,t)),p.name,n(produced),n(value('i_'+pi+'_'+t))]);}}
 );
 input.orders.forEach(function(o,oi){var delivered=0,shipments=[],delayed=0,deadline=(Date.parse(o.dueDate+'T00:00:00Z')-Date.parse(input.config.startDate+'T00:00:00Z'))/86400000;
 for(var t=0;t<d;t++){var q=value('q_'+oi+'_'+t);if(q>tol){delivered+=q;totalDelivery+=q;if(t>deadline){delayed+=q;lateUnits+=q;}shipments.push(dmy(dateAt(input.config.startDate,t))+': '+n(q));}}
 var short=value('u_'+oi);totalShortage+=short;orders.push([o.orderNo,(input.products.find(function(p){return p.id===o.productId;})||{}).name||o.productId,n(o.quantity),shipments.join(' | ')||'—',n(delivered),n(short),n(delayed),o.dueDate]);
 if(o.mandatory&&short>tol)warnings.push('طلب إلزامي لم يُنفَّذ: '+o.orderNo+'، عجز '+n(short)+' وحدة.');
 });
 input.materials.forEach(function(r,ri){for(var t=0;t<d;t++){var index='material_'+ri+'_'+t,cr=m.rows.find(function(row){return row.name===index;});var consumed=0;
 if(cr)Object.keys(cr.coefs).forEach(function(k){if(k.startsWith('x_'))consumed+=cr.coefs[k]*value(k);});
 var arrived=input.material_receipts.filter(function(x){return x.materialId===r.id&&x.arrivalDate===dateAt(input.config.startDate,t);}).reduce(function(sum,x){return sum+Number(x.quantity);},0);
 materials.push([dmy(dateAt(input.config.startDate,t)),r.name,n(t?value('s_'+ri+'_'+(t-1)):Number(r.availableQty)),n(arrived),n(consumed),n(value('s_'+ri+'_'+t))]);
 binding.push(['مخزون الخامة '+r.name+' — '+dmy(dateAt(input.config.startDate,t)),n(value('s_'+ri+'_'+t)),n(0),n(value('s_'+ri+'_'+t)),value('s_'+ri+'_'+t)<=tol?'Binding — المخزون نفد':'متبقي مخزون']);
 if(Number(r.minStock)>0&&value('s_'+ri+'_'+t)+tol<Number(r.minStock))warnings.push('خامة أقل من الحد الأدنى (تحذير فقط): '+r.name+' يوم '+dmy(dateAt(input.config.startDate,t)));
 }});
 m.rows.forEach(function(row){if(row.sense==='=')return;var lhs=Object.keys(row.coefs).reduce(function(sum,k){return sum+row.coefs[k]*value(k);},0);var slack=row.rhs-lhs,active=Math.abs(slack)<=Math.max(1e-5,1e-7*Math.abs(row.rhs));
 var label=row.name;if(label.startsWith('capacity_')){var parts=label.split('_');label='طاقة '+input.machines[Number(parts[1])].name+' — '+dmy(dateAt(input.config.startDate,Number(parts[2])));}
 binding.push([label,n(lhs),n(row.rhs),n(slack),active?'Binding — مستهلك بالكامل':'غير مُقيِّد']);});
 var metrics=[['حالة Solver',result.Status],['الربح الحقيقي',n(money.actualProfit)],['الهدف الموزون',n(money.weightedValue)],['قيمة Solver',n(result.ObjectiveValue)],['الإنتاج',n(totalProduction)],['التسليم',n(totalDelivery)],['العجز',n(totalShortage)],['تسليمات متأخرة',n(lateUnits)],['الخامات',n(money.materials)],['تكلفة الماكينات',n(money.machine)],['تخزين',n(money.finishedHolding+money.materialHolding)],['غرامة التأخير',n(money.late)],['غرامة العجز',n(money.shortage)],['أقصى مخالفة للقيود',n(audit.maxViolation)]];
 E('planSummary').innerHTML=metrics.map(function(x){return '<div class="plan-metric"><small>'+html(x[0])+'</small><strong>'+html(x[1])+'</strong></div>';}).join('');
 if(root.FDISVisualCharts)root.FDISVisualCharts.countMetrics(E('planSummary'),metrics);
 E('planWarnings').innerHTML=warnings.length?warnings.map(function(w){return '<p class="plan-warning">⚠ '+html(w)+'</p>';}).join(''):'<p class="plan-ok">لا توجد تحذيرات ضمن الفحوص المتاحة لهذا التشغيل.</p>';
 table('planProductionTable',['التاريخ','الماكينة','المنتج','الإنتاج','ساعات إنتاج المنتج','ساعات إعداد المنتج','إجمالي ساعات الماكينة','المتاحة','الاستغلال'],production);
 table('planOrdersTable',['الطلب','المنتج','المطلوب','مواعيد/كميات التسليم','المسلّم','العجز','المتأخر','الاستحقاق'],orders);
 table('planMaterialsTable',['التاريخ','الخامة','أول اليوم','توريد بداية اليوم','مستهلك','آخر اليوم'],materials);
 table('planFinishedTable',['التاريخ','المنتج','إنتاج اليوم','رصيد آخر اليوم'],finished);
 table('planBindingTable',['القيد','المستخدم','المتاح','الهامش','التصنيف'],binding.sort(function(a,b){return (a[4].startsWith('Binding')?0:1)-(b[4].startsWith('Binding')?0:1);}));
 if(root.FDISReportView && root.FDISReportView.setCurrent)root.FDISReportView.setCurrent({raw:result,input:input,model:m,audit:audit,createdAt:new Date().toISOString()});
 E('planResults').hidden=false;
 if(root.FDISVisualCharts)root.FDISVisualCharts.production(input,m,audit);
}
async function run(){if(busy)return;lastVerified=null;E('planSaveRun').hidden=true;try{snapshot=await load();var prepared=checkInputs();E('planResults').hidden=true;
 if(prepared.missing.length){status('لا يمكن استدعاء HiGHS؛ '+prepared.missing.length+' قيمة ناقصة. راجع الحقول الظاهرة وأدخلها بنفسك.',true);return;}
 if(prepared.errors&&prepared.errors.length){status('تعذر إنشاء النموذج: '+prepared.errors.join(' | '),true);return;}
 var input=prepared.input;
 if(window.FDISDataManager && window.FDISDataManager.validate) { var checkResult=await window.FDISDataManager.validate(); if(checkResult.errors.length){status('فحص جاهزية البيانات كشف '+checkResult.errors.length+' أخطاء في سجلات المصنع: '+checkResult.errors.slice(0,4).map(function(e){return e.message;}).join(' | '),true);return;} }
 model=FDISProductionModel.build(input);busy=true;E('planRun').disabled=true;E('planCancel').disabled=false;if(E('planProgress'))E('planProgress').hidden=false;watchdog=setTimeout(function(){if(busy){stopWorker();status('انتهت مهلة الأمان دون استلام حل صالح من HiGHS. لم تُعرض خطة؛ يمكنك تقليل حجم البيانات أو إعادة المحاولة.',true);}},45000);status('جارٍ تحميل HiGHS 1.16.1 داخل Blob Worker…');worker=FDISHighsAdapter.createWorker();
 var finished=false;
 worker.onmessage=function(event){var msg=event.data;
 if(msg.type==='ready'){status('يجري HiGHS حساب الخطة من البيانات المدخلة…');worker.postMessage({type:'solveProductionLP',id:'factory-5a',lp:model.lp,timeLimit:30});}
 else if(msg.type==='productionSolved'){try{var r=msg.result;if(r.Status!=='Optimal'&&r.Status!=='Time Limit'&&r.Status!=='Time limit reached'&&r.Status!=='Feasible'){status('المحرك لم يجد خطة صالحة؛ الحالة: '+r.Status+'. لا توجد نتائج معروضة.',true);return;}
 if((r.Status==='Time Limit'||r.Status==='Time limit reached')&&(!r.Columns||!Object.keys(r.Columns).length)){status('انتهى الحد الزمني دون حل ممكن محفوظ؛ لا يمكن عرض خطة إنتاج. جرّب تقليل الحجم أو زيادة المهلة عند توفر إعدادها.',true);return;}
 var audit=FDISProductionModel.audit(model,r,1e-5);if(!audit.feasible){status('رفضنا عرض الخطة لأن فحص القيود فشل: '+audit.issues.slice(0,4).join(' | '),true);return;}
 render(r,input,model,audit);lastResult=r;lastVerified={input:input,model:model,result:r,audit:audit};E('planSaveRun').hidden=false;status(r.Status==='Optimal'?'حل أمثل اجتاز فحص القيود. اضغط حفظ إذا أردت أرشفته.':'خطة ممكنة غير مثبتة المثالية؛ يمكنك حفظها كسجل غير معتمد.');
 }catch(err){status('تعذر التحقق من حل HiGHS: '+err.message,true);}finally{stopWorker();}}
 else if(msg.type==='productionError'||msg.type==='fatal'){status('تعذر تشغيل Solver: '+(msg.message||'خطأ غير معروف')+' | النص الفني: '+(msg.stack||''),true);stopWorker();}
 };
 worker.onerror=function(ev){status('فشل Worker. النص الفني: '+(ev.message||'غير متاح'),true);stopWorker();};
 }catch(error){status('لم يتم تشغيل الخطة: '+error.message+' | النص الفني: '+String(error.stack||error),true);stopWorker();}}
E('planInteger').addEventListener('change',function(){if(E('planInteger').value!=='true')E('planSetup').checked=false;E('planSetup').disabled=E('planInteger').value!=='true';});
E('planSetup').disabled=true;
E('planCheck').addEventListener('click',check);E('planRun').addEventListener('click',run);E('planCancel').addEventListener('click',function(){if(busy){stopWorker();status('ألغيت الحساب؛ لا توجد خطة جديدة معتمدة أو محفوظة.');}});
async function saveRun(){if(!lastVerified){status('شغّل HiGHS وتحقق من الخطة أولًا.',true);return;}
 var button=E('planSaveRun');button.disabled=true;
 try{var saved=await FDISRunHistory.save(lastVerified.input,lastVerified.model,lastVerified.result,lastVerified.audit);
 if(saved){status('تم حفظ نسخة مستقلة من خطة HiGHS غير المعتمدة ('+(FDISRunHistory.size(saved)/1024).toFixed(1)+' KiB).');await refreshHistory();}
 else status('ألغيت الحفظ؛ لم يتم تغيير البيانات.');
 }catch(e){status('تعذر حفظ النتيجة: '+e.message,true);}finally{button.disabled=false;}}
async function refreshHistory(){try{var rows=await FDISRunHistory.list(),target=E('planSavedRows');
 E('planSavedCount').textContent=rows.length+' / 20';
 target.innerHTML=rows.length?rows.map(function(row){return '<tr><td>'+html(new Date(row.createdAt).toLocaleString('ar-EG'))+'</td><td>'+html(row.solver.status)+'</td><td>'+html(n(row.solution.financials.actualProfit))+'</td><td>'+html((FDISRunHistory.size(row)/1024).toFixed(1)+' KiB')+'</td><td><button class="button button-secondary" type="button" data-history-open="'+html(row.id)+'">عرض</button> <button class="button button-danger" type="button" data-history-delete="'+html(row.id)+'">حذف</button></td></tr>';}).join(''):'<tr><td colspan="5">لا توجد نتائج محفوظة حاليًا.</td></tr>';
 target.querySelectorAll('[data-history-open]').forEach(function(el){el.addEventListener('click',function(){var id=this.getAttribute('data-history-open');var record=rows.find(function(r){return r.id===id;});try{var restored=FDISRunHistory.restore(record);render(restored.raw,restored.input,restored.model,restored.audit);status('عرض سجل محفوظ غير معتمد. أُعيد توليد النموذج للتحقق دون تشغيل Solver مجددًا.');E('planSaveRun').hidden=true;lastVerified=null;E('planResults').scrollIntoView({behavior:'smooth',block:'start'});}catch(e){status('تعذر عرض السجل المحفوظ: '+e.message,true);}});});
 target.querySelectorAll('[data-history-delete]').forEach(function(el){el.addEventListener('click',async function(){var id=this.getAttribute('data-history-delete');var ask=(window.FDISAsk||function(message){return Promise.resolve(window.confirm(message));});if(!(await ask('حذف نتيجة التشغيل المحددة فقط؟ بيانات المصنع لن تتأثر.',{danger:true,okText:'حذف'})))return;try{await FDISRunHistory.remove(id);await refreshHistory();}catch(e){status('تعذر حذف السجل: '+e.message,true);}});});
 }catch(e){status('تعذر قراءة سجلات التشغيل: '+e.message,true);}}
E('planSaveRun').addEventListener('click',saveRun);
E('planRefreshHistory').addEventListener('click',refreshHistory);
E('planClearHistory').addEventListener('click',async function(){var ask=(window.FDISAsk||function(message){return Promise.resolve(window.confirm(message));});if(!(await ask('هل تريد حذف جميع نتائج التشغيل المحفوظة؟ لن تُحذف بيانات المصنع.',{danger:true,okText:'متابعة'})))return;if(!(await ask('تأكيد أخير: حذف النتائج المحفوظة لا يمكن التراجع عنه إلا بالاستيراد من نسخة احتياطية.',{danger:true,okText:'حذف نهائي'})))return;try{await FDISRunHistory.clear();await refreshHistory();}catch(e){status('تعذر مسح النتائج: '+e.message,true);}});
root.FDISProductionView={open:function(){refreshHistory();
  if (root.FDISDataTools && root.FDISDataTools.refreshFullDemoBadge) root.FDISDataTools.refreshFullDemoBadge().catch(function(){});
  var markerPromise=FDISStorage.get('app_meta','full_demo_marker').then(function(marker){
    if(marker && marker.enabled){
      if(!E('planStartDate').value)E('planStartDate').value=marker.startDate;
      if(!E('planDays').value)E('planDays').value=String(marker.days||14);
    }
  }).catch(function(){});
  markerPromise.then(load).then(function(s){snapshot=s;renderMissing(FDISPlanPreparation.getMissing(s,Object.assign({},s.planningSettings||{},opts()),answers));status('بيانات المصنع جاهزة. أدخل الأرقام الناقصة الظاهرة، ثم تاريخ البداية وعدد الأيام وشغّل فحص البيانات.');}).catch(function(e){status('تعذر قراءة بيانات المصنع: '+e.message,true);});},diagnostic:function(){return {hasResults:!E('planResults').hidden,dbVersion:FDISStorage.databaseVersion,busy:busy};}};
})(window);
