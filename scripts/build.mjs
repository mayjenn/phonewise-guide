import { priceBlock, shoppingNotes } from "../public/price-summary.mjs";
import { loadCatalog } from "./catalog.mjs";
import { shopPage } from "./shop-page.mjs";
import { buildAR } from "./ar-assets.mjs";
import { models as showroomModels } from "../public/shop/models.mjs";
import { build as bundle } from "esbuild";
import { license } from "../public/directory.mjs";
import fs from "node:fs";
import path from "node:path";
import {
  frame,
  home,
  intro,
  cards,
  sources,
  table,
  compareRows,
  val,
} from "./templates.mjs";
import {
  escapeHTML as e,
  conditions,
  money,
  validOffer,
} from "../public/engine.mjs";
const read = (p) =>
  JSON.parse(fs.readFileSync(p, "utf8").replace(/^\uFEFF/, ""));
const catalog = loadCatalog(),
  guides = read("data/guides.json"),
  market = read("data/market.json");
const editorial = fs.existsSync("data/editorial.json")
  ? read("data/editorial.json")
  : [];
market.offers.push(...editorial);
market.listings = read("data/used-listings.json");
if (fs.existsSync("data/manufacturer-history.json"))
  for (const x of read("data/manufacturer-history.json")) {
    const row = market.history.find(
      (r) => r.date === x.date && r.id === x.id && r.condition === x.condition,
    );
    if (row) row.price = Math.min(x.price, row.price);
    else market.history.push(x);
  }
for (const o of editorial) {
  const date = o.seen.slice(0, 10);
  if (
    !market.history.some(
      (r) => r.date === date && r.id === o.id && r.condition === o.condition,
    )
  )
    market.history.push({
      id: o.id,
      condition: o.condition,
      date,
      price: o.price,
    });
}
const origin = new URL(
  process.env.SITE_URL || "https://phonewise-guide.pages.dev",
).origin;
const config = {
  ga: /^G-[A-Z0-9]+$/.test(process.env.GA_MEASUREMENT_ID)
    ? process.env.GA_MEASUREMENT_ID
    : null,
  ads:
    /^ca-pub-\d{16}$/.test(process.env.ADSENSE_CLIENT) &&
    process.env.GOOGLE_CMP_PUBLISHED === "yes" &&
    fs.existsSync("config/google-cmp.html")
      ? process.env.ADSENSE_CLIENT
      : null,
};
const retail = read("data/retail.json");
const out = "dist";
if (fs.existsSync(out)) {
  if (
    fs.lstatSync(out).isSymbolicLink() ||
    path.dirname(path.resolve(out)) !== process.cwd()
  )
    throw Error("Unexpected build directory");
  if (
    fs.existsSync(path.join(out, "index.html")) &&
    !fs.readFileSync(path.join(out, "index.html"), "utf8").includes("Phonewise")
  )
    throw Error("Unrecognized build output");
  fs.rmSync(out, { recursive: true });
}
fs.mkdirSync(out, { recursive: true });
fs.cpSync("public", out, { recursive: true });
await Promise.all([
  buildAR(showroomModels, path.join(out, "shop", "ar")),
  bundle({
    entryPoints: ["scripts/shop-room.mjs"],
    bundle: true,
    minify: true,
    format: "esm",
    outfile: "dist/shop/room.bundle.mjs",
    legalComments: "linked",
  }),
]);
fs.copyFileSync("node_modules/three/LICENSE", "dist/shop/three-license.txt");
function file(p, s) {
  const dest = path.join(out, p);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, s);
}
file(
  "data.json",
  JSON.stringify({
    catalog,
    market,
    config,
    hardwareAttribution:
      "Regional hardware records adapted from LineageOS Wiki contributors, CC BY-SA 3.0: https://creativecommons.org/licenses/by-sa/3.0/",
  }),
);
file("market.json", JSON.stringify({ market }));
file("config.json", JSON.stringify({ config }));
if (config.ads)
  file(
    "ads.txt",
    "google.com, " + config.ads.slice(3) + ", DIRECT, f08c47fec0942fa0\n",
  );
