function initComingSoonOverlay() {
  const overlay = document.getElementById("comingSoon");
  if (!overlay) return;

  // ==== إعدادات ====
  // ضع تاريخ نهاية الإغلاق (توقيت مصر غالبًا)
  const END_AT = new Date("2026-02-20T23:59:00"); // عدّل التاريخ
  // =================

  const timerWrap = document.getElementById("comingSoonTimer");
  const timerText = document.getElementById("comingSoonTime");

  function fmt(ms) {
    const s = Math.max(0, Math.floor(ms / 1000));
    const d = Math.floor(s / 86400);
    const h = Math.floor((s % 86400) / 3600);
    const m = Math.floor((s % 3600) / 60);
    return `${d}ي ${h}س ${m}د`;
  }

  function show() {
    overlay.classList.add("is-on");
    overlay.setAttribute("aria-hidden", "false");
    document.documentElement.style.overflow = "hidden"; // يمنع التمرير
  }

  function hide() {
    overlay.classList.remove("is-on");
    overlay.setAttribute("aria-hidden", "true");
    document.documentElement.style.overflow = "";
  }

  function tick() {
    const now = new Date();
    const remaining = END_AT.getTime() - now.getTime();

    if (remaining <= 0) {
      hide();
      return;
    }

    show();
    if (timerWrap && timerText) {
      timerWrap.hidden = false;
      timerText.textContent = fmt(remaining);
    }
  }

  // تحديث كل دقيقة
  tick();
  setInterval(tick, 60000);
}

document.addEventListener("DOMContentLoaded", initComingSoonOverlay);
