import express from "express";
import cookieParser from "cookie-parser";
import { detectCountry } from "./src/geo.js";
import { formatMoney } from "./src/money.js";

const app = express();
app.use(express.json());
app.use(cookieParser());

// مهم لو في Proxy/Cloudflare/Render
app.set("trust proxy", true);

// ملفات الموقع لازم تكون داخل public
app.use(express.static("public"));

// لينك واحد
app.get("/", (req, res) => res.redirect("/book.html"));

// نفس IDs الموجودة في book.html
const BOOKS = [
  { id: "b1", title: "أساسيات البرمجة الحديثة", priceEGP: 120, priceUSD: 4.0 },
  {
    id: "b2",
    title: "إتحاف المسلمين بما جاء في الصبر والصابرين",
    priceEGP: 110,
    priceUSD: 3.7,
  },
  { id: "b3", title: "سنة أولى زواج", priceEGP: 60, priceUSD: 2.1 },
];

// ✅ Middleware واحد فقط لتحديد الدولة/العملة
app.use((req, res, next) => {
  // 1) اختبار من الرابط (للتجربة)
  const testCC = String(req.query.cc || "").toUpperCase();
  if (testCC === "EG") {
    req.country = "EG";
    req.currency = "EGP";
    return next();
  }
  if (testCC === "US") {
    req.country = "US";
    req.currency = "USD";
    return next();
  }

  // 2) (اختياري) تثبيت عملة لو حبيت
  const manual = String(req.cookies.currency || "").toUpperCase();
  if (manual === "EGP" || manual === "USD") {
    req.currency = manual;
    req.country = manual === "EGP" ? "EG" : "US";
    return next();
  }

  // 3) الحقيقي: detect من IP/headers
  const country = String(detectCountry(req) || "EG").toUpperCase();
  req.country = country;

  // مصر فقط = EGP .. غير كده = USD
  req.currency = country === "EG" ? "EGP" : "USD";
  next();
});

// ✅ ملف ديناميكي يقرأه كل صفحات الموقع (مهم جدًا!)
app.get("/config.js", (req, res) => {
  const currency = (req.currency || "EGP").toUpperCase();
  const country = (req.country || "EG").toUpperCase();

  res.setHeader("Content-Type", "application/javascript; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(`window.__LOCALE__ = ${JSON.stringify({ country, currency })};`);
});

// ✅ API الأسعار
app.get("/api/prices", (req, res) => {
  const cur = (req.currency || "EGP").toUpperCase();
  const country = (req.country || "EG").toUpperCase();

  const items = BOOKS.map((b) => {
    const price = cur === "EGP" ? b.priceEGP : b.priceUSD;
    return {
      id: b.id,
      title: b.title,
      currency: cur,
      price,
      priceFormatted: formatMoney(price, cur, country),
    };
  });

  res.json({ country, currency: cur, items });
});

// (اختياري) تثبيت عملة من زر لاحقًا
app.post("/api/currency", (req, res) => {
  const cur = String(req.body?.currency || "").toUpperCase();
  if (cur !== "EGP" && cur !== "USD")
    return res.status(400).json({ ok: false });

  res.cookie("currency", cur, {
    sameSite: "lax",
    maxAge: 1000 * 60 * 60 * 24 * 90,
  });
  res.json({ ok: true, currency: cur });
});

// ✅ مهم: 0.0.0.0 عشان الموبايل يفتح من نفس الشبكة
app.listen(3000, "0.0.0.0", () => {
  console.log("✅ Open local:  http://localhost:3000/");
  console.log(
    "✅ Open phone:  http://YOUR_PC_IP:3000/  (مثال: http://192.168.1.9:3000/)",
  );
  console.log("🧪 Test EG:    http://localhost:3000/book.html?cc=EG");
  console.log("🧪 Test US:    http://localhost:3000/book.html?cc=US");
});
