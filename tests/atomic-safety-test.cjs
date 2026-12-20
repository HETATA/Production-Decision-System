/* Transaction-aware Node mock: writes are staged and committed only on success;
   abort discards staged writes. This is not a real browser IndexedDB test. */
const fs=require('fs'),vm=require('vm'),path=require('path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const copy=v=>structuredClone(v);
const later=fn=>setTimeout(fn,0);
const current={version:3,stores:new Map()};
for(const name of ['app_meta','settings','products','machines','materials','orders','material_receipts','finished_goods_opening_stock','product_machine_options','machine_capacity_overrides']) current.stores.set(name,{keyPath:['app_meta','settings'].includes(name)?'key':'id',rows:new Map()});
function seed(name,rows){const s=current.stores.get(name);for(const r of rows)s.rows.set(r[s.keyPath],copy(r));}
seed('products',[{id:'p',unit:'قطعة',unitKind:'continuous',code:'P',name:'original',updatedAt:'2020-01-01',extra:{keep:true}},{id:'p2',unit:'قطعة',code:'P2',name:'missing kind'}]);
seed('machines',[{id:'m',code:'M',availabilityFactor:.75,efficiencyFactor:.88,updatedAt:'2020-01-01'},{id:'m2',code:'M2'}]);
seed('orders',[{id:'o',orderNo:'O',shortagePenalty:0,hardConstraint:true,maxDelayDays:0,unitSalePrice:null,updatedAt:'2020-01-01'},{id:'o2',orderNo:'O2'}]);
const original=Object.fromEntries(['products','machines','orders'].map(n=>[n,copy(Array.from(current.stores.get(n).rows.values()))]));
let abortCount=0,recordPutCount=0;
const db={
  objectStoreNames:{contains:n=>current.stores.has(n)},
  createObjectStore(name,{keyPath}){current.stores.set(name,{keyPath,rows:new Map()});},
  close(){},
  transaction(names,mode){
    names=Array.isArray(names)?names:[names];let active=true,done=false,pending=0;
    const staging=new Map(names.map(n=>[n,new Map(Array.from(current.stores.get(n).rows,([k,v])=>[k,copy(v)]))]));
    const tx={error:null,oncomplete:null,onerror:null,onabort:null,abort(){if(!active)throw Error('TransactionInactiveError');active=false;abortCount++;later(()=>tx.onabort&&tx.onabort({target:tx}));},objectStore(name){
      if(!active||!names.includes(name))throw Error('TransactionInactiveError');
      const store=current.stores.get(name),rows=staging.get(name);
      function cmd(action){if(!active)throw Error('TransactionInactiveError');const r={onsuccess:null,onerror:null,result:undefined,error:null};pending++;try{r.result=action();}catch(e){pending--;throw e;}later(()=>{if(active&&r.onsuccess)r.onsuccess({target:r});pending--;});return r;}
      return {put(row){if(!row||row[store.keyPath]===undefined)throw Error('DataError: missing key');return cmd(()=>{rows.set(row[store.keyPath],copy(row));if(['products','machines','orders'].includes(name))recordPutCount++;return row[store.keyPath];});},
        clear(){return cmd(()=>rows.clear());},delete(key){return cmd(()=>rows.delete(key));},
        get(key){return cmd(()=>copy(rows.get(key)));},getAll(){return cmd(()=>Array.from(rows.values()).map(copy));}};
    }};
    const tick=()=>{if(!active||done)return;if(pending){later(tick);return;}done=true;active=false;for(const name of names)current.stores.get(name).rows=staging.get(name);if(tx.oncomplete)tx.oncomplete({target:tx});};
    later(tick);return tx;
  }
};
const indexedDB={open(name,version){const req={result:db,error:null,onupgradeneeded:null,onsuccess:null,onerror:null,onblocked:null};later(()=>{if(version>current.version){const oldVersion=current.version;current.version=version;req.onupgradeneeded&&req.onupgradeneeded({oldVersion,newVersion:version});}req.onsuccess&&req.onsuccess({target:req});});return req;}};
const ctx={window:null,indexedDB,console,Date,Promise,setTimeout,clearTimeout,structuredClone};ctx.window=ctx;vm.createContext(ctx);vm.runInContext(fs.readFileSync(path.join(root,'assets/js/storage.js'),'utf8'),ctx);
(async()=>{
  await ctx.FDISStorage.initialize();
  assert.equal(current.version,4); assert(current.stores.has('production_runs'));
  for(const n of Object.keys(original))for(const row of original[n]){
    const actual=(await ctx.FDISStorage.getAll(n)).find(x=>x.id===row.id);
    for(const k of Object.keys(row)) assert.deepEqual(actual[k],row[k],`existing ${n}.${k}`);
  }
  assert.equal((await ctx.FDISStorage.getAll('products')).find(x=>x.id==='p2').unitKind,'discrete');
  assert.equal((await ctx.FDISStorage.getAll('machines')).find(x=>x.id==='m2').availabilityFactor,1);
  assert.equal((await ctx.FDISStorage.getAll('orders')).find(x=>x.id==='o2').hardConstraint,false);
  const writesAfterFirst=recordPutCount;
  const afterOnce=await Promise.all(['products','machines','orders'].map(n=>ctx.FDISStorage.getAll(n)));
  await ctx.FDISStorage.initialize();
  const afterTwice=await Promise.all(['products','machines','orders'].map(n=>ctx.FDISStorage.getAll(n)));
  assert.deepEqual(afterTwice,afterOnce,'migration idempotent');
  assert.equal(recordPutCount,writesAfterFirst,'no redundant writes to migrated records');
  const before=copy(await ctx.FDISStorage.getAll('products'));
  let failed=false;
  try{await ctx.FDISStorage.replaceFactoryData({products:[{id:'replacement',name:'should-rollback'}, {id:null,name:'invalid key?'} ,{}],machines:[],materials:[],orders:[]});}
  catch(e){failed=true;assert.match(e.message,/تعذر استبدال البيانات بأمان/);}
  assert(failed,'mid-transaction sync error must reject');assert(abortCount>0,'explicit abort must be called');
  assert.deepEqual(await ctx.FDISStorage.getAll('products'),before,'all former data restored after abort');
  for(const n of ['machines','orders']) assert.equal((await ctx.FDISStorage.getAll(n)).length,2,'other stores unaffected');
  const success=await ctx.FDISStorage.replaceFactoryData({products:[{id:'new',name:'new'}],machines:[],materials:[],orders:[]});assert(success);
  assert.equal((await ctx.FDISStorage.getAll('products'))[0].id,'new');
  console.log(JSON.stringify({status:'PASS',version:current.version,abortCount,tests:['V3->V4','preserved fields','idempotent migration','mid-replacement exception','atomic rollback','successful replacement']}));
})().catch(e=>{console.error(e.stack);process.exitCode=1;});
