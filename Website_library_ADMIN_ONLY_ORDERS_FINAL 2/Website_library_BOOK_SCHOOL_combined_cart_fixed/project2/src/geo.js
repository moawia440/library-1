export function detectCountry(req) {
  // أشهر هيدرز بتطلع من الاستضافات
  const h =
    req.headers["x-vercel-ip-country"] ||
    req.headers["cf-ipcountry"] ||
    req.headers["x-country-code"] ||
    req.headers["x-appengine-country"] ||
    "";

  const country = String(h).trim().toUpperCase();
  if (country) return country;

  // Local / غير معروف
  return "EG";
}

export function countryToCurrency(country) {
  const c = String(country || "").toUpperCase();
  if (c === "SA") return "SAR";
  if (c === "EG") return "EGP";
  // لو دولة ثانية خليه افتراضي
  return "EGP";
}
