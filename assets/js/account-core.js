/* Local account identifiers and PBKDF2 verifier only. This is NOT server authentication. */
(function(root){'use strict';
  var KEY='fdis:device-accounts:v1', ITERATIONS=150000;
  function bytesToBase64(bytes){var binary='';for(var i=0;i<bytes.length;i++)binary+=String.fromCharCode(bytes[i]);return btoa(binary);}
  function base64ToBytes(value){var binary=atob(value),out=new Uint8Array(binary.length);for(var i=0;i<binary.length;i++)out[i]=binary.charCodeAt(i);return out;}
  function normalize(name){return String(name||'').trim().normalize('NFKC').toLocaleLowerCase('und');}
  function create(storage,cryptoAPI){
    function available(){return !!(cryptoAPI&&cryptoAPI.subtle&&cryptoAPI.getRandomValues&&typeof TextEncoder!=='undefined');}
    function read(){var json=storage.getItem(KEY);if(!json)return [];var a=JSON.parse(json);if(!Array.isArray(a))throw new Error('سجل الحسابات غير قابل للقراءة.');return a;}
    function write(a){storage.setItem(KEY,JSON.stringify(a));}
    async function hash(password,salt,iterations){
      if(!available())throw new Error('WebCrypto غير متاح في هذا المتصفح؛ التسجيل والدخول غير متاحين. افتح الموقع عبر HTTPS.');
      var material=await cryptoAPI.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveBits']);
      var bits=await cryptoAPI.subtle.deriveBits({name:'PBKDF2',salt:salt,iterations:iterations,hash:'SHA-256'},material,256);
      return new Uint8Array(bits);
    }
    function isValid(username,password){return typeof username==='string'&&username.trim().length>=4&&typeof password==='string'&&password.length>=4;}
    async function register(username,password){
      if(!isValid(username,password))throw new Error('اسم المستخدم وكلمة السر يجب ألا يقل كل منهما عن 4 أحرف.');
      if(!available())throw new Error('WebCrypto غير متاح؛ لا يمكن إنشاء الحساب.');
      var canonical=normalize(username),a=read();if(a.some(function(u){return u.normalized===canonical;}))throw new Error('اسم المستخدم مسجل بالفعل على هذا المتصفح.');
      var salt=new Uint8Array(16),uid=new Uint8Array(16);cryptoAPI.getRandomValues(salt);cryptoAPI.getRandomValues(uid);
      var derived=await hash(password,salt,ITERATIONS);var id=Array.from(uid,function(x){return x.toString(16).padStart(2,'0');}).join('');
      // Recheck after async PBKDF2, so concurrent registrations in this tab do not silently overwrite.
      a=read();if(a.some(function(u){return u.normalized===canonical;}))throw new Error('اسم المستخدم مسجل بالفعل.');
      a.push({id:id,username:username.trim(),normalized:canonical,salt:bytesToBase64(salt),verifier:bytesToBase64(derived),iterations:ITERATIONS,algorithm:'PBKDF2-SHA256'});
      write(a);return {id:id,username:username.trim()};
    }
    async function login(username,password){
      if(!isValid(username,password))throw new Error('ادخل اسم مستخدم وكلمة سر من 4 أحرف على الأقل.');
      if(!available())throw new Error('WebCrypto غير متاح، يتعذر التحقق من كلمة السر.');
      var user=read().find(function(u){return u.normalized===normalize(username);});
      if(!user)throw new Error('اسم المستخدم أو كلمة السر غير صحيحة.');
      var given=await hash(password,base64ToBytes(user.salt),user.iterations),expected=base64ToBytes(user.verifier),difference=given.length^expected.length;
      for(var i=0;i<given.length;i++)difference|=given[i]^(expected[i]||0);
      if(difference!==0)throw new Error('اسم المستخدم أو كلمة السر غير صحيحة.');
      return {id:user.id,username:user.username};
    }
    function byId(id){var user=read().find(function(u){return u.id===id;});return user?{id:user.id,username:user.username}:null;}
    return {register:register,login:login,byId:byId,available:available};
  }
  root.FDISAccountCore={create:create,iterations:ITERATIONS};
})(typeof window!=='undefined'?window:globalThis);