const pages = [];
function put(p, title, desc, body, wrap = true) {
  if (!p.startsWith("/phones/hw-")) pages.push(p);
  file(
    p.slice(1) + "index.html",
    frame({
      title,
      desc,
      path: p,
      origin,
      verify: process.env.SEARCH_CONSOLE_VERIFICATION,
      body: wrap ? '<div class="wrap page">' + body + "</div>" : body,
    }).replace(
      "</head>",
      p.startsWith("/phones/hw-")
        ? '<meta name="robots" content="noindex, follow"></head>'
        : "</head>",
    ),
  );
}
function app(p, title, desc, slot) {
  put(
    p,
    title,
    desc,
    intro(title, title, desc) +
      '<div id="' +
      slot +
      '"><p>Loading the interactive tool…</p></div><noscript><p>Enable JavaScript to use this tool, or <a href="/phones/">browse the phone catalog</a>.</p></noscript>',
  );
}
put(
  "/shop/",
  "3D phone shop",
  "Walk through a virtual phone shop and compare " +
    showroomModels.length +
    " scale models and interactive screen previews.",
  shopPage(),
  false,
);
put(
  "/",
  "Independent phone finder and buying guide",
  "Find an affordable phone that meets your needs, compare Android and iPhone models, and decide whether to upgrade.",
  home(catalog),
  false,
);
app(
  "/finder/",
  "Phone finder",
  "Choose your budget and the features you use. We’ll check the catalog for a fit.",
  "finder",
);
app(
  "/prices/",
  "Price tracker",
  "Compare U.S. prices by condition, check the recent history and follow a price target.",
  "prices",
);
app(
  "/upgrade/",
  "Upgrade check",
  "Work out what the next year with your current phone would cost compared with replacing it.",
  "upgrade",
);
app(
  "/dashboard/",
  "Business dashboard",
  "Track the 90-day demand experiment and open your private weekly report.",
  "dashboard",
);
put(
  "/phones/",
  "Phone catalog",
  "Search U.S. buying guides and regional phone specifications.",
  intro(
    "Catalog",
    "Phone catalog",
    "Search by model, brand or hardware number. U.S. buying guides include regional pricing where available.",
  ) +
    '<div class="panel fields"><label class="field">Search phones<input id="catalog-search" type="search" placeholder="Model, brand or regional model number"></label><label class="field">Brand<select id="catalog-brand"><option value="">All brands</option>' +
    [...new Set(catalog.map((p) => p.brand))]
      .sort()
      .map((b) => "<option>" + e(b) + "</option>")
      .join("") +
    '</select></label></div><details class="panel"><summary>More filters</summary><form class="stack" id="refine"></form></details><button type="button" class="secondary" id="clear-filters">Clear filters</button><p class="small muted" id="catalog-count" aria-live="polite"></p><div class="phonegrid" id="phone-list">' +
    cards(catalog.slice(0, 30)) +
    '</div><button class="secondary" id="more-phones">Show more phones</button>' +
    license,
);
const phoneOptions = (id) =>
  catalog
    .map(
      (p) =>
        "<option " +
        (id === p.id ? "selected " : "") +
        'value="' +
        p.id +
        '">' +
        e(
          p.name + " · " + p.brand + (p.directory ? " · " + p.id.slice(3) : ""),
        ) +
        "</option>",
    )
    .join("");
const a0 = catalog.find((p) => p.id === "pixel-10a"),
  b0 = catalog.find((p) => p.id === "iphone-17e");
function comparison(a, b, root = false) {
  const title = root ? "Compare phones" : a.name + " vs. " + b.name,
    desc =
      "Compare exact models across display, battery, gaming, emulation, DeX and software support.";
  const p = root ? "/compare/" : "/compare/" + a.id + "-vs-" + b.id + "/";
  const form =
    '<form class="panel" id="pair"><div class="fields"><label class="field">First phone<input type="search" data-search-select="a" aria-label="Search first phone" placeholder="Search by model or brand"><select name="a" aria-label="First phone">' +
    phoneOptions(a.id) +
    '</select></label><label class="field">Second phone<input type="search" data-search-select="b" aria-label="Search second phone" placeholder="Search by model or brand"><select name="b" aria-label="Second phone">' +
    phoneOptions(b.id) +
    '</select></label></div><div class="actions"><button class="primary">Compare these phones</button><output aria-live="polite"></output></div></form>';
  put(
    p,
    title,
    desc,
    intro("Comparison", title, desc) +
      form +
      '<div class="panel">' +
      '<h3 class="sectiontitle">Current prices</h3><div id="pair-prices" data-a="' +
      a.id +
      '" data-b="' +
      b.id +
      '"></div><div class="duo" id="price-links"><a href="/prices/?phone=' +
      a.id +
      '">' +
      e(a.name) +
      ' prices by condition</a><a href="/prices/?phone=' +
      b.id +
      '">' +
      e(b.name) +
      " prices by condition</a></div>" +
      '<div id="spec-table">' +
      table(a, b) +
      '</div><div id="pair-sources">' +
      sources([...new Set([...a.sources, ...b.sources])]) +
      "</div>" +
      "</div>",
  );
}
comparison(a0, b0, true);
const sorted = catalog
  .filter((p) => p.legacyFeeds)
  .sort((a, b) => a.id.localeCompare(b.id));
for (let i = 0; i < sorted.length; i++)
  for (const b of sorted.slice(i + 1)) comparison(sorted[i], b);
