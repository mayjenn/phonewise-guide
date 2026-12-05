import fs from "node:fs";
const read = (f) =>
  JSON.parse(fs.readFileSync("data/" + f, "utf8").replace(/^\uFEFF/, ""));
const sources = [
  "catalog.json",
  "apple-expanded.json",
  "android-us-expanded.json",
  "pixel-plus.json",
];
const normalize = (s) =>
  s
    .toLowerCase()
    .replace(/\+/g, "plus")
    .replace(/[^a-z0-9]/g, "");
export function loadCatalog() {
  const curated = sources
    .filter((f) => fs.existsSync("data/" + f))
    .flatMap((f) =>
      read(f).map((p) => ({ ...p, legacyFeeds: f === "catalog.json" })),
    );
  const names = new Set(
    curated.map((p) =>
      normalize(
        p.brand + p.name.replace(new RegExp("^" + p.brand + "\\s*", "i"), ""),
      ),
    ),
  );
  const directory = read("hardware-directory.json").phones.filter((p) => {
    const n = normalize(
      p.brand + p.name.replace(new RegExp("^" + p.brand + "\\s*", "i"), ""),
    );
    if (names.has(n)) return false;
    return true;
  });
  const all = [...curated, ...directory];
  const ids = new Set();
  return all
    .filter((p) => {
      if (ids.has(p.id)) throw Error("Duplicate phone id " + p.id);
      ids.add(p.id);
      return true;
    })
    .sort(
      (a, b) =>
        Number(!!a.directory) - Number(!!b.directory) ||
        String(b.release || b.releaseYear || 0).localeCompare(
          String(a.release || a.releaseYear || 0),
        ) ||
        a.name.localeCompare(b.name),
    );
}
