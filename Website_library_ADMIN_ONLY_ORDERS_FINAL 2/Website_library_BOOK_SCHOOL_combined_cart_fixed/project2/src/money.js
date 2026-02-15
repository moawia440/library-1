export function formatMoney(amount, currency, country = "EG") {
  const cur = String(currency || "EGP").toUpperCase();
  const c = String(country || "EG").toUpperCase();

  // اختار Locale مناسب
  const locale = c === "SA" ? "ar-SA" : "ar-EG";

  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency: cur,
      maximumFractionDigits: 0,
    }).format(Number(amount || 0));
  } catch {
    // fallback بسيط
    const label = cur === "SAR" ? "ر.س" : "جنيه";
    return `${amount} ${label}`;
  }
}