for (const p of catalog) {
  let partners = "";
  const asin = retail.amazonAsins[p.id];
  if (
    process.env.AMAZON_TRACKER_PERMISSION === "yes" &&
    /^[a-z0-9-]+-20$/.test(process.env.AMAZON_TAG || "") &&
    /^[A-Z0-9]{10}$/.test(asin || "")
  )
    partners +=
      '<a rel="sponsored nofollow" href="https://www.amazon.com/dp/' +
      asin +
      "?tag=" +
      e(process.env.AMAZON_TAG) +
      '">View on Amazon (affiliate link)</a><p>As an Amazon Associate I earn from qualifying purchases.</p>';
  if (/^\d{10}$/.test(process.env.EBAY_CAMPAIGN_ID || "")) {
    const u = new URL("https://www.ebay.com/sch/i.html");
    u.search = new URLSearchParams({
      _nkw: p.name + " " + p.storage + "GB unlocked",
      mkcid: "1",
      mkrid: "711-53200-19255-0",
      campid: process.env.EBAY_CAMPAIGN_ID,
      toolid: "10001",
    });
    partners +=
      '<p><a rel="sponsored nofollow" href="' +
      e(u) +
      '">Search eBay (affiliate link)</a></p>';
  }
  put(
    "/phones/" + p.id + "/",
    p.name + " buying guide",
    p.notes || p.name + " specifications and buying information.",
    intro(
      "Catalog",
      p.name,
      p.notes ||
        (p.directory
          ? "Regional hardware record. Confirm the model number and carrier compatibility before buying."
          : "U.S. model specifications and buying information."),
    ) +
      '<section class="panel"><h2>Launch and current prices</h2><p>' +
      (p.directory
        ? "Regional model. Confirm the exact variant with the seller."
        : "U.S. unlocked model" +
          (p.storage ? " · " + p.storage + " GB" : "") +
          ".") +
      " Prices are before tax. Where shipping is extra, check the delivered total with the seller. Current quotes expire after 24 hours or when the sale ends.</p>" +
      priceBlock(p, null, true) +
      '<div class="actions"><a class="primary" href="/prices/?phone=' +
      p.id +
      '">Price history &amp; alerts</a><a class="secondary" href="/compare/?first=' +
      p.id +
      '">Compare a phone</a>' +
      (showroomModels.some((m) => m.id === p.id)
        ? '<a class="secondary" href="/shop/?phone=' +
          p.id +
          '">Try in 3D shop</a>'
        : "") +
      "</div></section>" +
      shoppingNotes(p) +
      '<section class="panel"><h2>Specifications</h2><dl>' +
      compareRows
        .filter(([k]) => k !== "msrp")
        .map(
          ([k, l]) =>
            "<dt><strong>" + l + "</strong></dt><dd>" + val(p, k) + "</dd>",
        )
        .join("") +
      "</dl>" +
      sources(p.sources) +
      (p.directory ? license : "") +
      partners +
      "</section>",
  );
}
put(
  "/guides/",
  "Buying guides",
  "Original, source-linked guides to spending less on your next phone.",
  intro(
    "Guides",
    "Buying guides",
    "Practical checks for the decisions that change what you spend.",
  ) +
    '<div class="guidegrid">' +
    guides
      .map(
        (g) =>
          '<a class="guidecard" href="/guides/' +
          g.id +
          '/"><h3>' +
          e(g.title) +
          "</h3><p>" +
          e(g.summary) +
          "</p></a>",
      )
      .join("") +
    "</div>",
);
const episodeIds = {
  "used-vs-refurbished-iphone": "refurbished-deal",
  "phone-battery-capacity-vs-runtime": "upgrade-check",
};
function videoFor(id) {
  const slug = episodeIds[id];
  if (!slug) return "";
  const title = read("media/episodes.json")[slug].title;
  for (const ext of ["mp4", "jpg"]) {
    file(
      "videos/" + slug + "." + ext,
      fs.readFileSync("media/output/" + slug + "." + ext),
    );
  }
  file(
    "videos/" + slug + ".vtt",
    "WEBVTT\n\n" +
      fs
        .readFileSync("media/output/" + slug + ".srt", "utf8")
        .replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, "$1.$2"),
  );
  return (
    "<section><h2>" +
    e(title) +
    '</h2><video controls playsinline preload="none" poster="/videos/' +
    slug +
    '.jpg" aria-label="' +
    e(title) +
    '"><source src="/videos/' +
    slug +
    '.mp4" type="video/mp4"><track src="/videos/' +
    slug +
    '.vtt" kind="captions" srclang="en" label="English"></video></section>'
  );
}
for (const g of guides)
  put(
    "/guides/" + g.id + "/",
    g.title,
    g.summary,
    intro("Buying guides", g.title, g.summary) +
      "<article>" +
      g.sections
        .map(
          (s) =>
            "<section><h2>" +
            e(s.title) +
            "</h2><p>" +
            e(s.text) +
            "</p></section>",
        )
        .join("") +
      videoFor(g.id) +
      sources(g.sources) +
      '<div class="actions"><a class="primary" href="/finder/">Find my phone</a></div></article>',
  );
