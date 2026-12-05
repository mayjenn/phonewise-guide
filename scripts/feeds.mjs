import fs from "node:fs";
import {
  alertTargets,
  conditions,
  escapeHTML as e,
  validOffer,
} from "../public/engine.mjs";
const { catalog, market } = JSON.parse(fs.readFileSync("dist/data.json"));
const origin = new URL(
  process.env.SITE_URL || "https://phonewise-guide.pages.dev",
).origin;
for (const p of catalog.filter((p) => !p.directory))
  for (const condition of conditions) {
    const dir = "dist/feeds/" + p.id + "/" + condition;
    fs.mkdirSync(dir, { recursive: true });
    const offers = market.offers
      .filter(
        (o) => o.id === p.id && o.condition === condition && validOffer(o),
      )
      .sort((a, b) => a.price - b.price);
    for (const target of alertTargets(p)) {
      const o = offers.find((o) => o.price <= target);
      const link = origin + "/prices/?phone=" + p.id;
      const title = p.name + " " + condition + " at $" + target + " or less";
      const item = o
        ? "<item><title>" +
          e(p.name + " $" + o.price + " · " + o.seller) +
          '</title><guid isPermaLink="false">' +
          e([p.id, condition, target, o.seen, o.price].join(":")) +
          "</guid><link>" +
          e(link) +
          "</link><pubDate>" +
          new Date(o.seen).toUTCString() +
          "</pubDate><description>" +
          e(
            "Dated quote for " +
              p.storage +
              " GB unlocked. Check the tracker for availability.",
          ) +
          "</description></item>"
        : "";
      fs.writeFileSync(
        dir + "/" + target + ".xml",
        '<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>' +
          e(title) +
          "</title><link>" +
          e(link) +
          "</link><description>Phonewise target price alerts</description>" +
          item +
          "</channel></rss>",
      );
    }
  }
