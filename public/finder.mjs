import { money } from "./engine.mjs";
import { num, select, event } from "./ui.mjs";
export function upgrade(root) {
  const rows = [
    ["fine", "It meets my needs and receives security updates"],
    ["battery", "Battery is the only problem"],
    ["blocked", "It cannot run an essential app or task"],
    ["unsupported", "Security updates have ended"],
    ["unknown", "I need to check support or diagnose a fault"],
  ];
  root.innerHTML =
    '<form class="panel narrow stack"><h2>Compare the cost of keeping it</h2>' +
    select("Your current phone", "status", rows, "fine") +
    '<div class="fields">' +
    num("Repair cost ($)", "repair", 0) +
    num("Extra months a repair or keeping it would give you", "keep", 12, 1) +
    num("Replacement price ($)", "price", 500, 1) +
    num("Trade-in or resale value ($)", "trade", 0) +
    num("Months you expect to use the replacement", "months", 36, 1) +
    '</div><button class="primary">Check my upgrade</button></form><div aria-live="polite" id="verdict"></div>';
  root.querySelector("form").onsubmit = (ev) => {
    ev.preventDefault();
    const d = Object.fromEntries(new FormData(ev.target));
    const keep = d.repair / d.keep,
      replace = (d.price - d.trade) / d.months;
    if (replace < 0) {
      root.querySelector("#verdict").textContent =
        "Enter a resale value at or below the replacement price.";
      return;
    }
    const h =
      d.status === "unknown"
        ? "Check support and get a repair quote"
        : d.status === "unsupported"
          ? "Plan a supported replacement"
          : d.status === "blocked"
            ? "Confirm the replacement solves the problem"
            : keep <= replace
              ? d.status === "battery"
                ? "Repair the battery and keep it"
                : "Keep your current phone"
              : "A replacement costs less per month";
    root.querySelector("#verdict").innerHTML =
      '<div class="panel"><h2>' +
      h +
      "</h2><p>Keeping it costs <strong>" +
      money(keep) +
      "/month</strong> over " +
      Number(d.keep) +
      " months. Replacing it costs <strong>" +
      money(replace) +
      "/month</strong> over " +
      Number(d.months) +
      ' months after resale.</p><p>These estimates use your inputs and exclude service plans, financing and future resale. Verify the security status and any repair warranty.</p><p><a href="/finder/">Find a suitable replacement</a></p></div>';
    event("upgrade_complete");
  };
}
