/* First-use guidance only. No database writes; optional tour flag in guarded localStorage. */
(function(root){'use strict';
  var $=function(id){return document.getElementById(id);};
  var key='fdis:first-use-tour:v1';
  var slides=[
    {title:'قرار واحد بدل عشرة تقديرات',text:'النظام يجمع طاقة الماكينات والخامات ومواعيد الطلبات في نموذج رياضي واحد، ويحسب أفضل خطة إنتاج ضمنها.'},
    {title:'ماذا ينفّذ لمصنعك؟',text:'خطة يومية لكل ماكينة ومنتج • جدول تسليم الطلبات مع العجز والتأخير • رصيد الخامات يومًا بيوم • القيود التي تحدّ الخطة • سيناريوهات «ماذا لو» • تقرير جاهز للطباعة.'},
    {title:'ما العائد منه؟',text:'اعرف مبكرًا أين سيحدث نقص أو تأخير • افهم أي قيد يحدّ الربح • جرّب قرارًا قبل تنفيذه • قارن الخيارات بالأرقام لا بالانطباع • وثّق قرارك بتقرير.',note:'النتائج تعتمد على دقة بياناتك'},
    {title:'جاهز؟',text:''}
  ];
  var hints={
    welcome:['نقطة البداية','راجع حالة بيانات المصنع وخطوات رحلتك.','ابدأ بالمنتجات إذا لم تسجّل بيانات بعد.','products','المنتجات'],
    dashboard:['نظرة عامة','تعرض ملخص بيئة العمل.','البيانات الدقيقة موجودة في صفحات السجلات.','products','إدخال البيانات'],
    factory:['تعريف المصنع','اقرأ تعريف المصنع ونطاق النظام.','الماكينات تمثل بدائل وليست مراحل متتابعة.','products','المنتجات'],
    products:['المنتجات','أدخل مواصفات المنتجات وتكاليفها وخاماتها.','طابق وحدة القياس مع الكميات الموجودة في الطلبات.','machines','الماكينات'],
    machines:['الماكينات','أدخل ساعات التشغيل والكفاءة والتكاليف والمنتجات المتوافقة.','راجع التوافر الفعلي قبل التخطيط.','materials','الخامات'],
    materials:['الخامات','سجّل الأرصدة والوحدات وتكاليف الخامات.','لا تجمع وحدات مختلفة في رصيد واحد.','orders','الطلبات'],
    orders:['الطلبات','سجّل كميات العملاء ومواعيد التسليم والغرامات.','حدد تاريخًا داخل أفق الخطة.','production','فحص الجاهزية'],
    material_receipts:['التوريدات المستقبلية','أدخل ما سيصل من الخامات وتواريخ وصوله.','استخدم تاريخ الوصول الحقيقي.','production','خطة الإنتاج'],
    finished_goods_opening_stock:['المخزون الافتتاحي','سجّل المنتجات النهائية المتاحة قبل بدء الخطة.','لا تخلط المخزون الافتتاحي مع الإنتاج المتوقع.','production','خطة الإنتاج'],
    product_machine_options:['المنتج والماكينة','حدد زمن أو طاقة الإنتاج وزمن الإعداد الاختياري.','زمن الإعداد يُستخدم فقط في MILP عند تفعيله.','production','خطة الإنتاج'],
    machine_capacity_overrides:['الساعات اليومية','خصص ساعات ماكينة في تاريخ محدد عند اختلاف الجدول.','لا تفترض أن ساعات كل يوم متساوية.','production','خطة الإنتاج'],
    production:['خطة الإنتاج','افحص الجاهزية، ثم شغّل HiGHS وراجع الحل.','الخطة محسوبة وغير معتمدة، وقد تظهر قيود Binding.','scenarios','السيناريوهات'],
    scenarios:['ماذا لو','عدّل مدخلًا مؤقتًا وأعد الحل لمقارنة نتيجتين.','السيناريو لا يغيّر بيانات المصنع الأصلية.','reports','التقارير'],
    reports:['التقارير','أنشئ تقريرًا من خطة حالية أو محفوظة.','اختر طباعة ثم Save as PDF لحفظ نسخة A4.','welcome','الرئيسية'],
    settings:['الإعدادات','هنا النسخ الاحتياطي والمصانع التجريبية.','تحميل التجربة يستبدل البيانات بعد التحذير والتأكيد.','welcome','الرئيسية'],
    performance:['الأداء','جرّب حل LP/MILP على بيانات اصطناعية.','MILP الكبير قد يحتاج وقتًا أطول.','production','خطة الإنتاج']
  };
  var pos=0,visible=false,restoreFocus=null;
  function flag(){try{return root.localStorage.getItem(key)==='seen';}catch(e){return false;}}
  function markSeen(){try{root.localStorage.setItem(key,'seen');return true;}catch(e){return false;}}
  function allowRepeat(){try{root.localStorage.removeItem(key);}catch(e){/* Storage may be blocked. */}}
  function draw(){var slide=slides[pos];$('tourTitle').textContent=slide.title;$('tourText').textContent=slide.text;$('tourText').hidden=!slide.text;
    $('tourNote').textContent=slide.note||'';$('tourNote').hidden=!slide.note;
    $('tourPosition').textContent=(pos+1)+' من '+slides.length;
    $('tourDots').innerHTML=slides.map(function(_,i){return '<span class="'+(i===pos?'current':'')+'"></span>';}).join('');
    $('tourPrevious').disabled=pos===0;
    if(root.FDISAlwaysIntro){$('tourNever').closest('label').hidden=true;$('tourStartInteractive').hidden=pos!==slides.length-1;$('tourTryDemo').hidden=true;$('tourBeginAuth').hidden=true;}
    $('tourNext').hidden=pos===slides.length-1;
    $('tourChoice').hidden=pos!==slides.length-1;
  }
  function open(){if(visible)return;stopGuided(false);pos=0;restoreFocus=document.activeElement;visible=true;$('tourNever').checked=true;$('firstTour').classList.add('open');$('firstTour').setAttribute('aria-hidden','false');draw();$('tourNext').focus();}
  function dismissIntro(){
    visible=false;
    $('firstTour').classList.remove('open');
    $('firstTour').setAttribute('aria-hidden','true');
    document.documentElement.classList.remove('intro-gated');
  }
  function close(){
    if(root.FDISAlwaysIntro){
      dismissIntro();
      if(root.FDISHosted&&root.FDISAccess&&root.FDISAccess.isLocked())root.FDISAccess.showAuthentication();
      return;
    }
    if($('tourNever').checked)markSeen();else allowRepeat();
    dismissIntro();
    if(restoreFocus&&restoreFocus.focus)restoreFocus.focus();
  }
  function startAfterIntro(){
    // Explicit intent must not depend on a stored seen flag or prior tour state.
    dismissIntro();
    if(root.FDISHosted&&root.FDISAccess&&root.FDISAccess.isLocked()){
      root.FDISAccess.requestGuidedAfterAuthentication();
      root.FDISAccess.showAuthentication();
      return;
    }
    try{restartGuided();}catch(e){fallback(e);}
  }
  $('tourNext').addEventListener('click',function(){if(pos<slides.length-1){pos++;draw();}});
  $('tourPrevious').addEventListener('click',function(){if(pos){pos--;draw();}});
  $('tourSkip').addEventListener('click',close);
  $('tourBeginAuth').addEventListener('click',close);
  $('tourClose').addEventListener('click',close);
  $('tourStartInteractive').addEventListener('click',startAfterIntro);
  $('tourTryDemo').addEventListener('click',function(){close();if(root.FDISApp)root.FDISApp.navigate('settings');});
  $('firstTour').addEventListener('click',function(ev){if(ev.target===$('firstTour'))close();});
  document.addEventListener('keydown',function(ev){if(!visible)return;if(ev.key==='Escape'){ev.preventDefault();close();}if(ev.key==='Tab'){
    var list=Array.from($('firstTour').querySelectorAll('button:not(:disabled),input:not(:disabled)')).filter(function(e){return e.offsetParent!==null;});if(!list.length)return;
    if(ev.shiftKey&&document.activeElement===list[0]){ev.preventDefault();list[list.length-1].focus();}
    else if(!ev.shiftKey&&document.activeElement===list[list.length-1]){ev.preventDefault();list[0].focus();}
  }});
  // The existing Help button opens this tour from app.js on every visit.
  var contexts=new Map();
  document.querySelectorAll('.view-panel').forEach(function(panel){var view=panel.id.replace(/^view-/,'');
    // Generic data-manager and placeholder share a view; contextualize on navigation.
    var info=hints[view]||hints.products;
    var details=document.createElement('details');details.className='context-help';details.setAttribute('data-help-view',view);
    details.innerHTML='<summary>ماذا تفعل هنا؟</summary><div class="context-body"><p class="context-purpose"></p><p class="context-input"></p><p class="context-tip"></p><button type="button" class="button button-secondary context-next"></button></div>';
    panel.insertBefore(details,panel.firstChild);contexts.set(panel.id,details);
    renderContext(details,info);
  });
  function renderContext(node,info){node.querySelector('.context-purpose').textContent='الغرض: '+info[0];node.querySelector('.context-input').textContent='ما تفعله: '+info[1];node.querySelector('.context-tip').textContent='نصيحة: '+info[2];
    var next=node.querySelector('.context-next');next.textContent='التالي: '+info[4];next.onclick=function(){if(root.FDISApp)root.FDISApp.navigate(info[3]);};}
  function contextFor(view){var panel=view==='welcome'?'view-welcome':view==='settings'?'view-settings':view==='dashboard'?'view-dashboard':view==='reports'?'view-reports':view==='production'?'view-production':view==='scenarios'?'view-scenarios':view==='performance'?'view-performance':(['products','machines','materials','orders','material_receipts','finished_goods_opening_stock','product_machine_options','machine_capacity_overrides'].includes(view)?'view-data-manager':'view-placeholder');
    if(contexts.has(panel))renderContext(contexts.get(panel),hints[view]||hints.products);
  }
  var stages=[['المنتجات','products'],['الماكينات','machines'],['الخامات','materials'],['الطلبات','orders'],['فحص الجاهزية','production'],['خطة محفوظة','production'],['تقرير','reports']];
  var gen=0;
  async function refreshJourney(){if(!root.FDISStorage||!root.FDISStorage.getAll)return;var version=++gen;
    try{var names=['products','machines','materials','orders','production_runs'];var all=await Promise.all(names.map(function(n){return root.FDISStorage.getAll(n);}));if(version!==gen)return;
      var done=all.slice(0,4).map(function(a){return a.length>0;});var baseline=done.every(Boolean);
      // No stored readiness marker is invented. Validate actual records on each visit.
      var valid=false;if(baseline&&root.FDISDataManager&&root.FDISDataManager.validate){try{var result=await root.FDISDataManager.validate();valid=!!(result.passed&&!result.errors.length);}catch(e){valid=false;}}
      done.push(valid);done.push(all[4].length>0);
      // A report is ephemeral; only mark it when one has actually been generated in this tab.
      var printed=$('reportPrintable');done.push(!!(printed&&!printed.hidden&&printed.innerHTML.trim()));
      if(version!==gen)return;var count=done.filter(Boolean).length;var next=done.findIndex(function(v){return !v;});
      $('journeyProgressFill').style.width=(100*count/7)+'%';$('journeyBar').setAttribute('aria-valuenow',String(count));
      $('journeyProgressText').textContent=count+' من 7 خطوات مكتملة'+(next===-1?' — اكتمل مسار التعريف.':' — التالي: '+stages[next][0]);
      var ol=$('journeySteps');ol.textContent='';stages.forEach(function(row,i){var li=document.createElement('li');li.className=done[i]?'done':i===next?'current':'';
        li.textContent=(done[i]?'✓ ':i===next?'◉ ':'○ ')+row[0];ol.appendChild(li);});
      $('journeyNextButton').textContent=next===-1?'مراجعة التقارير':'انتقل إلى: '+stages[next][0];
      $('journeyNextButton').onclick=function(){root.FDISApp.navigate(stages[next===-1?6:next][1]);};
    }catch(err){$('journeyProgressText').textContent='تعذّر حساب تقدم الرحلة من بياناتك المحلية: '+(err.message||'خطأ غير معروف');}
  }
  function showEmptyAction(view){
    var map={scenarios:['لا توجد خطة محفوظة للمقارنة؟','شغّل خطة إنتاج ثم احفظها لبدء سيناريو «ماذا لو».','production','فتح خطة الإنتاج'],reports:['ليس لديك تقرير بعد؟','شغّل خطة أو اختر خطة محفوظة، ثم أنشئ تقريرًا قابلًا للطباعة.','production','تشغيل خطة']};
    if(!map[view])return;
    var data=map[view], panel=$('view-'+view), id='quickEmpty-'+view, existing=$(id);
    if(!existing){existing=document.createElement('div');existing.id=id;existing.className='tour-empty';
      var heading=document.createElement('strong');heading.textContent=data[0];existing.appendChild(heading);
      var paragraph=document.createElement('p');paragraph.textContent=data[1];existing.appendChild(paragraph);
      var button=document.createElement('button');button.type='button';button.className='button button-secondary';button.textContent=data[3];button.addEventListener('click',function(){root.FDISApp.navigate(data[2]);});existing.appendChild(button);
      var headingNode=panel.querySelector('.page-heading');headingNode.insertAdjacentElement('afterend',existing);
    }
    if(view==='scenarios'){root.FDISStorage.getAll('production_runs').then(function(rows){existing.hidden=rows.length>0;}).catch(function(){existing.hidden=true;});}
    else{existing.hidden=!!($('reportPrintable')&&!$('reportPrintable').hidden);}
  }
  function emptyMessages(){// Existing record empty state already has a button; only improve no-result placeholders.
    var empty=$('recordEmpty');if(empty){var p=empty.querySelector('p');if(p)p.textContent='القائمة فارغة حاليًا. أضف أول سجل لإكمال بيانات المصنع، ويمكنك تعديله لاحقًا.';}
    [['planSavedRows','لا توجد خطط محفوظة بعد. شغّل خطة صالحة ثم اختر حفظها.','production','تشغيل الخطة'],['benchRows','لم تُشغّل اختبار أداء بعد. شغّل الاختبار لعرض نتائجه.','performance','اختبار الأداء']].forEach(function(row){var body=$(row[0]);if(!body)return;var first=body.querySelector('tr');if(first&&(/لا توجد|جاري التحميل/.test(first.textContent))){first.title=row[1];}});
  }
  root.addEventListener('fdis:navigate',function(e){contextFor(e.detail.view);if(e.detail.view==='welcome')refreshJourney();if(e.detail.view==='scenarios'||e.detail.view==='reports')showEmptyAction(e.detail.view);});
  // Nine-step, read-only interactive walkthrough. Never invokes any record action.
  var steps=[
    {view:'products',selector:'#addRecordButton',title:'المنتجات',text:'هنا تضيف المنتجات ومواصفاتها. لا تُدخل الجولة أي بيانات نيابة عنك.'},
    {view:'machines',selector:'#addRecordButton',title:'الماكينات',text:'أضف الماكينات وساعاتها وتكاليفها. راجع بيانات كل ماكينة قبل التخطيط.'},
    {view:'materials',selector:'#addRecordButton',title:'الخامات',text:'سجّل الخامات وأرصدتها ووحداتها. تأكد من اتساق وحدات القياس.'},
    {view:'orders',selector:'#addRecordButton',title:'الطلبات',text:'أضف طلبات العملاء ومواعيدها. راجع الكميات والغرامات.'},
    {view:'production',selector:'#planCheck',title:'فحص الجاهزية',text:'افحص البيانات المطلوبة قبل الحساب. يمكنك تصحيح النواقص يدويًا.'},
    {view:'production',selector:'#planRun',title:'تشغيل خطة الإنتاج',text:'اختر LP أو MILP ثم شغّل HiGHS بنفسك. الجولة لا تبدأ أي حساب.'},
    {view:'production',selector:'#planBindingTable',title:'قراءة النتائج وBinding',text:'راجع النتائج والقيود الملزمة بعد تشغيل حل صالح. قد لا تظهر النتائج قبل الحساب.'},
    {view:'scenarios',selector:'#scenarioRun',title:'السيناريوهات',text:'غيّر مدخلًا مؤقتًا وقارن نتيجتين. لا يُحفظ السيناريو تلقائيًا.'},
    {view:'reports',selector:'#reportGenerate',title:'التقارير',text:'أنشئ تقريرًا من خطة حالية أو محفوظة. احفظ PDF من طباعة المتصفح.'}
  ];
  var guided=false,stepIndex=0,geometryTimer=null,guidedReplay=false;
  var shade=$('guidedShade'),spot=$('guidedSpot'),card=$('guidedCard');
  function viewport(){return {width:root.innerWidth||document.documentElement.clientWidth,height:root.innerHeight||document.documentElement.clientHeight};}
  // Pure geometry: testable in Node; positions are viewport CSS pixels.
  function place(rect,vw,vh,cardWidth,cardHeight){
    var margin=12,pad=7,w=Math.max(0,vw),h=Math.max(0,vh);
    if(!rect||!Number.isFinite(rect.width)||!Number.isFinite(rect.height)||rect.width<=0||rect.height<=0||rect.bottom<=0||rect.top>=h||rect.right<=0||rect.left>=w)
      return {center:true,left:Math.max(margin,(w-cardWidth)/2),top:Math.max(margin,(h-cardHeight)/2)};
    var left=Math.max(pad,Math.min(w-pad,rect.left-pad)),right=Math.max(pad,Math.min(w-pad,rect.right+pad));
    var top=Math.max(pad,Math.min(h-pad,rect.top-pad)),bottom=Math.max(pad,Math.min(h-pad,rect.bottom+pad));
    if(right<=left||bottom<=top)return {center:true,left:Math.max(margin,(w-cardWidth)/2),top:Math.max(margin,(h-cardHeight)/2)};
    var below=bottom+margin,above=top-cardHeight-margin;
    var cardTop=below+cardHeight<=h-margin?below:above>=margin?above:Math.max(margin,(h-cardHeight)/2);
    var cardLeft=Math.max(margin,Math.min(w-cardWidth-margin,root.document.documentElement.dir==='rtl'?right-cardWidth:left));
    return {center:false,rect:{left:left,top:top,width:right-left,height:bottom-top},left:cardLeft,top:cardTop};
  }
  function layout(){if(!guided)return;var step=steps[stepIndex],target=document.querySelector(step.selector);
    // A shared record form can be in another view; only spotlight visible targets.
    var bounds=target&&target.getBoundingClientRect?target.getBoundingClientRect():null;
    var v=viewport(),cw=Math.min(345,Math.max(220,v.width-24)),ch=Math.min(card.offsetHeight||245,Math.max(120,v.height-24));
    var g=place(bounds,v.width,v.height,cw,ch);
    if(g.center){spot.hidden=true;shade.classList.add('no-target');card.classList.add('centered');}
    else{spot.hidden=false;shade.classList.remove('no-target');card.classList.remove('centered');spot.style.left=g.rect.left+'px';spot.style.top=g.rect.top+'px';spot.style.width=g.rect.width+'px';spot.style.height=g.rect.height+'px';}
    card.style.left=g.left+'px';card.style.top=g.top+'px';
  }
  function renderGuided(){if(!guided)return;var step=steps[stepIndex];
    $('guidedPosition').textContent=(stepIndex+1)+' من '+steps.length;
    $('guidedTitle').textContent=step.title;$('guidedText').textContent=step.text;
    $('guidedFill').style.width=((stepIndex+1)*100/steps.length)+'%';
    $('guidedPrevious').disabled=stepIndex===0;
    $('guidedNext').textContent=stepIndex===steps.length-1?'إنهاء الجولة':'التالي';
    try{if(root.FDISApp)root.FDISApp.navigate(step.view);}
    catch(err){fallback(err);return;}
    // Data-manager pages render asynchronously; locate the actual element after their update.
    if(geometryTimer)root.clearTimeout(geometryTimer);
    geometryTimer=root.setTimeout(function(){if(guided){try{layout();}catch(err){fallback(err);}}},90);
    try{layout();}catch(err){fallback(err);}
  }
  function startGuided(){if(guided)return;guidedReplay=false;guided=true;stepIndex=0;shade.hidden=false;shade.setAttribute('aria-hidden','false');renderGuided();}
  // An explicit restart is UI-only: preserve localStorage's seen flag and all factory data.
  function restartGuided(){
    if(visible)dismissIntro();
    if(guided)stopGuided(false);
    var done=$('guidedDone');done.hidden=true;done.setAttribute('aria-hidden','true');
    guidedReplay=true;guided=true;stepIndex=0;shade.hidden=false;shade.setAttribute('aria-hidden','false');
    try{renderGuided();}catch(err){fallback(err);}
  }
  function stopGuided(completed){if(geometryTimer)root.clearTimeout(geometryTimer);geometryTimer=null;guided=false;shade.hidden=true;shade.setAttribute('aria-hidden','true');spot.hidden=true;card.classList.remove('centered');
    if(completed){if(!guidedReplay)markSeen();showGuidedDone();}}
  function showGuidedDone(){var done=$('guidedDone');done.hidden=false;done.setAttribute('aria-hidden','false');$('guidedDoneNext').focus();}
  function fallback(error){stopGuided(false);try{if(root.FDISApp&&root.FDISApp.showToast)root.FDISApp.showToast('تعذّرت الجولة التفاعلية؛ يمكنك استخدام الجولة الترحيبية البسيطة.');open();}catch(ignore){/* No crash on fallback. */}}
  $('guidedNext').addEventListener('click',function(){if(stepIndex===steps.length-1){stopGuided(true);}else{stepIndex++;renderGuided();}});
  $('guidedPrevious').addEventListener('click',function(){if(stepIndex>0){stepIndex--;renderGuided();}});
  $('guidedFinish').addEventListener('click',function(){stopGuided(false);if(!guidedReplay)markSeen();});
  $('guidedDoneClose').addEventListener('click',function(){$('guidedDone').hidden=true;$('guidedDone').setAttribute('aria-hidden','true');});
  $('guidedDoneNext').addEventListener('click',function(){$('guidedDoneClose').click();if(root.FDISApp)root.FDISApp.navigate('production');});
  root.addEventListener('resize',function(){try{layout();}catch(err){fallback(err);}});root.addEventListener('scroll',function(){try{layout();}catch(err){fallback(err);}},true);
  document.addEventListener('keydown',function(ev){if(ev.key==='Escape'&&guided){ev.preventDefault();stopGuided(false);}});
  $('restartTourHome').addEventListener('click',restartGuided);
  root.FDISTourGeometry={place:place};
  root.FDISOnboarding={open:open,refreshJourney:refreshJourney,showContext:contextFor,startGuided:startGuided,restartGuided:restartGuided,startAfterIntro:startAfterIntro};
  emptyMessages();
  // First visit only if localStorage is readable. If blocked, show tour per page load but never touch DB.
  if(!root.FDISHosted&&(root.FDISAlwaysIntro||!flag()))root.setTimeout(function(){if(!guided&&!visible)open();},180);
  root.addEventListener('fdis:storage-ready',refreshJourney);
})(window);
