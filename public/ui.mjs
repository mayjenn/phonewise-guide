import { escapeHTML as e, money, conditions } from "./engine.mjs";
export const get = (key, initial) => {
  try {
    return JSON.parse(localStorage.getItem("pw-" + key)) ?? initial;
  } catch {
    return initial;
  }
};
export const save = (key, value) => {
  try {
    localStorage.setItem("pw-" + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
};
export const opts = (rows, selected) =>
  rows
    .map(
      ([v, t]) =>
        '<option value="' +
        e(v) +
        '" ' +
        (String(v) === String(selected) ? "selected" : "") +
        ">" +
        e(t) +
        "</option>",
    )
    .join("");
export const field = (label, name, html) =>
  '<label class="field">' +
  label +
  html
    .replace("<select", '<select name="' + name + '"')
    .replace("<input", '<input name="' + name + '"') +
  "</label>";
export const num = (label, name, value, min = 0) =>
  field(
    label,
    name,
    '<input required type="number" step="0.01" min="' +
      min +
      '" max="100000" value="' +
      e(value) +
      '">',
  );
export const select = (label, name, rows, current) =>
  field(label, name, "<select>" + opts(rows, current) + "</select>");
export const cap = (t) => t[0].toUpperCase() + t.slice(1);
export const condOpts = conditions.map((c) => [c, cap(c)]);
export const personal = () =>
  get("quotes", []).filter((x) => x.origin === "personal");
export const allOffers = (market) => [...market.offers, ...personal()];
export const displayOffers = (market) => [
  ...allOffers(market),
  ...(market.listings || []),
];
export const event = (name, params = {}) => {
  if (window.gtag && get("analytics", false))
    window.gtag("event", name, params);
};
export function offerText(o) {
  const at = e(
    new Date(o.seen).toLocaleString(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
    }),
  );
  const source = o.origin === "personal" ? "Your quote" : e(o.seller);
  return (
    "<strong>" +
    money(o.price) +
    "</strong> · " +
    cap(o.condition) +
    " · " +
    source +
    '<br><span class="small muted">Observed ' +
    at +
    " · Shipping included, before tax</span>" +
    (o.url
      ? ' · <a href="' + e(o.url) + '" rel="noopener">Check retailer</a>'
      : "")
  );
}
