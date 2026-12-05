import { icon } from "../public/icons.mjs";
import { escapeHTML as e, money } from "../public/engine.mjs";
export const portrait = (p) =>
  p.brand === "Google"
    ? "lavender"
    : p.brand === "Apple"
      ? "silver"
      : "graphite";
export const brand =
  '<a class="brand" href="/" aria-label="Phonewise home">' +
  icon("mark") +
  '<span>Phone<span class="brand-light">wise</span></span></a>';
const links = [
  ["/finder/", "Phone finder"],
  ["/compare/", "Compare"],
  ["/prices/", "Price tracker"],
  ["/guides/", "Guides"],
];
export const navLinks = links
  .map(([u, l]) => '<a href="' + u + '">' + l + "</a>")
  .join("");
export function frame({ title, desc, body, path, origin, verify }) {
  return `<!doctype html><html lang="en" data-theme="dark"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${e(title)} | Phonewise</title><meta name="description" content="${e(desc)}"><meta name="color-scheme" content="dark light"><link rel="icon" href="/assets/mark.svg"><script src="/theme.js"></script><link rel="stylesheet" href="/style.css">${origin ? '<link rel="canonical" href="' + e(origin + path) + '">' : ""}${verify ? '<meta name="google-site-verification" content="' + e(verify) + '">' : ""}<meta property="og:title" content="${e(title)} | Phonewise"><meta property="og:description" content="${e(desc)}">${origin ? '<meta property="og:image" content="' + e(origin) + '/assets/hero.webp">' : ""}</head><body><a href="#main" class="skip">Skip to content</a><header><div class="wrap head">${brand}<nav aria-label="Main">${navLinks.replace('href="' + path + '"', 'aria-current="page" href="' + path + '"')}</nav><div class="head-actions"><button type="button" class="round" id="theme" aria-label="Switch color theme">${icon("sun")}</button><a class="navcta" href="/finder/">Find my phone</a><button class="round menu" id="menubtn" aria-expanded="false" aria-controls="mobilenav" aria-label="Navigation">${icon("menu")}</button></div></div><div id="mobilenav" hidden>${navLinks}<a href="/upgrade/">Upgrade check</a></div></header><main id="main">${body}</main><footer><div class="wrap foot">${brand}<div><a href="/method/">How we rank</a><a href="/privacy/">Privacy &amp; disclosures</a><a href="/dashboard/">Dashboard</a><button id="preferences" type="button">Privacy choices</button></div></div></footer><dialog id="consent"><form method="dialog"><h2>Privacy choices</h2><p>Allow optional analytics to help us improve Phonewise. Your quiz answers and personal quotes stay in this browser. Advertising has a separate consent process if enabled.</p><div class="actions"><button value="no" class="secondary">Decline analytics</button><button value="yes" class="primary">Allow analytics</button></div></form></dialog><script type="module" src="/app.mjs"></script></body></html>`;
}
export const intro = (k, h, p) =>
  `<div class="intro"><a class="crumb" href="/">Phonewise</a><span class="crumbsep">/</span><span class="crumb">${e(k)}</span><h1>${e(h)}</h1><p>${e(p)}</p></div>`;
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
        `<a class="phonecard" href="/phones/${p.id}/" data-brand="${e(p.brand)}"><div class="portrait ${portrait(p)}"><img loading="lazy" alt="" width="70" height="140" src="/assets/handset-${portrait(p)}.webp"></div><div><span class="micro">${e(p.brand)}</span><h3>${e(p.name)}</h3><p>${p.storage} GB · ${p.hz} Hz</p><small>Launch price <strong>${money(p.msrp)}</strong></small></div></a>`,
    )
    .join("");
}
export function home(phones) {
  const tools = [
    [
      "layers",
      "violet",
      "Compare phones",
      "See displays, battery, gaming and support side by side.",
      "/compare/",
    ],
    [
      "trend",
      "mint",
      "Track a price",
      "Compare buying conditions and follow a target price.",
      "/prices/",
    ],
    [
      "wallet",
      "peach",
      "Check your upgrade",
      "See whether a repair or another year makes more sense.",
      "/upgrade/",
    ],
  ];
  const picks = ["pixel-10a", "iphone-17e", "galaxy-a16-5g"].map((id) =>
    phones.find((p) => p.id === id),
  );
  return `<section class="hero wrap"><div class="stage"><picture><source media="(max-width:600px)" srcset="/assets/hero-mobile.webp"><img src="/assets/hero.webp" width="1280" height="853" fetchpriority="high" alt="Three illustrative phones in graphite, lavender and black"></picture></div><div class="hero-copy"><div class="eyebrow"><span class="bar"></span> Independent phone guide</div><h1>How much phone<br>do you <em>really</em> need?</h1><p>Find the lowest-priced phone that fits how you use it. See what you can skip, and whether it’s worth upgrading at all.</p><div class="actions"><a class="primary" href="/finder/">${icon("sliders")} Find my phone</a><a class="secondary" href="/compare/">${icon("layers")} Compare phones</a></div><div class="hero-meta">${icon("shield")} Commission-independent rankings</div></div></section><div class="wrap homebody"><section><div class="sectionline"><h2>Buying tools</h2><span class="rule"></span></div><div class="tools">${tools.map(([i, c, h, p, u]) => `<a class="tool" href="${u}"><span class="iconbox ${c}">${icon(i)}</span><div><h3>${h}</h3><p>${p}</p></div></a>`).join("")}</div></section><section><div class="sectionline"><div><span class="eyebrow">The catalog</span><h2>Explore phones</h2></div><a class="textlink" href="/phones/">Browse all ${phones.length} phones</a></div><div class="phonegrid">${cards(picks)}</div></section></div>`;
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
  ["release", "U.S. release"],
  ["notes", "Buying notes"],
];
export const val = (p, k) =>
  k === "support"
    ? e(p.support) +
      (p.supportYears
        ? " Approximate end year: " +
          (Number(p.release.slice(0, 4)) + p.supportYears) +
          "."
        : "")
    : k === "dex"
      ? p.dex
        ? "Supported"
        : "Unavailable"
      : k === "msrp"
        ? money(p.msrp)
        : e(p[k]);
export function table(a, b) {
  return `<div class="comparison"><table><caption>${e(a.name)} vs. ${e(b.name)}</caption><thead><tr><th scope="col">Feature</th><th scope="col">${e(a.name)}</th><th scope="col">${e(b.name)}</th></tr></thead><tbody>${compareRows.map(([k, l]) => '<tr><th scope="row">' + l + "</th><td>" + val(a, k) + "</td><td>" + val(b, k) + "</td></tr>").join("")}</tbody></table></div>`;
}
