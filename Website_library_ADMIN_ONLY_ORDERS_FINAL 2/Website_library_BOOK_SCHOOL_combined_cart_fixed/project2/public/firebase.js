import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  onAuthStateChanged,
  setPersistence,
  browserLocalPersistence,
  signOut,
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";

import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";

/**
 * ==========================================================
 *  Firebase Config (✅ بيانات مشروعك الحقيقية)
 * ==========================================================
 */
const firebaseConfig = {
  apiKey: "AIzaSyBfXFdkvEgc5zpGQI2mzphcERJo9KwCSl0",
  authDomain: "website-library-fixed-v4-fixed.firebaseapp.com",
  projectId: "website-library-fixed-v4-fixed",
  appId: "1:40537963941:web:b9b34249720d813fec7c4c",
  // (اختياري) لو احتجته لاحقًا:
  // storageBucket: "website-library-fixed-v4-fixed.appspot.com",
  // messagingSenderId: "40537963941",
};

function isConfigReady(cfg) {
  return (
    cfg &&
    typeof cfg.apiKey === "string" &&
    !cfg.apiKey.includes("YOUR_") &&
    typeof cfg.authDomain === "string" &&
    !cfg.authDomain.includes("YOUR_") &&
    typeof cfg.projectId === "string" &&
    !cfg.projectId.includes("YOUR_") &&
    typeof cfg.appId === "string" &&
    !cfg.appId.includes("YOUR_")
  );
}

let app = null;
let auth = null;
let db = null;

if (isConfigReady(firebaseConfig)) {
  app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = getFirestore(app);
} else {
  // ⚠️ لا نرمي Error حتى لا يتوقف الموقع — فقط نُبقي auth/db فارغين.
  console.warn(
    "[Firebase] Config is not set. Fill firebaseConfig in public/firebase.js to enable Google login.",
  );
}

/* =========================
   Helpers
========================= */
const provider = new GoogleAuthProvider();

export { auth, db };

export function isFirebaseReady() {
  return !!auth && !!db;
}

export function getCachedUser() {
  try {
    return JSON.parse(localStorage.getItem("user") || "null");
  } catch {
    return null;
  }
}

function saveUser(user, role = "user") {
  localStorage.setItem(
    "user",
    JSON.stringify({
      uid: user.uid,
      name: user.displayName,
      email: user.email,
      photo: user.photoURL,
      role,
    }),
  );
}

/**
 * تسجيل الدخول (لا يُستدعى تلقائيًا لتجنب popup-blocked)
 * ✅ يجب استدعاؤه من click handler
 */
export async function signInGoogleInteractive() {
  if (!isFirebaseReady()) {
    throw new Error("FIREBASE_NOT_CONFIGURED");
  }

  await setPersistence(auth, browserLocalPersistence);
  const res = await signInWithPopup(auth, provider);
  const role = await getOrCreateUser(res.user);
  saveUser(res.user, role);
  return { user: res.user, role };
}

/**
 * متابعة الحالة (لتحديث UI)
 */
export function watchAuthState(onChange) {
  if (!isFirebaseReady()) {
    onChange(null);
    return () => {};
  }

  return onAuthStateChanged(auth, async (user) => {
    if (!user) {
      localStorage.removeItem("user");
      onChange(null);
      return;
    }
    const role = await getOrCreateUser(user);
    saveUser(user, role);
    onChange({ user, role });
  });
}

async function getOrCreateUser(user) {
  const ref = doc(db, "users", user.uid);
  const snap = await getDoc(ref);

  if (!snap.exists()) {
    await setDoc(ref, {
      name: user.displayName || "",
      email: user.email || "",
      role: "user",
      createdAt: serverTimestamp(),
      lastLoginAt: serverTimestamp(),
    });
    return "user";
  }

  // تحديث آخر دخول (بدون تغيير بيانات حساسة)
  await setDoc(ref, { lastLoginAt: serverTimestamp() }, { merge: true });

  return (snap.data() && snap.data().role) || "user";
}

export async function logout(redirectTo = "index.html") {
  try {
    if (isFirebaseReady()) await signOut(auth);
  } finally {
    localStorage.removeItem("user");
    location.href = redirectTo;
  }
}

export function setupAuthUI() {
  const loginBtn = document.getElementById("btnGoogleLogin");
  const profileBtn = document.getElementById("profileBtn");
  const adminBtn = document.getElementById("adminBtn");

  const user = getCachedUser();

  if (!loginBtn && !profileBtn && !adminBtn) return;

  if (!user) {
    if (loginBtn) loginBtn.style.display = "";
    if (profileBtn) profileBtn.style.display = "none";
    if (adminBtn) adminBtn.style.display = "none";
    return;
  }

  if (loginBtn) loginBtn.style.display = "none";
  if (profileBtn) profileBtn.style.display = "inline-flex";

  if (adminBtn) {
    adminBtn.style.display =
      user.role === "admin" || user.role === "superadmin"
        ? "inline-flex"
        : "none";
  }
}
