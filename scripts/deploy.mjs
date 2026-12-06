import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
const root = "https://phonewise-guide.pages.dev";
const api =
  "https://api.cloudflare.com/client/v4/accounts/" +
  process.env.CLOUDFLARE_ACCOUNT_ID +
  "/pages/projects/phonewise-guide";
const headers = { Authorization: "Bearer " + process.env.CLOUDFLARE_API_TOKEN };
async function cf(url, method = "GET") {
  const r = await fetch(url, {
    method,
    headers,
    signal: AbortSignal.timeout(20000),
  });
  const j = await r.json();
  if (!r.ok || !j.success) throw Error("Cloudflare API returned " + r.status);
  return j.result;
}
const before = await cf(api);
const previous = before.canonical_deployment?.id;
execFileSync(
  process.execPath,
  [
    "node_modules/wrangler/bin/wrangler.js",
    "pages",
    "deploy",
    "dist",
    "--project-name",
    "phonewise-guide",
    "--branch",
    "main",
    "--commit-dirty=true",
  ],
  { stdio: "inherit" },
);
async function check() {
  for (const pathname of [
    "/",
    "/finder/",
    "/compare/",
    "/prices/",
    "/shop/",
    "/shop/room.bundle.mjs",
    "/data.json",
    "/dashboard/",
  ]) {
    const r = await fetch(root + pathname, {
      signal: AbortSignal.timeout(15000),
    });
    assert.equal(r.status, 200, pathname);
    if (pathname.endsWith("json")) assert((await r.json()).catalog.length >= 8);
    else if (pathname.endsWith(".mjs"))
      assert.match(r.headers.get("content-type") || "", /javascript/);
    else assert((await r.text()).includes("Phonewise"));
  }
}
let failure;
for (let attempt = 0; attempt < 3; attempt++) {
  try {
    await check();
    failure = null;
    break;
  } catch (err) {
    failure = err;
    await new Promise((r) => setTimeout(r, 5000));
  }
}
if (failure) {
  const after = await cf(api);
  if (previous && after.canonical_deployment?.id !== previous) {
    await cf(api + "/deployments/" + previous + "/rollback", "POST");
    console.log("Restored previous production deployment.");
    await check();
  }
  throw failure;
}
console.log("Production endpoints passed.");
