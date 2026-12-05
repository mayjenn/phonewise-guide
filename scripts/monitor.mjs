import { loadCatalog } from "./catalog.mjs";
import fs from "node:fs";
const catalog = loadCatalog().filter((p) => !p.directory);
const guides = JSON.parse(fs.readFileSync("data/guides.json"));
const urls = [...new Set([...catalog, ...guides].flatMap((x) => x.sources))];
const state = fs.existsSync("data/health.json")
  ? JSON.parse(fs.readFileSync("data/health.json"))
  : { checks: {} };
const now = new Date().toISOString();
const selected = urls
  .filter(
    (u) =>
      !state.checks[u] ||
      !state.checks[u].method ||
      Date.now() - Date.parse(state.checks[u].at) > 7 * 86400000,
  )
  .sort((a, b) =>
    (state.checks[a]?.at || "").localeCompare(state.checks[b]?.at || ""),
  )
  .slice(0, 12);
for (let i = 0; i < selected.length; i += 3)
  await Promise.all(
    selected.slice(i, i + 3).map(async (url) => {
      try {
        const res = await fetch(url, {
          method: "GET",
          signal: AbortSignal.timeout(8000),
        });
        await res.body?.cancel();
        state.checks[url] = { at: now, status: res.status, method: "GET" };
      } catch {
        state.checks[url] = { at: now, status: null };
      }
    }),
  );
state.checked = now;
state.broken = Object.values(state.checks).filter((c) =>
  [404, 410].includes(c.status),
).length;
state.unconfirmed = Object.values(state.checks).filter(
  (c) => !c.status || (c.status >= 400 && ![404, 410].includes(c.status)),
).length;
state.specReviewDue = catalog
  .filter(
    (p) => Date.now() - Date.parse(p.verified || "2026-12-05") > 90 * 86400000,
  )
  .map((p) => p.id);
const releaseFeeds = [
  "https://www.apple.com/newsroom/rss-feed.rss",
  "https://blog.google/products-and-platforms/devices/pixel/rss/",
  "https://news.samsung.com/us/feed/",
];
state.releaseCandidates = state.releaseCandidates || [];
for (const u of releaseFeeds) {
  try {
    const r = await fetch(u, { signal: AbortSignal.timeout(8000) });
    if (!r.ok) continue;
    const xml = await r.text();
    for (const m of xml.matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/gi)) {
      const title = m[1]
        .match(/<title>([\s\S]*?)<\/title>/i)?.[1]
        ?.replace(/<!\[CDATA\[|\]\]>/g, "");
      const link = m[1].match(/<link>([\s\S]*?)<\/link>/i)?.[1]?.trim();
      if (
        title &&
        /iphone|galaxy|pixel/i.test(title) &&
        link?.startsWith("https://") &&
        !state.releaseCandidates.some((x) => x.url === link)
      )
        state.releaseCandidates.unshift({
          title: title.slice(0, 200),
          url: link,
          found: now.slice(0, 10),
        });
    }
  } catch {}
}
state.releaseCandidates = state.releaseCandidates.slice(0, 35);
fs.writeFileSync("data/health.json", JSON.stringify(state, null, 2) + "\n");
console.log(
  "Checked " +
    selected.length +
    " sources; confirmed missing: " +
    state.broken +
    "; unconfirmed: " +
    state.unconfirmed +
    ".",
);
