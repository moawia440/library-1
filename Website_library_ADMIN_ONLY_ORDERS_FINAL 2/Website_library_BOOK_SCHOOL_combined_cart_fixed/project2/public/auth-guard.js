import {
  isFirebaseReady,
  getCachedUser,
  signInGoogleInteractive,
  watchAuthState,
  setupAuthUI,
} from "./firebase.js";

/**
 * ==========================================================
 *  Auth Guard
 *  - لا يمنع فتح الموقع
 *  - يمنع الطلب/إتمام الطلب إلا بعد تسجيل Google
 *  - لا يعمل Popup إلا بعد ضغط المستخدم (لمنع popup-blocked)
 * ==========================================================
 */

const $ = (s) => document.querySelector(s);

function openModal(title, bodyHtml, actions = []) {
  const modal = $("#modal");
  if (!modal) {
    // fallback
    alert(title + "\n\n" + bodyHtml.replace(/<[^>]+>/g, ""));
    return;
  }

  const t = $("#modalTitle");
  const b = $("#modalBody");
  const a = $("#modalActions");

  if (t) t.textContent = title || "تنبيه";
  if (b) b.innerHTML = bodyHtml || "";
  if (a) {
    a.innerHTML = "";
    actions.forEach((btn) => a.appendChild(btn));
  }

  modal.setAttribute("aria-hidden", "false");
  modal.classList.add("is-open");
}

function closeModal() {
  const modal = $("#modal");
  if (!modal) return;
  modal.setAttribute("aria-hidden", "true");
  modal.classList.remove("is-open");
}

function buildBtn(text, className, onClick) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = className || "btn btn--primary";
  btn.textContent = text;
  btn.addEventListener("click", onClick);
  return btn;
}

function requireLoginMessage() {
  const cfgMissing = !isFirebaseReady();
  return cfgMissing
    ? `
      <p>⚠️ تسجيل الدخول بجوجل غير مُفعّل لأن بيانات Firebase غير مُضافة بعد.</p>
      <p>افتح الملف <b>public/firebase.js</b> وضع بيانات مشروعك من Firebase Console.</p>
      <p>بعدها سيعمل زر تسجيل الدخول تلقائيًا بدون أخطاء.</p>
    `
    : `
      <p>لازم تسجّل دخولك بحساب Google قبل تنفيذ الطلب.</p>
      <p>اضغط "تسجيل الدخول" لإكمال العملية.</p>
    `;
}

async function ensureSignedIn() {
  const u = getCachedUser();
  if (u) return u;

  // لو Firebase مش جاهز، نوقف هنا لكن بدون كراش
  if (!isFirebaseReady()) {
    throw new Error("FIREBASE_NOT_CONFIGURED");
  }

  const { user, role } = await signInGoogleInteractive();
  return { uid: user.uid, email: user.email, name: user.displayName, role };
}

function interceptAction(el, handler) {
  if (!el) return;
  el.addEventListener("click", async (e) => {
    e.preventDefault();

    try {
      await ensureSignedIn();
      closeModal();
      handler();
    } catch (err) {
      // اعرض رسالة + زر تسجيل
      const loginBtn = buildBtn("تسجيل الدخول بجوجل", "btn btn--primary", async () => {
        try {
          await ensureSignedIn();
          closeModal();
          handler();
        } catch (e2) {
          if (String(e2.message) === "FIREBASE_NOT_CONFIGURED") {
            openModal("تنبيه", requireLoginMessage(), [buildBtn("حسنًا", "btn btn--ghost", closeModal)]);
          } else {
            openModal("خطأ", `<p>تعذّر تسجيل الدخول: <b>${e2.code || e2.message}</b></p>`, [
              buildBtn("إغلاق", "btn btn--ghost", closeModal),
            ]);
          }
        }
      });

      const cancelBtn = buildBtn("إلغاء", "btn btn--ghost", closeModal);

      openModal("تسجيل الدخول مطلوب", requireLoginMessage(), isFirebaseReady() ? [loginBtn, cancelBtn] : [cancelBtn]);
    }
  });
}

/* =========================
   Boot
========================= */
document.addEventListener("DOMContentLoaded", () => {
  // تحديث واجهة الأزرار (لو موجودة)
  try {
    setupAuthUI();
    watchAuthState(() => setupAuthUI());
  } catch {}

  // زر تسجيل الدخول في النافبار (لو المستخدم ضغطه)
  const loginBtn = $("#btnGoogleLogin");
  if (loginBtn) {
    loginBtn.addEventListener("click", async () => {
      try {
        await ensureSignedIn();
        setupAuthUI();
      } catch (e) {
        openModal("تنبيه", requireLoginMessage(), [buildBtn("إغلاق", "btn btn--ghost", closeModal)]);
      }
    });
  }

  // 1) أزرار معروفة في school.html
  const toCheckout = $("#toCheckout");
  interceptAction(toCheckout, () => (location.href = "checkout.html"));

  const sendWA = $("#sendWA");
  interceptAction(sendWA, () => {
    // اترك تنفيذ sendWA الأصلي لو موجود
    const ev = new Event("auth-ok-sendwa");
    window.dispatchEvent(ev);
  });

  // 2) أي زر/لينك عليه data-require-auth
  document.querySelectorAll("[data-require-auth]").forEach((el) => {
    interceptAction(el, () => {
      // بعد التحقق: نفّذ التنقل الطبيعي
      const href = el.getAttribute("href");
      if (href) location.href = href;
    });
  });

  // 3) منع إرسال فورم الطلب بدون تسجيل (مثلاً checkoutForm)
  const checkoutForm = $("#checkoutForm");
  if (checkoutForm) {
    checkoutForm.addEventListener("submit", async (e) => {
      try {
        await ensureSignedIn();
      } catch (err) {
        e.preventDefault();
        const loginBtn2 = buildBtn("تسجيل الدخول بجوجل", "btn btn--primary", async () => {
          try {
            await ensureSignedIn();
            closeModal();
            checkoutForm.requestSubmit();
          } catch {
            openModal("تنبيه", requireLoginMessage(), [buildBtn("إغلاق", "btn btn--ghost", closeModal)]);
          }
        });
        openModal("تسجيل الدخول مطلوب", requireLoginMessage(), isFirebaseReady() ? [loginBtn2, buildBtn("إلغاء","btn btn--ghost", closeModal)] : [buildBtn("إغلاق","btn btn--ghost", closeModal)]);
      }
    });
  }
});
