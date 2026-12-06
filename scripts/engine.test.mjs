import test from "node:test";
import { scalePreview } from "../public/shop/ar.mjs";
import assert from "node:assert/strict";
import { day, shortlist, validOffer, trend } from "../public/engine.mjs";
import {
  bestByCondition,
  priceRows,
  costComparison,
} from "../public/price-summary.mjs";

test("scale previews keep physical size and a browsable fallback", () => {
  const model = { id: "galaxy-z-fold7", name: "Galaxy Z Fold7" };
  const ios = scalePreview(model, { open: true, platform: "ios" });
  assert.equal(
    ios.href,
    "/shop/ar/ios/galaxy-z-fold7-open.usdz#allowsContentScaling=0",
  );
  const android = scalePreview(model, {
    open: true,
    platform: "android",
    origin: "https://phonewise-guide.pages.dev",
  });
  const [intent, launch] = android.href.split("#Intent;");
  const params = new URLSearchParams(intent.split("?")[1]);
  assert.equal(
    params.get("file"),
    "https://phonewise-guide.pages.dev/shop/ar/android/galaxy-z-fold7-open.glb",
  );
  assert.equal(params.get("resizable"), "false");
  assert.match(
    decodeURIComponent(launch),
    /\/shop\/\?phone=galaxy-z-fold7&pose=open/,
  );
  assert(scalePreview(model).download);
});

const now = Date.parse("2026-12-05T10:00:00Z");
const p = (id, dex = false) => ({
  id,
  storage: 128,
  hz: 120,
  dex,
  os: "Android",
  msrp: 800,
});
const offer = (id, price, condition = "new") => ({
  id,
  price,
  condition,
  seen: new Date(now).toISOString(),
});
test("condition prices exclude expired quotes and label unknown shipping", () => {
  const seen = new Date().toISOString();
  const base = {
    id: "a",
    condition: "used",
    seller: "Example",
    seen,
    price: 199,
    shippingKnown: false,
    grade: "Good",
  };
  const rows = [
    base,
    { ...base, id: "b", price: 1 },
    { ...base, condition: "refurbished", price: 259, shippingKnown: true },
    { ...base, price: 2, seen: new Date(Date.now() - day).toISOString() },
  ];
  assert.equal(bestByCondition("a", rows).used.price, 199);
  assert.match(costComparison(p("a"), rows), /\$60/);
  assert.match(
    priceRows(p("a"), rows, true),
    /Shipping and handling at checkout/,
  );
  assert.equal(
    bestByCondition("a", [
      ...rows,
      { ...base, price: 210, shippingKnown: true },
    ]).used.price,
    210,
  );
});
test("hard requirements, budget ties, condition, freshness, missing prices", () => {
  const rows = [p("a"), p("b", true), p("c", true), p("d", true)];
  const offers = [
    offer("a", 5),
    offer("b", 400),
    offer("b", 50, "used"),
    offer("c", 350),
    { ...offer("d", 30), seen: new Date(now - day).toISOString() },
  ];
  const r = shortlist(
    rows,
    offers,
    { dex: true, budget: 400, condition: "new", os: "Android" },
    now,
  );
  assert.deepEqual(
    r.priced.map((x) => x.phone.id),
    ["c", "b"],
  );
  assert.deepEqual(
    r.unknown.map((x) => x.phone.id),
    ["d"],
  );
  assert.equal(shortlist(rows, offers, { budget: 1 }, now).priced.length, 0);
  assert.equal(
    shortlist(rows, offers, { storage: 256, budget: 1000 }, now).priced.length,
    0,
  );
});
test("invalid and expired prices never rank", () => {
  for (const v of [NaN, 0, -1, Infinity])
    assert.equal(validOffer(offer("a", v), now), false);
  assert.equal(
    validOffer({ ...offer("a", 4), ends: new Date(now).toISOString() }, now),
    false,
  );
  assert.equal(validOffer({ ...offer("a", 4), seen: "bad" }, now), false);
});
test("trend needs comparable history and respects projection bounds", () => {
  const rows = Array.from({ length: 10 }, (_, i) => ({
    id: "a",
    condition: "used",
    date: new Date(now - (10 - i) * day).toISOString().slice(0, 10),
    price: 200 - i * 10,
  }));
  assert.equal(trend(rows, "a", "new", 100, now), null);
  assert.equal(trend(rows.slice(-3), "a", "used", 100, now), null);
  const t = trend(rows, "a", "used", 100, now);
  assert(t.buy);
  assert.equal(t.projected, 80);
});

test("usage answers change requirements and uncertain features never pass hard filters", async () => {
  const { initial, derive } = await import("../public/preferences.mjs");
  const profile = initial();
  profile.activities = ["photo", "games", "work"];
  profile.camera = "lens";
  profile.media = "keep";
  profile.gameType = "competitive";
  profile.desktop = "yes";
  profile.wireless = true;
  const needs = derive(profile);
  assert.equal(needs.storage, 256);
  assert.equal(needs.hz, 120);
  assert.equal(needs.dex, true);
  const phone = {
    ...p("verified", true),
    storage: 256,
    wireless: true,
    telephoto: true,
  };
  const phones = [
    phone,
    { ...phone, id: "unknown", telephoto: null },
    { ...phone, id: "regional", directory: true },
  ];
  const rows = shortlist(
    phones,
    phones.map((x) => offer(x.id, 200)),
    needs,
    now,
  );
  assert.deepEqual(
    rows.priced.map((x) => x.phone.id),
    ["verified"],
  );
  profile.activities = ["social"];
  const simple = derive(profile);
  assert.equal(simple.storage, 128);
  assert.equal(simple.hz, 0);
  assert.equal(simple.telephoto, false);
  assert.equal(simple.dex, false);
});
