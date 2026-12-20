/* PBKDF2 and two-account V4 database separation. Minimal fake IndexedDB, not a real browser. */
'use strict';
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const {webcrypto}=require('node:crypto');
const root=path.resolve(__dirname,'..');
const cache=new Map();
const local={getItem:k=>cache.has(k)?cache.get(k):null,setItem:(k,v)=>cache.set(k,String(v)),removeItem:k=>cache.delete(k)};
const context={window:null,console,crypto:webcrypto,TextEncoder,Uint8Array,btoa,atob,Promise,setTimeout,clearTimeout,Date,JSON,Array,Object,Map,Number,String,Error,Math,structuredClone};
context.window=context;context.FDISHosted=true;context.localStorage=local;
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(root,'assets/js/account-core.js'),'utf8'),context);
const account=context.FDISAccountCore.create(local,webcrypto);
function request(){return {result:undefined,error:null,onsuccess:null,onerror:null};}
const databases=new Map();
const indexedDB={open(name,version){const r=request();setTimeout(()=>{
  let db=databases.get(name),old=db?db.version:0;
  if(!db){db=makeDatabase(name);databases.set(name,db);}if(version<old){r.error=Error('VersionError');r.onerror?.({target:r});return;}
  r.result=db;if(version>old){db.version=version;r.onupgradeneeded?.({oldVersion:old,newVersion:version,target:r});}
  r.onsuccess?.({target:r});
},0);return r;}};
function makeDatabase(name){const stores=new Map();return {name,version:0,stores,objectStoreNames:{contains:x=>stores.has(x)},createObjectStore(n,opts){stores.set(n,{keyPath:opts.keyPath,rows:new Map()});return {};},close(){},transaction(names,mode){
    const tx={oncomplete:null,onabort:null,onerror:null,error:null};let pending=0,finished=false;
    function schedule(operation){const req=request();pending++;setTimeout(()=>{try{req.result=operation();req.onsuccess?.({target:req});}catch(e){req.error=e;req.onerror?.({target:req});tx.error=e;tx.onerror?.({target:tx});}finally{pending--;complete();}},0);return req;}
    function complete(){if(finished||pending)return;setTimeout(()=>{if(!pending&&!finished){finished=true;tx.oncomplete?.({target:tx});}},0);}
    tx.objectStore=n=>{if(!stores.has(n))throw Error('missing '+n);const s=stores.get(n);
      return {put(v){return schedule(()=>{s.rows.set(v[s.keyPath],structuredClone(v));return v[s.keyPath];});},get(k){return schedule(()=>structuredClone(s.rows.get(k)));},getAll(){return schedule(()=>[...s.rows.values()].map(v=>structuredClone(v)));},clear(){return schedule(()=>s.rows.clear());},delete(k){return schedule(()=>s.rows.delete(k));}};
    };
    return tx;
  }};}
context.indexedDB=indexedDB;
vm.runInContext(fs.readFileSync(path.join(root,'assets/js/storage.js'),'utf8'),context);
(async()=>{
  assert(account.available());
  const cryptoBlocked=context.FDISAccountCore.create(local,null);
  assert.equal(cryptoBlocked.available(),false);
  await assert.rejects(cryptoBlocked.register('newuser','password'),/WebCrypto/);
  const a=await account.register('EngineerOne','aPassword!');
  const b=await account.register('EngineerTwo','differentPass');
  assert.notEqual(a.id,b.id);
  assert.equal(a.id.length,32);assert.equal(b.id.length,32);
  assert.equal((await account.login('eNgInEeRoNe','aPassword!')).id,a.id);
  await assert.rejects(account.login('engineerone','wrongPW'),/غير صحيحة/);
  await assert.rejects(account.register('ENGINEERONE','anotherPass'),/مسجل/);
  await assert.rejects(account.register('abc','password'),/4 أحرف/);
  assert.equal(account.byId(a.id).username,'EngineerOne');
  const raw=local.getItem('fdis:device-accounts:v1');
  assert(!raw.includes('aPassword!')&&!raw.includes('differentPass'));
  const records=JSON.parse(raw);assert(records.every(v=>v.iterations>=100000&&v.salt&&v.verifier&&v.algorithm==='PBKDF2-SHA256'));
  assert.notEqual(records[0].salt,records[1].salt);
  const storage=context.FDISStorage;
  await assert.rejects(storage.getAll('products'),/تسجيل الدخول/);
  storage.selectAccountDatabase(a.id);await storage.initialize();
  await storage.put('products',{id:'P-TEST',name:'أول مستخدم',unit:'قطعة'});
  storage.selectAccountDatabase(b.id);await storage.initialize();
  assert.equal((await storage.getAll('products')).length,0,'second account cannot see first account product');
  await storage.put('products',{id:'P-TEST-2',name:'ثاني مستخدم',unit:'قطعة'});
  storage.selectAccountDatabase(a.id);
  assert.equal((await storage.getAll('products')).length,1);
  assert.equal((await storage.getAll('products'))[0].name,'أول مستخدم');
  assert.equal(databases.get('factory_decision_intelligence_user_'+a.id).version,4);
  assert.equal(databases.get('factory_decision_intelligence_user_'+b.id).version,4);
  assert.equal(databases.has('factory_decision_intelligence'),false,'legacy original database untouched');
  assert.equal(storage.databaseVersion,4);
  console.log(JSON.stringify({status:'PASS',accounts:2,hash:'PBKDF2-SHA256',iterations:records[0].iterations,uniqueCaseInsensitive:true,passwordPlaintextStored:false,databaseIsolation:true,schemaVersion:4,legacyUntouched:true}));
})().catch(e=>{console.error(e.stack);process.exitCode=1});
