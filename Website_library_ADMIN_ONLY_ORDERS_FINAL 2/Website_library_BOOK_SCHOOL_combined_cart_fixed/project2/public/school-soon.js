// ================= Coming Soon Overlay =================
(function () {
  const overlay = document.getElementById("comingSoonOverlay");
  if (!overlay) return;

  const enabled = (overlay.getAttribute("data-enabled") || "true") === "true";
  const until = overlay.getAttribute("2026-02-13"); // "2026-02-13" مثلاً

  // لو محدد تاريخ انتهاء وخلص: اقفل الأوفرلاي
  if (until) {
    const end = new Date(until + "T23:59:59");
    if (Date.now() > end.getTime()) {
      overlay.classList.remove("is-on");
      overlay.style.display = "none";
      return;
    }
  }

  if (!enabled) {
    overlay.classList.remove("is-on");
    overlay.style.display = "none";
    return;
  }

  // شغّل الأوفرلاي
  overlay.classList.add("is-on");

  // اقفل التمرير والتفاعل في الصفحة تحت
  const prevOverflow = document.documentElement.style.overflow;
  document.documentElement.style.overflow = "hidden";

  // زر تلميح (لو حابب لما يدوس ينزل للفوتر/أقسام أخرى أو يفتح لينك)
  const hint = document.getElementById("soonScrollHint");
  if (hint) {
    hint.addEventListener("click", () => {
      // مثال: يفتح الصفحة الرئيسية بدل صفحة الأدوات
      // غيّر الرابط حسب مشروعك:
      window.location.href = "./index.html#services";
    });
  }

  // تنظيف لو احتجت لاحقاً (لو قفلت الأوفرلاي يدويًا)
  window.__disableComingSoon = function () {
    overlay.classList.remove("is-on");
    overlay.style.display = "none";
    document.documentElement.style.overflow = prevOverflow || "";
  };
})();
