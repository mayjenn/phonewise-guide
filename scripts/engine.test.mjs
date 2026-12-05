import test from "node:test";
import assert from "node:assert/strict";
import { day, shortlist, validOffer, trend } from "../public/engine.mjs";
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
