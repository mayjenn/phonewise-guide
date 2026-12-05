import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
const types = {
  ".html": "text/html",
  ".css": "text/css",
  ".js": "text/javascript",
  ".mjs": "text/javascript",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".xml": "application/rss+xml",
};
let server;
let origin = process.env.QA_ORIGIN;
if (!origin) {
  const root = path.resolve("dist");
  server = http.createServer((req, res) => {
    const url = new URL(req.url, "http://localhost");
    let f = path.resolve(root, "." + url.pathname);
    if (f !== root && !f.startsWith(root + path.sep)) {
      res.writeHead(403).end();
      return;
    }
    if (url.pathname.endsWith("/")) f = path.join(f, "index.html");
    if (!fs.existsSync(f) || !fs.statSync(f).isFile()) {
      res.writeHead(404).end();
      return;
    }
    res.setHeader(
      "Content-Type",
      types[path.extname(f)] || "application/octet-stream",
    );
    fs.createReadStream(f).pipe(res);
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  origin = "http://127.0.0.1:" + server.address().port;
}
const executablePath =
  process.env.CHROME_BIN ||
  [
    process.env.ProgramFiles + "/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
  ].find((x) => fs.existsSync(x));
const browser = await chromium.launch({
  executablePath,
  headless: true,
  args: ["--enable-unsafe-swiftshader"],
});
fs.mkdirSync(".qa", { recursive: true });
try {
  for (const [name, width, height] of [
    ["desktop", 1440, 960],
    ["mobile", 390, 844],
    ["small", 320, 720],
  ]) {
    const context = await browser.newContext({
      viewport: { width, height },
      isMobile: name !== "desktop",
      hasTouch: name !== "desktop",
      serviceWorkers: "block",
    });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (err) => errors.push(err.message));
    await page.goto(origin);
    await page.locator(".hero img").evaluate((i) => i.decode());
    await page.screenshot({
      path: ".qa/" + name + "-dark.png",
      fullPage: true,
    });
    await page.locator("#theme").click();
    await page.screenshot({
      path: ".qa/" + name + "-light.png",
      fullPage: true,
    });
    assert.equal(
      await page.locator("html").getAttribute("data-theme"),
      "light",
    );
    if (name !== "desktop") {
      await page.locator("#menubtn").click();
      assert(await page.locator("#mobilenav").isVisible());
      await page.locator("#menubtn").click();
    }
    const goto = async (p) => {
      await page.goto(origin + p);
      await page.waitForFunction(() => document.readyState === "complete");
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
        "Overflow on " + name + p,
      );
    };
    await goto("/prices/?phone=galaxy-s25");
    await page.locator("[name=quoteCondition]").selectOption("used");
    await page.locator("#quote [name=price]").fill("245");
    await page.locator("#quote button").click();
    assert.match(await page.locator("#prices").innerText(), /\$245/);
    await page.locator("#watch [name=target]").selectOption("250");
    await page.locator("#watch button").click();
    assert.match(await page.locator("#prices").innerText(), /Target reached/);
    const rss = await page
      .getByRole("link", { name: "RSS feed" })
      .getAttribute("href");
    assert.equal(
      (await context.request.get(new URL(rss, origin).href)).status(),
      200,
    );
    await page.reload();
    await page.getByRole("button", { name: "Remove" }).click();
    await goto("/phones/galaxy-s25/");
    const detail = page.locator(".price-rows.expanded");
    await page.waitForFunction(() =>
      document
        .querySelector(".price-rows.expanded [data-condition=used]")
        ?.textContent.includes("Your quote"),
    );
    assert.match(
      await detail.locator("[data-condition=used]").innerText(),
      /\$245/,
    );
    assert.deepEqual(await detail.locator("dt").allTextContents(), [
      "Launch price",
      "New",
      "Refurbished",
      "Used",
    ]);
    assert(
      await page.getByRole("heading", { name: "Before you pay" }).isVisible(),
    );
    await page.screenshot({
      path: ".qa/" + name + "-phone-prices.png",
      fullPage: true,
    });
    await goto("/finder/");
    await page.locator("[name=budget]").fill("250");
    await page.locator("[name=os]").selectOption("Android");
    await page.locator("[name=condition]").selectOption("used");
    await page.getByRole("button", { name: "Continue" }).click();
    await page.locator("[name=activity][value=work]").check();
    await page.locator("[name=activity][value=games]").check();
    await page.getByRole("button", { name: "Continue" }).click();
    await page.locator("[name=desktop]").selectOption("yes");
    await page.locator("[name=gameType]").selectOption("competitive");
    await page.locator("[name=title]").fill("Example racing game");
    await page.getByRole("button", { name: "Show my matches" }).click();
    assert.match(await page.locator("#finder").innerText(), /Galaxy S25/);
    assert.match(await page.locator("#finder").innerText(), /Your quote/);
    await goto("/compare/");
    await page.locator("[name=a]").selectOption("galaxy-s25");
    await page.locator("[name=b]").selectOption("iphone-17e");
    await page.getByRole("button", { name: "Compare these phones" }).click();
    await page.waitForURL("**/galaxy-s25-vs-iphone-17e/");
    assert.match(await page.locator("#spec-table").innerText(), /Samsung DeX/);
    await goto("/upgrade/");
    await page.getByRole("button", { name: "Check my upgrade" }).click();
    assert.match(
      await page.locator("#verdict").innerText(),
      /Keep your current phone/,
    );
    await goto("/phones/");
    await page.locator("#catalog-brand").selectOption("Google");
    await page.locator("#catalog-search").fill("Pixel 10");
    await page.waitForFunction(() =>
      document.querySelector("#catalog-count").textContent.includes("matching"),
    );
    assert((await page.locator(".phonecard").count()) > 0);
    assert.equal(
      await page.locator('.phonecard:not([data-brand="Google"])').count(),
      0,
    );
    await page.getByText("More filters", { exact: true }).click();
    await page.locator("#refine [name=condition]").selectOption("refurbished");
    await page.locator("#catalog-search").fill("no-such-device");
    await page.getByText(/No matching models/).waitFor();
    await page.locator("#clear-filters").click();
    await page.locator("#catalog-search").fill("Galaxy S24 Ultra");
    assert(
      await page
        .locator("#phone-list")
        .innerText()
        .then((s) => s.includes("Galaxy S24 Ultra")),
    );
    await goto("/compare/");
    await page.locator('[data-search-select="a"]').fill("Galaxy S24 Ultra");
    await page.locator("[name=a]").selectOption("galaxy-s24-ultra");
    await page.locator("[name=b]").selectOption("iphone-17e");
    await page.getByRole("button", { name: "Compare these phones" }).click();
    await page.waitForURL("**/compare/?a=galaxy-s24-ultra&b=iphone-17e");
    await page
      .getByRole("heading", {
        name: "Galaxy S24 Ultra vs. iPhone 17e",
        exact: true,
      })
      .waitFor();
    await page
      .locator("#spec-table")
      .getByText("Samsung DeX", { exact: true })
      .waitFor();
    assert.match(
      await page.locator("#price-links").innerText(),
      /Galaxy S24 Ultra/,
    );
    await goto("/shop/");
    const room = page.locator("#shop-scene");
    await page.waitForFunction(
      () => document.querySelector(".room-status").hidden,
    );
    await room.screenshot({ path: ".qa/" + name + "-shop-room.png" });
    await page.getByRole("button", { name: "Google", exact: true }).click();
    const viewport = await room.locator("canvas").boundingBox();
    const fov = viewport.width < viewport.height ? 67 : 48;
    const focal = viewport.height / (2 * Math.tan((fov * Math.PI) / 360));
    await page.mouse.click(
      viewport.x + viewport.width / 2 - (0.395 * focal) / 1.5,
      viewport.y + viewport.height * 0.5,
    );
    const bench = page.locator("#shop-bench");
    await bench
      .getByRole("heading", { name: "Pixel 8", exact: true })
      .waitFor();
    await bench.getByRole("button", { name: "Show back" }).click();
    assert.equal(await page.locator("#rotation").inputValue(), "180");
    await bench.getByRole("button", { name: "Show front" }).click();
    await bench.getByRole("button", { name: "Notes", exact: false }).click();
    await bench.getByRole("textbox").fill("Test the keyboard");
    await bench
      .getByRole("button", { name: "Return to demo home screen" })
      .click();
    await bench
      .getByRole("button", { name: "Wallpapers", exact: false })
      .click();
    await bench.getByRole("button", { name: "Apricot" }).click();
    await bench
      .getByRole("button", { name: "Return to demo home screen" })
      .click();
    await page.locator("#bench-compare").selectOption("5");
    assert.match(await page.locator("#bench-info").innerText(), /8.2 mm wider/);
    await bench.getByRole("button", { name: "Show back" }).click();
    await bench.screenshot({ path: ".qa/" + name + "-shop-compare.png" });
    await bench.getByRole("button", { name: "Put back" }).click();
    await room.focus();
    const before = await room.screenshot();
    await page.keyboard.down("w");
    await page.waitForTimeout(220);
    await page.keyboard.up("w");
    assert(
      !before.equals(await room.screenshot()),
      "Walking must change the rendered scene",
    );
    await page
      .getByRole("button", { name: "Buying tools", exact: true })
      .click();
    await page.mouse.click(
      viewport.x + viewport.width / 2,
      viewport.y + viewport.height / 2,
    );
    await page.waitForURL("**/compare/");
    if (name === "small") {
      await page.route("**/shop/room.bundle.mjs", (route) => route.abort());
      await goto("/shop/?phone=iphone-15");
      await page.locator("#shop-scene.no-render").waitFor();
      await bench
        .getByRole("heading", { name: "iPhone 15", exact: true })
        .waitFor();
      await page.keyboard.press("Escape");
    }
    await goto("/dashboard/");
    await page.locator("#owner").waitFor();
    if (fs.existsSync("reports/owner-key.pem")) {
      await page.locator("#owner").setInputFiles("reports/owner-key.pem");
      await page.getByRole("heading", { name: "Experiment results" }).waitFor();
    }
    await page.getByRole("button", { name: "Privacy choices" }).click();
    await page.getByRole("button", { name: "Decline analytics" }).click();
    await page.waitForFunction(
      () => localStorage.getItem("pw-analytics") === "false",
    );
    assert.deepEqual(errors, []);
    await context.close();
    console.log(
      "Passed " + name + " at " + width + "×" + height + " in both themes.",
    );
  }
} finally {
  await browser.close();
  server?.close();
}
