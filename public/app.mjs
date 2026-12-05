import { money, conditions, validOffer, escapeHTML as e } from "./engine.mjs";
import { displayOffers, cap } from "./ui.mjs";
import {
  bestByCondition,
  priceRows,
  costComparison,
} from "./price-summary.mjs";
import { currentFile } from "./live.mjs";
import { get, save, event } from "./ui.mjs";
import { icon } from "./icons.mjs";
import { upgrade } from "./finder.mjs";
import { finder } from "./usage.mjs";
import { directory, setupComparison } from "./directory.mjs";
import { prices } from "./prices.mjs";
import { dashboard } from "./dashboard.mjs";
const $ = (s) => document.querySelector(s);
const theme = $("#theme");
function paint() {
  theme.innerHTML = icon(
    document.documentElement.dataset.theme === "light" ? "moon" : "sun",
  );
}
paint();
theme.onclick = () => {
  const t =
    document.documentElement.dataset.theme === "light" ? "dark" : "light";
  document.documentElement.dataset.theme = t;
  try {
    localStorage.setItem("pw-theme", t);
  } catch {}
  paint();
};
$("#menubtn").onclick = (ev) => {
  const n = $("#mobilenav");
  n.hidden = !n.hidden;
  ev.currentTarget.setAttribute("aria-expanded", String(!n.hidden));
};
const dialog = $("#consent");
$("#preferences").onclick = () => dialog.showModal();
dialog.addEventListener("close", () => {
  if (!["yes", "no"].includes(dialog.returnValue)) return;
  const yes = dialog.returnValue === "yes";
  save("analytics", yes);
  if (!yes) {
    for (const name of document.cookie
      .split(";")
      .map((c) => c.split("=")[0].trim())
      .filter((n) => /^_ga($|_)/.test(n))) {
      document.cookie = name + "=; Max-Age=0; path=/";
      document.cookie =
        name + "=; Max-Age=0; path=/; domain=" + location.hostname;
    }
  }
  location.reload();
});
const feed = await fetch(
  document.querySelector("#finder,#prices,#pair,#catalog-search,#dashboard")
    ? "/data.json"
    : "/config.json",
)
  .then((r) => {
    if (!r.ok) throw Error("Catalog unavailable");
    return r.json();
  })
  .catch(() => null);
