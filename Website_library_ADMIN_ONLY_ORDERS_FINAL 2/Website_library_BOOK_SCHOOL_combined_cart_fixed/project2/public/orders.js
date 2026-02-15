import {
  db,
  isFirebaseReady,
  getCachedUser,
  logout,
  watchAuthState,
} from "./firebase.js";

import {
  collection,
  getDocs,
  query,
  orderBy,
  limit as qLimit,
  doc,
  getDoc,
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";

/* =========================
   Admin PIN (طبقة إضافية)
   ⚠️ ضع رمز قوي وغير مشهور
   ⚠️ هذا لا يغني عن Firestore Rules
========================= */
const ADMIN_PIN = "2580"; // غيّره لأي رقم/كلمة أنت فقط تعرفها
const PIN_SESSION_KEY = "admin_pin_ok_v1"; // sessionStorage

const $orders = document.getElementById("orders");
const $state = document.getElementById("state");
const $meta = document.getElementById("metaInfo");
const $q = document.getElementById("q");
const $status = document.getElementById("status");
const $limit = document.getElementById("limit");
const $refresh = document.getElementById("refreshBtn");
const $logout = document.getElementById("logoutBtn");
const $lock = document.getElementById("lockBtn");

/* =========================
   Helpers
========================= */
function fmtDate(ts) {
  try {
    const d = ts?.toDate ? ts.toDate() : ts ? new Date(ts) : null;
    if (!d) return "-";
    return d.toLocaleString("ar-EG");
  } catch {
    return "-";
  }
}

function money(n) {
  const x = Number(n);
  return Number.isFinite(x) ? x.toFixed(2) : "-";
}

function escapeHtml(s) {
  return String(s ?? "").replace(
    /[&<>"']/g,
    (m) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;",
      })[m],
  );
}

/* =========================
   Admin check (حقيقي)
   نقرأ role من users/{uid} مباشرة
========================= */
async function isAdminByFirestore(user) {
  if (!db || !user?.uid) return false;
  try {
    const ref = doc(db, "users", user.uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) return false;
    const role = snap.data()?.role;
    return role === "admin" || role === "superadmin";
  } catch (e) {
    console.warn("Admin role check failed:", e);
    return false;
  }
}

/* =========================
   PIN Gate
========================= */
function isPinOk() {
  return sessionStorage.getItem(PIN_SESSION_KEY) === "1";
}

function askForPin() {
  const pin = prompt("🔒 أدخل رمز الإدارة لعرض جميع الطلبات:");
  if (!pin) return false;

  if (pin === ADMIN_PIN) {
    sessionStorage.setItem(PIN_SESSION_KEY, "1");
    return true;
  }

  alert("❌ رمز غير صحيح.");
  return false;
}

/* =========================
   UI render
========================= */
function renderOrders(list) {
  const qText = ($q.value || "").trim().toLowerCase();
  const st = $status.value;

  const filtered = list.filter((o) => {
    if (st !== "all" && (o.status || "confirmed") !== st) return false;

    if (!qText) return true;
    const hay = [
      o.customer?.name,
      o.customer?.phone,
      o.shipping?.address,
      o.shipping?.governorate,
      o.shipping?.center,
      ...(o.items || []).map((i) => i.name),
    ]
      .join(" ")
      .toLowerCase();

    return hay.includes(qText);
  });

  $meta.textContent = `المعروض: ${filtered.length} / الإجمالي: ${list.length}`;
  if (filtered.length === 0) {
    $orders.hidden = true;
    $state.textContent = "لا توجد طلبات مطابقة.";
    return;
  }

  $state.textContent = "";
  $orders.hidden = false;

  $orders.innerHTML = filtered
    .map((o) => {
      const stBadge =
        (o.status || "confirmed") === "confirmed"
          ? `<span class="badge badge--ok">مؤكد</span>`
          : `<span class="badge badge--warn">غير مؤكد</span>`;

      const itemsHtml = (o.items || [])
        .map(
          (it) => `
          <div class="row">
            <div class="name">${escapeHtml(it.name)}</div>
            <div class="qty">x${escapeHtml(it.qty)}</div>
            <div class="price">${escapeHtml(money(it.price))}</div>
          </div>
        `,
        )
        .join("");

      return `
        <article class="order">
          <div class="order__top">
            <div>
              <div class="order__title">طلب #${escapeHtml(o.orderId || o.id || "-")}</div>
              <div class="meta">🕒 ${escapeHtml(fmtDate(o.createdAt))}</div>
            </div>
            ${stBadge}
          </div>

          <div class="order__grid">
            <div class="kv">
              <b>العميل</b>
              <span>${escapeHtml(o.customer?.name || "-")}</span>
            </div>
            <div class="kv">
              <b>الهاتف</b>
              <span>${escapeHtml(o.customer?.phone || "-")}</span>
            </div>
            <div class="kv">
              <b>العنوان</b>
              <span>${escapeHtml(o.shipping?.address || "-")}</span>
            </div>
            <div class="kv">
              <b>الإجمالي</b>
              <span>${escapeHtml(money(o.total ?? o.totals?.finalTotal ?? 0))}</span>
            </div>
          </div>

          <div class="items" aria-label="المنتجات">
            ${
              itemsHtml ||
              `<div class="row"><div class="name">لا يوجد عناصر</div></div>`
            }
          </div>
        </article>
      `;
    })
    .join("");
}

/* =========================
   Load
========================= */
const ADMIN_EMAILS = ["mo.moawia2008@gmail.com"]; // إيميلك الحقيقي فقط

async function loadOrders() {
  $orders.hidden = true;
  $state.textContent = "جارٍ تحميل الطلبات…";

  const lim = Number($limit.value || "50");
  const qy = query(
    collection(db, "orders"),
    orderBy("createdAt", "desc"),
    qLimit(lim),
  );

  const snap = await getDocs(qy);
  const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  renderOrders(list);
}

/* =========================
   Events
========================= */
$q.addEventListener("input", () => loadOrders().catch(console.error));
$status.addEventListener("change", () => loadOrders().catch(console.error));
$limit.addEventListener("change", () => loadOrders().catch(console.error));
$refresh.addEventListener("click", () => loadOrders().catch(console.error));
$logout.addEventListener("click", () => logout("index.html"));

if ($lock) {
  $lock.addEventListener("click", () => {
    try {
      sessionStorage.removeItem(PIN_SESSION_KEY);
    } catch {}
    location.reload();
  });
}

/* =========================
   Auth + Admin + PIN flow
========================= */
watchAuthState(async (state) => {
  if (!state?.user) {
    $orders.hidden = true;
    $state.textContent = "لازم تسجل دخول للإطلاع على الطلبات.";
    return;
  }

  // ✅ Admin check من Firestore (حماية حقيقية)
  const okAdmin = await isAdminByFirestore(state.user);
  if (!okAdmin) {
    $orders.hidden = true;
    $state.textContent = "هذه الصفحة للإدارة فقط.";
    return;
  }

  // ✅ PIN gate (طبقة إضافية)
  if (!isPinOk()) {
    $orders.hidden = true;
    $state.textContent = "🔒 أدخل رمز الإدارة لعرض الطلبات.";
    const okPin = askForPin();
    if (!okPin) return;
  }

  loadOrders().catch((e) => {
    console.error(e);
    $state.textContent = "حدث خطأ أثناء تحميل الطلبات.";
  });
});
