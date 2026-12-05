import { shortlist, escapeHTML as e, money } from "./engine.mjs";
import { num, select, condOpts, allOffers, event, offerText } from "./ui.mjs";
export function finder(root, { catalog, market }) {
  const needs = {
    os: "",
    budget: 600,
    condition: "",
    storage: 128,
    hz: 0,
    years: 0,
    dex: false,
    use: "everyday",
  };
  let step = 0;
  function read(f) {
    const d = Object.fromEntries(new FormData(f));
    Object.assign(needs, d);
    for (const k of ["budget", "hz", "storage", "years"])
      needs[k] = Number(needs[k]);
    if (step === 1) needs.dex = f.elements.dex.checked;
  }
  function draw() {
    let html = "";
    if (step === 0)
      html =
        '<h2>What can you spend?</h2><div class="fields">' +
        num("Maximum price including shipping ($)", "budget", needs.budget, 1) +
        select(
          "Operating system",
          "os",
          [
            ["", "Either Android or iOS"],
            ["Android", "Android"],
            ["iOS", "iOS"],
          ],
          needs.os,
        ) +
        select(
          "Acceptable condition",
          "condition",
          [["", "Any condition"], ...condOpts],
          needs.condition,
        ) +
        "</div>";
    if (step === 1)
      html =
        '<h2>What does your phone need to do?</h2><div class="fields">' +
        select(
          "Minimum built-in storage",
          "storage",
          [
            [128, "128 GB"],
            [256, "256 GB"],
          ],
          needs.storage,
        ) +
        select(
          "Minimum display refresh rate",
          "hz",
          [
            [0, "No preference"],
            [90, "90 Hz"],
            [120, "120 Hz"],
          ],
          needs.hz,
        ) +
        select(
          "Documented security coverage",
          "years",
          [
            [0, "No fixed minimum"],
            [2, "At least two more years"],
            [3, "At least three more years"],
            [4, "At least four more years"],
          ],
          needs.years,
        ) +
        select(
          "Main use",
          "use",
          [
            ["everyday", "Everyday apps"],
            ["gaming", "Gaming"],
            ["emulation", "Emulation"],
            ["battery", "Long battery life"],
          ],
          needs.use,
        ) +
        '</div><div class="options" style="margin-top:18px"><label><input name="dex" type="checkbox" ' +
        (needs.dex ? "checked" : "") +
        "> Samsung DeX is essential</label></div>";
    if (step === 2) {
      const r = shortlist(catalog, allOffers(market), needs);
      const specialist = needs.use !== "everyday";
      const top = r.priced[0];
      const notes = {
        gaming:
          "Check the frame rate of your actual game at your chosen settings before buying.",
        emulation:
          "Confirm the emulator, exact game, renderer and resolution on this device.",
        battery:
          "Confirm runtime in a test that matches your day. Capacity and playback claims alone cannot prove it.",
      };
      html =
        "<h2>" +
        (top
          ? specialist
            ? "Lowest-priced hardware match"
            : "Lowest-priced match in our catalog"
          : "No confirmed price within your budget") +
        "</h2>";
      if (top)
        html +=
          '<div class="result"><h3><a href="/phones/' +
          top.phone.id +
          '/">' +
          e(top.phone.name) +
          "</a></h3><p>" +
          offerText(top.offer) +
          "</p><p>" +
          e(top.phone.storage) +
          " GB · " +
          e(top.phone.hz) +
          " Hz · " +
          e(top.phone.os) +
          "</p></div>";
      if (specialist)
        html +=
          '<p class="quiet"><strong>Your main use needs a check.</strong> ' +
          notes[needs.use] +
          "</p>";
      if (r.priced.length > 1)
        html +=
          '<h3 class="sectiontitle">Other qualifying offers</h3>' +
          r.priced
            .slice(1)
            .map(
              (x) =>
                '<p class="result"><a href="/phones/' +
                x.phone.id +
                '/">' +
                e(x.phone.name) +
                "</a> · " +
                offerText(x.offer) +
                "</p>",
            )
            .join("");
      const skip = [];
      if (!needs.dex)
        skip.push("A desktop dock or DeX support if you use a laptop.");
      if (needs.hz < 120)
        skip.push("A 120 Hz screen if standard scrolling feels fine.");
      if (needs.storage === 128)
        skip.push(
          "A larger storage tier if your apps and downloads fit in 128 GB.",
        );
      if (needs.use === "everyday")
        skip.push("Flagship graphics for calls, messaging and maps.");
      html +=
        '<h3 class="sectiontitle">Where you can save</h3><ul>' +
        skip.map((x) => "<li>" + x + "</li>").join("") +
        '</ul><p><a href="/upgrade/">Check whether keeping your phone costs less</a></p>';
      if (r.unknown.length)
        html +=
          "<details " +
          (!top ? "open" : "") +
          "><summary>" +
          r.unknown.length +
          ' hardware matches without a current quote</summary><p class="muted">Add a price you found to include one in your budget comparison.</p>' +
          r.unknown
            .map(
              (x) =>
                '<div class="result"><a href="/prices/?phone=' +
                x.phone.id +
                '">' +
                e(x.phone.name) +
                "</a> · " +
                money(x.phone.msrp) +
                " at launch</div>",
            )
            .join("") +
          "</details>";
      if (!top && !r.unknown.length)
        html +=
          "<p>Try changing a requirement or adjusting your budget. " +
          r.over +
          " hardware match(es) have offers above your limit.</p>";
    }
    const actions =
      (step
        ? '<button type="button" class="secondary" data-back>Back</button>'
        : "") +
      (step < 2
        ? '<button class="primary">' +
          (step ? "Show my matches" : "Continue") +
          "</button>"
        : '<button class="primary" type="button" data-reset>Start again</button>');
    root.innerHTML =
      '<form class="panel narrow stack"><div class="step">Step ' +
      (step + 1) +
      ' of 3</div><div class="progress"><div style="width:' +
      ((step + 1) / 3) * 100 +
      '%"></div></div>' +
      html +
      '<div class="actions">' +
      actions +
      "</div></form>";
    const f = root.querySelector("form");
    f.onsubmit = (ev) => {
      ev.preventDefault();
      read(f);
      step++;
      if (step === 2) event("finder_complete");
      draw();
    };
    f.querySelector("[data-back]")?.addEventListener("click", () => {
      if (step < 2) read(f);
      step--;
      draw();
    });
    f.querySelector("[data-reset]")?.addEventListener("click", () => {
      step = 0;
      draw();
    });
  }
  draw();
}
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
