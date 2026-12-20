/* Factory master-data CRUD and validation — Phase 3. No Solver or optimization calls. */
(function (global) {
  "use strict";

  var storage = global.FDISStorage;
  var activeType = "products";
  var cache = { products: [], machines: [], materials: [], orders: [], material_receipts: [], finished_goods_opening_stock: [], product_machine_options: [], machine_capacity_overrides: [], settings: [] };
  var sortState = { field: "code", direction: "asc" };
  var searchText = "";
  var editingId = null;
  var toast = global.FDISApp && global.FDISApp.showToast;

  var configs = {
    products: {
      title: "المنتجات", singular: "منتج", icon: "i-box", description: "عرّف المنتجات ووحدات القياس والماكينات والخامات اللازمة لكل منتج.",
      sort: [["code", "الكود"], ["name", "اسم المنتج"], ["unit", "وحدة القياس"], ["productionTimeHours", "زمن الإنتاج"]],
      columns: [["code", "الكود"], ["name", "اسم المنتج"], ["unit", "الوحدة"], ["unitKind", "طبيعة الوحدة"], ["productionTimeHours", "زمن الوحدة (ساعة)"], ["holdingCostPerUnitPerDay", "تخزين/وحدة/يوم"], ["finishedStorageCapacity", "سعة مخزن المنتج"], ["compatibleMachineIds", "ماكينات متوافقة"], ["materialRequirements", "خامات مرتبطة"]],
      fields: [
        { key: "code", label: "كود المنتج (SKU)", type: "text", required: true, max: 40 },
        { key: "name", label: "اسم المنتج", type: "text", required: true, max: 120 },
        { key: "description", label: "الوصف", type: "textarea", rows: 2 },
        { key: "unit", label: "وحدة القياس", type: "text", required: true, placeholder: "قطعة، كجم، متر...", max: 30 },
        { key: "unitKind", label: "طبيعة الوحدة", type: "select", options: [["discrete", "وحدة منفصلة (قطعة/حبة)"], ["continuous", "وحدة متصلة (كجم/متر/لتر)"]] },
        { key: "salePrice", label: "سعر البيع للوحدة", type: "number", min: 0, step: "0.01", suffix: "عملة" },
        { key: "productionCost", label: "تكلفة التصنيع المرجعية للوحدة", type: "number", min: 0, step: "0.01", suffix: "عملة", hint: "للعرض والمقارنة فقط؛ لا تُجمع مع التكلفة التفصيلية في النموذج." },
        { key: "holdingCostPerUnitPerDay", label: "تكلفة تخزين المنتج للوحدة/يوم", type: "number", min: 0, step: "0.001", suffix: "عملة" },
        { key: "finishedStorageCapacity", label: "حد سعة مخزن المنتج النهائي (اختياري)", type: "number", min: 0, step: "0.001", hint: "اتركه فارغًا إذا لم يوجد حد للسعة." },
        { key: "productionTimeHours", label: "زمن إنتاج الوحدة الافتراضي", type: "number", min: 0, step: "0.001", suffix: "ساعة", hint: "يُستخدم إذا لم يوجد إعداد زمن/طاقة خاص بزوج المنتج والماكينة." },
        { key: "scrapRate", label: "نسبة الهالك", type: "number", min: 0, max: 100, step: "0.01", suffix: "%" },
        { key: "compatibleMachineIds", label: "الماكينات المتوافقة", type: "multiselect-machines", hint: "يمكن حفظ المنتج دون اختيار ماكينة، وسيظهر ذلك كخطأ في فحص الجاهزية." },
        { key: "materialRequirements", label: "استهلاك الخامات لكل وحدة منتج", type: "material-rows", hint: "أضف كل خامة والكمية التي يستهلكها المنتج منها." }
      ]
    },
    machines: {
      title: "الماكينات", singular: "ماكينة", icon: "i-cog", description: "سجّل الماكينات وأقسامها وقدراتها وساعات التشغيل والمنتجات التي يمكنها تصنيعها.",
      sort: [["code", "الكود"], ["name", "اسم الماكينة"], ["department", "القسم"], ["capacity", "الطاقة الإنتاجية"], ["availableHoursPerDay", "ساعات التشغيل"]],
      columns: [["code", "الكود"], ["name", "الماكينة"], ["department", "القسم"], ["capacity", "الطاقة المرجعية"], ["capacityUnit", "وحدة الطاقة"], ["availableHoursPerDay", "ساعات/يوم"], ["availabilityFactor", "التوافر"], ["efficiencyFactor", "الكفاءة"], ["hourlyCost", "تكلفة الساعة"], ["compatibleProductIds", "منتجات متوافقة"]],
      fields: [
        { key: "code", label: "كود الماكينة", type: "text", required: true, max: 40 },
        { key: "name", label: "اسم الماكينة", type: "text", required: true, max: 120 },
        { key: "department", label: "القسم", type: "text", required: true, max: 80 },
        { key: "type", label: "نوع الماكينة", type: "text", max: 80 },
        { key: "capacity", label: "الطاقة المرجعية للماكينة (اختياري)", type: "number", min: 0, step: "0.001", hint: "قيمة تعريفية عامة فقط؛ طاقة النموذج تُحدد لكل زوج منتج/ماكينة." },
        { key: "capacityUnit", label: "وحدة الطاقة المرجعية", type: "text", placeholder: "قطعة/ساعة، كجم/ساعة...", max: 40 },
        { key: "availableHoursPerDay", label: "ساعات التشغيل المتاحة يوميًا", type: "number", min: 0, max: 24, step: "0.25", required: true, suffix: "ساعة" },
        { key: "availabilityFactor", label: "معامل التوافر", type: "number", min: 0, max: 1, step: "0.01", hint: "قيمة من 0 إلى 1. اتركه فارغًا لاعتماد 1." },
        { key: "efficiencyFactor", label: "معامل الكفاءة", type: "number", min: 0, max: 1, step: "0.01", hint: "قيمة من 0 إلى 1. اتركه فارغًا لاعتماد 1." },
        { key: "electricityKwhPerHour", label: "استهلاك الكهرباء", type: "number", min: 0, step: "0.01", suffix: "kWh/ساعة" },
        { key: "hourlyCost", label: "تكلفة ساعة التشغيل", type: "number", min: 0, step: "0.01", suffix: "عملة/ساعة" },
        { key: "compatibleProductIds", label: "المنتجات المتوافقة", type: "multiselect-products", hint: "يمكن ربط المنتجات من هذه الصفحة أو من صفحة المنتج." },
        { key: "maintenanceNotes", label: "ملاحظات الصيانة", type: "textarea", rows: 2 }
      ]
    },
    materials: {
      title: "الخامات", singular: "خامة", icon: "i-layers", description: "عرّف الخامات ووحداتها والأرصدة المتاحة والتكلفة والمورد.",
      sort: [["code", "الكود"], ["name", "اسم الخامة"], ["availableQty", "الكمية المتاحة"], ["unitCost", "تكلفة الوحدة"]],
      columns: [["code", "الكود"], ["name", "الخامة"], ["unit", "الوحدة"], ["availableQty", "الرصيد المتاح"], ["minStock", "الحد الأدنى"], ["unitCost", "تكلفة الوحدة"], ["storageCostPerUnitPerDay", "تخزين/وحدة/يوم"], ["supplier", "المورد"]],
      fields: [
        { key: "code", label: "كود الخامة", type: "text", required: true, max: 40 },
        { key: "name", label: "اسم الخامة", type: "text", required: true, max: 120 },
        { key: "unit", label: "وحدة القياس", type: "text", required: true, placeholder: "كجم، متر، قطعة...", max: 30 },
        { key: "availableQty", label: "الكمية المتاحة", type: "number", min: 0, step: "0.001", required: true },
        { key: "unitCost", label: "تكلفة الوحدة", type: "number", min: 0, step: "0.01", suffix: "عملة" },
        { key: "storageCostPerUnitPerDay", label: "تكلفة تخزين وحدة الخامة/يوم", type: "number", min: 0, step: "0.001", suffix: "عملة" },
        { key: "supplier", label: "المورد", type: "text", max: 120 },
        { key: "minStock", label: "الحد الأدنى للمخزون", type: "number", min: 0, step: "0.001" }
      ]
    },
    orders: {
      title: "طلبات العملاء", singular: "طلب", icon: "i-clipboard", description: "سجّل طلبات العملاء والكميات والمنتجات والأولويات ومواعيد التسليم.",
      sort: [["orderNo", "رقم الطلب"], ["customer", "العميل"], ["quantity", "الكمية"], ["orderDate", "تاريخ الطلب"], ["dueDate", "موعد التسليم"], ["priority", "الأولوية"]],
      columns: [["orderNo", "رقم الطلب"], ["customer", "العميل"], ["productId", "المنتج"], ["quantity", "الكمية"], ["unitSalePrice", "سعر الوحدة"], ["latePenalty", "غرامة التأخير"], ["shortagePenalty", "غرامة العجز"], ["maxDelayDays", "أقصى تأخير"], ["hardConstraint", "نوع الإلزام"], ["dueDate", "التسليم"]],
      fields: [
        { key: "orderNo", label: "رقم الطلب", type: "text", required: true, max: 50 },
        { key: "customer", label: "اسم العميل", type: "text", required: true, max: 120 },
        { key: "productId", label: "المنتج المطلوب", type: "select-product", required: true },
        { key: "quantity", label: "الكمية المطلوبة", type: "number", min: 0, step: "0.001", required: true },
        { key: "orderDate", label: "تاريخ الطلب", type: "date", required: true },
        { key: "dueDate", label: "موعد التسليم", type: "date", required: true },
        { key: "priority", label: "الأولوية", type: "select", options: [["low", "منخفضة"], ["normal", "عادية"], ["high", "مرتفعة"], ["urgent", "عاجلة"]] },
        { key: "mandatory", label: "طلب إلزامي (غرامة عجز كبيرة افتراضيًا)", type: "checkbox", hint: "يُعامل كطلب عالي الأهمية مع غرامة عجز، ولا يصبح قيدًا صلبًا إلا عند تفعيل الخيار التالي." },
        { key: "hardConstraint", label: "فرض تنفيذ الطلب كاملًا كقيد صلب", type: "checkbox", hint: "إذا تعذر التنفيذ فقد يصبح النموذج Infeasible، ويُشخّص لاحقًا عبر IIS." },
        { key: "unitSalePrice", label: "سعر بيع الوحدة لهذا الطلب (اختياري)", type: "number", min: 0, step: "0.01", suffix: "عملة", hint: "يُستخدم بدل سعر المنتج؛ إذا تُرك فارغًا يُستخدم سعر المنتج." },
        { key: "latePenalty", label: "غرامة التأخير لكل وحدة/يوم (اختياري)", type: "number", min: 0, step: "0.01", suffix: "عملة", hint: "إذا تُرك فارغًا تُستخدم القيمة الافتراضية من الإعدادات." },
        { key: "shortagePenalty", label: "غرامة العجز لكل وحدة (اختياري)", type: "number", min: 0, step: "0.01", suffix: "عملة", hint: "إذا تُرك فارغًا تُستخدم القيمة الافتراضية من الإعدادات." },
        { key: "maxDelayDays", label: "أقصى أيام تأخير (اختياري)", type: "number", min: 0, step: "1", hint: "اتركه فارغًا للسماح بالتسليم حتى نهاية أفق التخطيط." }
      ]
    },
    material_receipts: {
      title: "التوريدات المستقبلية", singular: "توريد خامة", icon: "i-truck", uniqueKey: "receiptNo",
      description: "سجّل كميات الخامات التي ستصل مستقبلًا. تصبح الكمية متاحة في بداية يوم الوصول.",
      sort: [["arrivalDate", "يوم الوصول"], ["receiptNo", "رقم التوريد"], ["materialId", "الخامة"], ["quantity", "الكمية"]],
      columns: [["receiptNo", "رقم التوريد"], ["materialId", "الخامة"], ["quantity", "الكمية"], ["arrivalDate", "يوم الوصول"], ["supplier", "المورد"]],
      fields: [
        { key: "receiptNo", label: "رقم التوريد", type: "text", required: true, max: 50 },
        { key: "materialId", label: "الخامة", type: "select-material", required: true },
        { key: "quantity", label: "كمية التوريد", type: "number", min: 0, step: "0.001", required: true },
        { key: "arrivalDate", label: "تاريخ الوصول", type: "date", required: true },
        { key: "supplier", label: "المورد", type: "text", max: 120 },
        { key: "notes", label: "ملاحظات", type: "textarea", rows: 2 }
      ]
    },
    finished_goods_opening_stock: {
      title: "مخزون المنتج النهائي", singular: "رصيد افتتاحي", icon: "i-box", uniqueKey: "productId",
      description: "أدخل رصيد كل منتج نهائي في بداية أفق التخطيط. المنتج غير المسجل يُعامل برصيد افتتاحي صفر.",
      sort: [["productId", "المنتج"], ["quantity", "الكمية"]],
      columns: [["productId", "المنتج"], ["quantity", "الرصيد الافتتاحي"], ["updatedAt", "آخر تحديث"]],
      fields: [
        { key: "productId", label: "المنتج", type: "select-product", required: true },
        { key: "quantity", label: "الرصيد الافتتاحي", type: "number", min: 0, step: "0.001", required: true }
      ]
    },
    product_machine_options: {
      title: "زمن وطاقة أزواج المنتج/الماكينة", singular: "إعداد زوج منتج/ماكينة", icon: "i-cog", uniqueKey: "pairKey",
      description: "حدد مصدرًا واحدًا فقط لكل زوج متوافق: زمن خاص، أو طاقة خاصة. عند عدم وجود سجل يُستخدم زمن المنتج الافتراضي.",
      sort: [["productId", "المنتج"], ["machineId", "الماكينة"], ["sourceType", "مصدر القياس"]],
      columns: [["productId", "المنتج"], ["machineId", "الماكينة"], ["sourceType", "مصدر القياس"], ["productionTimeHours", "زمن (ساعة)"], ["capacityPerHour", "طاقة (وحدة/ساعة)"], ["setupTimeHours", "إعداد (ساعة)"]],
      fields: [
        { key: "productId", label: "المنتج", type: "select-product", required: true },
        { key: "machineId", label: "الماكينة", type: "select-machine", required: true },
        { key: "sourceType", label: "مصدر الزمن/الطاقة", type: "select", options: [["pair_time", "زمن خاص لهذا الزوج"], ["pair_capacity", "طاقة خاصة لهذا الزوج"], ["product_default", "زمن المنتج الافتراضي"]] },
        { key: "productionTimeHours", label: "زمن الوحدة (ساعة)", type: "number", min: 0, step: "0.0001", hint: "أدخل هذا الحقل فقط عند اختيار زمن خاص." },
        { key: "capacityPerHour", label: "الطاقة (وحدة/ساعة)", type: "number", min: 0, step: "0.0001", hint: "أدخل هذا الحقل فقط عند اختيار طاقة خاصة." },
        { key: "setupTimeHours", label: "زمن إعداد الماكينة لهذا المنتج (ساعة، اختياري)", type: "number", min: 0, max: 24, step: "0.01", hint: "يستهلك وقتًا مرة واحدة لكل زوج/يوم به إنتاج؛ عند تفعيل MILP والإعداد فقط." }
      ]
    },
    machine_capacity_overrides: {
      title: "ساعات الماكينات حسب اليوم", singular: "تعديل ساعات يومية", icon: "i-calendar", uniqueKey: "machineDateKey",
      description: "اختياري: حدد ساعات تشغيل مختلفة لماكينة في تاريخ معين. إذا لم يوجد سجل يُستخدم عدد الساعات اليومي الافتراضي للماكينة.",
      sort: [["workDate", "التاريخ"], ["machineId", "الماكينة"], ["availableHours", "الساعات"]],
      columns: [["machineId", "الماكينة"], ["workDate", "التاريخ"], ["availableHours", "ساعات التشغيل"]],
      fields: [
        { key: "machineId", label: "الماكينة", type: "select-machine", required: true },
        { key: "workDate", label: "تاريخ التشغيل", type: "date", required: true },
        { key: "availableHours", label: "ساعات التشغيل المتاحة", type: "number", min: 0, max: 24, step: "0.25", required: true }
      ]
    }
  };

  function el(id) { return document.getElementById(id); }
  function notify(message) {
    if (global.FDISApp && global.FDISApp.showToast) global.FDISApp.showToast(message);
    else global.alert(message);
  }
  function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (ch) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch];
    });
  }
  function makeId() {
    if (global.crypto && typeof global.crypto.randomUUID === "function") return global.crypto.randomUUID();
    return "rec-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10);
  }
  function allData() {
    var names = ["products", "machines", "materials", "orders", "material_receipts", "finished_goods_opening_stock", "product_machine_options", "machine_capacity_overrides", "settings"];
    return Promise.all(names.map(function (key) { return storage.getAll(key); }))
      .then(function (sets) { names.forEach(function (name, index) { cache[name] = sets[index]; }); return cache; });
  }
  function byId(type, id) { return cache[type].find(function (record) { return record.id === id; }) || null; }
  function optionList(records, selectedIds, labelKey) {
    selectedIds = selectedIds || [];
    return records.map(function (record) {
      return '<option value="' + escapeHtml(record.id) + '"' + (selectedIds.indexOf(record.id) !== -1 ? " selected" : "") + '>' + escapeHtml(record.code + " — " + record[labelKey]) + '</option>';
    }).join("");
  }
  function renderField(field, record) {
    var value = record && record[field.key] != null ? record[field.key] : "";
    var required = field.required ? " required" : "";
    var hint = field.hint ? '<small class="field-hint">' + escapeHtml(field.hint) + '</small>' : "";
    var control = "";
    if (field.type === "textarea") {
      control = '<textarea name="' + field.key + '" rows="' + (field.rows || 2) + '" maxlength="' + (field.max || 1000) + '">' + escapeHtml(value) + '</textarea>';
    } else if (field.type === "multiselect-machines") {
      control = '<select name="' + field.key + '" multiple size="5">' + optionList(cache.machines, value, "name") + '</select>';
    } else if (field.type === "multiselect-products") {
      control = '<select name="' + field.key + '" multiple size="5">' + optionList(cache.products, value, "name") + '</select>';
    } else if (field.type === "select-product") {
      control = '<select name="' + field.key + '"' + required + '><option value="">اختر المنتج</option>' + cache.products.map(function (p) { return '<option value="' + escapeHtml(p.id) + '"' + (value === p.id ? " selected" : "") + '>' + escapeHtml(p.code + " — " + p.name) + '</option>'; }).join("") + '</select>';
    } else if (field.type === "select-material") {
      control = '<select name="' + field.key + '"' + required + '><option value="">اختر الخامة</option>' + cache.materials.map(function (m) { return '<option value="' + escapeHtml(m.id) + '"' + (value === m.id ? " selected" : "") + '>' + escapeHtml(m.code + " — " + m.name) + '</option>'; }).join("") + '</select>';
    } else if (field.type === "select-machine") {
      control = '<select name="' + field.key + '"' + required + '><option value="">اختر الماكينة</option>' + cache.machines.map(function (m) { return '<option value="' + escapeHtml(m.id) + '"' + (value === m.id ? " selected" : "") + '>' + escapeHtml(m.code + " — " + m.name) + '</option>'; }).join("") + '</select>';
    } else if (field.type === "material-rows") {
      control = materialRowsHtml(record && record.materialRequirements);
    } else if (field.type === "select") {
      control = '<select name="' + field.key + '">' + field.options.map(function (opt) { return '<option value="' + opt[0] + '"' + ((value || "normal") === opt[0] ? " selected" : "") + '>' + opt[1] + '</option>'; }).join("") + '</select>';
    } else if (field.type === "checkbox") {
      control = '<label class="switch-control"><input type="checkbox" name="' + field.key + '"' + (value === true || (!record && field.key === "mandatory") ? " checked" : "") + '><span>نعم</span></label>';
    } else {
      var attrs = ' type="' + field.type + '" name="' + field.key + '" value="' + escapeHtml(value) + '"';
      if (field.min != null) attrs += ' min="' + field.min + '"';
      if (field.max != null) attrs += ' max="' + field.max + '"';
      if (field.step) attrs += ' step="' + field.step + '"';
      if (field.max && field.type === "text") attrs += ' maxlength="' + field.max + '"';
      if (field.placeholder) attrs += ' placeholder="' + escapeHtml(field.placeholder) + '"';
      attrs += required;
      control = '<input' + attrs + '>';
    }
    return '<div class="form-field' + (field.type === "textarea" || field.type.indexOf("multiselect") === 0 || field.type === "material-rows" ? " full" : "") + '"><label>' + escapeHtml(field.label) + (field.required ? ' <b>*</b>' : "") + '</label>' + control + hint + '</div>';
  }
  function materialRowHtml(row) {
    return '<div class="material-row"><select class="material-row-id"><option value="">اختر الخامة</option>' + cache.materials.map(function (m) { return '<option value="' + escapeHtml(m.id) + '"' + (row.materialId === m.id ? " selected" : "") + '>' + escapeHtml(m.code + " — " + m.name) + '</option>'; }).join("") + '</select><input class="material-row-qty" type="number" min="0" step="0.001" placeholder="الاستهلاك الصافي" value="' + escapeHtml(row.qtyPerUnit) + '"><input class="material-row-scrap" type="number" min="0" max="100" step="0.01" placeholder="هالك % (اختياري)" value="' + escapeHtml(row.scrapRate == null ? "" : row.scrapRate) + '"><button type="button" class="row-remove" aria-label="حذف الخامة">×</button></div>';
  }
  function materialRowsHtml(rows) {
    rows = rows && rows.length ? rows : [{ materialId: "", qtyPerUnit: "" }];
    return '<div class="material-rows" id="materialRows">' + rows.map(materialRowHtml).join("") + '</div><small class="field-hint">الهالك لكل خامة يُحسب من الاستهلاك الفعلي = الاستهلاك الصافي ÷ (1 − نسبة الهالك). إذا تُرك فارغًا يُستخدم هالك المنتج.</small><button type="button" class="text-button add-material-row" id="addMaterialRow">+ إضافة خامة</button>';
  }
  function showModal(type, record) {
    editingId = record ? record.id : null;
    var cfg = configs[type];
    var formFields = cfg.fields.map(function (field) { return renderField(field, record); }).join("");
    el("recordModalTitle").textContent = (record ? "تعديل " : "إضافة ") + cfg.singular;
    el("recordModalSubtitle").textContent = record ? "عدّل البيانات ثم احفظ التغييرات." : "أدخل البيانات الأساسية. يمكنك استكمال العلاقات ثم فحص الجاهزية.";
    el("recordFormFields").innerHTML = formFields;
    el("recordForm").setAttribute("data-type", type);
    el("recordModal").classList.add("open");
    el("recordModal").setAttribute("aria-hidden", "false");
    var first = el("recordFormFields").querySelector("input,select,textarea");
    if (first) first.focus();
  }
  function closeModal() {
    el("recordModal").classList.remove("open");
    el("recordModal").setAttribute("aria-hidden", "true");
    editingId = null;
  }
  function collectMaterialRows() {
    return Array.prototype.slice.call(el("materialRows").querySelectorAll(".material-row")).map(function (row) {
      var scrap = row.querySelector(".material-row-scrap");
      return { materialId: row.querySelector(".material-row-id").value, qtyPerUnit: Number(row.querySelector(".material-row-qty").value), scrapRate: scrap && scrap.value.trim() !== "" ? Number(scrap.value) : null };
    }).filter(function (row) { return row.materialId || row.qtyPerUnit; });
  }
  function selectedValues(select) {
    return Array.prototype.slice.call(select.selectedOptions).map(function (option) { return option.value; }).filter(Boolean);
  }
  function numberOrNull(form, name) {
    var field = form.elements[name];
    if (!field || field.value.trim() === "") return null;
    return Number(field.value);
  }
  function readForm(type, form) {
    var result = {};
    configs[type].fields.forEach(function (field) {
      var input = form.elements[field.key];
      if (field.type === "checkbox") result[field.key] = !!input.checked;
      else if (field.type === "multiselect-machines" || field.type === "multiselect-products") result[field.key] = selectedValues(input);
      else if (field.type === "number") result[field.key] = numberOrNull(form, field.key);
      else if (field.type !== "material-rows") result[field.key] = input ? input.value.trim() : "";
    });
    if (type === "products") {
      result.materialRequirements = collectMaterialRows();
      if (!result.unitKind) result.unitKind = /قطعة|حبة|وحدة|piece|pcs/i.test(result.unit) ? "discrete" : "continuous";
    }
    if (type === "product_machine_options") result.pairKey = result.productId + "::" + result.machineId;
    if (type === "machine_capacity_overrides") result.machineDateKey = result.machineId + "::" + result.workDate;
    if (type === "machines") {
      if (result.availabilityFactor == null) result.availabilityFactor = 1;
      if (result.efficiencyFactor == null) result.efficiencyFactor = 1;
    }
    if (type === "orders" && !result.priority) result.priority = "normal";
    return result;
  }
  function validateForm(type, data) {
    var errors = [];
    var uniqueKey = configs[type].uniqueKey || (type === "orders" ? "orderNo" : "code");
    var duplicate = cache[type].some(function (item) {
      if (item.id === editingId) return false;
      if (type === "product_machine_options") return item.productId === data.productId && item.machineId === data.machineId;
      if (type === "machine_capacity_overrides") return item.machineId === data.machineId && item.workDate === data.workDate;
      return String(item[uniqueKey] == null ? "" : item[uniqueKey]).toLowerCase() === String(data[uniqueKey] == null ? "" : data[uniqueKey]).toLowerCase();
    });
    if (duplicate) errors.push(type === "finished_goods_opening_stock" ? "يوجد رصيد افتتاحي مسجل لهذا المنتج بالفعل؛ عدّل السجل الموجود." : type === "product_machine_options" ? "يوجد إعداد بالفعل لهذا الزوج من المنتج والماكينة." : type === "machine_capacity_overrides" ? "يوجد تعديل ساعات مسجل لهذه الماكينة في هذا التاريخ." : "القيمة التعريفية مستخدمة بالفعل داخل هذه القائمة.");
    if (type === "products" && data.productionTimeHours != null && data.productionTimeHours <= 0) errors.push("زمن إنتاج الوحدة يجب أن يكون أكبر من صفر.");
    if (type === "products" && data.scrapRate != null && (data.scrapRate < 0 || data.scrapRate >= 100)) errors.push("نسبة الهالك يجب أن تكون من 0% إلى أقل من 100%.");
    if (type === "products" && data.materialRequirements.some(function (r) { return !r.materialId || !(r.qtyPerUnit > 0) || (r.scrapRate != null && (r.scrapRate < 0 || r.scrapRate >= 100)); })) errors.push("كل سطر خامة يجب أن يحتوي على خامة وكمية موجبة ونسبة هالك من 0% إلى أقل من 100%.");
    if (type === "machines") {
      if (!(data.availableHoursPerDay > 0 && data.availableHoursPerDay <= 24)) errors.push("ساعات التشغيل يجب أن تكون أكبر من صفر ولا تتجاوز 24 ساعة يوميًا.");
      if (!(data.availabilityFactor > 0 && data.availabilityFactor <= 1) || !(data.efficiencyFactor > 0 && data.efficiencyFactor <= 1)) errors.push("معامل التوافر والكفاءة يجب أن يكون أكبر من صفر وحتى 1.");
      if ((data.capacity == null) !== (!data.capacityUnit)) errors.push("إذا أدخلت الطاقة المرجعية، أدخل وحدة قياسها أيضًا.");
    }
    if (type === "materials" && data.availableQty != null && data.availableQty < 0) errors.push("الكمية المتاحة لا يمكن أن تكون سالبة.");
    if (type === "orders") {
      if (!(data.quantity > 0)) errors.push("كمية الطلب يجب أن تكون أكبر من صفر.");
      if (data.orderDate && data.dueDate && data.dueDate < data.orderDate) errors.push("موعد التسليم لا يمكن أن يسبق تاريخ الطلب.");
      if (data.maxDelayDays != null && (!Number.isInteger(data.maxDelayDays) || data.maxDelayDays < 0)) errors.push("أقصى أيام التأخير يجب أن يكون عددًا صحيحًا غير سالب.");
      [data.unitSalePrice, data.latePenalty, data.shortagePenalty].forEach(function (v) { if (v != null && v < 0) errors.push("الأسعار والغرامات لا يمكن أن تكون سالبة."); });
    }
    if (type === "material_receipts" && (!(data.quantity > 0) || !data.materialId || !data.arrivalDate)) errors.push("حدد الخامة وكمية موجبة وتاريخ وصول صحيح.");
    if (type === "finished_goods_opening_stock" && (!data.productId || data.quantity == null || data.quantity < 0)) errors.push("حدد المنتج ورصيدًا افتتاحيًا غير سالب.");
    if (type === "product_machine_options") {
      if(data.setupTimeHours!=null&&(!Number.isFinite(Number(data.setupTimeHours))||Number(data.setupTimeHours)<0||Number(data.setupTimeHours)>24))errors.push("زمن الإعداد يجب أن يكون بين 0 و24 ساعة.");
      if (!data.productId || !data.machineId) errors.push("حدد المنتج والماكينة.");
      var selectedProduct = byId("products", data.productId); var selectedMachine = byId("machines", data.machineId);
      if (selectedProduct && selectedMachine && ((selectedProduct.compatibleMachineIds || []).indexOf(selectedMachine.id) === -1 || (selectedMachine.compatibleProductIds || []).indexOf(selectedProduct.id) === -1)) errors.push("المنتج والماكينة غير متوافقين. عدّل علاقة التوافق أولًا.");
      if (data.sourceType === "pair_time" && (!(data.productionTimeHours > 0) || data.capacityPerHour != null)) errors.push("عند اختيار زمن خاص، أدخل زمنًا موجبًا واترك الطاقة فارغة.");
      if (data.sourceType === "pair_capacity" && (!(data.capacityPerHour > 0) || data.productionTimeHours != null)) errors.push("عند اختيار طاقة خاصة، أدخل طاقة موجبة واترك الزمن فارغًا.");
      if (data.sourceType === "product_default" && (data.productionTimeHours != null || data.capacityPerHour != null)) errors.push("عند اختيار زمن المنتج الافتراضي، اترك الزمن والطاقة الخاصين فارغين.");
    }
    if(type==="products"&&data.finishedStorageCapacity!=null&&(!Number.isFinite(Number(data.finishedStorageCapacity))||Number(data.finishedStorageCapacity)<0))errors.push("سعة تخزين المنتج يجب أن تكون غير سالبة.");
    if (type === "machine_capacity_overrides" && (!data.machineId || !data.workDate || data.availableHours == null || data.availableHours < 0 || data.availableHours > 24)) errors.push("حدد الماكينة والتاريخ وساعات من 0 إلى 24.");
    return errors;
  }
  function syncProductMachineLinks(type, record) {
    if (type === "products") {
      return Promise.all(cache.machines.map(function (machine) {
        var ids = machine.compatibleProductIds || [];
        var has = ids.indexOf(record.id) !== -1;
        var should = (record.compatibleMachineIds || []).indexOf(machine.id) !== -1;
        if (has === should) return Promise.resolve();
        machine.compatibleProductIds = should ? ids.concat([record.id]) : ids.filter(function (id) { return id !== record.id; });
        machine.updatedAt = new Date().toISOString();
        return storage.put("machines", machine);
      }));
    }
    if (type === "machines") {
      return Promise.all(cache.products.map(function (product) {
        var ids = product.compatibleMachineIds || [];
        var has = ids.indexOf(record.id) !== -1;
        var should = (record.compatibleProductIds || []).indexOf(product.id) !== -1;
        if (has === should) return Promise.resolve();
        product.compatibleMachineIds = should ? ids.concat([record.id]) : ids.filter(function (id) { return id !== record.id; });
        product.updatedAt = new Date().toISOString();
        return storage.put("products", product);
      }));
    }
    return Promise.resolve();
  }
  function saveRecord(event) {
    event.preventDefault();
    var form = event.currentTarget;
    if (!form.reportValidity()) return;
    var type = form.getAttribute("data-type");
    var data = readForm(type, form);
    var errors = validateForm(type, data);
    if (errors.length) { notify(errors.join(" ")); return; }
    var old = editingId ? byId(type, editingId) : null;
    var now = new Date().toISOString();
    data.id = editingId || makeId();
    data.createdAt = old ? old.createdAt : now;
    data.updatedAt = now;
    storage.put(type, data).then(function () {
      return allData().then(function () { return syncProductMachineLinks(type, data); });
    }).then(function () {
      return allData();
    }).then(function () {
      closeModal();
      renderCurrent();
      updateDashboardCounts();
      notify(old ? "تم تحديث السجل وحفظه محليًا." : "تمت إضافة السجل وحفظه محليًا.");
    }).catch(function (error) {
      notify("تعذر حفظ السجل: " + (error && error.message ? error.message : "خطأ غير معروف"));
    });
  }
  function dependencyMessage(type, record) {
    if (type === "products") {
      if (cache.orders.some(function (o) { return o.productId === record.id; })) return "لا يمكن حذف المنتج لأنه مرتبط بطلب عميل. عدّل الطلب أو احذفه أولًا.";
      if (cache.machines.some(function (m) { return (m.compatibleProductIds || []).indexOf(record.id) !== -1; })) return "لا يمكن حذف المنتج لأنه مرتبط بماكينة. أزل علاقة التوافق أولًا.";
    }
    if (type === "machines" && cache.products.some(function (p) { return (p.compatibleMachineIds || []).indexOf(record.id) !== -1; })) return "لا يمكن حذف الماكينة لأنها مرتبطة بمنتج. عدّل توافق المنتج أولًا.";
    if (type === "materials" && cache.products.some(function (p) { return (p.materialRequirements || []).some(function (r) { return r.materialId === record.id; }); })) return "لا يمكن حذف الخامة لأنها مستخدمة في مكونات منتج. عدّل المنتج أولًا.";
    if (type === "materials" && cache.material_receipts.some(function (r) { return r.materialId === record.id; })) return "لا يمكن حذف الخامة لأنها مرتبطة بتوريد مستقبلي.";
    if (type === "products" && cache.finished_goods_opening_stock.some(function (r) { return r.productId === record.id; })) return "لا يمكن حذف المنتج لأنه مرتبط برصيد مخزون نهائي افتتاحي.";
    if (type === "products" && cache.product_machine_options.some(function (r) { return r.productId === record.id; })) return "لا يمكن حذف المنتج لأنه مرتبط بإعدادات أزواج المنتج/الماكينة.";
    if (type === "machines" && cache.product_machine_options.some(function (r) { return r.machineId === record.id; })) return "لا يمكن حذف الماكينة لأنها مرتبطة بإعدادات أزواج المنتج/الماكينة.";
    if (type === "machines" && cache.machine_capacity_overrides.some(function (r) { return r.machineId === record.id; })) return "لا يمكن حذف الماكينة لأنها مرتبطة بساعات تشغيل يومية.";
    return "";
  }
  function deleteRecord(id) {
    var record = byId(activeType, id);
    if (!record) return;
    var blocked = dependencyMessage(activeType, record);
    if (blocked) { notify(blocked); return; }
    var ask=(global.FDISAsk||function(message){return Promise.resolve(global.confirm(message));});
    return ask("هل تريد حذف هذا السجل نهائيًا؟",{danger:true,okText:"حذف"}).then(function (confirmed) {
      if (!confirmed) return;
      return storage.deleteRecord(activeType, id).then(function () {
        return allData();
      }).then(function () {
        renderCurrent(); updateDashboardCounts(); notify("تم حذف السجل.");
      }).catch(function (error) { notify("تعذر حذف السجل: " + error.message); });
    });
  }
  function displayValue(type, record, key) {
    if (key === "compatibleMachineIds") return String((record.compatibleMachineIds || []).length);
    if (key === "compatibleProductIds") return String((record.compatibleProductIds || []).length);
    if (key === "materialRequirements") return String((record.materialRequirements || []).length);
    if (key === "productId") { var product = byId("products", record.productId); return product ? product.code + " — " + product.name : "منتج غير موجود"; }
    if (key === "materialId") { var material = byId("materials", record.materialId); return material ? material.code + " — " + material.name : "خامة غير موجودة"; }
    if (key === "machineId") { var machine = byId("machines", record.machineId); return machine ? machine.code + " — " + machine.name : "ماكينة غير موجودة"; }
    if (key === "sourceType") return record.sourceType === "pair_time" ? "زمن خاص" : record.sourceType === "pair_capacity" ? "طاقة خاصة" : "زمن المنتج الافتراضي";
    if (key === "unitKind") return record.unitKind === "discrete" ? "منفصلة" : record.unitKind === "continuous" ? "متصلة" : "غير محددة";
    if (key === "hardConstraint") return record.hardConstraint ? "قيد صلب" : "غرامة عجز";
    if (key === "priority") return ({ low: "منخفضة", normal: "عادية", high: "مرتفعة", urgent: "عاجلة" })[record.priority] || record.priority || "—";
    if (key === "mandatory") return record.mandatory ? "إلزامي" : "مرن";
    if (record[key] == null || record[key] === "") return "—";
    return String(record[key]);
  }
  function recordSearchText(type, record) {
    var parts = [];
    Object.keys(record).forEach(function (key) {
      var value = record[key];
      if (Array.isArray(value)) {
        if (key === "materialRequirements") value.forEach(function (row) { var material = byId("materials", row.materialId); parts.push(material ? material.name : ""); });
        else value.forEach(function (id) { var related = byId(key === "compatibleMachineIds" ? "machines" : "products", id); if (related) parts.push(related.name); });
      } else if (value != null) parts.push(String(value));
    });
    if (record.productId) { var p = byId("products", record.productId); if (p) parts.push(p.name, p.code); }
    if (record.materialId) { var mat = byId("materials", record.materialId); if (mat) parts.push(mat.name, mat.code); }
    if (record.machineId) { var mac = byId("machines", record.machineId); if (mac) parts.push(mac.name, mac.code); }
    return parts.join(" ").toLowerCase();
  }
  function renderCurrent() {
    if (!configs[activeType]) return;
    var cfg = configs[activeType];
    el("dataPageTitle").textContent = cfg.title;
    el("dataPageDescription").textContent = cfg.description;
    el("addRecordButton").textContent = "+ إضافة " + cfg.singular;
    el("recordCount").textContent = cache[activeType].length + " سجل";
    var sortSelect = el("sortField");
    sortSelect.innerHTML = cfg.sort.map(function (item) { return '<option value="' + item[0] + '">' + item[1] + '</option>'; }).join("");
    if (cfg.sort.some(function (item) { return item[0] === sortState.field; })) sortSelect.value = sortState.field;
    else { sortState.field = cfg.sort[0][0]; sortSelect.value = sortState.field; }
    var records = cache[activeType].filter(function (record) { return !searchText || recordSearchText(activeType, record).indexOf(searchText) !== -1; });
    records.sort(function (a, b) {
      var av = a[sortState.field]; var bv = b[sortState.field];
      if (av == null) av = ""; if (bv == null) bv = "";
      if (typeof av === "number" && typeof bv === "number") return sortState.direction === "asc" ? av - bv : bv - av;
      av = String(av).toLocaleLowerCase(); bv = String(bv).toLocaleLowerCase();
      return (av < bv ? -1 : av > bv ? 1 : 0) * (sortState.direction === "asc" ? 1 : -1);
    });
    el("recordTableHead").innerHTML = "<tr>" + cfg.columns.map(function (col) { return "<th>" + escapeHtml(col[1]) + "</th>"; }).join("") + "<th>الإجراءات</th></tr>";
    el("recordTableBody").innerHTML = records.map(function (record) {
      return "<tr>" + cfg.columns.map(function (col) { return '<td>' + escapeHtml(displayValue(activeType, record, col[0])) + '</td>'; }).join("") + '<td class="table-actions"><button class="table-action edit" data-action="edit" data-id="' + escapeHtml(record.id) + '">تعديل</button><button class="table-action delete" data-action="delete" data-id="' + escapeHtml(record.id) + '">حذف</button></td></tr>';
    }).join("");
    el("recordEmpty").hidden = records.length !== 0;
    el("recordTableWrap").hidden = records.length === 0;
    el("recordResultCount").textContent = "عرض " + records.length + " من " + cache[activeType].length;
  }
  function updateDashboardCounts() {
    var map = { products: "dashboardProducts", machines: "dashboardMachines", orders: "dashboardOrders" };
    Object.keys(map).forEach(function (key) { var node = el(map[key]); if (node) node.textContent = cache[key].length; });
    var materialsNode = el("dashboardMaterials"); if (materialsNode) materialsNode.textContent = cache.materials.length;
    var total = cache.products.length + cache.machines.length + cache.materials.length + cache.orders.length + cache.material_receipts.length + cache.finished_goods_opening_stock.length + cache.product_machine_options.length + cache.machine_capacity_overrides.length;
    var label = el("dashboardDataStatus"); if (label) label.textContent = total ? "بيانات محفوظة محليًا" : "لا توجد بيانات بعد";
  }
  function open(type) {
    if (!configs[type]) return;
    activeType = type; searchText = ""; sortState = { field: configs[type].sort[0][0], direction: "asc" };
    el("recordSearch").value = "";
    el("validationPanel").hidden = true;
    allData().then(function () { renderCurrent(); updateDashboardCounts(); }).catch(function (error) { notify("تعذر تحميل السجلات: " + error.message); });
  }
  function getPlanningDefaults() {
    return cache.settings.find(function (item) { return item && item.key === "planning_defaults"; }) || {};
  }
  function effectivePairTime(product, machine) {
    var option = cache.product_machine_options.find(function (row) { return row.productId === product.id && row.machineId === machine.id; });
    var av = machine.availabilityFactor == null ? 1 : Number(machine.availabilityFactor);
    var ef = machine.efficiencyFactor == null ? 1 : Number(machine.efficiencyFactor);
    if (option && option.sourceType === "pair_time") return Number(option.productionTimeHours) / (av * ef);
    if (option && option.sourceType === "pair_capacity") return 1 / (Number(option.capacityPerHour) * av * ef);
    return Number(product.productionTimeHours) / (av * ef);
  }
  function estimateUnitProductionAndMaterialCost(product) {
    var machineCosts = (product.compatibleMachineIds || []).map(function (id) {
      var machine = byId("machines", id);
      if (!machine || machine.hourlyCost == null) return null;
      var time = effectivePairTime(product, machine);
      return Number.isFinite(time) && time > 0 ? Number(machine.hourlyCost) * time : null;
    }).filter(function (value) { return value != null; });
    var materialCost = 0;
    var materialStoragePerDay = 0;
    var completeMaterialCosts = true;
    var completeMaterialStorage = true;
    (product.materialRequirements || []).forEach(function (row) {
      var material = byId("materials", row.materialId);
      if (!material || material.unitCost == null) completeMaterialCosts = false;
      var scrap = row.scrapRate == null ? Number(product.scrapRate || 0) : Number(row.scrapRate);
      var actualQty = Number(row.qtyPerUnit) / (1 - scrap / 100);
      if (material && material.unitCost != null) materialCost += actualQty * Number(material.unitCost);
      if (!material || material.storageCostPerUnitPerDay == null) completeMaterialStorage = false;
      else materialStoragePerDay += actualQty * Number(material.storageCostPerUnitPerDay);
    });
    var allMachinesPriced = machineCosts.length > 0 && machineCosts.length === (product.compatibleMachineIds || []).length;
    return { machineCost: allMachinesPriced ? Math.min.apply(Math, machineCosts) : null, materialCost: completeMaterialCosts ? materialCost : null, materialStoragePerDay: completeMaterialStorage ? materialStoragePerDay : null };
  }

  function validateAll() {
    return allData().then(function () {
      var errors = []; var warnings = [];
      function add(level, entity, code, message) { (level === "error" ? errors : warnings).push({ entity: entity, code: code || "—", message: message }); }
      var machineIds = cache.machines.map(function (x) { return x.id; });
      var productIds = cache.products.map(function (x) { return x.id; });
      var materialIds = cache.materials.map(function (x) { return x.id; });
      cache.products.forEach(function (p) {
        if (!p.code || !p.name || !p.unit) add("error", "منتج", p.code, "الكود والاسم ووحدة القياس حقول مطلوبة.");
        if (p.unitKind && ["discrete", "continuous"].indexOf(p.unitKind) === -1) add("error", "منتج", p.code, "طبيعة وحدة القياس غير معروفة.");
        if (!p.unitKind) add("warning", "منتج", p.code, "لم تُحدد طبيعة وحدة القياس؛ ستُعامل كمتصلة حتى يحدد المستخدم غير ذلك.");
        var needsProductDefaultTime = (p.compatibleMachineIds || []).some(function (machineId) {
          var option = cache.product_machine_options.find(function (row) { return row.productId === p.id && row.machineId === machineId; });
          return !option || option.sourceType === "product_default";
        });
        if (needsProductDefaultTime && !(Number(p.productionTimeHours) > 0)) add("error", "منتج", p.code, "زمن الإنتاج الافتراضي مطلوب لزوج منتج/ماكينة لا يملك زمنًا أو طاقة خاصة.");
        if (p.salePrice == null) add("warning", "منتج", p.code, "سعر البيع غير محدد؛ لن تتوفر مؤشرات الإيراد أو الربحية لهذا المنتج لاحقًا.");
        if (p.salePrice != null && Number(p.salePrice) < 0) add("error", "منتج", p.code, "سعر البيع لا يمكن أن يكون سالبًا.");
        if (p.productionCost == null) add("warning", "منتج", p.code, "تكلفة التصنيع المرجعية غير محددة؛ وهي للعرض والمقارنة فقط.");
        if (p.productionCost != null && Number(p.productionCost) < 0) add("error", "منتج", p.code, "التكلفة المرجعية لا يمكن أن تكون سالبة.");
        if(p.finishedStorageCapacity!=null&&p.finishedStorageCapacity!==""&&(!Number.isFinite(Number(p.finishedStorageCapacity))||Number(p.finishedStorageCapacity)<0))add("error","منتج",p.code,"سعة التخزين النهائية غير صالحة.");
        if (p.holdingCostPerUnitPerDay != null && Number(p.holdingCostPerUnitPerDay) < 0) add("error", "منتج", p.code, "تكلفة تخزين المنتج لا يمكن أن تكون سالبة.");
        if (!p.compatibleMachineIds || !p.compatibleMachineIds.length) add("error", "منتج", p.code, "المنتج ليس له ماكينة متوافقة.");
        (p.compatibleMachineIds || []).forEach(function (id) { if (machineIds.indexOf(id) === -1) add("error", "منتج", p.code, "يرتبط بماكينة غير موجودة."); });
        if (!p.materialRequirements || !p.materialRequirements.length) add("error", "منتج", p.code, "لم يتم تحديد خامات للمنتج.");
        (p.materialRequirements || []).forEach(function (r) {
          if (materialIds.indexOf(r.materialId) === -1) add("error", "منتج", p.code, "يوجد استهلاك مرتبط بخامة غير موجودة.");
          if (!(Number(r.qtyPerUnit) > 0)) add("error", "منتج", p.code, "كمية استهلاك إحدى الخامات يجب أن تكون أكبر من صفر.");
        });
      });
      cache.machines.forEach(function (m) {
        if (!m.code || !m.name || !m.department) add("error", "ماكينة", m.code, "بيانات تعريف الماكينة الأساسية ناقصة.");
        if (m.capacity != null && (!(Number(m.capacity) > 0) || !m.capacityUnit)) add("error", "ماكينة", m.code, "الطاقة المرجعية المدخلة يجب أن تكون موجبة ومعها وحدة قياس.");
        if (!(Number(m.availableHoursPerDay) > 0 && Number(m.availableHoursPerDay) <= 24)) add("error", "ماكينة", m.code, "ساعات التشغيل اليومية يجب أن تكون بين أكثر من صفر و24.");
        var availability = m.availabilityFactor == null ? 1 : Number(m.availabilityFactor);
        var efficiency = m.efficiencyFactor == null ? 1 : Number(m.efficiencyFactor);
        if (!(availability > 0 && availability <= 1) || !(efficiency > 0 && efficiency <= 1)) add("error", "ماكينة", m.code, "معامل التوافر والكفاءة يجب أن يكون أكبر من صفر وحتى 1.");
        if (m.hourlyCost == null) add("warning", "ماكينة", m.code, "تكلفة ساعة التشغيل غير محددة؛ استكملها لحساب التكلفة التفصيلية.");
        if (m.hourlyCost != null && Number(m.hourlyCost) < 0) add("error", "ماكينة", m.code, "تكلفة ساعة التشغيل لا يمكن أن تكون سالبة.");
        (m.compatibleProductIds || []).forEach(function (id) { if (productIds.indexOf(id) === -1) add("error", "ماكينة", m.code, "ترتبط بمنتج غير موجود."); });
        if (!(m.compatibleProductIds || []).length) add("warning", "ماكينة", m.code, "لم يتم ربط الماكينة بأي منتج حتى الآن.");
      });
      cache.materials.forEach(function (m) {
        if (!m.code || !m.name || !m.unit) add("error", "خامة", m.code, "الكود والاسم ووحدة القياس حقول مطلوبة.");
        if (m.availableQty == null || !Number.isFinite(Number(m.availableQty)) || Number(m.availableQty) < 0) add("error", "خامة", m.code, "الكمية المتاحة غير محددة أو غير صالحة.");
        if (m.unitCost != null && Number(m.unitCost) < 0) add("error", "خامة", m.code, "تكلفة الوحدة لا يمكن أن تكون سالبة.");
        if (m.unitCost == null) add("warning", "خامة", m.code, "تكلفة وحدة الخامة غير محددة؛ استكملها لحساب تكلفة المواد.");
        if (m.storageCostPerUnitPerDay != null && Number(m.storageCostPerUnitPerDay) < 0) add("error", "خامة", m.code, "تكلفة تخزين الخامة لا يمكن أن تكون سالبة.");
      });
      cache.orders.forEach(function (o) {
        if (!o.orderNo || !o.customer || !o.orderDate || !o.dueDate) add("error", "طلب", o.orderNo, "رقم الطلب والعميل وتاريخ الطلب وموعد التسليم مطلوبة.");
        if (productIds.indexOf(o.productId) === -1) add("error", "طلب", o.orderNo, "الطلب يشير إلى منتج غير موجود.");
        if (!(Number(o.quantity) > 0)) add("error", "طلب", o.orderNo, "كمية الطلب يجب أن تكون أكبر من صفر.");
        if (o.orderDate && o.dueDate && o.dueDate < o.orderDate) add("error", "طلب", o.orderNo, "موعد التسليم يسبق تاريخ الطلب.");
        if (o.maxDelayDays != null && (!Number.isInteger(Number(o.maxDelayDays)) || Number(o.maxDelayDays) < 0)) add("error", "طلب", o.orderNo, "أقصى أيام التأخير يجب أن يكون عددًا صحيحًا غير سالب.");
        [o.unitSalePrice, o.latePenalty, o.shortagePenalty].forEach(function (value) { if (value != null && Number(value) < 0) add("error", "طلب", o.orderNo, "سعر البيع والغرامات لا يمكن أن تكون سالبة."); });
        if (o.hardConstraint && !o.mandatory) add("warning", "طلب", o.orderNo, "تم تفعيل القيد الصلب لطلب غير محدد كإلزامي؛ راجع الإعداد.");
      });
      var planningDefaults = getPlanningDefaults();
      cache.orders.forEach(function (o) {
        var product = byId("products", o.productId);
        if (!product) return;
        var shortagePenalty = o.shortagePenalty != null ? Number(o.shortagePenalty) : (planningDefaults.defaultShortagePenaltyPerUnit == null ? null : Number(planningDefaults.defaultShortagePenaltyPerUnit));
        var latePenalty = o.latePenalty != null ? Number(o.latePenalty) : (planningDefaults.defaultLatePenaltyPerUnitPerDay == null ? null : Number(planningDefaults.defaultLatePenaltyPerUnitPerDay));
        if (shortagePenalty == null) {
          add("warning", "طلب", o.orderNo, "لم تُحدد غرامة عجز للطلب أو قيمة افتراضية في الإعدادات.");
          return;
        }
        var costs = estimateUnitProductionAndMaterialCost(product);
        var delayDays = o.maxDelayDays != null ? Number(o.maxDelayDays) : (planningDefaults.planningHorizonDays == null ? null : Number(planningDefaults.planningHorizonDays));
        if (costs.machineCost == null || costs.materialCost == null || costs.materialStoragePerDay == null || delayDays == null || planningDefaults.planningHorizonDays == null || product.holdingCostPerUnitPerDay == null) {
          add("warning", "طلب", o.orderNo, "تعذر التحقق حسابيًا من كفاية غرامة العجز؛ يلزم استكمال تكلفة الماكينة والخامات والتخزين، وحد التأخير أو أفق التخطيط. افحص الشرط قبل التحسين.");
          return;
        }
        var lateWeight = planningDefaults.latePenaltyWeight == null ? 1 : Number(planningDefaults.latePenaltyWeight);
        var shortageWeight = planningDefaults.shortagePenaltyWeight == null ? 1 : Number(planningDefaults.shortagePenaltyWeight);
        var maxLateCost = (latePenalty == null ? 0 : latePenalty) * Math.max(0, delayDays) * lateWeight;
        var storageDays = Math.max(0, Number(planningDefaults.planningHorizonDays));
        var maxStorageCost = (Number(product.holdingCostPerUnitPerDay) + costs.materialStoragePerDay) * storageDays;
        var requiredPenalty = costs.machineCost + costs.materialCost + maxLateCost + maxStorageCost;
        var weightedShortagePenalty = shortagePenalty * shortageWeight;
        if (!(weightedShortagePenalty > requiredPenalty)) add("warning", "طلب", o.orderNo, "غرامة العجز الموزونة (" + weightedShortagePenalty.toFixed(3) + ") ليست أكبر من الحد التقديري لتكلفة الإنتاج والخامات والتأخير والتخزين (" + requiredPenalty.toFixed(3) + "). قد يفضّل Solver ترك وحدة غير منفذة إذا كان ذلك أوفر.");
      });
      cache.products.forEach(function (p) {
        if (p.scrapRate != null && (Number(p.scrapRate) < 0 || Number(p.scrapRate) >= 100)) add("error", "منتج", p.code, "نسبة الهالك يجب أن تكون من 0% إلى أقل من 100%.");
        (p.materialRequirements || []).forEach(function (r) {
          var scrap = r.scrapRate == null ? Number(p.scrapRate || 0) : Number(r.scrapRate);
          if (scrap < 0 || scrap >= 100) add("error", "منتج", p.code, "نسبة هالك خامة يجب أن تكون من 0% إلى أقل من 100%.");
        });
      });
      cache.materials.forEach(function (m) {
        if (m.minStock != null && Number(m.availableQty) < Number(m.minStock)) add("warning", "خامة", m.code, "الرصيد الحالي أقل من الحد الأدنى للمخزون المسجل. هذا تحذير فقط في الإصدار الأول.");
      });
      var receiptNumbers = {};
      cache.material_receipts.forEach(function (r) {
        if (!r.receiptNo || materialIds.indexOf(r.materialId) === -1 || !(Number(r.quantity) > 0) || !r.arrivalDate || isNaN(Date.parse(r.arrivalDate))) add("error", "توريد", r.receiptNo, "بيانات التوريد أو ارتباطه بالخامة غير صالح.");
        if (receiptNumbers[r.receiptNo]) add("error", "توريد", r.receiptNo, "رقم التوريد مكرر.");
        receiptNumbers[r.receiptNo] = true;
      });
      var openingProducts = {};
      cache.finished_goods_opening_stock.forEach(function (r) {
        if (productIds.indexOf(r.productId) === -1 || r.quantity == null || !Number.isFinite(Number(r.quantity)) || Number(r.quantity) < 0) add("error", "مخزون نهائي", r.id, "المنتج أو كمية المخزون الافتتاحي غير صالحين.");
        if (openingProducts[r.productId]) add("error", "مخزون نهائي", r.id, "يوجد أكثر من رصيد افتتاحي للمنتج نفسه.");
        openingProducts[r.productId] = true;
      });
      var pairSeen = {};
      cache.product_machine_options.forEach(function (r) {
        var product = byId("products", r.productId); var machine = byId("machines", r.machineId);
        var pair = r.productId + "::" + r.machineId;
        if (!product || !machine) add("error", "زوج منتج/ماكينة", r.id, "المنتج أو الماكينة غير موجود.");
        else if ((product.compatibleMachineIds || []).indexOf(r.machineId) === -1 || (machine.compatibleProductIds || []).indexOf(r.productId) === -1) add("error", "زوج منتج/ماكينة", r.id, "لا يمكن إعداد زوج غير متوافق؛ حدّث علاقة التوافق أولًا.");
        if (pairSeen[pair]) add("error", "زوج منتج/ماكينة", r.id, "يوجد أكثر من إعداد لنفس الزوج.");
        pairSeen[pair] = true;
        if(r.setupTimeHours!=null&&r.setupTimeHours!==""&&(!Number.isFinite(Number(r.setupTimeHours))||Number(r.setupTimeHours)<0||Number(r.setupTimeHours)>24))add("error","زوج منتج/ماكينة",r.id,"زمن الإعداد غير صالح.");
        if (r.sourceType === "pair_time" && (!(Number(r.productionTimeHours) > 0) || r.capacityPerHour != null)) add("error", "زوج منتج/ماكينة", r.id, "مصدر الزمن الخاص يتطلب زمنًا موجبًا ويمنع إدخال الطاقة معه.");
        if (r.sourceType === "pair_capacity" && (!(Number(r.capacityPerHour) > 0) || r.productionTimeHours != null)) add("error", "زوج منتج/ماكينة", r.id, "مصدر الطاقة الخاصة يتطلب طاقة موجبة ويمنع إدخال الزمن معها.");
      });
      var overrideSeen = {};
      cache.machine_capacity_overrides.forEach(function (r) {
        var machineExists = machineIds.indexOf(r.machineId) !== -1; var key = r.machineId + "::" + r.workDate;
        if (!machineExists || !r.workDate || isNaN(Date.parse(r.workDate)) || r.availableHours == null || Number(r.availableHours) < 0 || Number(r.availableHours) > 24) add("error", "ساعات يومية", r.id, "تعديل ساعات الماكينة غير صالح.");
        if (overrideSeen[key]) add("error", "ساعات يومية", r.id, "يوجد أكثر من تعديل ساعات للماكينة نفسها في التاريخ نفسه.");
        overrideSeen[key] = true;
      });
      return { errors: errors, warnings: warnings, passed: errors.length === 0 };
    });
  }
  function showValidation() {
    el("validationPanel").hidden = false;
    el("validationSummary").textContent = "جارٍ فحص البيانات المحفوظة...";
    el("validationDetails").innerHTML = "";
    validateAll().then(function (result) {
      var status = result.passed ? "جاهزة مبدئيًا" : "توجد أخطاء يجب تصحيحها";
      el("validationSummary").textContent = status + " · " + result.errors.length + " خطأ · " + result.warnings.length + " تحذير";
      var html = "";
      result.errors.forEach(function (item) { html += '<li class="validation-error"><strong>خطأ · ' + escapeHtml(item.entity) + ' ' + escapeHtml(item.code) + '</strong><span>' + escapeHtml(item.message) + '</span></li>'; });
      result.warnings.forEach(function (item) { html += '<li class="validation-warning"><strong>تحذير · ' + escapeHtml(item.entity) + ' ' + escapeHtml(item.code) + '</strong><span>' + escapeHtml(item.message) + '</span></li>'; });
      if (!html) html = '<li class="validation-success"><strong>لا توجد أخطاء أو تحذيرات.</strong><span>تم اجتياز فحوص البيانات الأساسية والعلاقات.</span></li>';
      el("validationDetails").innerHTML = html;
      el("validationPanel").classList.toggle("validation-passed", result.passed);
    }).catch(function (error) {
      el("validationSummary").textContent = "تعذر إكمال الفحص";
      el("validationDetails").innerHTML = '<li class="validation-error"><strong>خطأ في قراءة البيانات</strong><span>' + escapeHtml(error.message) + '</span></li>';
    });
  }

  function bindEvents() {
    el("addRecordButton").addEventListener("click", function () { showModal(activeType, null); });
    el("recordForm").addEventListener("submit", saveRecord);
    el("recordModalClose").addEventListener("click", closeModal);
    el("recordCancel").addEventListener("click", closeModal);
    el("recordModal").addEventListener("click", function (event) { if (event.target === el("recordModal")) closeModal(); });
    el("recordTableBody").addEventListener("click", function (event) {
      var button = event.target.closest("button[data-action]"); if (!button) return;
      var record = byId(activeType, button.getAttribute("data-id")); if (!record) return;
      if (button.getAttribute("data-action") === "edit") showModal(activeType, record);
      if (button.getAttribute("data-action") === "delete") deleteRecord(record.id);
    });
    el("recordSearch").addEventListener("input", function () { searchText = this.value.trim().toLowerCase(); renderCurrent(); });
    el("sortField").addEventListener("change", function () { sortState.field = this.value; renderCurrent(); });
    el("sortDirection").addEventListener("click", function () {
      sortState.direction = sortState.direction === "asc" ? "desc" : "asc";
      this.textContent = sortState.direction === "asc" ? "تصاعدي ↑" : "تنازلي ↓";
      renderCurrent();
    });
    el("validateDataButton").addEventListener("click", showValidation);
    el("validationClose").addEventListener("click", function () { el("validationPanel").hidden = true; });
    el("recordFormFields").addEventListener("click", function (event) {
      if (event.target.id === "addMaterialRow") {
        var container = el("materialRows");
        if (container) { var row = document.createElement("div"); row.innerHTML = materialRowHtml({ materialId: "", qtyPerUnit: "" }); container.appendChild(row.firstElementChild); }
      } else if (event.target.classList.contains("row-remove")) {
        var row = event.target.closest(".material-row");
        var container = el("materialRows");
        if (container.querySelectorAll(".material-row").length > 1) row.remove();
        else { row.querySelector(".material-row-id").value = ""; row.querySelector(".material-row-qty").value = ""; }
      }
    });
    global.addEventListener("keydown", function (event) { if (event.key === "Escape") closeModal(); });
  }

  function initialize() {
    bindEvents();
    var loadDashboard = function () {
      allData().then(updateDashboardCounts).catch(function (error) { notify("تعذر تحميل بيانات المصنع: " + error.message); });
    };
    // Hosted builds are locked behind the local account gate: reading data before
    // sign-in only produced an error alert on first visit.
    global.setTimeout(function () {
      if (global.FDISAccess && typeof global.FDISAccess.isLocked === "function" && global.FDISAccess.isLocked()) {
        global.addEventListener("fdis:account-ready", loadDashboard, { once: true });
        return;
      }
      loadDashboard();
    }, 0);
  }

  global.FDISDataManager = {
    supports: function (view) { return !!configs[view]; },
    open: open,
    validate: validateAll,
    showValidation: showValidation,
    refresh: function () { return allData().then(function () { renderCurrent(); updateDashboardCounts(); return cache; }); },
    getCache: function () { return cache; },
    updateDashboardCounts: updateDashboardCounts
  };
  initialize();
})(window);
