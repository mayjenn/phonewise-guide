import { escapeHTML as e, money } from "./engine.mjs";
export const portrait = (p) =>
  p.brand === "Google"
    ? "lavender"
    : p.brand === "Apple"
      ? "silver"
      : "graphite";
export const sources = (urls) =>
  '<div class="sources"><h3>Sources</h3>' +
  urls
    .map(
      (u, i) =>
        '<a href="' +
        e(u) +
        '">' +
        e(new URL(u).hostname.replace(/^www\./, "")) +
        " · " +
        (i + 1) +
        "</a>",
    )
    .join("") +
  "</div>";
export function cards(rows) {
  return rows
    .map(
      (p) =>
        `<a class="phonecard" href="/phones/${p.id}/" data-brand="${e(p.brand)}"><div class="portrait ${portrait(p)}"><img loading="lazy" alt="" width="70" height="140" src="/assets/handset-${portrait(p)}.webp"></div><div><span class="micro">${e(p.brand)}</span><h3>${e(p.name)}</h3><p>${[p.storage ? p.storage + " GB" : null, p.hz ? p.hz + " Hz" : null].filter(Boolean).join(" · ") || e(p.chip || p.os)}</p><small>${p.directory ? "Regional hardware record" : p.msrp ? "Launch price <strong>" + money(p.msrp) + "</strong>" : "Launch price unavailable"}</small></div></a>`,
    )
    .join("");
}
export const compareRows = [
  ["os", "Operating system"],
  ["storage", "Base storage (GB)"],
  ["msrp", "U.S. launch price"],
  ["display", "Display"],
  ["hz", "Maximum refresh rate (Hz)"],
  ["chip", "Chipset"],
  ["gaming", "Gaming evidence"],
  ["emulation", "Emulation evidence"],
  ["battery", "Battery evidence"],
  ["dex", "Samsung DeX"],
  ["support", "Software support"],
  ["models", "Regional model numbers"],
  ["release", "Release date / year"],
  ["notes", "Buying notes"],
];
export function val(p, k) {
  if (k === "models")
    return p.models?.length
      ? e(p.models.join(", "))
      : p.directory
        ? "See device source"
        : "See U.S. manufacturer source";
  if (k === "release") return e(p.release || p.releaseYear || "Unverified");
  if (k === "support" && p.supportYears) {
    const year = Number(String(p.release || p.releaseYear || "").slice(0, 4));
    return (
      e(p.support) +
      (year ? " Approximate end year: " + (year + p.supportYears) + "." : "")
    );
  }
  if (k === "storage" && p.directory && p.storageOptions)
    return e(p.storageOptions) + " (documented variants)";
  if (p[k] === null || p[k] === undefined || p[k] === "") return "Unverified";
  if (k === "dex") return p.dex ? "Supported" : "Unavailable";
  if (k === "msrp") return money(p.msrp);
  return e(p[k]);
}
export function table(a, b) {
  return `<div class="comparison"><table><caption>${e(a.name)} vs. ${e(b.name)}</caption><thead><tr><th scope="col">Feature</th><th scope="col">${e(a.name)}</th><th scope="col">${e(b.name)}</th></tr></thead><tbody>${compareRows.map(([k, l]) => '<tr><th scope="row">' + l + "</th><td>" + val(a, k) + "</td><td>" + val(b, k) + "</td></tr>").join("")}</tbody></table></div>`;
}