function article(p, title, desc, sections) {
  put(
    p,
    title,
    desc,
    intro("About Phonewise", title, desc) +
      "<article>" +
      sections
        .map(
          ([h, t]) => "<section><h2>" + h + "</h2><p>" + t + "</p></section>",
        )
        .join("") +
      "</article>",
  );
}
article(
  "/method/",
  "How we rank",
  "The information behind each recommendation.",
  [
    [
      "Cheapest qualifying offer",
      "We first filter the covered U.S. base models by your hard requirements. Among matching offers we sort by the reported device price plus known shipping, before sales tax. Trade-ins, contracts and activation discounts are excluded. Used listings from digiCircle show the ordinary item price. Shipping and handling vary by order, so only offers with a known delivered price qualify for a budget recommendation or price alert. A local quote participates only in your browser. Missing prices stay outside the ranking.",
    ],
    [
      "Comparable evidence",
      "Launch prices provide historical context. Manufacturer battery capacity and playback tests use different methods, so we display the original metric. Refresh rate is a display limit. Game performance depends on the title, settings, drivers and software.",
    ],
    [
      "Timing and deals",
      "Retail observations expire after 24 hours or sooner when a promotion ends. We compare a condition-specific offer with at least seven recent daily observations. A price at least 5% below the historical mean earns a buy signal. The seven-day estimate extrapolates the change between the first and last three observations, capped at 20% in either direction. Treat it as a rough estimate.",
    ],
    [
      "Source updates",
      "We use manufacturer specifications, dated editorial price checks and authorized product feeds. Device images are original illustrations. Review dates and manufacturer links let you check details before buying.",
    ],
    [
      "Corrections",
      'Send source-backed corrections through the <a href="https://github.com/mayjenn/phonewise-guide/issues">public issue tracker</a>. Omit personal information.',
    ],
  ],
);
article(
  "/privacy/",
  "Privacy and affiliate disclosures",
  "How Phonewise handles your choices and earns money.",
  [
    [
      "Recommendations and compensation",
      "Some retailer links may pay Phonewise a commission if you buy. We identify those links where they appear. Ranking uses your requirements and price. Commission rates never enter the calculation.",
    ],
    [
      "Your device",
      "Theme, privacy choices, target prices and any quote you add are stored locally in this browser. Clearing site data removes them. The finder runs on your device. Feed subscriptions are handled by your chosen reader.",
    ],
    [
      "Hosting and analytics",
      'Cloudflare serves the site and processes connection information such as IP addresses to deliver and protect it. Free Cloudflare Web Analytics, when enabled on the project, measures aggregate visits and performance without advertising cookies. A daily market update may be requested from GitHub, which receives your connection details. Optional Google Analytics, when configured and enabled by you, records page views and general actions such as completing the finder and viewing a model. We do not send raw budgets, stored quotes or contact information. Use Privacy choices in the footer to withdraw. <a href="https://www.cloudflare.com/privacypolicy/">Cloudflare privacy</a> · <a href="https://policies.google.com/privacy">Google privacy</a> · <a href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement">GitHub privacy</a>.',
    ],
    [
      "Advertising and external links",
      "If ads are activated, Google and its partners may use cookies or device identifiers for ad delivery and measurement under your consent choices. Advertising is gated by a published certified consent platform. Retailers and video platforms apply their own privacy terms when you visit them.",
    ],
    [
      "Questions and deletion",
      'For site-level questions, use the <a href="https://github.com/mayjenn/phonewise-guide/issues">project contact page</a>. Keep personal information out of public posts. Use your browser’s site-data controls to erase your saved settings and quotes.',
    ],
  ],
);
file(
  "404.html",
  frame({
    title: "Page unavailable",
    desc: "Return to Phonewise.",
    path: "/404",
    origin: null,
    body: '<div class="wrap page"><h1>Page unavailable</h1><p><a href="/">Return to Phonewise</a></p></div>',
  }),
);
file(
  "robots.txt",
  "User-agent: *\nAllow: /\nDisallow: /dashboard/\nSitemap: " +
    origin +
    "/sitemap.xml\n",
);
file(
  "sitemap.xml",
  '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
    pages
      .filter((p) => p !== "/dashboard/")
      .map((p) => "<url><loc>" + e(origin + p) + "</loc></url>")
      .join("") +
    "</urlset>",
);
console.log(
  pages.length +
    " primary pages plus regional hardware references built for " +
    origin,
);
