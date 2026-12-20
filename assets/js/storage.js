/* IndexedDB persistence layer — Phase 4 data foundation. Plain JavaScript; compatible with file://. */
(function (global) {
  "use strict";

  var DB_NAME = "factory_decision_intelligence";
  var DB_VERSION = 4;
  var selectedAccountDb = !global.FDISHosted;
  var dbPromise = null;
  var RECORD_STORES = [
    "products", "machines", "materials", "orders",
    "material_receipts", "finished_goods_opening_stock",
    "product_machine_options", "machine_capacity_overrides", "production_runs"
  ];
  var ALL_STORES = ["app_meta", "settings"].concat(RECORD_STORES);
  var FACTORY_STORES=RECORD_STORES.filter(function (name) {return name!=="production_runs";});

  function selectAccountDatabase(accountId) {
    if (!global.FDISHosted) return;
    if (!/^[a-f0-9]{32}$/.test(String(accountId))) throw new Error("معرّف حساب غير صالح.");
    if (dbPromise) dbPromise.then(function(db){db.close();}).catch(function(){});
    dbPromise = null;
    DB_NAME = "factory_decision_intelligence_user_" + accountId;
    selectedAccountDb = true;
  }
  function openDatabase() {
    if (!selectedAccountDb) return Promise.reject(new Error("يجب تسجيل الدخول قبل قراءة بيانات المصنع."));
    if (!global.indexedDB) return Promise.reject(new Error("التخزين المحلي IndexedDB غير متاح في هذا المتصفح."));
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(function (resolve, reject) {
      var request;
      try { request = global.indexedDB.open(DB_NAME, DB_VERSION); }
      catch (error) { dbPromise = null; reject(error); return; }
      request.onupgradeneeded = function (event) {
        var db = request.result;
        /* Additive v2/v3 -> v4 migration. Never clear or rewrite existing object stores in upgrade. */
        if (!db.objectStoreNames.contains("app_meta")) db.createObjectStore("app_meta", { keyPath: "key" });
        if (!db.objectStoreNames.contains("settings")) db.createObjectStore("settings", { keyPath: "key" });
        RECORD_STORES.forEach(function (name) {
          if (!db.objectStoreNames.contains(name)) db.createObjectStore(name, { keyPath: "id" });
        });
      };
      request.onsuccess = function () {
        var db = request.result;
        db.onversionchange = function () { db.close(); dbPromise = null; };
        resolve(db);
      };
      request.onerror = function () { dbPromise = null; reject(request.error || new Error("تعذر فتح قاعدة البيانات المحلية.")); };
      request.onblocked = function () { dbPromise = null; reject(new Error("قاعدة البيانات مشغولة في نافذة أخرى. أغلق النسخ الأخرى من التطبيق ثم أعد المحاولة.")); };
    });
    return dbPromise;
  }

  function ensureStore(storeName) {
    if (ALL_STORES.indexOf(storeName) === -1) return Promise.reject(new Error("اسم مخزن البيانات غير معروف."));
    return openDatabase();
  }
  function put(storeName, value) {
    return ensureStore(storeName).then(function (db) { return new Promise(function (resolve, reject) {
      var tx = db.transaction(storeName, "readwrite"); tx.objectStore(storeName).put(value);
      tx.oncomplete = function () { resolve(true); };
      tx.onerror = function () { reject(tx.error || new Error("تعذّر حفظ البيانات.")); };
      tx.onabort = function () { reject(tx.error || new Error("تم إلغاء عملية الحفظ.")); };
    }); });
  }
  function get(storeName, key) {
    return ensureStore(storeName).then(function (db) { return new Promise(function (resolve, reject) {
      var tx = db.transaction(storeName, "readonly"); var req = tx.objectStore(storeName).get(key);
      req.onsuccess = function () { resolve(req.result || null); };
      req.onerror = function () { reject(req.error || new Error("تعذرت قراءة البيانات.")); };
    }); });
  }
  function getAll(storeName) {
    if (ALL_STORES.indexOf(storeName) === -1) return Promise.reject(new Error("اسم مخزن البيانات غير معروف."));
    return ensureStore(storeName).then(function (db) { return new Promise(function (resolve, reject) {
      var tx = db.transaction(storeName, "readonly"); var req = tx.objectStore(storeName).getAll();
      req.onsuccess = function () { resolve(req.result || []); };
      req.onerror = function () { reject(req.error || new Error("تعذرت قراءة السجلات.")); };
    }); });
  }
  function deleteRecord(storeName, id) {
    if (RECORD_STORES.indexOf(storeName) === -1) return Promise.reject(new Error("اسم مخزن السجلات غير معروف."));
    return ensureStore(storeName).then(function (db) { return new Promise(function (resolve, reject) {
      var tx = db.transaction(storeName, "readwrite"); tx.objectStore(storeName).delete(id);
      tx.oncomplete = function () { resolve(true); };
      tx.onerror = function () { reject(tx.error || new Error("تعذر حذف السجل.")); };
      tx.onabort = function () { reject(tx.error || new Error("تم إلغاء الحذف.")); };
    }); });
  }
  /* Atomic replacement: every clear/put is inside ONE transaction. Synchronous
     exceptions explicitly abort; asynchronous IndexedDB errors abort by default.
     The promise resolves only after tx.oncomplete, never after merely queueing. */
  function replaceStores(dataByStore, storeNames) {
    storeNames = storeNames || RECORD_STORES;
    return openDatabase().then(function (db) { return new Promise(function (resolve, reject) {
      var tx = null, settled = false;
      function fail(error) {
        if (settled) return;
        settled = true;
        var original = error && error.message ? error.message : String(error || "خطأ غير معروف");
        reject(new Error("تعذر استبدال البيانات بأمان، وتم إلغاء المعاملة: " + original));
      }
      try {
        if (!Array.isArray(storeNames) || !storeNames.length || storeNames.some(function(n) { return ALL_STORES.indexOf(n) < 0; })) {
          throw new Error("قائمة مخازن الاستبدال غير صالحة.");
        }
        tx = db.transaction(storeNames, "readwrite");
        tx.oncomplete = function () { if (!settled) { settled = true; resolve(true); } };
        tx.onerror = function () { fail(tx.error || new Error("فشلت إحدى عمليات الكتابة.")); };
        tx.onabort = function () { fail(tx.error || new Error("تم إلغاء معاملة استبدال البيانات.")); };
        storeNames.forEach(function (name) {
          var rows = dataByStore[name] || [];
          if (!Array.isArray(rows)) throw new Error("سجلات المخزن " + name + " ليست قائمة.");
          var store = tx.objectStore(name);
          store.clear();
          rows.forEach(function (record) { store.put(record); });
        });
      } catch (error) {
        if (tx) {
          try { tx.abort(); } catch (abortError) { /* Already aborted/inactive. */ }
        }
        fail(error);
      }
    }); });
  }
  /* Atomic save and retention in ONE readwrite transaction. Old factory data is untouched. */
  function saveProductionRun(record, maximum) {
    maximum = maximum || 20;
    if (!record || typeof record.id !== "string" || !record.id) return Promise.reject(new Error("معرّف سجل التشغيل غير صالح."));
    return openDatabase().then(function (db) { return new Promise(function (resolve, reject) {
      var tx=db.transaction("production_runs","readwrite"), store=tx.objectStore("production_runs"), req=store.getAll();
      req.onsuccess=function () {
        var all=req.result||[];
        if (all.some(function (r) {return r.id===record.id;})) {tx.abort();return;}
        all.push(record);
        all.sort(function (a,b) {return String(a.createdAt||'').localeCompare(String(b.createdAt||'')) || String(a.id).localeCompare(String(b.id));});
        all.slice(0,Math.max(0,all.length-maximum)).forEach(function (old) {store.delete(old.id);});
        store.put(record);
      };
      tx.oncomplete=function () {resolve(true);};
      tx.onerror=function () {reject(tx.error||new Error("تعذر حفظ نتيجة التشغيل."));};
      tx.onabort=function () {reject(tx.error||new Error("تم إلغاء حفظ نتيجة التشغيل (قد يكون المعرّف مكررًا)."));};
    }); });
  }
  function replaceFactoryData(dataByStore) { return replaceStores(dataByStore, FACTORY_STORES); }
  function clearProductionRuns() { return replaceStores({production_runs:[]}, ["production_runs"]); }
  function replaceAll(dataByStore) { return replaceStores(dataByStore, ALL_STORES); }
  function clearAll() { var empty = {}; ALL_STORES.forEach(function (name) { empty[name] = []; }); return replaceStores(empty, ALL_STORES); }

  function inferUnitKind(unit) {
    return /قطعة|حبة|وحدة|piece|pcs|unit/i.test(String(unit || "")) ? "discrete" : "continuous";
  }
  function migrateExistingRecords() {
    return Promise.all([getAll("products"), getAll("machines"), getAll("orders")]).then(function (sets) {
      var jobs = [];
      sets[0].forEach(function (product) {
        var changed = false;
        if (!Object.prototype.hasOwnProperty.call(product, "unitKind")) { product.unitKind = inferUnitKind(product.unit); changed = true; }
        if (changed) jobs.push(put("products", product));
      });
      sets[1].forEach(function (machine) {
        var changed = false;
        if (!Object.prototype.hasOwnProperty.call(machine, "availabilityFactor")) { machine.availabilityFactor = 1; changed = true; }
        if (!Object.prototype.hasOwnProperty.call(machine, "efficiencyFactor")) { machine.efficiencyFactor = 1; changed = true; }
        if (changed) jobs.push(put("machines", machine));
      });
      sets[2].forEach(function (order) {
        var changed = false;
        if (!Object.prototype.hasOwnProperty.call(order, "hardConstraint")) { order.hardConstraint = false; changed = true; }
        if (!Object.prototype.hasOwnProperty.call(order, "unitSalePrice")) { order.unitSalePrice = null; changed = true; }
        if (!Object.prototype.hasOwnProperty.call(order, "shortagePenalty")) { order.shortagePenalty = null; changed = true; }
        if (!Object.prototype.hasOwnProperty.call(order, "maxDelayDays")) { order.maxDelayDays = null; changed = true; }
        if (changed) jobs.push(put("orders", order));
      });
      return Promise.all(jobs);
    });
  }
  function initialize() {
    return openDatabase().then(function () { return migrateExistingRecords(); }).then(function () {
      var now = new Date().toISOString();
      return put("app_meta", { key: "application", name: "Factory Decision Intelligence", schemaVersion: DB_VERSION, lastOpenedAt: now, phase: 5 });
    }).then(function () {
      return get("settings", "planning_defaults").then(function (existing) {
        if (existing) return existing;
        return put("settings", {
          key: "planning_defaults", currencyCode: "EGP", objectiveMode: "profit",
          latePenaltyWeight: 1, shortagePenaltyWeight: 1,
          integerQuantitiesEnabled: false,
          defaultLatePenaltyPerUnitPerDay: null,
          defaultShortagePenaltyPerUnit: null,
          planningHorizonDays: null,
          createdAt: new Date().toISOString()
        });
      });
    });
  }

  global.FDISStorage = {
    open: openDatabase, put: put, get: get, getAll: getAll, deleteRecord: deleteRecord,
    replaceFactoryData: replaceFactoryData, replaceAll: replaceAll, clearAll: clearAll, saveProductionRun:saveProductionRun, clearProductionRuns:clearProductionRuns,
    // Stable logical name in JSON backups maintains compatibility across accounts. Physical IDB name is account-scoped.
    initialize: initialize, selectAccountDatabase:selectAccountDatabase, databaseName: DB_NAME, databaseVersion: DB_VERSION,
    recordStores: RECORD_STORES.slice(), allStores: ALL_STORES.slice()
  };
})(window);
