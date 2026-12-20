/* Node-only data/migration tests. IndexedDB is simulated; this is not a Brave browser test. */
const fs = require('fs');
const vm = require('vm');
const path = require('path');

const root = path.resolve(__dirname, '..');
const dbs = new Map();
function req() { return { result: undefined, error: null, onsuccess: null, onerror: null }; }
function later(fn) { setTimeout(fn, 0); }
function makeDB(name, version) {
  const db = {
    name, version, stores: new Map(), closed: false,
    objectStoreNames: { contains(n) { return db.stores.has(n); } },
    createObjectStore(n, opts) { db.stores.set(n, { keyPath: (opts && opts.keyPath) || 'id', rows: new Map() }); return {}; },
    close() { db.closed = true; },
    transaction(names, mode) {
      const list = Array.isArray(names) ? names : [names];
      const tx = { mode, error: null, oncomplete: null, onerror: null, onabort: null, objectStore(n) {
        if (!list.includes(n) || !db.stores.has(n)) throw new Error('Unknown object store ' + n);
        const store = db.stores.get(n);
        return {
          put(value) { const r = req(); const key = value[store.keyPath]; store.rows.set(key, structuredClone(value)); later(() => { r.result = key; if (r.onsuccess) r.onsuccess({ target:r }); }); return r; },
          get(key) { const r = req(); later(() => { r.result = store.rows.has(key) ? structuredClone(store.rows.get(key)) : undefined; if (r.onsuccess) r.onsuccess({ target:r }); }); return r; },
          getAll() { const r = req(); later(() => { r.result = Array.from(store.rows.values()).map(value => structuredClone(value)); if (r.onsuccess) r.onsuccess({ target:r }); }); return r; },
          delete(key) { const r = req(); store.rows.delete(key); later(() => { if (r.onsuccess) r.onsuccess({ target:r }); }); return r; },
          clear() { const r = req(); store.rows.clear(); later(() => { if (r.onsuccess) r.onsuccess({ target:r }); }); return r; }
        };
      }};
      later(() => { if (tx.oncomplete) tx.oncomplete({ target:tx }); });
      return tx;
    }
  };
  return db;
}
const indexedDB = {
  open(name, version) {
    const r = req();
    later(() => {
      let db = dbs.get(name);
      const oldVersion = db ? db.version : 0;
      if (!db) { db = makeDB(name, 0); dbs.set(name, db); }
      if (version && version < db.version) { r.error = new Error('VersionError'); if (r.onerror) r.onerror({ target:r }); return; }
      r.result = db;
      if (version && version > oldVersion) {
        db.version = version;
        if (r.onupgradeneeded) r.onupgradeneeded({ oldVersion, newVersion:version, target:r });
      }
      if (r.onsuccess) r.onsuccess({ target:r });
    });
    return r;
  },
  seed(name, version, records) {
    const db = makeDB(name, version);
    Object.keys(records).forEach(storeName => {
      db.createObjectStore(storeName, { keyPath: storeName === 'app_meta' || storeName === 'settings' ? 'key' : 'id' });
      const store = db.stores.get(storeName);
      (records[storeName] || []).forEach(row => store.rows.set(row[store.keyPath], structuredClone(row)));
    });
    dbs.set(name, db);
  },
  _get(name) { return dbs.get(name); }
};

const elements = new Map();
function fakeElement(id) {
  if (!elements.has(id)) elements.set(id, {
    id, value:'', textContent:'', innerHTML:'', hidden:false,
    classList:{ add(){}, remove(){}, toggle(){} },
    addEventListener(){}, setAttribute(){}, getAttribute(){ return ''; },
    querySelector(){ return null; }, querySelectorAll(){ return []; },
    appendChild(){}, remove(){}, click(){}, focus(){},
    selectedOptions:[], elements:{}, reportValidity(){ return true; }
  });
  return elements.get(id);
}
const document = { getElementById: fakeElement, querySelectorAll(){ return []; }, createElement(){ return fakeElement('created'); }, body:{ appendChild(){} } };
const context = { console, Date, Math, Promise, Array, Object, String, Number, Boolean, RegExp, Error, JSON, isNaN, setTimeout, clearTimeout, structuredClone, indexedDB, document, alert(){}, confirm(){ return true; }, addEventListener(){}, crypto: { randomUUID(){ return 'test-' + Math.random().toString(16).slice(2); } } };
context.window = context;
vm.createContext(context);
function load(file) { vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), context, { filename:file }); }
function assert(condition, message) { if (!condition) throw new Error('ASSERTION FAILED: ' + message); }
function checksum(payload) { return context.FDISDataTools.checksum(JSON.stringify(payload)); }

(async function main() {
  const seed = {
    app_meta:[{key:'application',name:'Factory Decision Intelligence',schemaVersion:3,phase:4}],
    settings:[{key:'planning_defaults',currencyCode:'EGP',integerQuantitiesEnabled:false}],
    products:[{id:'p1',code:'P1',name:'محفوظ',unit:'قطعة',productionTimeHours:0.4,compatibleMachineIds:[],materialRequirements:[]}],
    machines:[{id:'m1',code:'M1',name:'ماكينة',department:'إنتاج',availableHoursPerDay:8,availabilityFactor:0.91,efficiencyFactor:0.89}],
    materials:[{id:'r1',code:'R1',name:'خامة',unit:'كجم',availableQty:15}],
    orders:[{id:'o1',orderNo:'O1',customer:'عميل',productId:'p1',quantity:4,orderDate:'2026-01-01',dueDate:'2026-01-02',hardConstraint:true}],
    material_receipts:[{id:'receipt1',receiptNo:'RC1',materialId:'r1',quantity:4,arrivalDate:'2026-01-02'}],
    finished_goods_opening_stock:[{id:'fg1',productId:'p1',quantity:5}],
    product_machine_options:[],machine_capacity_overrides:[]
  };
  indexedDB.seed('factory_decision_intelligence',3,seed);
  load('assets/js/storage.js');
  await context.FDISStorage.initialize();
  assert(indexedDB._get('factory_decision_intelligence').version === 4, 'v3 migrated to v4');
  assert(indexedDB._get('factory_decision_intelligence').objectStoreNames.contains('production_runs'), 'run store created');
  for(const k of Object.keys(seed).filter(k=>k!=='app_meta')){
    const oldRows=seed[k],newRows=await context.FDISStorage.getAll(k);
    assert(oldRows.length===newRows.length,'existing records preserved for '+k);
    for (let i=0;i<oldRows.length;i++) for(const [field,value] of Object.entries(oldRows[i]))
      if (field!=='updatedAt') assert(JSON.stringify(newRows[i][field])===JSON.stringify(value),'field preserved '+k+'.'+field);
  }
  assert((await context.FDISStorage.getAll('production_runs')).length===0, 'history empty initially');
  await context.FDISStorage.replaceFactoryData({products:seed.products,machines:seed.machines,materials:seed.materials,orders:seed.orders});
  assert((await context.FDISStorage.getAll('production_runs')).length===0,'demo data update does not touch runs');
  console.log(JSON.stringify({status:'PASS',version:4,oldStores:Object.keys(seed).length,preserved:true}));
})().catch(e=>{console.error(e.stack);process.exitCode=1;});
