/* Hosted device-only gate. Does not provide cryptographic security of stored factory data. */
(function(root){'use strict';
  if(!root.FDISHosted){root.FDISAccess={isLocked:function(){return false;}};return;}
  var accountStorage;
  try { accountStorage=root.localStorage; } catch(e) { accountStorage={getItem:function(){throw new Error('تخزين الحسابات محظور في هذا المتصفح.');},setItem:function(){throw new Error('تخزين الحسابات محظور في هذا المتصفح.');}}; }
  var accountCore=root.FDISAccountCore.create(accountStorage,root.crypto);
  var active=null,visibleAuth=false,activated=false,sessionKey='fdis:active-user:v1';
  var guidedRequested=false, newlyRegistered=false, pendingGuidedActivation=false;
  var el=function(id){return document.getElementById(id);};
  var gate=el('authGate'),form=el('authForm');var signup=false;
  function selectMode(newAccount){signup=!!newAccount;el('authLoginTab').classList.toggle('selected',!signup);el('authSignupTab').classList.toggle('selected',signup);el('authLoginTab').setAttribute('aria-selected',String(!signup));el('authSignupTab').setAttribute('aria-selected',String(signup));el('authSubmit').textContent=signup?'إنشاء حساب':'تسجيل دخول';el('authError').textContent='';el('authPassword').autocomplete=signup?'new-password':'current-password';}
  function showAuthentication(){
    if(activated){document.documentElement.classList.remove('hosted-gated');return;}
    var id;try{id=root.sessionStorage.getItem(sessionKey);}catch(e){id=null;}
    if(id){try{var found=accountCore.byId(id);if(found){activate(found);return;}}catch(e){el('authError').textContent='تعذر قراءة الحسابات المحلية: '+e.message;}}
    visibleAuth=true;gate.hidden=false;if(!accountCore.available())el('authError').textContent='WebCrypto غير متاح في وضع التشغيل الحالي؛ لا يمكن التسجيل أو الدخول هنا. جرّب HTTPS على الموقع المنشور.';el('authUsername').focus();
  }
  function requestGuidedAfterAuthentication(){guidedRequested=true;}
  function runPendingGuided(){
    if(!pendingGuidedActivation)return;
    pendingGuidedActivation=false;
    try{if(root.FDISOnboarding)root.FDISOnboarding.restartGuided();}
    catch(error){if(root.FDISOnboarding)root.FDISOnboarding.open();}
  }
  // The app announces this after the selected account's V4 store is initialized.
  root.addEventListener('fdis:storage-ready',runPendingGuided);
  function activate(account){
    if(activated)return;
    root.FDISStorage.selectAccountDatabase(account.id);
    active=account;activated=true;visibleAuth=false;gate.hidden=true;
    document.documentElement.classList.remove('hosted-gated');
    document.documentElement.classList.add('hosted-authorized');
    el('logoutButton').hidden=false;
    var profile=document.querySelector('.profile-name');if(profile)profile.textContent=account.username;
    root.dispatchEvent(new Event('fdis:account-ready'));
    if(root.FDISApp)root.FDISApp.navigate('welcome');
    var marker='fdis:account-tour-started:v1:'+account.id;
    var shouldStart=guidedRequested;
    if(newlyRegistered){
      try{shouldStart=shouldStart||root.localStorage.getItem(marker)!=='yes';}
      catch(e){shouldStart=true;}
    }
    guidedRequested=false;newlyRegistered=false;
    if(shouldStart){
      pendingGuidedActivation=true;
      try{root.localStorage.setItem(marker,'yes');}catch(e){}
      // If storage initialization fails, the walkthrough can still explain the UI.
      root.setTimeout(runPendingGuided,450);
    }
  }
  function logout(){try{root.sessionStorage.removeItem(sessionKey);}catch(e){}root.location.reload();}
  function isLocked(){return !activated;}
  el('authLoginTab').addEventListener('click',function(){selectMode(false);});
  el('authSignupTab').addEventListener('click',function(){selectMode(true);});
  form.addEventListener('submit',async function(event){
    event.preventDefault();var username=el('authUsername').value,password=el('authPassword').value,submit=el('authSubmit');
    if(username.trim().length<4||password.length<4){el('authError').textContent='اسم المستخدم وكلمة السر: 4 أحرف على الأقل.';return;}
    submit.disabled=true;el('authError').textContent='جارٍ التحقق من الحساب على هذا الجهاز…';
    try{
      var account=signup?await accountCore.register(username,password):await accountCore.login(username,password);
      try{root.sessionStorage.setItem(sessionKey,account.id);}catch(e){throw new Error('sessionStorage غير متاح؛ لا يمكن إنشاء جلسة في هذا التبويب.');}
      newlyRegistered=signup;
      el('authPassword').value='';activate(account);
    }catch(error){el('authPassword').value='';el('authError').textContent=error.message||'تعذر إتمام العملية.';}
    finally{submit.disabled=false;}
  });
  el('logoutButton').addEventListener('click',logout);
  root.FDISAccess={isLocked:isLocked,showAuthentication:showAuthentication,requestGuidedAfterAuthentication:requestGuidedAfterAuthentication,logout:logout};
  // Intro is ALWAYS displayed first in hosted mode, even with a valid session.
  root.setTimeout(function(){try{root.FDISOnboarding.open();}catch(error){showAuthentication();}},0);
})(window);
