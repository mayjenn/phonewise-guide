import { currentFile } from "./live.mjs";
import { escapeHTML as e, money, validOffer } from "./engine.mjs";
export async function dashboard(root, feed) {
  const [exp, localHealth] = await Promise.all(
    ["/experiment.json", "/health.json"].map((p) =>
      fetch(p).then((r) => r.json()),
    ),
  );
  const health = await currentFile("health.json", localHealth);
  let report = null;
  function draw() {
    const n = Math.max(
      1,
      Math.min(
        exp.days,
        1 + Math.floor((Date.now() - Date.parse(exp.launch)) / 86400000),
      ),
    );
    const value = (v, format = (x) => x) =>
      v == null ? "Unavailable" : format(v);
    const metric = (l, v, s) =>
      '<div class="metric"><span>' +
      l +
      "</span><strong>" +
      e(v) +
      "</strong><small>" +
      e(s) +
      "</small></div>";
    root.innerHTML =
      '<div class="panel"><div class="step">Day ' +
      n +
      " of " +
      exp.days +
      '</div><h2 class="sectiontitle">Demand experiment</h2><p>Measure visits, finder completions and retailer clicks across the first 90 days. Review outcomes after 100 visitors, 20 completions and 5 outbound clicks. Smaller samples remain inconclusive.</p><div class="progress"><div style="width:' +
      (n / exp.days) * 100 +
      '%"></div></div></div><div class="metrics">' +
      metric("Visitors", value(report?.visitors), "Weekly active users") +
      metric(
        "Ad revenue",
        value(report?.ads, money),
        "Estimated USD for this site",
      ) +
      metric(
        "Affiliate revenue",
        value(report?.affiliate, money),
        "Reported partner earnings",
      ) +
      metric(
        "Visitor growth",
        report?.previous > 0 && report.visitors != null
          ? Math.round((report.visitors / report.previous - 1) * 100) + "%"
          : "Unavailable",
        "Versus previous seven days",
      ) +
      metric(
        "Browser errors",
        value(report?.errors),
        "Reported analytics events",
      ) +
      metric(
        "Fresh offers",
        feed.market.offers.filter((o) => validOffer(o)).length,
        "Currently eligible for ranking",
      ) +
      '</div><div class="duo"><div class="panel"><h2>Popular phones</h2><p>' +
      (report?.popular?.length
        ? report.popular
            .map((r) => e(r.phone) + " · " + e(r.views) + " views")
            .join("<br>")
        : "Awaiting measured phone views.") +
      '</p><h3 class="sectiontitle">Source health</h3><p>' +
      value(health.broken) +
      " confirmed missing · " +
      value(health.unconfirmed) +
      ' unconfirmed checks</p></div><div class="panel"><h2>Private weekly report</h2><p>Select your local owner key to open the encrypted report in this browser.</p><label class="field">Owner key<input id="owner" type="file" accept=".pem"></label><p id="reportstatus" aria-live="polite">' +
      (report
        ? "Report through " + e(report.end)
        : "Business metrics are private.") +
      "</p></div></div>" +
      (report
        ? '<div class="panel"><h2>Experiment results</h2><p>Finder starts: ' +
          value(report.starts) +
          " · Completions: " +
          value(report.completions) +
          " · Retailer clicks: " +
          value(report.outbound) +
          "</p><p>" +
          report.notes.map(e).join("<br>") +
          (report.trial
            ? "<br>Experiment to date: " +
              e(report.trial.visitors) +
              " visitors, " +
              e(report.trial.completions) +
              " completions, " +
              e(report.trial.clicks) +
              " retailer clicks. " +
              e(report.trial.decision)
            : "") +
          '</p><h3 class="sectiontitle">Search queries</h3><p>' +
          (report.search?.length
            ? report.search
                .map(
                  (q) =>
                    e(q.query) +
                    " · " +
                    q.clicks +
                    " clicks / " +
                    q.impressions +
                    " impressions",
                )
                .join("<br>")
            : "Awaiting Search Console data.") +
          "</p></div>"
        : "");
    root.querySelector("#owner").onchange = async (ev) => {
      const file = ev.target.files[0];
      if (!file) return;
      try {
        const b64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
        const pem = (await file.text()).replace(/-----[^-]+-----|\s+/g, "");
        const priv = await crypto.subtle.importKey(
          "pkcs8",
          b64(pem),
          { name: "RSA-OAEP", hash: "SHA-256" },
          false,
          ["decrypt"],
        );
        const box = await currentFile(
          "latest-report.json",
          await fetch("/latest-report.json", { cache: "no-store" }).then((r) =>
            r.json(),
          ),
        );
        const raw = await crypto.subtle.decrypt(
          { name: "RSA-OAEP" },
          priv,
          b64(box.key),
        );
        const aes = await crypto.subtle.importKey(
          "raw",
          raw,
          "AES-GCM",
          false,
          ["decrypt"],
        );
        const data = await crypto.subtle.decrypt(
          { name: "AES-GCM", iv: b64(box.iv) },
          aes,
          b64(box.data),
        );
        report = JSON.parse(new TextDecoder().decode(data));
        draw();
      } catch {
        root.querySelector("#reportstatus").textContent =
          "The report could not be opened with that key.";
      }
    };
  }
  draw();
}
