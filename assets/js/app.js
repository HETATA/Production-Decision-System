(function () {
  "use strict";

  var moduleInfo = {
    factory: { title: "تعريف المصنع", description: "النموذج الحالي يدعم مصنعًا واحدًا ضمن مساحة عمل المتصفح.", badge: "نطاق الاستخدام", icon: "i-building", headline: "المصنع الذي تخطط له", body: "أدخل المنتجات والماكينات والخامات والطلبات في الصفحات المخصصة. الماكينات بدائل لإنتاج المنتج كاملًا وليست مراحل متتابعة، ولا يوجد تتبع WIP أو ربط آلي مع أنظمة المصنع.", tiles: ["المنتجات والطلبات", "الماكينات والخامات", "التحقق ثم التخطيط"] },
    products: { title: "المنتجات", description: "مساحة مخصصة لتعريف المنتجات ووحدات القياس ومكونات كل منتج.", badge: "قريبًا", icon: "i-box", headline: "كل منتج له تعريف واضح ومواصفات قابلة للربط.", body: "ستُضاف سجلات المنتجات وحقولها وعلاقاتها بالخامات والماكينات في مرحلة بناء بيانات المصنع.", tiles: ["قائمة المنتجات", "مواصفات المنتج", "الخامات المرتبطة"] },
    machines: { title: "الماكينات", description: "إدارة الماكينات والأقسام والطاقة الإنتاجية والتوافق مع المنتجات.", badge: "قريبًا", icon: "i-cog", headline: "كوّن صورة دقيقة عن موارد المصنع.", body: "سيتم لاحقًا إضافة بيانات الماكينات وساعات التشغيل والكفاءة والتوقفات والمنتجات المتوافقة.", tiles: ["سجل الماكينات", "القدرات التشغيلية", "التوافق والصيانة"] },
    materials: { title: "الخامات", description: "تعريف المواد الخام والأرصدة والتكاليف ومعدلات الاستهلاك.", badge: "قريبًا", icon: "i-layers", headline: "اربط كل منتج باحتياجاته من الخامات.", body: "سيتم بناء سجل الخامات والمخزون الابتدائي ووحدات القياس ومعدلات الاستهلاك في مرحلة البيانات.", tiles: ["دليل الخامات", "الأرصدة المتاحة", "معدلات الاستهلاك"] },
    orders: { title: "طلبات العملاء", description: "مساحة لإدارة الطلبات والكميات والأولويات ومواعيد التسليم.", badge: "قريبًا", icon: "i-clipboard", headline: "اجمع الطلبات في مكان واحد.", body: "ستُضاف بيانات العملاء والمنتجات المطلوبة والكميات والتواريخ والأولويات عند تنفيذ طبقة البيانات.", tiles: ["قائمة الطلبات", "مواعيد التسليم", "الأولويات"] },
    capacity: { title: "الطاقة الإنتاجية", description: "تحديد الوقت المتاح والطاقة اليومية لكل ماكينة أو مورد.", badge: "قريبًا", icon: "i-gauge", headline: "حوّل ساعات التشغيل إلى طاقة قابلة للقياس.", body: "سيتم إعداد تقويم الورديات وأيام العمل والتوقفات والطاقة المتاحة بعد تعريف الماكينات.", tiles: ["ساعات التشغيل", "الورديات والتقويم", "التوافر والكفاءة"] },
    constraints: { title: "القيود", description: "تعريف الحدود الإلزامية والقيود المرنة التي تؤثر على التشغيل.", badge: "مرحلة لاحقة", icon: "i-sliders", headline: "اجعل حدود المصنع واضحة قبل التخطيط.", body: "لن تُفعّل القيود أو تُرسل إلى أي Solver في هذه المرحلة. هذه مساحة واجهة تمهيدية فقط.", tiles: ["قيود الموارد", "قيود الطلبات", "القيود المرنة"] },
    objectives: { title: "أهداف التحسين", description: "تحديد أولويات المصنع وطريقة المفاضلة بين التكلفة والتسليم والموارد.", badge: "مرحلة لاحقة", icon: "i-chart", headline: "حدّد ما الذي يعنيه الحل الأفضل لمصنعك.", body: "سيتم إعداد الأهداف والأوزان والتطبيع الرياضي بعد اكتمال البيانات والقيود. لا توجد حسابات هنا.", tiles: ["تقليل التكلفة", "الالتزام بالتسليم", "استغلال الموارد"] },
    production: { title: "خطة الإنتاج", description: "عرض خطة الإنتاج الناتجة عن نموذج التخطيط بعد اكتمال تنفيذه.", badge: "لاحقًا", icon: "i-file", headline: "خطة إنتاج مبنية على بيانات المصنع.", body: "لن تظهر خطة إنتاج قبل بناء نموذج التخطيط وتشغيل محرك التحسين في المرحلة المخصصة لذلك.", tiles: ["توزيع الكميات", "خطة الأيام", "احتياجات الموارد"] },
    scenarios: { title: "السيناريوهات", description: "مقارنة بدائل التشغيل ودراسة أثر تغير الظروف.", badge: "لاحقًا", icon: "i-branch", headline: "قارن البدائل قبل اعتماد القرار.", body: "ستُضاف السيناريوهات وإعادة التخطيط بعد اكتمال محرك تخطيط الإنتاج.", tiles: ["الوضع الأساسي", "بدائل التشغيل", "مقارنة النتائج"] },
    reports: { title: "التقارير", description: "مساحة التقارير ومؤشرات الأداء وملخصات نتائج التخطيط.", badge: "لاحقًا", icon: "i-chart", headline: "تقارير واضحة من بيانات قابلة للتحقق.", body: "ستُبنى التقارير على بيانات فعلية ونتائج محسوبة، ولن نعرض أرقامًا تجريبية على أنها نتائج مصنع حقيقية.", tiles: ["ملخص التشغيل", "مؤشرات الأداء", "تصدير التقارير"] }
  };

  var panels = document.querySelectorAll(".view-panel");
  var navButtons = document.querySelectorAll(".nav-item[data-view]");
  var breadcrumbCurrent = document.getElementById("breadcrumbCurrent");
  var sidebar = document.getElementById("sidebar");
  var scrim = document.getElementById("mobileScrim");
  var toast = document.getElementById("toast");
  var toastTimer = null;

  function showToast(message) {
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toast.classList.remove("show"); }, 2600);
  }

  function closeMobileNav() {
    sidebar.classList.remove("open");
    scrim.classList.remove("show");
  }

  function navigate(view) {
    if (view === "welcome") {
      panels.forEach(function (panel) { panel.classList.toggle("active", panel.id === "view-welcome"); });
      breadcrumbCurrent.textContent = "الرئيسية";
      if (window.FDISWelcome) window.FDISWelcome.refresh();
    } else if (view === "settings") {
      panels.forEach(function (panel) { panel.classList.toggle("active", panel.id === "view-settings"); });
      breadcrumbCurrent.textContent = "الإعدادات";
    } else if (view === "dashboard") {
      panels.forEach(function (panel) { panel.classList.toggle("active", panel.id === "view-dashboard"); });
      breadcrumbCurrent.textContent = "لوحة التحكم";
    } else if (view === "reports") {
      panels.forEach(function (panel) { panel.classList.toggle("active", panel.id === "view-reports"); });
      breadcrumbCurrent.textContent = "التقارير";
      if (window.FDISReportView) window.FDISReportView.open();
    } else if (view === "performance") {
      panels.forEach(function (panel) { panel.classList.toggle("active", panel.id === "view-performance"); });
      breadcrumbCurrent.textContent = "اختبارات الأداء";
      if (window.FDISPerformanceView) window.FDISPerformanceView.open();
    } else if (view === "scenarios") {
      panels.forEach(function (panel) { panel.classList.toggle("active", panel.id === "view-scenarios"); });
      breadcrumbCurrent.textContent = "السيناريوهات";
      if (window.FDISScenarioView && window.FDISScenarioView.open) window.FDISScenarioView.open();
    } else if (view === "production") {
      panels.forEach(function (panel) { panel.classList.toggle("active", panel.id === "view-production"); });
      breadcrumbCurrent.textContent = "خطة الإنتاج";
      if (window.FDISProductionView && window.FDISProductionView.open) window.FDISProductionView.open();
    } else if (window.FDISDataManager && window.FDISDataManager.supports(view)) {
      panels.forEach(function (panel) { panel.classList.toggle("active", panel.id === "view-data-manager"); });
      breadcrumbCurrent.textContent = ({ products: "المنتجات", machines: "الماكينات", materials: "الخامات", orders: "طلبات العملاء", material_receipts: "التوريدات المستقبلية", finished_goods_opening_stock: "مخزون المنتج النهائي", product_machine_options: "زمن/طاقة المنتج والماكينة", machine_capacity_overrides: "ساعات الماكينات حسب اليوم" })[view] || "بيانات المصنع";
      window.FDISDataManager.open(view);
    } else if (moduleInfo[view]) {
      var data = moduleInfo[view];
      panels.forEach(function (panel) { panel.classList.toggle("active", panel.id === "view-placeholder"); });
      document.getElementById("moduleTitle").textContent = data.title;
      document.getElementById("moduleDescription").textContent = data.description;
      document.getElementById("moduleBadge").textContent = data.badge;
      document.getElementById("moduleIcon").innerHTML = '<svg><use href="#' + data.icon + '"></use></svg>';
      document.getElementById("moduleHeadline").textContent = data.headline;
      document.getElementById("moduleBody").textContent = data.body;
      document.getElementById("tileOneTitle").textContent = data.tiles[0];
      document.getElementById("tileTwoTitle").textContent = data.tiles[1];
      document.getElementById("tileThreeTitle").textContent = data.tiles[2];
      breadcrumbCurrent.textContent = data.title;
    } else {
      return;
    }
    navButtons.forEach(function (button) {
      button.classList.toggle("active", button.getAttribute("data-view") === view);
    });
    closeMobileNav();
    window.dispatchEvent(new CustomEvent("fdis:navigate", { detail: { view: view } }));
    window.scrollTo(0, 0);
  }

  navButtons.forEach(function (button) {
    button.addEventListener("click", function () { navigate(button.getAttribute("data-view")); });
  });

  document.querySelectorAll("[data-go]").forEach(function (button) {
    button.addEventListener("click", function () {
      navigate(button.getAttribute("data-go"));
      if (button.hasAttribute("data-welcome-check")) {
        var check = document.getElementById("planCheck");
        if (check) check.focus();
      }
    });
  });

  document.getElementById("menuButton").addEventListener("click", function () {
    sidebar.classList.add("open");
    scrim.classList.add("show");
  });
  document.getElementById("sidebarClose").addEventListener("click", closeMobileNav);
  scrim.addEventListener("click", closeMobileNav);

  var modal = document.getElementById("helpModal");
  function openHelp() { modal.classList.add("open"); modal.setAttribute("aria-hidden", "false"); document.getElementById("helpDone").focus(); }
  function closeHelp() { modal.classList.remove("open"); modal.setAttribute("aria-hidden", "true"); document.getElementById("helpButton").focus(); }
  document.getElementById("helpButton").addEventListener("click", openHelp);
  document.getElementById("helpRestartInteractive").addEventListener("click", function () {
    closeHelp();
    if (window.FDISOnboarding) window.FDISOnboarding.restartGuided();
  });
  document.getElementById("helpWelcomeSlides").addEventListener("click", function () {
    closeHelp();
    if (window.FDISOnboarding) window.FDISOnboarding.open();
  });
  document.getElementById("helpClose").addEventListener("click", closeHelp);
  document.getElementById("helpDone").addEventListener("click", closeHelp);
  modal.addEventListener("click", function (event) { if (event.target === modal) closeHelp(); });
  document.addEventListener("keydown", function (event) { if (event.key === "Escape") { closeHelp(); closeMobileNav(); } });

  function initializeLocalStorage() {
    if (!window.FDISStorage || typeof window.FDISStorage.initialize !== "function") {
      showToast("تعذر تهيئة طبقة التخزين المحلية.");
      return;
    }
    window.FDISStorage.initialize().then(function () {
      if (window.FDISDataManager && typeof window.FDISDataManager.refresh === "function") return window.FDISDataManager.refresh();
    }).then(function () {
      if (window.FDISWelcome) window.FDISWelcome.refresh();
      if (window.FDISDataTools && window.FDISDataTools.refreshFullDemoBadge) window.FDISDataTools.refreshFullDemoBadge().catch(function () {});
      document.documentElement.setAttribute("data-storage", "ready");
      window.dispatchEvent(new Event("fdis:storage-ready"));
      var storageStatus = document.getElementById("storageStatus");
      if (storageStatus) { storageStatus.textContent = "جاهز"; storageStatus.classList.add("green-value"); }
    }).catch(function (error) {
      document.documentElement.setAttribute("data-storage", "unavailable");
      var storageStatus = document.getElementById("storageStatus");
      if (storageStatus) { storageStatus.textContent = "غير متاح"; storageStatus.classList.remove("green-value"); }
      var message = error && error.message ? error.message : "سبب غير معروف";
      showToast("الواجهة تعمل، لكن التخزين المحلي لم يتهيأ: " + message);
    });
  }

  var protocolNode=document.getElementById("runtimeProtocol"),connectionNode=document.getElementById("runtimeConnection");
  if (protocolNode) protocolNode.textContent=window.FDISHosted?window.location.protocol+"//":"file://";
  if (connectionNode) connectionNode.textContent=window.FDISHosted?"يلزم لتحميل الموقع":"غير مطلوب لفتح الملفات";
  if (!window.FDISHosted) initializeLocalStorage();
  else window.addEventListener("fdis:account-ready", initializeLocalStorage);
  window.FDISApp = { navigate: navigate, showToast: showToast };
})();
