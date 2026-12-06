import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { models } from "../public/shop/models.mjs";
const { catalog, market } = JSON.parse(fs.readFileSync("dist/data.json"));
assert.equal(new Set(catalog.map((p) => p.id)).size, catalog.length);
assert(catalog.length >= 8);
assert.equal(new Set(models.map((m) => m.id)).size, models.length);
for (const model of models) {
  assert(catalog.some((p) => p.id === model.id && p.brand === model.brand));
  assert(
    [model.w, model.h, model.d, model.weight].every(
      (v) => Number.isFinite(v) && v > 0,
    ),
  );
  assert.equal(new URL(model.source).protocol, "https:");
}
assert(fs.existsSync("dist/assets/showroom-camera.webp"));
for (const p of catalog) {
  assert.match(p.id, /^[a-z0-9-]+$/);
  assert(
    p.sources.length >= 1 &&
      p.sources.every((u) => new URL(u).protocol === "https:"),
  );
  assert(p.msrp == null || p.msrp > 0);
  assert(p.storage == null || p.storage > 0);
  assert(p.name && p.brand && p.os);
}
for (const o of [...market.offers, ...market.listings]) {
  assert(catalog.some((p) => p.id === o.id));
  assert(o.price > 0);
  assert.equal(new URL(o.url).protocol, "https:");
}
let count = 0;
for (const file of fs
  .readdirSync("dist", { recursive: true })
  .filter((p) => p.endsWith(".html"))) {
  const html = fs.readFileSync(path.join("dist", file), "utf8");
  assert.match(html, /<h1[ >]/);
  for (const match of html.matchAll(/(?:href|src)="(\/[^"?#]*)[^"]*"/g)) {
    const target = path.join("dist", decodeURI(match[1]));
    assert(fs.existsSync(target), file + " links to missing " + match[1]);
  }
  count++;
}
console.log(
  "Validated " +
    catalog.length +
    " models, " +
    count +
    " pages and their internal links.",
);
