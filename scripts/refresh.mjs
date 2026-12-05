import { loadCatalog } from "./catalog.mjs";
import fs from "node:fs";
import { conditions, validOffer, day } from "../public/engine.mjs";
const read = (p) =>
  JSON.parse(fs.readFileSync(p, "utf8").replace(/^\uFEFF/, ""));
const market = read("data/market.json"),
  catalog = loadCatalog().filter((p) => !p.directory),
  retail = read("data/retail.json");
const endpoint = process.env.LICENSED_FEED_URL;
function permitted(value) {
  const u = new URL(value);
  if (
    u.protocol !== "https:" ||
    u.username ||
    u.password ||
    !retail.productFeedHosts.includes(u.hostname)
  )
    throw Error("Host outside licensed feed allowlist");
  return u;
}
if (endpoint) {
  const url = permitted(endpoint);
  const res = await fetch(url, {
    headers: process.env.LICENSED_FEED_TOKEN
      ? { Authorization: "Bearer " + process.env.LICENSED_FEED_TOKEN }
      : {},
    redirect: "error",
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw Error("Licensed feed returned " + res.status);
  const doc = await res.json();
  if (!Array.isArray(doc.offers) || doc.offers.length > 10000)
    throw Error("Unexpected feed shape");
  const clean = [];
  for (const o of doc.offers) {
    const p = catalog.find((p) => p.id === o.id);
    if (
      !p ||
      o.currency !== "USD" ||
      o.storage !== p.storage ||
      o.market !== "US" ||
      o.unlocked !== true ||
      o.inStock !== true ||
      o.requiresActivation !== false ||
      o.tradeIn !== false
    )
      continue;
    if (
      typeof o.shipping !== "number" ||
      o.shipping < 0 ||
      typeof o.price !== "number" ||
      o.price <= 0 ||
      !conditions.includes(o.condition)
    )
      continue;
    permitted(o.url);
    const offer = {
      id: p.id,
      seller: String(o.seller).slice(0, 80),
      url: o.url,
      seen: o.seen,
      price: Math.round((o.price + o.shipping) * 100) / 100,
      condition: o.condition,
      origin: "licensed",
      ...(o.ends ? { ends: o.ends } : {}),
    };
    if (validOffer(offer)) clean.push(offer);
  }
  market.offers = [
    ...market.offers.filter((o) => o.origin !== "licensed" && validOffer(o)),
    ...clean,
  ];
  market.checked = new Date().toISOString();
  for (const o of clean) {
    const date = o.seen.slice(0, 10);
    const r = market.history.find(
      (r) => r.id === o.id && r.date === date && r.condition === o.condition,
    );
    if (r) r.price = Math.min(r.price, o.price);
    else
      market.history.push({
        id: o.id,
        date,
        condition: o.condition,
        price: o.price,
      });
  }
} else market.offers = market.offers.filter((o) => validOffer(o));
market.history = market.history.filter(
  (r) => Date.parse(r.date) > Date.now() - 400 * day,
);
fs.writeFileSync("data/market.tmp", JSON.stringify(market, null, 2) + "\n");
fs.renameSync("data/market.tmp", "data/market.json");
console.log(
  endpoint
    ? "Authorized feed processed."
    : "Supplementary licensed feed is unconnected. Expired prices removed.",
);
