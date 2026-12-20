/* Phase 3 additions: demo data, clear all, and JSON backup/restore. No Solver calls. */
(function (global) {
  "use strict";

  var storage = global.FDISStorage;
  var manager = global.FDISDataManager;
  var STORE_NAMES = ["app_meta", "settings", "products", "machines", "materials", "orders", "material_receipts", "finished_goods_opening_stock", "product_machine_options", "machine_capacity_overrides", "production_runs"];
  var LEGACY_STORE_NAMES = ["app_meta", "settings", "products", "machines", "materials", "orders"];
  var FACTORY_STORES = ["products", "machines", "materials", "orders", "material_receipts", "finished_goods_opening_stock", "product_machine_options", "machine_capacity_overrides"];
  var BACKUP_FORMAT = "FDIS_BACKUP";
  var BACKUP_VERSION = 3;

  function el(id) { return document.getElementById(id); }
  function notify(message) {
    if (global.FDISApp && global.FDISApp.showToast) global.FDISApp.showToast(message);
    else global.alert(message);
  }
  function pad(value) { return String(value).padStart(2, "0"); }
  function localDate(date) {
    return date.getFullYear() + "-" + pad(date.getMonth() + 1) + "-" + pad(date.getDate());
  }
  function dateAfter(days) {
    var d = new Date();
    d.setDate(d.getDate() + days);
    return localDate(d);
  }
  function stamp() { return new Date().toISOString(); }
  function makeRecord(id, fields) {
    var now = stamp();
    var result = { id: id, createdAt: now, updatedAt: now };
    Object.keys(fields).forEach(function (key) { result[key] = fields[key]; });
    return result;
  }

  function createDemoData() {
    var machineIds = {
      cut: "demo-machine-cut-01",
      sew: "demo-machine-sew-01",
      overlock: "demo-machine-overlock-01",
      cover: "demo-machine-cover-01",
      button: "demo-machine-button-01"
    };
    var materialIds = {
      jersey: "demo-material-jersey",
      pique: "demo-material-pique",
      denim: "demo-material-denim",
      fleece: "demo-material-fleece",
      thread: "demo-material-thread",
      rib: "demo-material-rib",
      buttons: "demo-material-buttons",
      zipper: "demo-material-zipper"
    };
    var productIds = {
      tee: "demo-product-tshirt",
      polo: "demo-product-polo",
      trousers: "demo-product-trousers",
      hoodie: "demo-product-hoodie"
    };

    var materials = [
      makeRecord(materialIds.jersey, { code: "MAT-JERSEY", name: "قماش جيرسيه قطني", unit: "متر", availableQty: 1800, unitCost: 42, supplier: "مورد الأقمشة المتحدة", minStock: 250 }),
      makeRecord(materialIds.pique, { code: "MAT-PIQUE", name: "قماش بيكيه قطني", unit: "متر", availableQty: 950, unitCost: 49, supplier: "مورد الأقمشة المتحدة", minStock: 180 }),
      makeRecord(materialIds.denim, { code: "MAT-DENIM", name: "قماش دنيم", unit: "متر", availableQty: 1100, unitCost: 68, supplier: "شركة النسيج الحديثة", minStock: 200 }),
      makeRecord(materialIds.fleece, { code: "MAT-FLEECE", name: "قماش ميلتون مبطن", unit: "متر", availableQty: 720, unitCost: 61, supplier: "شركة النسيج الحديثة", minStock: 150 }),
      makeRecord(materialIds.thread, { code: "MAT-THREAD", name: "خيط خياطة بوليستر", unit: "بكرة", availableQty: 2400, unitCost: 18, supplier: "مستلزمات الخياطة", minStock: 300 }),
      makeRecord(materialIds.rib, { code: "MAT-RIB", name: "ريب للأساور والياقات", unit: "متر", availableQty: 560, unitCost: 37, supplier: "مورد الأقمشة المتحدة", minStock: 100 }),
      makeRecord(materialIds.buttons, { code: "MAT-BUTTON", name: "أزرار بلاستيك", unit: "قطعة", availableQty: 12000, unitCost: 0.8, supplier: "مستلزمات الخياطة", minStock: 1500 }),
      makeRecord(materialIds.zipper, { code: "MAT-ZIPPER", name: "سوستة ملابس", unit: "قطعة", availableQty: 2200, unitCost: 4.5, supplier: "مستلزمات الخياطة", minStock: 300 })
    ];

    var products = [
      makeRecord(productIds.tee, {
        code: "APP-001", name: "تيشيرت قطني أساسي", description: "تيشيرت يومي برقبة دائرية.", unit: "قطعة", unitKind: "discrete", salePrice: 185, productionCost: 92, productionTimeHours: 0.35, scrapRate: 2,
        compatibleMachineIds: [machineIds.cut, machineIds.sew, machineIds.overlock, machineIds.cover],
        materialRequirements: [
          { materialId: materialIds.jersey, qtyPerUnit: 1.35 },
          { materialId: materialIds.thread, qtyPerUnit: 0.035 },
          { materialId: materialIds.rib, qtyPerUnit: 0.12 }
        ]
      }),
      makeRecord(productIds.polo, {
        code: "APP-002", name: "قميص بولو", description: "قميص بولو بياقة وأزرار.", unit: "قطعة", unitKind: "discrete", salePrice: 265, productionCost: 138, productionTimeHours: 0.48, scrapRate: 2.5,
        compatibleMachineIds: [machineIds.cut, machineIds.sew, machineIds.overlock, machineIds.cover, machineIds.button],
        materialRequirements: [
          { materialId: materialIds.pique, qtyPerUnit: 1.65 },
          { materialId: materialIds.thread, qtyPerUnit: 0.045 },
          { materialId: materialIds.buttons, qtyPerUnit: 3 },
          { materialId: materialIds.rib, qtyPerUnit: 0.18 }
        ]
      }),
      makeRecord(productIds.trousers, {
        code: "APP-003", name: "بنطلون دنيم", description: "بنطلون دنيم بسوستة وزر أمامي.", unit: "قطعة", unitKind: "discrete", salePrice: 420, productionCost: 238, productionTimeHours: 0.62, scrapRate: 3,
        compatibleMachineIds: [machineIds.cut, machineIds.sew, machineIds.overlock, machineIds.button],
        materialRequirements: [
          { materialId: materialIds.denim, qtyPerUnit: 1.9 },
          { materialId: materialIds.thread, qtyPerUnit: 0.06 },
          { materialId: materialIds.zipper, qtyPerUnit: 1 },
          { materialId: materialIds.buttons, qtyPerUnit: 1 }
        ]
      }),
      makeRecord(productIds.hoodie, {
        code: "APP-004", name: "سويت شيرت بغطاء رأس", description: "هودي شتوي من قماش ميلتون.", unit: "قطعة", unitKind: "discrete", salePrice: 520, productionCost: 295, productionTimeHours: 0.72, scrapRate: 3.5,
        compatibleMachineIds: [machineIds.cut, machineIds.sew, machineIds.overlock, machineIds.cover],
        materialRequirements: [
          { materialId: materialIds.fleece, qtyPerUnit: 2.15 },
          { materialId: materialIds.thread, qtyPerUnit: 0.075 },
          { materialId: materialIds.rib, qtyPerUnit: 0.42 },
          { materialId: materialIds.zipper, qtyPerUnit: 1 }
        ]
      })
    ];

    var machines = [
      makeRecord(machineIds.cut, { code: "MAC-CUT-01", name: "ترابيزة قص وتجهيز", department: "القص", type: "قص أقمشة", capacity: 95, capacityUnit: "قطعة/ساعة", availableHoursPerDay: 8, availabilityFactor: 0.92, efficiencyFactor: 0.9, electricityKwhPerHour: 2.2, hourlyCost: 85, compatibleProductIds: [productIds.tee, productIds.polo, productIds.trousers, productIds.hoodie], maintenanceNotes: "تنظيف سطح القص ومراجعة السكين يوميًا." }),
      makeRecord(machineIds.sew, { code: "MAC-SEW-01", name: "ماكينة خياطة مستقيمة", department: "الخياطة", type: "Lockstitch", capacity: 48, capacityUnit: "قطعة/ساعة", availableHoursPerDay: 8, availabilityFactor: 0.9, efficiencyFactor: 0.88, electricityKwhPerHour: 0.55, hourlyCost: 72, compatibleProductIds: [productIds.tee, productIds.polo, productIds.trousers, productIds.hoodie], maintenanceNotes: "مراجعة الإبرة وشد الخيط." }),
      makeRecord(machineIds.overlock, { code: "MAC-OVL-01", name: "ماكينة أوفرلوك", department: "الخياطة", type: "Overlock", capacity: 42, capacityUnit: "قطعة/ساعة", availableHoursPerDay: 8, availabilityFactor: 0.9, efficiencyFactor: 0.86, electricityKwhPerHour: 0.7, hourlyCost: 76, compatibleProductIds: [productIds.tee, productIds.polo, productIds.trousers, productIds.hoodie], maintenanceNotes: "تنظيف بيت السكاكين ومراجعة شد الخيوط." }),
      makeRecord(machineIds.cover, { code: "MAC-COV-01", name: "ماكينة كوفرستيتش", department: "الخياطة", type: "Coverstitch", capacity: 34, capacityUnit: "قطعة/ساعة", availableHoursPerDay: 8, availabilityFactor: 0.88, efficiencyFactor: 0.85, electricityKwhPerHour: 0.65, hourlyCost: 79, compatibleProductIds: [productIds.tee, productIds.polo, productIds.hoodie], maintenanceNotes: "مراجعة ضبط الغرز قبل الوردية." }),
      makeRecord(machineIds.button, { code: "MAC-BTN-01", name: "ماكينة تركيب أزرار", department: "الإكسسوارات", type: "Button Attaching", capacity: 58, capacityUnit: "قطعة/ساعة", availableHoursPerDay: 8, availabilityFactor: 0.93, efficiencyFactor: 0.9, electricityKwhPerHour: 0.4, hourlyCost: 68, compatibleProductIds: [productIds.polo, productIds.trousers], maintenanceNotes: "مراجعة قالب الزر ووسائل الأمان." })
    ];

    var orders = [
      makeRecord("demo-order-001", { orderNo: "ORD-2026-001", customer: "متاجر النخبة", productId: productIds.tee, quantity: 420, orderDate: dateAfter(0), dueDate: dateAfter(10), priority: "high", mandatory: true, latePenalty: 2.5 }),
      makeRecord("demo-order-002", { orderNo: "ORD-2026-002", customer: "شركة الزي الموحد", productId: productIds.polo, quantity: 260, orderDate: dateAfter(0), dueDate: dateAfter(14), priority: "urgent", mandatory: true, latePenalty: 4 }),
      makeRecord("demo-order-003", { orderNo: "ORD-2026-003", customer: "موزع الدلتا", productId: productIds.trousers, quantity: 180, orderDate: dateAfter(1), dueDate: dateAfter(18), priority: "normal", mandatory: false, latePenalty: 1.5 }),
      makeRecord("demo-order-004", { orderNo: "ORD-2026-004", customer: "متاجر الشتاء", productId: productIds.hoodie, quantity: 140, orderDate: dateAfter(1), dueDate: dateAfter(21), priority: "high", mandatory: true, latePenalty: 3 }),
      makeRecord("demo-order-005", { orderNo: "ORD-2026-005", customer: "مؤسسة التوريد", productId: productIds.tee, quantity: 300, orderDate: dateAfter(2), dueDate: dateAfter(24), priority: "low", mandatory: false, latePenalty: 1 })
    ];

    return { products: products, machines: machines, materials: materials, orders: orders };
  }

  function refreshAfterChange() {
    if (manager && typeof manager.refresh === "function") return manager.refresh();
    return Promise.resolve();
  }

  function loadDemoData() {
    var ask=(global.FDISAsk||function(message){return Promise.resolve(global.confirm(message));});
    return ask("سيتم استبدال قوائم المنتجات والماكينات والخامات والطلبات الحالية ببيانات مصنع ملابس تجريبية. لن تتغير إعدادات التطبيق. هل تريد المتابعة؟", { okText: "تحميل البيانات" }).then(function (confirmed) {
    if (!confirmed) return false;
    var demo = createDemoData();
    storage.replaceFactoryData(demo)
      .then(function () { return storage.put("app_meta", {key:"full_demo_marker",enabled:false}); })
      .then(refreshAfterChange)
      .then(refreshFullDemoBadge)
      .then(function () { return manager.validate(); })
      .then(function (result) {
        if (manager && manager.showValidation) manager.showValidation();
        if (result.passed) notify("تم تحميل بيانات مصنع الملابس التجريبية واجتازت فحص الجاهزية دون أخطاء." + (result.warnings.length ? " عدد التحذيرات: " + result.warnings.length : ""));
        else notify("تم تحميل البيانات، لكن فحص الجاهزية اكتشف " + result.errors.length + " خطأ. راجع لوحة الفحص.");
      })
      .catch(function (error) { notify("تعذر تحميل البيانات التجريبية: " + (error && error.message ? error.message : "خطأ غير معروف")); });
    });
  }

  // The same explicit backup + checkbox gate used by JSON import. No data is
  // touched until the user confirms that the downloaded backup is safely kept.
  function fullDemoStatus(message) {
    var target = el("fullDemoStatus");
    if (target) target.textContent = message;
    notify(message);
  }
  function refreshFullDemoBadge() {
    return storage.get("app_meta", "full_demo_marker").then(function (marker) {
      var visible = !!(marker && marker.enabled);
      ["fullDemoBadge", "planDemoBadge", "globalDemoBadge"].forEach(function (id) { var tag = el(id); if (tag) tag.hidden = !visible; });
      return marker;
    });
  }
  function loadFullDemoData(kind) {
    var conflict = kind === "conflict";
    if (!(conflict ? global.FDISConflictDemoFactory : global.FDISFullDemoFactory)) { fullDemoStatus("ملف بيانات المصنع التجريبي غير موجود. لم تتغير البيانات."); return Promise.resolve(false); }
    var ask=(global.FDISAsk||function(message){return Promise.resolve(global.confirm(message));});
    return ask("تنبيه: سيتم استبدال جميع بيانات المصنع، وإعدادات التخطيط، والخطط المحفوظة حاليًا بمصنع تجريبي اصطناعي. سيبدأ تنزيل نسخة احتياطية، ثم يلزم تأكيد صريح منك. هل تواصل؟", { danger: true, okText: "تحميل المصنع التجريبي" }).then(function (confirmed) {
    if (!confirmed) {
      fullDemoStatus("أُلغيت العملية قبل أي تعديل على بياناتك."); return false;
    }
    var button = el(conflict ? "loadConflictDemoButton" : "loadFullDemoButton");
    if (button) button.disabled = true;
    fullDemoStatus("جارٍ تجهيز نسخة JSON احتياطية للبيانات الحالية. لم يتم الاستبدال بعد.");
    var replacementCommitted = false;
    return offerSafetyBackup().then(function (safety) {
      return explicitBackupAcknowledgement(safety).then(function (confirmed) {
        if (!confirmed) { fullDemoStatus("أُلغيت العملية؛ لم تتغير بيانات المصنع أو الخطط المحفوظة."); return false; }
        var demo = conflict ? global.FDISConflictDemoFactory.create() : global.FDISFullDemoFactory.create();
        var stores = {};
        STORE_NAMES.forEach(function (name) { stores[name] = []; });
        FACTORY_STORES.forEach(function (name) { stores[name] = demo[name] || []; });
        stores.app_meta = [
          { key: "application", name: "Factory Decision Intelligence", schemaVersion: storage.databaseVersion, phase: 5 },
          { key: "full_demo_marker", enabled: true, demo: true, label: "تجريبي", startDate: demo.meta.startDate, days: demo.meta.days, notice: demo.meta.description }
        ];
        stores.settings = [Object.assign({ currencyCode: "EGP", objectiveMode: "profit", integerQuantitiesEnabled: false,
          defaultLatePenaltyPerUnitPerDay: null, defaultShortagePenaltyPerUnit: null }, demo.planningSettings)];
        // Atomic replacement of all stores, including clearing stale saved runs.
        // No solution is inserted: production_runs remains EMPTY.
        return storage.replaceAll(stores).then(function () { replacementCommitted = true; return storage.initialize(); }).then(refreshAfterChange).then(refreshFullDemoBadge).then(function () {
          var dateInput = el("planStartDate"), daysInput = el("planDays"), integerInput = el("planInteger");
          if (dateInput) dateInput.value = demo.meta.startDate;
          if (daysInput) daysInput.value = String(demo.meta.days);
          if (integerInput) integerInput.value = "false";
          return refreshFullDemoBadge().then(function () { return manager.validate(); });
        }).then(function (checked) {
          if (manager && manager.showValidation) manager.showValidation();
          fullDemoStatus("تم تحميل "+demo.meta.name+": "+demo.products.length+" منتجات، "+demo.machines.length+" ماكينات، "+demo.materials.length+" خامات، "+demo.orders.length+" طلبات. أخطاء الفحص: " + checked.errors.length + ". الخطة غير محسوبة؛ شغّل HiGHS من صفحة الإنتاج.");
          return true;
        });
      });
    }).catch(function(error) {
      fullDemoStatus((replacementCommitted ? "تم استبدال البيانات، لكن تعذر إكمال التهيئة أو الفحص: " : "تعذر تحميل المصنع قبل اعتماد الاستبدال: ") + (error && error.message ? error.message : String(error)));
      return false;
    }).finally(function () { if (button) button.disabled = false; });
    });
  }

  function clearAllData() {
    var ask=(global.FDISAsk||function(message){return Promise.resolve(global.confirm(message));});
    return ask("تأكيد نهائي: سيتم حذف جميع المنتجات والماكينات والخامات والطلبات وإعدادات التطبيق المحفوظة محليًا من هذا المتصفح. لا يمكن التراجع عن هذه العملية. هل تريد المسح؟", { danger: true, okText: "مسح كل البيانات" }).then(function (confirmed) {
    if (!confirmed) return false;
    return storage.clearAll()
      .then(function () { return storage.initialize(); })
      .then(refreshAfterChange)
      .then(refreshFullDemoBadge)
      .then(function () {
        if (manager && manager.showValidation) manager.showValidation();
        notify("تم مسح كل البيانات المحلية. أُعيد إنشاء بيانات تعريف التطبيق فقط.");
      })
      .catch(function (error) { notify("تعذر مسح البيانات: " + (error && error.message ? error.message : "خطأ غير معروف")); });
    });
  }

  function fnv1a32(text) {
    var hash = 0x811c9dc5;
    for (var i = 0; i < text.length; i++) {
      hash ^= text.charCodeAt(i);
      hash = Math.imul(hash, 0x01000193);
    }
    return (hash >>> 0).toString(16).padStart(8, "0");
  }

  function buildBackup(stores) {
    var payload = {
      app: "Factory Decision Intelligence",
      formatVersion: BACKUP_VERSION,
      databaseName: storage.databaseName,
      databaseVersion: storage.databaseVersion,
      exportedAt: stamp(),
      stores: {}
    };
    STORE_NAMES.forEach(function (name) { payload.stores[name] = stores[name] || []; });
    return {
      format: BACKUP_FORMAT,
      payload: payload,
      integrity: { algorithm: "FNV-1a-32", checksum: fnv1a32(JSON.stringify(payload)) }
    };
  }

  function exportBackup() {
    Promise.all(STORE_NAMES.map(function (name) { return storage.getAll(name); }))
      .then(function (sets) {
        var stores = {};
        STORE_NAMES.forEach(function (name, index) { stores[name] = sets[index]; });
        var backup = buildBackup(stores);
        var text = JSON.stringify(backup, null, 2);
        var bytes = new TextEncoder().encode(text).byteLength;
        var showSize = (bytes / 1024).toFixed(1) + " KiB (" + bytes.toLocaleString() + " bytes)";
        var sizeBox=el("backupSizeEstimate");if(sizeBox)sizeBox.textContent="حجم التصدير الحالي: "+showSize;
        var ask=(global.FDISAsk||function(message){return Promise.resolve(global.confirm(message));});
        return ask("حجم ملف النسخة الاحتياطية: " + showSize + "\nعدد النتائج المحفوظة: " + (stores.production_runs||[]).length + " / 20\nهل تريد تنزيل النسخة؟", { okText: "تنزيل النسخة" }).then(function (confirmed) {
        if (!confirmed) return;
        var blob = new Blob([text], { type: "application/json;charset=utf-8" });
        var url = URL.createObjectURL(blob);
        var link = document.createElement("a");
        var date = localDate(new Date());
        link.href = url;
        link.download = "FDIS_Backup_" + date + ".json";
        document.body.appendChild(link);
        link.click();
        link.remove();
        global.setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
        notify("تم تجهيز نسخة JSON سليمة للتنزيل.");
        });
      })
      .catch(function (error) { notify("تعذر تصدير النسخة الاحتياطية: " + (error && error.message ? error.message : "خطأ غير معروف")); });
  }

  function inferUnitKind(unit) {
    return /قطعة|حبة|وحدة|piece|pcs|unit/i.test(String(unit || "")) ? "discrete" : "continuous";
  }

  function normalizeLegacyPayload(payload) {
    var stores = {};
    Object.keys(payload.stores || {}).forEach(function (key) { stores[key] = payload.stores[key]; });
    ["material_receipts", "finished_goods_opening_stock", "product_machine_options", "machine_capacity_overrides"].forEach(function (name) {
      if (!Array.isArray(stores[name])) stores[name] = [];
    });
    (stores.products || []).forEach(function (product) {
      if (!product.unitKind) product.unitKind = inferUnitKind(product.unit);
    });
    (stores.machines || []).forEach(function (machine) {
      if (machine.availabilityFactor == null) machine.availabilityFactor = 1;
      if (machine.efficiencyFactor == null) machine.efficiencyFactor = 1;
    });
    (stores.orders || []).forEach(function (order) {
      if (order.hardConstraint == null) order.hardConstraint = false;
      if (order.unitSalePrice == null) order.unitSalePrice = null;
      if (order.shortagePenalty == null) order.shortagePenalty = null;
      if (order.maxDelayDays == null) order.maxDelayDays = null;
    });
    var now = stamp();
    var meta = (stores.app_meta || []).find(function (item) { return item && item.key === "application"; });
    if (meta) { meta.schemaVersion = storage.databaseVersion; meta.phase = 4; meta.migratedAt = now; }
    else stores.app_meta = (stores.app_meta || []).concat([{ key: "application", name: "Factory Decision Intelligence", schemaVersion: storage.databaseVersion, phase: 4, migratedAt: now }]);
    var defaults = (stores.settings || []).find(function (item) { return item && item.key === "planning_defaults"; });
    if (!defaults) stores.settings = (stores.settings || []).concat([{
      key: "planning_defaults", currencyCode: "EGP", objectiveMode: "profit",
      latePenaltyWeight: 1, shortagePenaltyWeight: 1, integerQuantitiesEnabled: false,
      defaultLatePenaltyPerUnitPerDay: null, defaultShortagePenaltyPerUnit: null, planningHorizonDays: null, createdAt: now
    }]);
    return stores;
  }

  function validateBackup(backup) {
    var errors = [];
    function fail(message) { errors.push(message); }
    if (!backup || typeof backup !== "object" || backup.format !== BACKUP_FORMAT) fail("صيغة الملف ليست نسخة احتياطية معتمدة من التطبيق.");
    if (!backup || !backup.payload || typeof backup.payload !== "object") fail("قسم البيانات الأساسي غير موجود.");
    if (!backup || !backup.integrity || backup.integrity.algorithm !== "FNV-1a-32" || typeof backup.integrity.checksum !== "string") fail("بيانات التحقق من سلامة الملف غير موجودة أو غير مدعومة.");
    if (errors.length) return { valid: false, errors: errors };

    var payload = backup.payload;
    var isLegacy = payload.formatVersion === 1;
    var isV2 = payload.formatVersion === 2;
    if (payload.app !== "Factory Decision Intelligence") fail("الملف لا ينتمي إلى نظام Factory Decision Intelligence.");
    if (payload.formatVersion !== 1 && payload.formatVersion !== 2 && payload.formatVersion !== BACKUP_VERSION) fail("إصدار صيغة النسخة الاحتياطية غير مدعوم.");
    if (payload.databaseName !== storage.databaseName) fail("اسم قاعدة البيانات داخل النسخة لا يطابق التطبيق الحالي.");
    if ((isLegacy && payload.databaseVersion !== 2) || (isV2 && payload.databaseVersion !== 3) || (!isLegacy && !isV2 && payload.databaseVersion !== 4)) fail("إصدار قاعدة البيانات داخل النسخة لا يطابق إصدار الصيغة المتوقع.");
    if (!payload.exportedAt || isNaN(Date.parse(payload.exportedAt))) fail("تاريخ إنشاء النسخة الاحتياطية غير صالح.");
    if (!payload.stores || typeof payload.stores !== "object") fail("مخازن البيانات غير موجودة.");
    if (errors.length) return { valid: false, errors: errors };

    var required = isLegacy ? LEGACY_STORE_NAMES : isV2 ? STORE_NAMES.filter(function (n) {return n!=="production_runs";}) : STORE_NAMES;
    required.forEach(function (name) {
      if (!Array.isArray(payload.stores[name])) fail("مخزن البيانات " + name + " غير موجود أو ليس قائمة.");
    });
    if (errors.length) return { valid: false, errors: errors };

    /* Verify the exact original payload before any legacy normalization or migration. */
    var expectedChecksum = fnv1a32(JSON.stringify(payload));
    if (expectedChecksum !== backup.integrity.checksum.toLowerCase()) fail("فشل التحقق من بصمة الملف؛ قد يكون الملف تالفًا أو تم تعديله بعد التصدير.");
    if (errors.length) return { valid: false, errors: errors };

    var stores = isLegacy ? normalizeLegacyPayload(payload) : JSON.parse(JSON.stringify(payload.stores));
    if (!Array.isArray(stores.production_runs)) stores.production_runs=[];
    /* Never trust results from a backup as solver outputs. They remain unapproved snapshots. */
    if (stores.production_runs.length>20) fail("ملف النسخة يحتوي أكثر من 20 نتيجة محفوظة.");
    (stores.production_runs||[]).forEach(function (run) {
      if (!run || typeof run!=="object" || Array.isArray(run) || typeof run.id!=="string" || !run.id ||
          !run.createdAt || isNaN(Date.parse(run.createdAt)) || !run.planningInput ||
          !run.planningInput.config || !run.solver || typeof run.solver.status!=="string" ||
          !run.solution || !run.solution.values || typeof run.solution.values!=="object" ||
          !Array.isArray(run.solution.slacks) || run.modelMatrix!==undefined || run.lp!==undefined) {
        fail("يوجد سجل نتيجة غير صالح أو يتضمن معاملات نموذج محظورة في النسخة الاحتياطية.");return;
      }
      if(Object.keys(run.solution.values).some(function(k){return !Number.isFinite(run.solution.values[k]);})) fail("سجل نتيجة يحتوي قيم متغيرات غير رقمية.");
    });
    var idSets = {};
    ["products", "machines", "materials", "orders", "material_receipts", "finished_goods_opening_stock", "product_machine_options", "machine_capacity_overrides", "production_runs"].forEach(function (name) {
      idSets[name] = {};
      var seenCodes = {};
      (stores[name] || []).forEach(function (record, index) {
        if (!record || typeof record !== "object" || Array.isArray(record)) { fail("يوجد سجل غير صالح في " + name + " عند الصف " + (index + 1) + "."); return; }
        if (typeof record.id !== "string" || !record.id.trim()) fail("يوجد سجل بدون معرّف صالح في " + name + ".");
        else if (idSets[name][record.id]) fail("يوجد معرّف مكرر داخل " + name + ": " + record.id);
        else idSets[name][record.id] = true;
        var codeKey = name === "orders" ? "orderNo" : name === "material_receipts" ? "receiptNo" : name === "finished_goods_opening_stock" ? "productId" : name === "product_machine_options" ? "pairKey" : name === "machine_capacity_overrides" ? "machineDateKey" : "code";
        var code = String(record[codeKey] == null ? "" : record[codeKey]).trim().toLowerCase();
        if (name !== "finished_goods_opening_stock" && name !== "product_machine_options" && name !== "machine_capacity_overrides" && name !== "production_runs") {
          if (!code) fail("يوجد سجل بدون " + codeKey + " في " + name + ".");
          else if (seenCodes[code]) fail("يوجد كود مكرر داخل " + name + ": " + code);
          else seenCodes[code] = true;
        }
      });
    });
    ["app_meta", "settings"].forEach(function (name) {
      var seen = {};
      (stores[name] || []).forEach(function (record, index) {
        if (!record || typeof record !== "object" || typeof record.key !== "string" || !record.key) fail("يوجد سجل إعدادات غير صالح في " + name + " عند الصف " + (index + 1) + ".");
        else if (seen[record.key]) fail("يوجد مفتاح مكرر داخل " + name + ": " + record.key);
        else seen[record.key] = true;
      });
    });

    var productIds = idSets.products, machineIds = idSets.machines, materialIds = idSets.materials;
    (stores.products || []).forEach(function (product) {
      if (!product || !productIds[product.id]) return;
      if (!product.name || !product.unit) fail("بيانات تعريف المنتج غير مكتملة: " + (product.code || product.id));
      if (product.unitKind && ["discrete", "continuous"].indexOf(product.unitKind) === -1) fail("طبيعة وحدة المنتج غير صالحة: " + product.code);
      if (product.productionTimeHours != null && !(Number(product.productionTimeHours) > 0)) fail("زمن المنتج الافتراضي غير صالح: " + product.code);
      if (product.scrapRate != null && (Number(product.scrapRate) < 0 || Number(product.scrapRate) >= 100)) fail("نسبة هالك المنتج غير صالحة: " + product.code);
      if (!Array.isArray(product.compatibleMachineIds)) fail("قائمة ماكينات المنتج غير صالحة: " + product.code);
      (product.compatibleMachineIds || []).forEach(function (id) { if (!machineIds[id]) fail("المنتج " + product.code + " مرتبط بماكينة غير موجودة."); });
      if (!Array.isArray(product.materialRequirements) || !product.materialRequirements.length) fail("المنتج بلا خامات مرتبطة: " + product.code);
      (product.materialRequirements || []).forEach(function (row) {
        if (!row || !materialIds[row.materialId] || !(Number(row.qtyPerUnit) > 0)) fail("استهلاك خامة غير صالح للمنتج: " + product.code);
        if (row && row.scrapRate != null && (Number(row.scrapRate) < 0 || Number(row.scrapRate) >= 100)) fail("نسبة هالك خامة غير صالحة للمنتج: " + product.code);
      });
      if (product.scrapRate != null && (Number(product.scrapRate) < 0 || Number(product.scrapRate) >= 100)) fail("نسبة الهالك غير صالحة للمنتج: " + product.code);
      if(product.finishedStorageCapacity!=null&&product.finishedStorageCapacity!==""&&(!Number.isFinite(Number(product.finishedStorageCapacity))||Number(product.finishedStorageCapacity)<0))fail("سعة تخزين المنتج النهائي غير صالحة: "+product.code);
    });
    (stores.machines || []).forEach(function (machine) {
      if (!machine || !machineIds[machine.id]) return;
      if (!machine.name || !machine.department || !(Number(machine.availableHoursPerDay) > 0 && Number(machine.availableHoursPerDay) <= 24)) fail("بيانات الماكينة أو ساعات تشغيلها غير صالحة: " + machine.code);
      var av = machine.availabilityFactor == null ? 1 : Number(machine.availabilityFactor);
      var ef = machine.efficiencyFactor == null ? 1 : Number(machine.efficiencyFactor);
      if (!(av > 0 && av <= 1) || !(ef > 0 && ef <= 1)) fail("معامل التوافر أو الكفاءة غير صالح: " + machine.code);
      (machine.compatibleProductIds || []).forEach(function (id) { if (!productIds[id]) fail("الماكينة " + machine.code + " مرتبطة بمنتج غير موجود."); });
    });
    (stores.products || []).forEach(function (product) {
      (product.compatibleMachineIds || []).forEach(function (machineId) {
        var machine = (stores.machines || []).find(function (item) { return item && item.id === machineId; });
        if (machine && (!Array.isArray(machine.compatibleProductIds) || machine.compatibleProductIds.indexOf(product.id) === -1)) fail("علاقة التوافق بين المنتج " + product.code + " والماكينة غير متطابقة في الاتجاهين.");
      });
    });
    (stores.materials || []).forEach(function (material) {
      if (!material || !materialIds[material.id]) return;
      if (!material.name || !material.unit || material.availableQty == null || !Number.isFinite(Number(material.availableQty)) || Number(material.availableQty) < 0) fail("بيانات الخامة أو رصيدها غير صالح: " + material.code);
    });
    (stores.orders || []).forEach(function (order) {
      if (!order || !idSets.orders[order.id]) return;
      if (!order.customer || !order.orderDate || !order.dueDate || !productIds[order.productId] || !(Number(order.quantity) > 0) || order.dueDate < order.orderDate) fail("بيانات الطلب أو علاقته بالمنتج غير صالحة: " + order.orderNo);
    });
    (stores.material_receipts || []).forEach(function (receipt) {
      if (!receipt.receiptNo || !materialIds[receipt.materialId] || !(Number(receipt.quantity) > 0) || !receipt.arrivalDate || isNaN(Date.parse(receipt.arrivalDate))) fail("بيانات توريد خامة غير صالحة: " + (receipt.receiptNo || receipt.id));
    });
    var openingSeen = {};
    (stores.finished_goods_opening_stock || []).forEach(function (row) {
      if (!productIds[row.productId] || row.quantity == null || !Number.isFinite(Number(row.quantity)) || Number(row.quantity) < 0) fail("رصيد مخزون منتج نهائي غير صالح: " + row.id);
      if (openingSeen[row.productId]) fail("يوجد أكثر من رصيد افتتاحي للمنتج نفسه: " + row.productId);
      openingSeen[row.productId] = true;
    });
    var pairSeen = {};
    (stores.product_machine_options || []).forEach(function (row) {
      var pair = row.productId + "::" + row.machineId;
      var product = (stores.products || []).find(function (item) { return item && item.id === row.productId; });
      var machine = (stores.machines || []).find(function (item) { return item && item.id === row.machineId; });
      if (!productIds[row.productId] || !machineIds[row.machineId]) fail("إعداد زوج منتج/ماكينة يشير إلى سجل غير موجود.");
      if (pairSeen[pair]) fail("إعداد زوج منتج/ماكينة مكرر."); pairSeen[pair] = true;
      if(row.setupTimeHours!=null&&row.setupTimeHours!==""&&(!Number.isFinite(Number(row.setupTimeHours))||Number(row.setupTimeHours)<0||Number(row.setupTimeHours)>24))fail("زمن الإعداد غير صالح لزوج منتج/ماكينة.");
      if (product && machine && ((product.compatibleMachineIds || []).indexOf(row.machineId) === -1 || (machine.compatibleProductIds || []).indexOf(row.productId) === -1)) fail("إعداد زوج منتج/ماكينة غير متوافق مع علاقات التوافق المسجلة.");
      if (row.sourceType === "pair_time" && (!(Number(row.productionTimeHours) > 0) || row.capacityPerHour != null)) fail("مصدر الزمن الخاص غير صالح أو يجمع الزمن والطاقة.");
      if (row.sourceType === "pair_capacity" && (!(Number(row.capacityPerHour) > 0) || row.productionTimeHours != null)) fail("مصدر الطاقة الخاصة غير صالح أو يجمع الزمن والطاقة.");
      if (row.sourceType === "product_default" && (row.productionTimeHours != null || row.capacityPerHour != null)) fail("إعداد الزمن الافتراضي لا يجب أن يحتوي على زمن أو طاقة خاصة.");
      if (["pair_time", "pair_capacity", "product_default"].indexOf(row.sourceType) === -1) fail("مصدر إعداد زوج المنتج/الماكينة غير معروف.");
    });
    (stores.products || []).forEach(function (product) {
      (product.compatibleMachineIds || []).forEach(function (machineId) {
        var option = (stores.product_machine_options || []).find(function (row) { return row.productId === product.id && row.machineId === machineId; });
        if ((!option || option.sourceType === "product_default") && !(Number(product.productionTimeHours) > 0)) fail("المنتج " + product.code + " يحتاج زمنًا افتراضيًا لزوج لا يملك إعدادًا خاصًا صالحًا.");
      });
    });
    var daySeen = {};
    (stores.machine_capacity_overrides || []).forEach(function (row) {
      var key = row.machineId + "::" + row.workDate;
      if (!machineIds[row.machineId] || !row.workDate || isNaN(Date.parse(row.workDate)) || row.availableHours == null || Number(row.availableHours) < 0 || Number(row.availableHours) > 24) fail("تعديل ساعات ماكينة يومية غير صالح.");
      if (daySeen[key]) fail("يوجد تعديل ساعات مكرر للماكينة والتاريخ نفسيهما."); daySeen[key] = true;
    });

    var counts = {};
    FACTORY_STORES.forEach(function (name) { counts[name] = (stores[name] || []).length; });
    return { valid: errors.length === 0, errors: errors, counts: counts, stores: stores, migratedLegacy: isLegacy || isV2, runCount: stores.production_runs.length };
  }

  function readFile(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () { resolve(String(reader.result || "")); };
      reader.onerror = function () { reject(reader.error || new Error("تعذرت قراءة الملف.")); };
      reader.readAsText(file, "UTF-8");
    });
  }

  function previewSize(){return Promise.all(STORE_NAMES.map(function(name){return storage.getAll(name);})).then(function(sets){var stores={};STORE_NAMES.forEach(function(name,i){stores[name]=sets[i];});var text=JSON.stringify(buildBackup(stores),null,2),bytes=new TextEncoder().encode(text).byteLength;var message="حجم ملف النسخ الاحتياطي المتوقع: "+(bytes/1024).toFixed(1)+" KiB ("+bytes.toLocaleString()+" bytes)، ويتضمن "+stores.production_runs.length+" نتيجة محفوظة.";el("backupSizeEstimate").textContent=message;return bytes;});}
  /* Download is only initiated by the browser; the application cannot verify that
     the user actually kept the backup. Explicit acknowledgement is mandatory. */
  function offerSafetyBackup() {
    return Promise.all(STORE_NAMES.map(function (name) { return storage.getAll(name); })).then(function (sets) {
      var stores = {};
      STORE_NAMES.forEach(function (name, i) { stores[name] = sets[i]; });
      var backupText = JSON.stringify(buildBackup(stores), null, 2);
      var bytes = new TextEncoder().encode(backupText).byteLength;
      var blob = new Blob([backupText], { type: "application/json;charset=utf-8" });
      var url = URL.createObjectURL(blob);
      var link = document.createElement("a");
      link.href = url;
      link.download = "FDIS_Before_Import_" + localDate(new Date()) + "_" + Date.now() + ".json";
      document.body.appendChild(link);
      try { link.click(); }
      finally { link.remove(); global.setTimeout(function () { URL.revokeObjectURL(url); }, 30000); }
      return { bytes: bytes, filename: link.download };
    });
  }
  function explicitBackupAcknowledgement(details) {
    return new Promise(function (resolve) {
      var curtain = document.createElement("div");
      curtain.className = "backup-safety-overlay";
      curtain.setAttribute("role", "dialog");
      curtain.setAttribute("aria-modal", "true");
      var box = document.createElement("section");
      box.className = "backup-safety-dialog";
      var title = document.createElement("h2");
      title.textContent = "تأكيد حماية بياناتك قبل الاستيراد";
      var description = document.createElement("p");
      description.textContent = "بدأ المتصفح تنزيل نسخة احتياطية من بياناتك الحالية باسم " + details.filename + " (" + (details.bytes/1024).toFixed(1) + " KiB). لا يمكن للتطبيق التأكد أن الملف حُفظ على القرص. افحص التنزيل بنفسك قبل الموافقة.";
      var label = document.createElement("label");
      label.className = "backup-safety-check";
      var checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      var labelText = document.createElement("span");
      labelText.textContent = "أؤكد أنني تحققت بنفسي من حفظ نسخة JSON الاحتياطية الحالية خارج مجلد المشروع، وأوافق على استبدال البيانات.";
      label.appendChild(checkbox); label.appendChild(labelText);
      var actions = document.createElement("div"); actions.className = "plan-actions";
      var cancel = document.createElement("button"); cancel.type="button"; cancel.className="button button-secondary"; cancel.textContent="إلغاء الاستيراد";
      var proceed = document.createElement("button"); proceed.type="button"; proceed.className="button button-danger"; proceed.textContent="استبدال البيانات بعد التأكد"; proceed.disabled=true;
      checkbox.addEventListener("change", function() { proceed.disabled = !checkbox.checked; });
      function finish(ok) { curtain.remove(); resolve(ok); }
      cancel.addEventListener("click", function(){ finish(false); });
      proceed.addEventListener("click", function(){ if(checkbox.checked) finish(true); });
      actions.appendChild(cancel); actions.appendChild(proceed);
      box.appendChild(title); box.appendChild(description); box.appendChild(label); box.appendChild(actions); curtain.appendChild(box);
      document.body.appendChild(curtain); checkbox.focus();
    });
  }
  function importBackupFile(file) {
    if (!file) return Promise.resolve(false);
    return readFile(file).then(function (text) {
      var backup;
      try { backup = JSON.parse(text); }
      catch (error) { throw new Error("الملف ليس JSON صالحًا. التفاصيل الفنية: " + error.message); }
      var result = validateBackup(backup);
      if (!result.valid) throw new Error("فشل فحص سلامة النسخة: " + result.errors.join(" | "));
      var counts = result.counts;
      var summary = "الملف سليم، وسيستبدل بيانات المصنع والنتائج المحفوظة.\n"+
        "المنتجات: " + counts.products + "، الماكينات: " + counts.machines + "، الخامات: " + counts.materials + "، الطلبات: " + counts.orders + ".\n"+
        "سيبدأ تنزيل نسخة احتياطية من بياناتك الحالية أولًا. هل تريد متابعة إجراءات الاستيراد؟";
      var ask=(global.FDISAsk||function(message){return Promise.resolve(global.confirm(message));});
      return ask(summary, { okText: "استيراد النسخة" }).then(function (confirmed) {
      if (!confirmed) return false;
      return offerSafetyBackup().then(function (safety) {
        return explicitBackupAcknowledgement(safety).then(function (confirmed) {
          if (!confirmed) { notify("تم إلغاء الاستيراد؛ بياناتك لم تتغير."); return false; }
          return storage.replaceAll(result.stores).then(function () { return storage.initialize(); }).then(refreshAfterChange).then(refreshFullDemoBadge).then(function () {
            if (manager && manager.showValidation) manager.showValidation();
            notify("تم استيراد النسخة بعد تأكيد حفظ النسخة الاحتياطية."); return true;
          });
        });
      });
      });
    });
  }

  function bind() {
    var fullDemoButton = el("loadFullDemoButton");
    if (fullDemoButton) fullDemoButton.addEventListener("click", function(){loadFullDemoData("full");});
    var conflictButton=el("loadConflictDemoButton");if(conflictButton)conflictButton.addEventListener("click",function(){loadFullDemoData("conflict");});
    el("loadDemoDataButton").addEventListener("click", loadDemoData);
    el("clearAllDataButton").addEventListener("click", clearAllData);
    el("exportBackupButton").addEventListener("click", exportBackup);
    var preview=el("backupPreviewButton");if(preview)preview.addEventListener("click",function(){previewSize().catch(function(e){notify(e.message);});});
    var verify=el("verifyBackupButton");if(verify)verify.addEventListener("click",function(){el("verifyBackupInput").click();});
    var verifyInput=el("verifyBackupInput");if(verifyInput)verifyInput.addEventListener("change",function(){var file=this.files&&this.files[0];if(!file)return;readFile(file).then(function(text){var result=validateBackup(JSON.parse(text));notify(result.valid?"الملف سليم بنيويًا وبصمته متطابقة، ولم تُستبدل أي بيانات. عدد النتائج: "+result.runCount:"فشل فحص النسخة: "+result.errors.join(" | "));}).catch(function(e){notify("تعذر فحص النسخة: "+e.message);}).finally(function(){verifyInput.value="";});});
    el("importBackupButton").addEventListener("click", function () { el("importBackupInput").click(); });
    el("importBackupInput").addEventListener("change", function () {
      var file = this.files && this.files[0];
      if (!file) return;
      importBackupFile(file).catch(function (error) { notify("تعذر استيراد النسخة الاحتياطية: " + (error && error.message ? error.message : "خطأ غير معروف")); })
        .then(function () { el("importBackupInput").value = ""; });
    });
  }

  if (storage && manager) bind();
  global.FDISDataTools = {
    createDemoData: createDemoData,
    validateBackup: validateBackup,
    buildBackup: buildBackup,
    checksum: fnv1a32, buildBackup:buildBackup, previewSize:previewSize,
    loadFullDemoData:loadFullDemoData, refreshFullDemoBadge:refreshFullDemoBadge
  };
})(window);
