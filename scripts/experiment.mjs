import fs from "node:fs";
import crypto from "node:crypto";
const config = JSON.parse(fs.readFileSync("data/experiment.json"));
const health = JSON.parse(fs.readFileSync("data/health.json"));
const end = new Date(Date.now() - 86400000),
  start = new Date(end - 6 * 86400000);
const iso = (d) => d.toISOString().slice(0, 10);
const env = process.env;
const report = {
  start: iso(start),
  end: iso(end),
  visitors: null,
  previous: null,
  ads: null,
  affiliate: null,
  errors: null,
  popular: [],
  search: null,
  starts: null,
  completions: null,
  outbound: null,
  broken: health.broken,
  notes: [],
};
let token;
async function request(url, body) {
  const r = await fetch(url, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15000),
  });
  if (!r.ok) throw Error("Provider HTTP " + r.status);
  return r.json();
}
if (env.GOOGLE_REFRESH_TOKEN) {
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({
      grant_type: "refresh_token",
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      refresh_token: env.GOOGLE_REFRESH_TOKEN,
    }),
  });
  if (!r.ok) report.notes.push("Google authorization needs renewal.");
  else token = (await r.json()).access_token;
}
if (token && env.GA_PROPERTY_ID) {
  try {
    const url =
      "https://analyticsdata.googleapis.com/v1beta/properties/" +
      env.GA_PROPERTY_ID +
      ":runReport";
    const ga = (metric, dim, startDate = "7daysAgo", endDate = "yesterday") =>
      request(url, {
        dateRanges: [{ startDate, endDate }],
        metrics: [{ name: metric }],
        dimensions: dim ? [{ name: dim }] : [],
        orderBys: [{ metric: { metricName: metric }, desc: true }],
        limit: "1000",
      });
    const [current, prior, paths, events] = await Promise.all([
      ga("activeUsers"),
      ga("activeUsers", null, "14daysAgo", "8daysAgo"),
      ga("screenPageViews", "pagePath"),
      ga("eventCount", "eventName"),
    ]);
    const n = (x) => Number(x?.metricValues?.[0]?.value ?? 0);
    report.visitors = n(current.rows?.[0]);
    report.previous = n(prior.rows?.[0]);
    const trialStart = iso(new Date(config.launch)),
      trialEnd = iso(
        new Date(
          Math.min(
            end.getTime(),
            Date.parse(config.launch) + (config.days - 1) * 86400000,
          ),
        ),
      );
    if (trialEnd >= trialStart) {
      const [users, actions] = await Promise.all([
        ga("activeUsers", null, trialStart, trialEnd),
        ga("eventCount", "eventName", trialStart, trialEnd),
      ]);
      const cumulative = Object.fromEntries(
        (actions.rows || []).map((x) => [x.dimensionValues[0].value, n(x)]),
      );
      const visitors = n(users.rows?.[0]),
        completions = cumulative.finder_complete || 0,
        clicks = cumulative.retailer_click || 0;
      report.trial = {
        start: trialStart,
        end: trialEnd,
        visitors,
        completions,
        clicks,
        decision:
          visitors >= config.thresholds.minVisitors &&
          completions >= config.thresholds.minFinderCompletions &&
          clicks >= config.thresholds.minOutbound
            ? "Continue testing the best-performing buying intents."
            : "Demand threshold not reached. Review channel coverage and sample size.",
      };
    }
    const es = Object.fromEntries(
      (events.rows || []).map((x) => [x.dimensionValues[0].value, n(x)]),
    );
    report.errors = es.site_error || 0;
    report.starts = es.finder_start || 0;
    report.completions = es.finder_complete || 0;
    report.outbound = es.retailer_click || 0;
    report.popular = (paths.rows || [])
      .filter(
        (x) =>
          x.dimensionValues[0].value.startsWith("/phones/") &&
          x.dimensionValues[0].value !== "/phones/",
      )
      .slice(0, 5)
      .map((x) => ({
        phone: x.dimensionValues[0].value.split("/")[2],
        views: n(x),
      }));
  } catch (err) {
    report.notes.push("Analytics: " + err.message);
  }
}
if (token && env.ADSENSE_ACCOUNT) {
  try {
    const qs = new URLSearchParams({
      metrics: "ESTIMATED_EARNINGS",
      currencyCode: "USD",
      filters: "DOMAIN_NAME==" + new URL(config.site).hostname,
    });
    for (const [label, date] of [
      ["startDate", start],
      ["endDate", end],
    ])
      for (const [k, v] of Object.entries({
        year: date.getUTCFullYear(),
        month: date.getUTCMonth() + 1,
        day: date.getUTCDate(),
      }))
        qs.set(label + "." + k, v);
    const x = await request(
      "https://adsense.googleapis.com/v2/accounts/" +
        env.ADSENSE_ACCOUNT +
        "/reports:generate?" +
        qs,
    );
    report.ads =
      x.totals?.cells?.[0]?.value != null
        ? Number(x.totals.cells[0].value)
        : null;
  } catch (err) {
    report.notes.push("AdSense: " + err.message);
  }
}
if (token && env.GSC_PROPERTY) {
  try {
    const r = await request(
      "https://www.googleapis.com/webmasters/v3/sites/" +
        encodeURIComponent(env.GSC_PROPERTY) +
        "/searchAnalytics/query",
      {
        startDate: iso(start),
        endDate: iso(end),
        dimensions: ["query"],
        rowLimit: 15,
      },
    );
    report.search = (r.rows || []).map((x) => ({
      query: x.keys[0],
      clicks: x.clicks,
      impressions: x.impressions,
    }));
  } catch (err) {
    report.notes.push("Search Console: " + err.message);
  }
}
if (env.AFFILIATE_WEEKLY_USD) {
  const v = JSON.parse(env.AFFILIATE_WEEKLY_USD);
  if (
    v.end === report.end &&
    v.start === report.start &&
    Number.isFinite(v.usd)
  )
    report.affiliate = v.usd;
}
report.notes.push(
  report.visitors === null
    ? "Traffic measurement is awaiting an authorized source."
    : report.starts >= 20 && report.completions / report.starts < 0.4
      ? "Inspect finder abandonment before expanding the catalog."
      : report.outbound >= 5
        ? "Review the most-viewed phone and refresh its available offers."
        : "Collect more buying-intent events before changing the offer.",
);
const key = crypto.randomBytes(32),
  nonce = crypto.randomBytes(12),
  cipher = crypto.createCipheriv("aes-256-gcm", key, nonce);
const bytes = Buffer.concat([
  cipher.update(JSON.stringify(report)),
  cipher.final(),
  cipher.getAuthTag(),
]);
const wrapped = crypto.publicEncrypt(
  { key: fs.readFileSync("data/owner-public.pem"), oaepHash: "sha256" },
  key,
);
const encrypted = {
  period: report.end,
  key: wrapped.toString("base64"),
  iv: nonce.toString("base64"),
  data: bytes.toString("base64"),
};
fs.mkdirSync("data/weekly", { recursive: true });
fs.writeFileSync(
  "data/weekly/" + report.end + ".json",
  JSON.stringify(encrypted),
);
fs.writeFileSync("data/latest-report.json", JSON.stringify(encrypted));
console.log("Encrypted weekly report prepared through " + report.end);
