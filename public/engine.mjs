import { fitsExtras } from "./preferences.mjs";
export const conditions = ["new", "refurbished", "used"];
export const money = (value) =>
  !Number.isFinite(value)
    ? "Unavailable"
    : new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
        maximumFractionDigits: Number.isInteger(value) ? 0 : 2,
      }).format(value);
export const escapeHTML = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
export const day = 86400000;
export function validOffer(offer, now = Date.now()) {
  const age = now - Date.parse(offer.seen);
  return (
    conditions.includes(offer.condition) &&
    Number.isFinite(offer.price) &&
    offer.price > 0 &&
    age >= -300000 &&
    age < day &&
    (!offer.ends || Date.parse(offer.ends) > now)
  );
}
export function matches(phone, needs) {
  const neededThrough = new Date().getUTCFullYear() + Number(needs.years || 0);
  const supported =
    !needs.years ||
    (phone.supportYears &&
      Number(String(phone.release || phone.releaseYear || "").slice(0, 4)) +
        phone.supportYears >
        neededThrough);
  return (
    fitsExtras(phone, needs) &&
    !phone.directory &&
    !phone.archival &&
    supported &&
    (!needs.os || needs.os === phone.os) &&
    (!needs.dex || phone.dex) &&
    phone.storage >= (needs.storage || 0) &&
    (!needs.hz || (Number.isFinite(phone.hz) && phone.hz >= needs.hz))
  );
}
export function shortlist(phones, offers, needs, now = Date.now()) {
  const rows = phones
    .filter((p) => matches(p, needs))
    .map((phone) => {
      const prices = offers
        .filter(
          (o) =>
            o.id === phone.id &&
            validOffer(o, now) &&
            (!needs.condition ||
              (needs.condition === "new-or-refurbished"
                ? ["new", "refurbished"].includes(o.condition)
                : o.condition === needs.condition)),
        )
        .sort((a, b) => a.price - b.price);
      return { phone, offer: prices[0] };
    });
  return {
    priced: rows
      .filter((r) => r.offer && r.offer.price <= needs.budget)
      .sort((a, b) => a.offer.price - b.offer.price),
    unknown: rows
      .filter((r) => !r.offer)
      .sort((a, b) => (a.phone.msrp ?? Infinity) - (b.phone.msrp ?? Infinity)),
    over: rows.filter((r) => r.offer && r.offer.price > needs.budget).length,
  };
}
export function trend(history, id, condition, price, now = Date.now()) {
  const rows = history
    .filter(
      (r) =>
        r.id === id &&
        r.condition === condition &&
        r.date < new Date(now).toISOString().slice(0, 10) &&
        Date.parse(r.date) >= now - 31 * day &&
        r.price > 0,
    )
    .sort((a, b) => a.date.localeCompare(b.date));
  if (
    rows.length < 7 ||
    Date.parse(rows.at(-1).date) - Date.parse(rows[0].date) < 6 * day ||
    now - Date.parse(rows.at(-1).date) > 3 * day
  )
    return null;
  const mean = (a) => a.reduce((n, x) => n + x.price, 0) / a.length;
  const baseline = mean(rows),
    elapsed = (Date.parse(rows.at(-2).date) - Date.parse(rows[1].date)) / day;
  const slope =
    (mean(rows.slice(-3)) - mean(rows.slice(0, 3))) / Math.max(1, elapsed);
  return {
    baseline,
    projected: Math.max(
      0,
      price + Math.max(-price * 0.2, Math.min(price * 0.2, slope * 7)),
    ),
    buy: price <= baseline * 0.95,
    days: rows.length,
  };
}

export const alertTargets = (p) =>
  p.legacyFeeds
    ? Array.from({ length: 40 }, (_, i) => (i + 1) * 50)
    : [100, 150, 200, 250, 300, 400, 500, 600, 750, 1000, 1250, 1500, 2000];
