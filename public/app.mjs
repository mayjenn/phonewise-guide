import { money, conditions, validOffer, escapeHTML as e } from "./engine.mjs";
import { allOffers, cap } from "./ui.mjs";
import { currentFile } from "./live.mjs";
import { get, save, event } from "./ui.mjs";
import { icon } from "./icons.mjs";
import { finder, upgrade } from "./finder.mjs";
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
const feed = await fetch("/data.json")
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
  const f = $("#finder"),
    p = $("#prices"),
    quotes = $("#pair-prices");
  if (f || p || quotes || $("#dashboard")) {
    const live = await currentFile("data.json", null);
    if (
      Array.isArray(live?.market?.offers) &&
      Array.isArray(live.market.history)
    ) {
      feed.market = live.market;
      feed.live = true;
    }
  }
  if (quotes) {
    const ids = [quotes.dataset.a, quotes.dataset.b],
      offers = allOffers(feed.market).filter((o) => validOffer(o));
    const pricesFor = (c) =>
      ids
        .map((id) => {
          const o = offers
            .filter((o) => o.id === id && o.condition === c)
            .sort((a, b) => a.price - b.price)[0];
          return (
            "<td>" +
            (o
              ? money(o.price) +
                " · " +
                e(o.origin === "personal" ? "Your quote" : o.seller)
              : "Unavailable") +
            "</td>"
          );
        })
        .join("");
    quotes.innerHTML =
      '<div class="comparison"><table><caption>Delivered prices before tax</caption><thead><tr><th>Condition</th>' +
      ids
        .map(
          (id) =>
            "<th>" + e(feed.catalog.find((p) => p.id === id)?.name) + "</th>",
        )
        .join("") +
      "</tr></thead><tbody>" +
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
  if ($("#filters"))
    $("#filters").onclick = (ev) => {
      const b = ev.target.closest("button");
      if (!b) return;
      const brand = b.textContent;
      document
        .querySelectorAll("[data-brand]")
        .forEach(
          (c) => (c.hidden = brand !== "All" && brand !== c.dataset.brand),
        );
      $("#filters")
        .querySelectorAll("button")
        .forEach((n) => {
          n.classList.toggle("active", n === b);
          n.setAttribute("aria-pressed", String(n === b));
        });
    };
  const pair = $("#pair");
  if (pair) {
    const first = new URLSearchParams(location.search).get("first");
    if (feed.catalog.some((p) => p.id === first)) {
      pair.elements.a.value = first;
      if (pair.elements.b.value === first)
        pair.elements.b.value = feed.catalog.find((p) => p.id !== first).id;
    }
    pair.onsubmit = (ev) => {
      ev.preventDefault();
      const a = pair.elements.a.value,
        b = pair.elements.b.value;
      if (a === b) {
        pair.querySelector("output").textContent =
          "Choose two different phones.";
        return;
      }
      event("compare_complete");
      location.assign("/compare/" + [a, b].sort().join("-vs-") + "/");
    };
  }
}

document.addEventListener("click", (ev) => {
  const a = ev.target.closest("a");
  if (a && (a.textContent === "Check retailer" || a.rel.includes("sponsored")))
    event("retailer_click");
});
