/* Review fixes (Dec 2026): Arabic form validation, in-app confirm dialog,
   table scroll hints. Loaded last; every helper degrades gracefully. */
(function(root){
'use strict';
var doc=root.document;
function ready(fn){if(doc.readyState!=='loading')fn();else doc.addEventListener('DOMContentLoaded',fn);}

/* ---------- Arabic validation messages (browser defaults are English) ---------- */
var MESSAGES={
  valueMissing:'يرجى تعبئة هذا الحقل.',
  typeMismatch:'القيمة لا تطابق النوع المطلوب.',
  patternMismatch:'الصيغة المدخلة غير صحيحة.',
  tooLong:'النص أطول من الحد المسموح.',
  tooShort:'النص أقصر من الحد المطلوب.',
  rangeUnderflow:'القيمة أقل من الحد الأدنى المسموح.',
  rangeOverflow:'القيمة أعلى من الحد الأقصى المسموح.',
  stepMismatch:'القيمة لا تتوافق مع الخطوات المسموحة.',
  badInput:'أدخل قيمة رقمية صحيحة.'
};
function arabicMessage(input){
  var v=input.validity;if(!v)return '';
  for(var key in MESSAGES){if(v[key])return MESSAGES[key];}
  return '';
}
doc.addEventListener('invalid',function(event){
  var field=event.target;
  if(!field||typeof field.setCustomValidity!=='function')return;
  var text=arabicMessage(field);
  field.setCustomValidity(text||'القيمة المدخلة غير صالحة.');
},true);
function clearValidity(event){
  var field=event.target;
  if(field&&typeof field.setCustomValidity==='function')field.setCustomValidity('');
}
doc.addEventListener('input',clearValidity,true);
doc.addEventListener('change',clearValidity,true);
doc.addEventListener('submit',function(event){
  var form=event.target;
  if(!form||!form.querySelectorAll)return;
  form.querySelectorAll('input,select,textarea').forEach(clearValidity);
},true);

/* ---------- In-app confirmation dialog (replaces the browser confirm box) ---------- */
var activeDialog=null;
function confirmDialog(message,options){
  options=options||{};
  return new Promise(function(resolve){
    if(activeDialog)activeDialog.remove();
    var backdrop=doc.createElement('div');
    backdrop.className='confirm-backdrop';
    var box=doc.createElement('section');
    box.className='confirm-dialog';
    box.setAttribute('role','dialog');
    box.setAttribute('aria-modal','true');
    var text=doc.createElement('p');
    text.className='confirm-text';
    text.textContent=message;
    var actions=doc.createElement('div');
    actions.className='plan-actions';
    var cancel=doc.createElement('button');
    cancel.type='button';cancel.className='button button-secondary';
    cancel.textContent=options.cancelText||'إلغاء';
    var accept=doc.createElement('button');
    accept.type='button';accept.className='button '+(options.danger?'button-danger':'button-primary');
    accept.textContent=options.okText||'متابعة';
    function close(result){
      doc.removeEventListener('keydown',onKey);
      backdrop.remove();
      if(activeDialog===backdrop)activeDialog=null;
      resolve(result);
    }
    function onKey(event){if(event.key==='Escape')close(false);}
    cancel.addEventListener('click',function(){close(false);});
    accept.addEventListener('click',function(){close(true);});
    backdrop.addEventListener('click',function(event){if(event.target===backdrop)close(false);});
    doc.addEventListener('keydown',onKey);
    actions.appendChild(cancel);actions.appendChild(accept);
    box.appendChild(text);box.appendChild(actions);backdrop.appendChild(box);
    doc.body.appendChild(backdrop);
    activeDialog=backdrop;
    accept.focus();
  });
}
root.FDISConfirm=confirmDialog;
root.FDISAsk=function(message,options){
  if(typeof root.FDISConfirm==='function')return root.FDISConfirm(message,options);
  return Promise.resolve(root.confirm(message));
};

/* ---------- Horizontal table hint on narrow screens ---------- */
function refreshScrollHints(){
  var wraps=doc.querySelectorAll('.data-table-wrap,.plan-table-wrap');
  wraps.forEach(function(wrap){
    var scrollable=(wrap.scrollWidth-wrap.clientWidth)>8;
    wrap.classList.toggle('scrollable',scrollable);
    var hint=wrap.nextElementSibling;
    if(!hint||!hint.classList||!hint.classList.contains('scroll-hint')){
      hint=doc.createElement('p');
      hint.className='scroll-hint';
      hint.textContent='اسحب الجدول أفقيًا لعرض بقية الأعمدة ←';
      wrap.insertAdjacentElement('afterend',hint);
    }
    hint.classList.toggle('show',scrollable);
  });
}
root.FDISRefreshScrollHints=refreshScrollHints;
ready(function(){
  refreshScrollHints();
  root.addEventListener('resize',function(){clearTimeout(refreshScrollHints.t);refreshScrollHints.t=setTimeout(refreshScrollHints,150);});
  doc.addEventListener('click',function(){
    setTimeout(refreshScrollHints,320);
    setTimeout(function(){if(root.FDISVisualCharts&&root.FDISVisualCharts.redraw)root.FDISVisualCharts.redraw();},420);
  });
  doc.addEventListener('fdis:view-changed',function(){setTimeout(refreshScrollHints,120);});
});
})(window);
