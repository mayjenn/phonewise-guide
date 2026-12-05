import { initial, derive, activities } from "./preferences.mjs";
import { priceBlock } from "./price-summary.mjs";
import { shortlist, escapeHTML as e, money } from "./engine.mjs";
import {
  num,
  select,
  condOpts,
  event,
  allOffers,
  displayOffers,
  offerText,
} from "./ui.mjs";
export function finder(root, { catalog, market }) {
  let d = initial(),
    step = 0;
  const has = (k) => d.activities.includes(k);
  const input = (label, k, options) => select(label, k, options, d[k]);
  const brands = [
    ...new Set(catalog.filter((p) => !p.directory).map((p) => p.brand)),
  ].sort();
  function collect(form) {
    const data = new FormData(form);
    for (const [k, v] of data) if (k !== "activity") d[k] = v;
    if (step === 1) d.activities = data.getAll("activity");
    if (step === 2) d.wireless = form.elements.wireless.checked;
  }
  function basics() {
    return (
      '<h2>What are you shopping for?</h2><div class="fields">' +
      num("Maximum delivered price before tax ($)", "budget", d.budget, 1) +
      input(
        "Which operating system works with your apps and accessories?",
        "os",
        [
          ["", "Either"],
          ["Android", "Android"],
          ["iOS", "iOS"],
        ],
      ) +
      input("Which condition would you buy?", "condition", [
        ["", "New, refurbished or used"],
        ["new-or-refurbished", "New or refurbished only"],
        ...condOpts,
      ]) +
      input("Do you need a particular brand?", "brand", [
        ["", "Any brand"],
        ...brands.map((b) => [b, b]),
      ]) +
      input("Why are you considering a replacement?", "current", [
        ["replace", "My phone is broken, missing or I need another"],
        ["fine", "My current phone still does everything I need"],
        ["battery", "Only the battery is a problem"],
        ["updates", "Security updates or an essential app are a problem"],
        ["space", "I keep running out of storage"],
      ]) +
      "</div>"
    );
  }
  function routine() {
    return (
      '<h2>What does a normal day look like?</h2><fieldset><legend>Choose everything you regularly do</legend><div class="activity-grid">' +
      activities
        .map(
          ([id, label]) =>
            '<label><input type="checkbox" name="activity" value="' +
            id +
            '" ' +
            (has(id) ? "checked" : "") +
            "> " +
            label +
            "</label>",
        )
        .join("") +
      '</div></fieldset><div class="fields">' +
      input("How much storage do your apps and files use now?", "used", [
        ["small", "Under 40 GB"],
        ["medium", "40–100 GB or unsure"],
        ["large", "More than 100 GB"],
      ]) +
      input("Which screen would you be comfortable carrying?", "size", [
        ["", "Any screen size"],
        ["compact", "Up to 6.3 inches"],
        ["large", "At least 6.6 inches"],
      ]) +
      input("How long do you need documented security updates?", "years", [
        [0, "No fixed minimum"],
        [1, "One more year"],
        [2, "Two more years"],
        [3, "Three more years"],
        [4, "Four more years"],
      ]) +
      "</div>"
    );
  }
  function details() {
    let form = "";
    if (has("photo"))
      form +=
        input("What do you photograph most?", "camera", [
          ["moments", "People, pets and everyday moments"],
          ["lens", "Distant subjects — require a dedicated telephoto lens"],
        ]) +
        input("Where do you keep your videos?", "media", [
          ["cloud", "Mostly backed up or shared"],
          ["keep", "Long videos kept on my phone"],
        ]);
    if (has("games"))
      form += input("Which games matter most?", "gameType", [
        ["casual", "Puzzles and casual games"],
        ["heavy", "Demanding 3D games"],
        ["competitive", "Competitive games on a 120 Hz display"],
      ]);
    if (has("emu"))
      form += input("Which systems do you want to emulate?", "emuType", [
        ["retro", "Classic 2D and handheld games"],
        ["psp", "PSP or Dreamcast"],
        ["advanced", "GameCube, Wii or PlayStation 2"],
      ]);
    if (has("games") || has("emu"))
      form +=
        '<label class="field">One game you want to run (optional)<input name="title" maxlength="80" placeholder="Your game title" value="' +
        e(d.title) +
        '"></label>';
    if (has("travel"))
      form +=
        input("How often can you charge on a travel day?", "away", [
          ["near", "I usually have access to power"],
          ["all", "I need to get through a full day"],
          ["long", "Long navigation or hotspot sessions"],
        ]) +
        input("Require a documented battery capacity?", "mah", [
          [0, "No capacity minimum"],
          [4500, "At least 4,500 mAh"],
          [5000, "At least 5,000 mAh"],
        ]);
    if (has("work"))
      form += input("Do you connect to a monitor for desk work?", "desktop", [
        ["no", "No desktop mode required"],
        ["yes", "Yes — Samsung DeX is essential"],
      ]);
    if (has("offline"))
      form += input("How much do you download before a trip?", "downloads", [
        ["some", "A few playlists or maps"],
        ["large", "Many movies, games or large offline maps"],
      ]);
    const n = derive(d);
    return (
      '<h2>Fine-tune your requirements</h2><div class="fields">' +
      form +
      input("Minimum built-in storage", "storage", [
        ["auto", "Use my answers"],
        [64, "64 GB"],
        [128, "128 GB"],
        [256, "256 GB"],
        [512, "512 GB"],
      ]) +
      input("Minimum screen refresh rate", "hz", [
        ["auto", "Use my answers"],
        [0, "No minimum"],
        [90, "90 Hz"],
        [120, "120 Hz"],
        [144, "144 Hz"],
      ]) +
      '</div><div class="options"><label><input name="wireless" type="checkbox" ' +
      (d.wireless ? "checked" : "") +
      '> I use a wireless charging pad and need compatibility</label></div><p class="small muted" id="summary">Current selection: ' +
      n.storage +
      " GB or more" +
      (n.hz ? ", at least " + n.hz + " Hz" : "") +
      ".</p>"
    );
  }
  function result() {
    const n = derive(d),
      display = displayOffers(market),
      r = shortlist(catalog, allOffers(market), n),
      top = r.priced[0],
      unverified = [];
    const spend = [];
    if ((has("games") && d.gameType !== "casual") || has("emu"))
      unverified.push(
        (d.title ? "“" + e(d.title) + "”" : "Your game") +
          (has("emu")
            ? " on " +
              {
                retro: "a classic emulator",
                psp: "PSP / Dreamcast",
                advanced: "GameCube / Wii / PS2",
              }[d.emuType]
            : "") +
          " needs a title-specific performance test. A fast display alone cannot establish sustained frame rate.",
      );
    if (has("travel") && d.away !== "near")
      unverified.push(
        d.away === "long"
          ? "Navigation, mobile data and hotspot use can drain a battery differently from video playback. Check a comparable endurance test."
          : "Check measured all-day runtime and, on a used phone, battery health.",
      );
    if (has("photo") && d.camera === "moments")
      spend.push(
        "Skip a dedicated zoom camera if you mostly photograph people nearby.",
      );
    if (!has("games") && !has("emu"))
      spend.push(
        "Flagship gaming hardware adds little for messaging and browsing.",
      );
    if (!n.dex)
      spend.push(
        "Skip desktop-mode accessories if your phone stays in your hand.",
      );
    if (!n.hz)
      spend.push(
        "You have no high-refresh requirement. A standard panel remains eligible.",
      );
    if (has("read"))
      spend.push(
        "Try text scaling at your usual reading distance before paying for a larger display.",
      );
    const constraints = [
      n.storage + " GB or more",
      n.hz && n.hz + " Hz or more",
      n.brand,
      n.os,
      n.dex && "Samsung DeX",
      n.telephoto && "dedicated telephoto",
      n.wireless && "wireless charging",
      n.size === "compact"
        ? "screen ≤6.3 inches"
        : n.size === "large"
          ? "screen ≥6.6 inches"
          : "",
      n.mah && n.mah.toLocaleString() + " mAh or more",
      n.years && n.years + " more years of documented coverage",
    ].filter(Boolean);
    let s =
      "<h2>" +
      (top
        ? unverified.length
          ? "Lowest-priced hardware match"
          : "Lowest-priced qualifying offer"
        : "No confirmed offer fits all your choices") +
      "</h2><p>" +
      constraints.map(e).join(" · ") +
      " · Budget " +
      money(n.budget) +
      "</p>";
    if (d.current === "fine")
      s =
        '<div class="quiet"><strong>Keeping your phone could save the entire purchase price.</strong> If it still receives security updates and handles your routine, compare these options when a problem actually arises. <a href="/upgrade/">Check the cost of keeping it</a>.</div>' +
        s;
    if (d.current === "battery")
      s =
        '<div class="quiet"><strong>Get a battery replacement quote first.</strong> If performance and software support are adequate, compare the cost per extra month with buying a replacement. <a href="/upgrade/">Run the repair calculation</a>.</div>' +
        s;
    if (d.current === "space")
      s +=
        "<p>Check which files take up space before buying. Compare your actual usage with the storage minimum above.</p>";
    if (d.current === "updates")
      s +=
        "<p>Verify the exact app or security policy on the replacement before relying on it.</p>";
    if (top)
      s +=
        '<div class="result"><h3><a href="/phones/' +
        top.phone.id +
        '/">' +
        e(top.phone.name) +
        "</a></h3><p>" +
        offerText(top.offer) +
        "</p><p>" +
        e(top.phone.chip || "Chip unverified") +
        " · " +
        e(top.phone.display || "Display unverified") +
        "</p></div>";
    if (unverified.length)
      s +=
        '<div class="quiet"><strong>Still to verify for your routine</strong><ul>' +
        unverified.map((t) => "<li>" + t + "</li>").join("") +
        "</ul></div>";
    if (r.priced.length > 1)
      s +=
        "<h3>Other qualifying offers</h3>" +
        r.priced
          .slice(1)
          .map(
            (x) =>
              '<p class="result"><a href="/phones/' +
              x.phone.id +
              '/">' +
              e(x.phone.name) +
              "</a>" +
              offerText(x.offer) +
              "</p>",
          )
          .join("");
    if (spend.length)
      s +=
        "<h3>Where you can save</h3><ul>" +
        spend.map((t) => "<li>" + t + "</li>").join("") +
        "</ul>";
    if (r.unknown.length)
      s +=
        "<details " +
        (!top ? "open" : "") +
        "><summary>" +
        r.unknown.length +
        " hardware matches need a delivered price</summary><p>Add a delivered quote to compare a model with your budget.</p>" +
        r.unknown
          .map(
            (x) =>
              '<div class="result"><a href="/prices/?phone=' +
              x.phone.id +
              '">' +
              e(x.phone.name) +
              "</a> · " +
              priceBlock(x.phone, display) +
              "</div>",
          )
          .join("") +
        "</details>";
    if (!top)
      s +=
        '<p class="quiet">' +
        (r.over
          ? r.over + " priced hardware match(es) exceed your budget. "
          : "") +
        'Go back to change a requirement, or compare regional models in the <a href="/phones/">full catalog</a>. Unknown required features never count as a match.</p>';
    return (
      s +
      '<p><a href="/upgrade/">Check the cost of keeping your current phone</a></p>'
    );
  }
  function draw() {
    const steps = [
      "Shopping preferences",
      "Daily routine",
      "Usage details",
      "Your matches",
    ];
    root.innerHTML =
      '<form class="panel narrow stack"><div class="step">' +
      (step + 1) +
      " of 4 · " +
      steps[step] +
      '</div><div class="progress"><div style="width:' +
      (step + 1) * 25 +
      '%"></div></div>' +
      [basics, routine, details, result][step]() +
      '<div class="actions">' +
      (step
        ? '<button type="button" class="secondary" data-back>Back</button>'
        : "") +
      (step === 3
        ? '<button type="button" class="primary" data-reset>Start again</button>'
        : '<button class="primary">' +
          (step === 2 ? "Show my matches" : "Continue") +
          "</button>") +
      "</div></form>";
    const f = root.querySelector("form");
    f.onsubmit = (ev) => {
      ev.preventDefault();
      collect(f);
      if (step === 3) return;
      step++;
      if (step === 3) event("finder_complete");
      draw();
      focusStep();
    };
    if (step === 2)
      f.onchange = () => {
        collect(f);
        const n = derive(d);
        f.querySelector("#summary").textContent =
          "Current selection: " +
          n.storage +
          " GB or more" +
          (n.hz ? ", at least " + n.hz + " Hz" : "") +
          ".";
      };
    f.querySelector("[data-back]")?.addEventListener("click", () => {
      if (step < 3) collect(f);
      step--;
      draw();
      focusStep();
    });
    f.querySelector("[data-reset]")?.addEventListener("click", () => {
      d = initial();
      step = 0;
      draw();
      focusStep();
    });
  }
  function focusStep() {
    const h = root.querySelector("h2");
    h.tabIndex = -1;
    h.focus({ preventScroll: true });
    root.scrollIntoView({ block: "start" });
  }
  draw();
}
