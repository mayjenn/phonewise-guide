import { rssRoot } from "./live.mjs";
import {
  alertTargets,
  money,
  escapeHTML as e,
  conditions,
  validOffer,
  trend,
} from "./engine.mjs";
import {
  select,
  num,
  cap,
  condOpts,
  allOffers,
  offerText,
  get,
  save,
  personal,
  event,
} from "./ui.mjs";
export function prices(root, { catalog, market, live }) {
  const param = new URLSearchParams(location.search);
  let id = catalog.find((p) => p.id === param.get("phone"))?.id || "pixel-10a",
    condition = "new",
    feedback = "";
  const phones = catalog.map((p) => [p.id, p.name]);
  function render() {
    const phone = catalog.find((p) => p.id === id),
      rows = allOffers(market).filter((o) => o.id === id && validOffer(o));
    const targets = alertTargets(phone).map((v) => [v, money(v)]);
    const offer = rows
      .filter((o) => o.condition === condition)
      .sort((a, b) => a.price - b.price)[0];
    const history = market.history
      .filter((r) => r.id === id && r.condition === condition)
      .sort((a, b) => a.date.localeCompare(b.date));
    const t = offer && trend(market.history, id, condition, offer.price);
    const signals = market.offers
      .filter((o) => validOffer(o))
      .map((o) => ({ o, t: trend(market.history, o.id, o.condition, o.price) }))
      .filter((x) => x.t?.buy)
      .sort((a, b) => a.o.price / a.t.baseline - b.o.price / b.t.baseline);
    const alerts = get("alerts", []);
    const feed = (i, c, v) =>
      (live ? rssRoot : "/feeds/") + i + "/" + c + "/" + v + ".xml";
    root.innerHTML =
      '<div class="panel"><div class="fields">' +
      select("Phone", "phone", phones, id) +
      select("Condition to track", "condition", condOpts, condition) +
      '</div><h2 class="sectiontitle">' +
      e(phone.name) +
      ' prices</h2><div class="metrics">' +
      conditions
        .map((c) => {
          const o = rows
            .filter((x) => x.condition === c)
            .sort((a, b) => a.price - b.price)[0];
          return (
            '<div class="metric"><span>' +
            cap(c) +
            "</span><strong>" +
            (o ? money(o.price) : "—") +
            "</strong><small>" +
            (o
              ? o.origin === "personal"
                ? "Your quote"
                : e(o.seller)
              : "Price unavailable") +
            "</small></div>"
          );
        })
        .join("") +
      "</div>" +
      (offer
        ? "<p>" + offerText(offer) + "</p>"
        : "<p>No fresh " +
          condition +
          " quote for this configuration. Enter a delivered price below to compare one you found.</p>") +
      '<p class="small muted">' +
      (phone.directory ? "Regional hardware record" : "U.S. model") +
      (phone.storage ? " · " + phone.storage + " GB" : "") +
      (phone.msrp
        ? " · " + money(phone.msrp) + " at launch"
        : " · Launch price unavailable") +
      "</p></div>" +
      '<div class="duo"><section class="panel"><h2>Buy now or wait?</h2><p>' +
      (t
        ? t.buy
          ? "Buy signal: this offer is at least 5% below its recent mean."
          : t.projected < offer.price * 0.98
            ? "Wait if you can. The recent trend points down."
            : "No clear benefit to waiting."
        : "Timing uncertain. At least seven comparable observed days and a fresh quote are needed.") +
      "</p>" +
      (t
        ? "<p>Estimated price in seven days: <strong>" +
          money(t.projected) +
          "</strong>. Based on " +
          t.days +
          " days.</p>"
        : "") +
      '<h3 class="sectiontitle">Price history</h3>' +
      (history.length
        ? "<table><thead><tr><th>Date (UTC)</th><th>Daily low</th></tr></thead><tbody>" +
          history
            .slice(-14)
            .reverse()
            .map(
              (h) =>
                "<tr><td>" +
                e(h.date) +
                "</td><td>" +
                money(h.price) +
                "</td></tr>",
            )
            .join("") +
          "</tbody></table>"
        : '<p class="muted">No historical observations for this condition.</p>') +
      "</section>" +
      '<section class="panel"><h2>Price alert</h2><p>Save a target on this device. U.S. buying-guide models also support RSS notifications through a feed reader.</p><form id="watch" class="stack">' +
      select("Alert at or below", "target", targets, 500) +
      '<button class="primary">Save alert</button></form><div aria-live="polite">' +
      e(feedback) +
      "</div>" +
      alerts
        .map((a, i) => {
          const p = catalog.find((x) => x.id === a.id);
          if (!p) return "";
          const hit = allOffers(market).some(
            (o) =>
              o.id === a.id &&
              o.condition === a.condition &&
              validOffer(o) &&
              o.price <= a.target,
          );
          return (
            '<div class="offer"><strong>' +
            e(p.name) +
            "</strong> · " +
            e(cap(a.condition)) +
            " ≤ " +
            money(a.target) +
            "<br>" +
            (hit ? "Target reached. " : "Watching. ") +
            (p.directory
              ? "On-device alert only. "
              : '<a href="' +
                feed(a.id, a.condition, a.target) +
                '">RSS feed</a> · ') +
            '<button data-remove="' +
            i +
            '" class="inline">Remove</button></div>'
          );
        })
        .join("") +
      "</section></div>" +
      '<section class="panel"><h2>Compare a price you found</h2><p>Enter the full unlocked price including shipping, before tax. Your quote stays on this device for 24 hours.</p><form class="stack" id="quote"><div class="fields">' +
      select("Condition", "quoteCondition", condOpts, condition) +
      num("Delivered price ($)", "price", "", 0.01) +
      '</div><button class="secondary">Add my quote</button></form></section>' +
      '<section class="panel"><h2>Ranked deals</h2><p>' +
      (signals.length
        ? signals
            .map(
              ({ o, t }) =>
                '<a href="/prices/?phone=' +
                o.id +
                '">' +
                e(catalog.find((p) => p.id === o.id)?.name) +
                "</a> · " +
                money(o.price) +
                " · " +
                Math.round((1 - o.price / t.baseline) * 100) +
                "% below recent mean",
            )
            .join("<br>")
        : "No offers yet qualify against seven days of observed prices.") +
      '</p><a href="/method/">How we evaluate prices</a></section>';
    root.querySelector("[name=phone]").onchange = (ev) => {
      id = ev.target.value;
      historyReplace(id);
      feedback = "";
      render();
    };
    root.querySelector("[name=condition]").onchange = (ev) => {
      condition = ev.target.value;
      feedback = "";
      render();
    };
    root.querySelector("#quote").onsubmit = (ev) => {
      ev.preventDefault();
      const form = ev.target.elements;
      condition = form.quoteCondition.value;
      const q = {
        id,
        condition,
        price: Number(form.price.value),
        seen: new Date().toISOString(),
        origin: "personal",
      };
      save("quotes", [
        ...personal().filter(
          (o) => validOffer(o) && !(o.id === id && o.condition === condition),
        ),
        q,
      ]);
      feedback = "Quote added on this device.";
      render();
    };
    root.querySelector("#watch").onsubmit = (ev) => {
      ev.preventDefault();
      const target = Number(ev.target.elements.target.value);
      save("alerts", [
        ...alerts.filter((a) => a.id !== id || a.condition !== condition),
        { id, condition, target },
      ]);
      feedback = "Alert saved. Use the RSS feed link to subscribe.";
      event("price_alert_saved", { phone_id: id });
      render();
    };
    root.querySelectorAll("[data-remove]").forEach(
      (b) =>
        (b.onclick = () => {
          save(
            "alerts",
            alerts.filter((_, i) => i !== Number(b.dataset.remove)),
          );
          feedback = "Alert removed.";
          render();
        }),
    );
  }
  function historyReplace(id) {
    window.history.replaceState(null, "", "?phone=" + encodeURIComponent(id));
  }
  render();
}
