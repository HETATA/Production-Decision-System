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
  const oldStores = {
    app_meta:[{ key:'application', name:'Factory Decision Intelligence', schemaVersion:2 }],
    settings:[{ key:'legacy-setting', value:'preserve-me' }],
    products:[{ id:'old-p1', code:'OLD-P1', name:'منتج قديم', unit:'قطعة', productionTimeHours:1, compatibleMachineIds:[], materialRequirements:[] }],
    machines:[{ id:'old-m1', code:'OLD-M1', name:'ماكينة قديمة', department:'إنتاج', availableHoursPerDay:8, compatibleProductIds:[] }],
    materials:[{ id:'old-r1', code:'OLD-R1', name:'خامة قديمة', unit:'كجم', availableQty:25 }],
    orders:[{ id:'old-o1', orderNo:'OLD-O1', customer:'عميل قديم', productId:'old-p1', quantity:5, orderDate:'2026-01-01', dueDate:'2026-01-03' }]
  };
  indexedDB.seed('factory_decision_intelligence', 2, oldStores);
  load('assets/js/storage.js');
  await context.FDISStorage.initialize();
  const db = indexedDB._get('factory_decision_intelligence');
  assert(db.version === 3, 'DB upgraded from v2 to v3');
  assert(db.objectStoreNames.contains('material_receipts'), 'material_receipts created');
  assert(db.objectStoreNames.contains('finished_goods_opening_stock'), 'finished goods store created');
  assert(db.objectStoreNames.contains('product_machine_options'), 'pair options store created');
  assert(db.objectStoreNames.contains('machine_capacity_overrides'), 'daily capacity store created');
  const oldProduct = await context.FDISStorage.get('products','old-p1');
  const oldMachine = await context.FDISStorage.get('machines','old-m1');
  const oldOrder = await context.FDISStorage.get('orders','old-o1');
  assert(oldProduct && oldProduct.code === 'OLD-P1', 'old product preserved');
  assert(oldProduct.unitKind === 'discrete', 'legacy unit kind inferred');
  assert(oldMachine.availabilityFactor === 1 && oldMachine.efficiencyFactor === 1, 'legacy machine factors defaulted');
  assert(oldOrder.hardConstraint === false, 'legacy order migrated with soft mandatory mode');
  assert((await context.FDISStorage.get('settings','legacy-setting')).value === 'preserve-me', 'old settings preserved');
  assert((await context.FDISStorage.get('settings','planning_defaults')).integerQuantitiesEnabled === false, 'integer mode defaults off');

  load('assets/js/data-manager.js');
  load('assets/js/data-tools.js');
  const demo = context.FDISDataTools.createDemoData();
  await context.FDISStorage.replaceFactoryData(demo);
  let validation = await context.FDISDataManager.validate();
  assert(validation.errors.length === 0, 'demo dataset passes readiness without errors');
  const lowStockMaterial = { ...demo.materials[0], availableQty: 1 };
  await context.FDISStorage.put('materials', lowStockMaterial);
  validation = await context.FDISDataManager.validate();
  assert(validation.warnings.some(x => x.message.indexOf('الحد الأدنى') !== -1), 'minimum material stock is warning only');
  await context.FDISStorage.put('materials', demo.materials[0]);

  const tee = demo.products[0], sew = demo.machines[1], jersey = demo.materials[0];
  await context.FDISStorage.put('material_receipts', { id:'r-new', receiptNo:'RC-1', materialId:jersey.id, quantity:300, arrivalDate:'2026-12-22' });
  await context.FDISStorage.put('finished_goods_opening_stock', { id:'fg-new', productId:tee.id, quantity:25 });
  await context.FDISStorage.put('product_machine_options', { id:'pm-new', pairKey:tee.id+'::'+sew.id, productId:tee.id, machineId:sew.id, sourceType:'pair_capacity', capacityPerHour:40 });
  await context.FDISStorage.put('machine_capacity_overrides', { id:'mc-new', machineDateKey:sew.id+'::2026-12-22', machineId:sew.id, workDate:'2026-12-22', availableHours:6 });
  validation = await context.FDISDataManager.validate();
  assert(validation.errors.length === 0, 'new linked planning records pass validation');

  const names = context.FDISStorage.allStores;
  const sets = {};
  for (const name of names) sets[name] = await context.FDISStorage.getAll(name);
  const newBackup = context.FDISDataTools.buildBackup(sets);
  const newBackupCheck = context.FDISDataTools.validateBackup(newBackup);
  assert(newBackupCheck.valid, 'new v2 backup validates');
  assert(newBackupCheck.counts.material_receipts === 1, 'new backup includes future receipts');
  assert(newBackupCheck.counts.finished_goods_opening_stock === 1, 'new backup includes opening FG stock');
  assert(newBackupCheck.counts.product_machine_options === 1, 'new backup includes pair options');
  assert(newBackupCheck.counts.machine_capacity_overrides === 1, 'new backup includes daily capacity overrides');
  await context.FDISStorage.replaceAll(newBackupCheck.stores);
  await context.FDISStorage.initialize();
  assert((await context.FDISStorage.getAll('material_receipts')).length === 1, 'new v2 restore keeps future receipts');
  assert((await context.FDISStorage.getAll('finished_goods_opening_stock')).length === 1, 'new v2 restore keeps opening finished goods');

  const legacyPayload = {
    app:'Factory Decision Intelligence', formatVersion:1, databaseName:'factory_decision_intelligence', databaseVersion:2,
    exportedAt:new Date().toISOString(), stores:{
      app_meta:sets.app_meta, settings:sets.settings, products:sets.products, machines:sets.machines, materials:sets.materials, orders:sets.orders
    }
  };
  const legacyBackup = { format:'FDIS_BACKUP', payload:legacyPayload, integrity:{ algorithm:'FNV-1a-32', checksum:checksum(legacyPayload) } };
  const legacyCheck = context.FDISDataTools.validateBackup(legacyBackup);
  assert(legacyCheck.valid && legacyCheck.migratedLegacy, 'legacy v1 backup accepted and normalized');
  assert(Array.isArray(legacyCheck.stores.material_receipts) && legacyCheck.stores.material_receipts.length === 0, 'legacy backup gains empty new stores');
  assert(legacyCheck.stores.settings.some(x => x.key === 'planning_defaults'), 'legacy backup gains default planning settings');
  await context.FDISStorage.replaceAll(legacyCheck.stores);
  await context.FDISStorage.initialize();
  assert((await context.FDISStorage.getAll('products')).length === 4, 'legacy import restores all old product records');
  assert((await context.FDISStorage.getAll('material_receipts')).length === 0, 'legacy import initializes new receipt table empty');
  assert((await context.FDISStorage.getAll('finished_goods_opening_stock')).length === 0, 'legacy import initializes new FG table empty');

  const tampered = JSON.parse(JSON.stringify(newBackup));
  tampered.payload.stores.products[0].name += 'X';
  const tamperedCheck = context.FDISDataTools.validateBackup(tampered);
  assert(!tamperedCheck.valid && tamperedCheck.errors.some(x => x.indexOf('بصمة') !== -1), 'tampered backup rejected by checksum');

  const badReceipt = { id:'bad-r', receiptNo:'BAD', materialId:'missing-material', quantity:-3, arrivalDate:'not-a-date' };
  await context.FDISStorage.put('material_receipts', badReceipt);
  validation = await context.FDISDataManager.validate();
  assert(validation.errors.some(x => x.entity === 'توريد'), 'invalid receipt relationship and quantity detected');

  console.log(JSON.stringify({
    status:'PASS',
    tests:[
      'v2 IndexedDB schema upgraded to v3 without deleting old records',
      'legacy records normalized safely (unit kind, availability, efficiency, hard constraint default)',
      'new stores created',
      'planning defaults created with integer mode off',
      'demo dataset passes readiness without errors',
      'minimum material stock is warning only',
      'future receipt / finished goods / product-machine pair / daily capacity records validate',
      'new v2 JSON backup validates and contains all new stores',
      'new v2 restore keeps new planning records',
      'legacy v1 JSON backup accepted and normalized',
      'legacy v1 restore keeps old rows and initializes new stores empty',
      'tampered JSON backup rejected by checksum',
      'invalid future receipt rejected by readiness validation'
    ],
    counts:newBackupCheck.counts,
    legacyMigrated:legacyCheck.migratedLegacy,
    errors:validation.errors.length,
    warnings:validation.warnings.length
  }, null, 2));
})().catch(error => { console.error(error.stack || error); process.exitCode = 1; });
