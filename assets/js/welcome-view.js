/* Read-only welcome counts: no storage.put, no migrations or writes here. */
(function (global) {
  "use strict";
  var stores = ["products", "machines", "materials", "orders", "production_runs"];
  var ids = ["homeCountProducts", "homeCountMachines", "homeCountMaterials", "homeCountOrders", "homeCountRuns"];
  var latestRequest = 0;
  function display(id, value) { var node = document.getElementById(id); if (node) node.textContent = value; }
  function refresh() {
    var request = ++latestRequest;
    if (!global.FDISStorage || !global.FDISStorage.getAll) {
      display("homeNextStep", "التخزين المحلي غير متاح. تحقّق من فتح التطبيق في Brave.");
      return Promise.resolve(false);
    }
    return Promise.all(stores.map(function (store) { return global.FDISStorage.getAll(store); })).then(function (sets) {
      if (request !== latestRequest) return false;
      var counts = sets.map(function (rows) { return rows.length; });
      counts.forEach(function (value, i) { display(ids[i], value.toLocaleString("ar-EG")); });
      var next = counts.slice(0, 4).some(function (count) { return count === 0; })
        ? "الخطوة التالية: أكمل إدخال المنتجات والماكينات والخامات والطلبات، ثم افحص الجاهزية."
        : counts[4] === 0
          ? "الخطوة التالية: افحص جاهزية البيانات، ثم شغّل خطة الإنتاج واحفظها إذا كانت مناسبة للمراجعة."
          : "الخطوة التالية: راجع خطتك المحفوظة، أو جرّب سيناريو «ماذا لو» وأنشئ تقريرًا.";
      display("homeNextStep", next);
      return true;
    }).catch(function (error) {
      if (request !== latestRequest) return false;
      ids.forEach(function (id) { display(id, "—"); });
      display("homeNextStep", "تعذّرت قراءة بياناتك المحلية: " + (error && error.message ? error.message : "خطأ غير معروف"));
      return false;
    });
  }
  global.FDISWelcome = { refresh: refresh };
})(window);