if (!feed) {
  for (const id of ["finder", "prices", "upgrade", "dashboard"])
    if ($("#" + id))
      $("#" + id).textContent =
        "The catalog could not load. Refresh to try again.";
} else {
  const cfg = feed.config;
  if (cfg.ads) {
    const button = document.createElement("button");
    button.textContent = "Advertising privacy choices";
    button.type = "button";
    button.onclick = () => {
      if (window.googlefc?.showRevocationMessage)
        window.googlefc.showRevocationMessage();
      else dialog.showModal();
    };
    $("#preferences").after(button);
  }
  if (
    cfg.ga &&
    get("analytics", false) &&
    navigator.globalPrivacyControl !== true
  ) {
    window.dataLayer = [];
    window.gtag = function () {
      window.dataLayer.push(arguments);
    };
    window.gtag("js", new Date());
    window.gtag("config", cfg.ga, {
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
    });
    const s = document.createElement("script");
    s.async = true;
    s.src = "https://www.googletagmanager.com/gtag/js?id=" + cfg.ga;
    document.head.append(s);
    addEventListener("error", () => event("site_error"));
    addEventListener("unhandledrejection", () => event("site_error"));
    const id = location.pathname.match(/^\/phones\/([\w-]+)/)?.[1];
    if (id) event("phone_view", { phone_id: id });
  } else if (
    cfg.ga &&
    get("analytics", null) === null &&
    navigator.globalPrivacyControl !== true
  )
    dialog.showModal();
  if (
    cfg.ads &&
    navigator.globalPrivacyControl !== true &&
    typeof window.__tcfapi === "function"
  ) {
    window.__tcfapi("addEventListener", 2, (tc, ok) => {
      if (
        ok &&
        !$("#adsbygoogle") &&
        ["tcloaded", "useractioncomplete"].includes(tc.eventStatus) &&
        tc.purpose?.consents?.[1] &&
        tc.vendor?.consents?.[755]
      ) {
        const s = document.createElement("script");
        s.id = "adsbygoogle";
        s.async = true;
        s.crossOrigin = "anonymous";
        s.src =
          "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=" +
          cfg.ads;
        document.head.append(s);
      } else if (
        ok &&
        tc.eventStatus === "useractioncomplete" &&
        $("#adsbygoogle") &&
        (!tc.purpose?.consents?.[1] || !tc.vendor?.consents?.[755])
      )
        location.reload();
    });
  }
  if ($("#pair")) setupComparison(feed.catalog);
  const f = $("#finder"),
    p = $("#prices"),
    quotes = $("#pair-prices");
  const blocks = document.querySelectorAll("[data-price-id]");
  if (
    f ||
    p ||
    quotes ||
    blocks.length ||
    $("#dashboard") ||
    $("#catalog-search")
  ) {
    const live = await currentFile("market.json", null);
    if (
      Array.isArray(live?.market?.offers) &&
      Array.isArray(live.market.history)
    ) {
      feed.market = live.market;
      feed.live = true;
    } else if (!feed.market) {
      feed.market = await fetch("/market.json")
        .then((r) => (r.ok ? r.json() : null))
        .then((doc) => doc?.market)
        .catch(() => null);
    }
  }
  if (blocks.length && feed.market && !$("#catalog-search")) {
    const offers = displayOffers(feed.market);
    for (const el of blocks) {
      const { priceId: id, name, storage, msrp } = el.dataset;
      el.innerHTML = priceRows(
        { id, name, storage, msrp: Number(msrp) || null },
        offers,
        el.classList.contains("expanded"),
        feed.market.history,
      );
      if (el.classList.contains("expanded")) {
        const tip = costComparison({ id }, offers);
        if (tip) {
          const note = document.createElement("p");
          note.className = "quiet";
          note.textContent = tip;
          el.after(note);
        }
      }
    }
  }
  if (quotes) {
    const ids = [quotes.dataset.a, quotes.dataset.b],
      offers = displayOffers(feed.market).filter((o) => validOffer(o));
    const pricesFor = (c) =>
      ids
        .map((id) => {
          const o = bestByCondition(id, offers)[c];
          return (
            "<td>" +
            (o
              ? money(o.price) +
                " · " +
                e(o.origin === "personal" ? "Your quote" : o.seller) +
                (o.shippingKnown === false ? " · Plus shipping" : "")
              : "No quote") +
            "</td>"
          );
        })
        .join("");
    quotes.innerHTML =
      '<div class="comparison"><table><caption>U.S. prices before tax</caption><thead><tr><th>Condition</th>' +
      ids
        .map(
          (id) =>
            "<th>" + e(feed.catalog.find((p) => p.id === id)?.name) + "</th>",
        )
        .join("") +
      "</tr></thead><tbody><tr><th>Launch price</th>" +
      ids
        .map(
          (id) =>
            "<td>" +
            money(feed.catalog.find((p) => p.id === id)?.msrp) +
            "</td>",
        )
        .join("") +
      "</tr>" +
      conditions
        .map((c) => "<tr><th>" + cap(c) + "</th>" + pricesFor(c) + "</tr>")
        .join("") +
      "</tbody></table></div>";
  }
  if (f || p) {
    if (f) {
      finder(f, feed);
      event("finder_start");
    }
    if (p) prices(p, feed);
  }
  if ($("#upgrade")) upgrade($("#upgrade"));
  if ($("#dashboard")) dashboard($("#dashboard"), feed);
  if ($("#catalog-search")) directory(feed.catalog, feed.market);
  const pair = $("#pair");
  if (pair) {
    pair.onsubmit = (ev) => {
      ev.preventDefault();
      const a = pair.elements.a.value,
        b = pair.elements.b.value;
      if (!a || !b || a === b) {
        pair.querySelector("output").textContent =
          "Choose two different phones.";
        return;
      }
      event("compare_complete");
      const staticPair = [a, b].every(
        (id) => feed.catalog.find((p) => p.id === id)?.legacyFeeds,
      );
      location.assign(
        staticPair
          ? "/compare/" + [a, b].sort().join("-vs-") + "/"
          : "/compare/?" + new URLSearchParams({ a, b }),
      );
    };
  }
}

document.addEventListener("click", (ev) => {
  const a = ev.target.closest("a");
  if (a && (a.textContent === "Check retailer" || a.rel.includes("sponsored")))
    event("retailer_click");
});
