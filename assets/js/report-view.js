/* Print-only reporting on audited HiGHS solutions. No model edits, persistence, or optimizer calls. */
(function(root){'use strict';
var byId=function(id){return document.getElementById(id);};
var current=null,prepared=false;
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function tidy(x,d){var r=Number(Number(x).toFixed(d==null?2:d));return Object.is(r,-0)?0:r;}
function fmt(x,d){return Number.isFinite(Number(x))?tidy(x,d).toLocaleString('ar-EG',{maximumFractionDigits:d==null?2:d}):'—';}
function dmy(iso){var p=String(iso||'').slice(0,10).split('-');return p.length===3?p[2]+'/'+p[1]+'/'+p[0]:String(iso||'');}
function dateAt(start,t){return new Date(Date.parse(start+'T00:00:00Z')+86400000*t).toISOString().slice(0,10);}
function val(values,name){return Number(values[name]||0);}
function table(headings,rows){var body=rows.length?rows.map(function(row){return '<tr>'+row.map(function(a){return '<td>'+esc(a)+'</td>';}).join('')+'</tr>';}).join(''):'<tr><td colspan="'+headings.length+'">لا توجد بيانات لهذا الجزء.</td></tr>';return '<table class="report-table"><thead><tr>'+headings.map(function(h){return '<th>'+esc(h)+'</th>';}).join('')+'</tr></thead><tbody>'+body+'</tbody></table>';}

function section(title,contents,kind){return '<section class="report-section '+(kind||'')+'"><h2>'+esc(title)+'</h2>'+contents+'</section>';}
function sumTerms(row,values){return Object.keys(row.coefs).reduce(function(s,k){return s+row.coefs[k]*val(values,k);},0);}
function chartCopy(input,model,audit){
 var ids=['vizUtilization','vizCumulative','vizMaterials','vizOrders','vizProfit'];
 var titles=['استغلال الماكينات','الإنتاج اليومي المتراكم','مخزون الخامات','الطلبات مقابل التسليم','مكونات الربح'];
 if(!root.FDISVisualCharts || !root.FDISVisualCharts.production)return '<p>الرسوم غير متاحة في هذه النسخة.</p>';
 var original=ids.map(function(id){return byId(id).innerHTML;});
 try{
   root.FDISVisualCharts.production(input,model,audit);
   return '<div class="report-figures">'+ids.map(function(id,i){return '<figure><figcaption>'+esc(titles[i])+'</figcaption>'+byId(id).innerHTML+'</figure>';}).join('')+'</div>';
 }finally{
   ids.forEach(function(id,i){byId(id).innerHTML=original[i];});
 }
}
function render(data,factoryName){
 var raw=data.raw,input=data.input,model=data.model,audit=data.audit;
 if(!raw||!input||!model||!audit||!audit.feasible)throw Error('لا يمكن إصدار تقرير عن حل لم يجتز فحص القيود.');
 if(raw.Status!=='Optimal'&&raw.Status!=='Time Limit'&&raw.Status!=='Feasible')throw Error('حالة Solver لا تسمح بعرض خطة إنتاج.');
 var values=audit.values||{},cfg=input.config||{},days=Number(cfg.days),start=cfg.startDate,end=dmy(dateAt(start,days-1)),f=audit.financials||{},tol=1e-6;
 var produced=0,delivered=0,shortage=0,late=0,lateUnitDays=0,prodRows=[],orderRows=[],matRows=[],finishedRows=[],binding=[],warnings=[];
 var capacity={};model.rows.forEach(function(row){if(row.name.startsWith('capacity_'))capacity[row.name]=row;});
 input.machines.forEach(function(m,mi){for(var t=0;t<days;t++){
  var row=capacity['capacity_'+mi+'_'+t];if(!row)continue;
  var used=sumTerms(row,values),load=row.rhs>0?fmt(100*used/row.rhs)+'%':'—';
  input.products.forEach(function(p,pi){var x=val(values,'x_'+pi+'_'+mi+'_'+t);if(x<=tol)return;produced+=x;
    var productionHrs=Number(row.coefs['x_'+pi+'_'+mi+'_'+t]||0)*x;
    var setupHrs=Number(row.coefs['y_'+pi+'_'+mi+'_'+t]||0)*val(values,'y_'+pi+'_'+mi+'_'+t);
    prodRows.push([dmy(dateAt(start,t)),m.name,p.name,fmt(x),fmt(productionHrs),fmt(setupHrs),fmt(used),fmt(row.rhs),load]);
  });
 }});
 input.orders.forEach(function(o,oi){var d=Math.round((Date.parse(o.dueDate+'T00:00:00Z')-Date.parse(start+'T00:00:00Z'))/86400000),qTotal=0,lateOrder=0,shipments=[];
  for(var t=0;t<days;t++){var q=val(values,'q_'+oi+'_'+t);if(q<=tol)continue;qTotal+=q;delivered+=q;shipments.push(dmy(dateAt(start,t))+' : '+fmt(q));if(t>d){late+=q;lateOrder+=q;lateUnitDays+=q*(t-d);}}
  var u=val(values,'u_'+oi);shortage+=u;if(o.mandatory&&u>tol)warnings.push('طلب إلزامي لم يُنفَّذ بالكامل: '+o.orderNo+' — العجز '+fmt(u));
  var product=input.products.find(function(p){return p.id===o.productId;});
  orderRows.push([o.orderNo,product?product.name:'—',fmt(o.quantity),dmy(o.dueDate),shipments.join('؛ ')||'—',fmt(qTotal),fmt(u),fmt(lateOrder)]);
 });
 input.materials.forEach(function(r,ri){for(var t=0;t<days;t++){
  var matRow=model.rows.find(function(row){return row.name==='material_'+ri+'_'+t;});
  var consumption=0;
  if(matRow)Object.keys(matRow.coefs).forEach(function(key){if(key.startsWith('x_'))consumption+=Number(matRow.coefs[key])*val(values,key);});
  var receipt=(input.material_receipts||[]).filter(function(x){return x.materialId===r.id&&x.arrivalDate===dateAt(start,t);}).reduce(function(s,x){return s+Number(x.quantity);},0);
  matRows.push([dmy(dateAt(start,t)),r.name,fmt(t?val(values,'s_'+ri+'_'+(t-1)):r.availableQty),fmt(receipt),fmt(consumption),fmt(val(values,'s_'+ri+'_'+t)),r.unit||'—']);
  if(val(values,'s_'+ri+'_'+t)<=tol)binding.push(['نفاد خامة: '+r.name+' — '+dmy(dateAt(start,t)),'الرصيد المتبقي صفر؛ الخامة لا تتيح إنتاجًا إضافيًا دون توريد أو تعديل الخطة.']);
 }});
 input.products.forEach(function(p,pi){for(var t=0;t<days;t++)finishedRows.push([dmy(dateAt(start,t)),p.name,fmt(val(values,'i_'+pi+'_'+t)),p.unit||'—']);});
 model.rows.forEach(function(row){if(row.sense==='=')return;
  var slack=row.rhs-sumTerms(row,values);if(Math.abs(slack)>Math.max(1e-5,Math.abs(row.rhs)*1e-7))return;
  var name=row.name,description;
  if(name.startsWith('capacity_')){var parts=name.split('_');name='طاقة الماكينة '+input.machines[Number(parts[1])].name+' يوم '+dmy(dateAt(start,Number(parts[2])));description='تم استخدام كل الساعات المتاحة لهذا اليوم تقريبًا.';}
  else if(name.startsWith('finished_capacity_')){var parts2=name.split('_');name='سعة مخزون '+input.products[Number(parts2[2])].name+' يوم '+dmy(dateAt(start,Number(parts2[3])));description='رصيد المنتج النهائي عند حد التخزين المسموح.';}
  else if(name.startsWith('setup_link_')){description='قيد ربط تشغيل الإنتاج بزمن الإعداد والمتغير الثنائي؛ قد يكون نشطًا حتى عندما لا يشير إلى نقص مورد.';}
  else description='الهامش العددي للقيد يساوي صفرًا تقريبًا؛ لا يعني ذلك وحده أنه سبب خسارة أو أن تخفيفه سيحسن الربح.';
  binding.push([name,description]);
 });
 if(root.FDISPlanPreparation&&root.FDISPlanPreparation.penaltyWarnings)warnings=warnings.concat(root.FDISPlanPreparation.penaltyWarnings(input));
 if(raw.Status==='Time Limit')warnings.unshift('انتهت مهلة الحل: الخطة الممكنة المعروضة ليست مثبتة المثالية.');
 var cards=[['حالة Solver',raw.Status],['الربح الحقيقي',fmt(f.actualProfit)],['الهدف الموزون',fmt(f.weightedValue)],['إجمالي الإنتاج',fmt(produced)],['إجمالي التسليم',fmt(delivered)],['العجز',fmt(shortage)],['التسليم المتأخر (وحدات)',fmt(late)],['التأخير (وحدة × يوم)',fmt(lateUnitDays)],['الإيراد',fmt(f.revenue)],['تكلفة الماكينات',fmt(f.machine)],['تكلفة الخامات',fmt(f.materials)],['تخزين المنتجات',fmt(f.finishedHolding)],['تخزين الخامات',fmt(f.materialHolding)],['غرامة التأخير',fmt(f.late)],['غرامة العجز',fmt(f.shortage)]];
 var heading='<header class="report-cover"><p class="report-eyebrow">DECISION INTELLIGENCE SYSTEM · تقرير تشغيلي</p><h1>تقرير خطة الإنتاج</h1><h2>'+esc(factoryName||'اسم المصنع غير مُسجَّل')+'</h2><div class="report-meta"><span>إنشاء التقرير: '+esc(new Date().toLocaleString('ar-EG'))+'</span><span>تاريخ الحساب: '+esc(data.createdAt?new Date(data.createdAt).toLocaleString('ar-EG'):'غير مسجل')+'</span><span>فترة التخطيط: '+esc(dmy(start))+' ← '+esc(end)+'</span><span>حالة HiGHS: '+esc(raw.Status)+'</span><span>الوضع: '+(cfg.integerQuantitiesEnabled?'MILP':'LP')+'</span><span>زمن الإعداد: '+(cfg.setupEnabled?'مفعّل':'غير مفعّل')+'</span></div><strong class="report-unapproved">خطة محسوبة — غير معتمدة للتنفيذ</strong></header>';
 var summary='<div class="report-metrics">'+cards.map(function(c){return '<div><small>'+esc(c[0])+'</small><strong>'+esc(c[1])+'</strong></div>';}).join('')+'</div>';
 var caution=warnings.length?'<ul>'+warnings.map(function(w){return '<li>'+esc(w)+'</li>';}).join('')+'</ul>':'<p>لا توجد تحذيرات من الأنواع المحددة ضمن بيانات هذا التشغيل.</p>';
 var charts=chartCopy(input,model,audit);
 var inputRows=[['المنتجات',input.products.length],['الماكينات',input.machines.length],['الخامات',input.materials.length],['الطلبات',input.orders.length],['التوريدات المستقبلية',(input.material_receipts||[]).length],['فترة التخطيط (أيام)',days],['وضع الهدف',cfg.objectiveMode||'profit'],['وزن غرامة العجز',cfg.shortagePenaltyWeight],['وزن غرامة التأخير',cfg.latePenaltyWeight],['اختيار كميات صحيحة',cfg.integerQuantitiesEnabled?'نعم':'لا'],['زمن الإعداد',cfg.setupEnabled?'نعم':'لا'],['سجل النموذج','4B.1'],['HiGHS.js','1.16.1']];
 var inputs=table(['المُدخل / الإعداد','القيمة'],inputRows)+'<h3>بطاقات المنتجات</h3>'+table(['الكود','المنتج','الوحدة','زمن الوحدة','سعة مخزون نهائي'],input.products.map(function(p){return [p.code,p.name,p.unit,fmt(p.productionTimeHours),p.finishedStorageCapacity==null||p.finishedStorageCapacity===''?'دون حد':fmt(p.finishedStorageCapacity)];}))+'<h3>الماكينات</h3>'+table(['الماكينة','ساعات يومية','التوافر','الكفاءة','تكلفة الساعة'],input.machines.map(function(m){return [m.name,fmt(m.availableHoursPerDay),fmt(m.availabilityFactor),fmt(m.efficiencyFactor),fmt(m.hourlyCost)];}));
 inputs+='<h3>الخامات وأرصدة البداية</h3>'+table(['الكود','الخامة','وحدة الخامة','رصيد البداية','سعر الوحدة','تكلفة التخزين/يوم'],input.materials.map(function(r){return [r.code,r.name,r.unit,fmt(r.availableQty),fmt(r.unitCost),fmt(r.storageCostPerUnitPerDay)];}));
 inputs+='<h3>التوريدات القادمة</h3>'+table(['الخامة','يوم الوصول','الكمية'],(input.material_receipts||[]).map(function(r){var mat=input.materials.find(function(z){return z.id===r.materialId;});return [mat?mat.name:r.materialId,dmy(r.arrivalDate),fmt(r.quantity)];}));
 inputs+='<h3>أرصدة المنتجات الافتتاحية</h3>'+table(['المنتج','الكمية'],(input.finished_goods_opening_stock||[]).map(function(r){var p=input.products.find(function(z){return z.id===r.productId;});return [p?p.name:r.productId,fmt(r.quantity)];}));
 inputs+='<h3>الطلبات الأصلية</h3>'+table(['الطلب','المنتج','الكمية','الاستحقاق','السعر','غرامة التأخير','غرامة العجز'],input.orders.map(function(o){var p=input.products.find(function(z){return z.id===o.productId;});return [o.orderNo,p?p.name:o.productId,fmt(o.quantity),dmy(o.dueDate),fmt(o.unitSalePrice==null?p&&p.salePrice:o.unitSalePrice),fmt(o.latePenalty==null?cfg.defaultLatePenaltyPerUnitPerDay:o.latePenalty),fmt(o.shortagePenalty==null?cfg.defaultShortagePenaltyPerUnit:o.shortagePenalty)];}));
 inputs+='<h3>مصادر زمن أو طاقة أزواج الإنتاج</h3>'+table(['المنتج','الماكينة','المصدر','زمن/طاقة الزوج','ساعات الإعداد'],(input.product_machine_options||[]).map(function(a){var p=input.products.find(function(x){return x.id===a.productId;}),m=input.machines.find(function(x){return x.id===a.machineId;});return [p?p.name:a.productId,m?m.name:a.machineId,a.sourceType||'زمن المنتج الافتراضي',a.sourceType==='pair_time'?fmt(a.productionTimeHours):a.sourceType==='pair_capacity'?fmt(a.capacityPerHour):'—',fmt(a.setupTimeHours||0)];}));
 var assumptions='<p><strong>الافتراضات والحدود:</strong> ماكينات بديلة؛ لا مراحل إنتاج متسلسلة ولا WIP؛ التخطيط يومي وليس جدولة بالدقائق؛ الإنتاج والتسليم في اليوم نفسه ممكن؛ التسليم قبل موعد الطلب غير مسموح؛ التوريد متاح بداية يوم وصوله؛ مخزون نهاية اليوم أساس تكلفة الاحتفاظ؛ التوافر والكفاءة محسوبان في زمن الوحدة؛ زمن الإعداد، إن فُعّل، مرة واحدة لكل زوج منتج/ماكينة/يوم. الأرقام لا تُقرَّب لتصبح صحيحة في LP؛ يتطلب ذلك MILP. Binding لا يثبت وحده أثرًا اقتصاديًا للقيد.</p>';
 var output=heading+section('١. ملخص الخطة والتكاليف',summary)+section('٢. التحذيرات',caution,'report-alert')+
 section('٣. خطة الإنتاج اليومية',table(['اليوم','الماكينة','المنتج','الكمية','ساعات إنتاج','إعداد','إجمالي الساعات','المتاح','الاستغلال'],prodRows),'report-wide')+
 section('٤. الطلبات والتسليم',table(['الطلب','المنتج','المطلوب','الموعد','التسليم حسب الأيام','المسلم','العجز','المتأخر'],orderRows),'report-wide')+
 section('٥. الخامات والمخزون',table(['اليوم','الخامة','أول اليوم','توريد','استهلاك','آخر اليوم','الوحدة'],matRows)+'<h3>مخزون المنتجات النهائية</h3>'+table(['اليوم','المنتج','آخر اليوم','الوحدة'],finishedRows),'report-wide')+
 section('٦. القيود الملزمة Binding',table(['القيد الملزم','التفسير'],binding)+'<p class="report-note">مجموع القيود الملزمة الموضحة: '+fmt(binding.length)+'؛ المساواة في قيود التوازن ليست دليلًا على وجود اختناق اقتصادي.</p>')+
 section('٧. الرسوم البيانية (SVG)',charts,'report-charts')+
 section('٨. المدخلات والافتراضات والإصدارات',inputs+assumptions,'report-inputs');
 byId('reportPrintable').innerHTML=output;byId('reportPrintable').hidden=false;prepared=true;byId('reportPrint').disabled=false;
 byId('reportStatus').hidden=true;
 return {production:produced,delivery:delivered,shortage:shortage,bindings:binding.length,warnings:warnings.length};
}
async function refresh(){var select=byId('reportSource'),selected=select.value;var rows=await root.FDISRunHistory.list();select.innerHTML='<option value="current">الخطة الحالية (آخر نتيجة ظهرت)</option>'+rows.map(function(r){return '<option value="'+esc(r.id)+'">'+esc(new Date(r.createdAt).toLocaleString('ar-EG'))+' | '+esc(r.solver.status)+' | '+esc(fmt(r.solution.financials.actualProfit))+'</option>';}).join('');if(Array.from(select.options).some(function(o){return o.value===selected;}))select.value=selected;return rows;}
async function generate(){var button=byId('reportGenerate');button.disabled=true;byId('reportStatus').hidden=false;byId('reportStatus').textContent='جارٍ تجهيز التقرير من النتائج المحقّقة…';try{
 var rows=await refresh(),source=byId('reportSource').value,data;
 if(source==='current'){data=current;if(!data)throw Error('لم تُحسب خطة في هذا التبويب بعد. شغّل HiGHS أو اختر خطة محفوظة.');}
 else{var record=rows.find(function(r){return r.id===source;});if(!record)throw Error('السجل المحفوظ غير موجود.');data=root.FDISRunHistory.restore(record);data.createdAt=record.createdAt;}
 var marker=await root.FDISStorage.get('app_meta','full_demo_marker').catch(function(){return null;});
 var factoryName=(data.input.config&&data.input.config.factoryName)||(source==='current'&&marker&&marker.enabled?(marker.kind==='MANAGER_CONFLICT'?'مصنع تعارض الإدارات التجريبي':'مصنع ملابس تجريبي كامل'):null);
 var details=render(data,factoryName);byId('reportStatus').textContent='التقرير جاهز للطباعة؛ مصدره حل تم التحقق من قيوده. الإنتاج '+fmt(details.production)+'، التسليم '+fmt(details.delivery)+'.';
 }catch(err){prepared=false;byId('reportPrint').disabled=true;byId('reportPrintable').hidden=true;byId('reportStatus').hidden=false;byId('reportStatus').textContent='تعذر إنشاء التقرير: '+err.message+' | التفاصيل الفنية: '+String(err.stack||err);}finally{button.disabled=false;}}
byId('reportGenerate').addEventListener('click',generate);
byId('reportRefresh').addEventListener('click',function(){refresh().then(function(){byId('reportStatus').textContent='تم تحديث قائمة الخطط المحفوظة.';}).catch(function(e){byId('reportStatus').textContent='تعذر تحديث القائمة: '+e.message;});});
byId('reportPrint').addEventListener('click',function(){if(prepared&&!byId('reportPrintable').hidden)root.print();});
root.FDISReportView={open:function(){refresh().catch(function(err){byId('reportStatus').textContent='تعذر قراءة النتائج المحفوظة: '+err.message;});},setCurrent:function(data){if(data&&data.audit&&data.audit.feasible){current=data;prepared=false;byId('reportPrint').disabled=true;}},generate:generate};
})(window);
