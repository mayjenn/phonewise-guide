import { conditions, escapeHTML as e, money, validOffer } from "./engine.mjs";

const labels = { new: "New", refurbished: "Refurbished", used: "Used" };
const ebayConditions = {
  new: "1000",
  refurbished: "2000|2010|2020|2030|2500",
  used: "3000",
};

export function bestByCondition(id, offers, now = Date.now()) {
  const best = {};
  for (const o of offers) {
    if (o.id !== id || !validOffer(o, now)) continue;
    const other = best[o.condition];
    if (other && other.shippingKnown !== false && o.shippingKnown === false)
      continue;
    if (
      !other ||
      (other.shippingKnown === false && o.shippingKnown !== false) ||
      o.price < other.price ||
      (o.price === other.price && Date.parse(o.seen) > Date.parse(other.seen))
    )
      best[o.condition] = o;
  }
  return best;
}

function searchLink(phone, condition) {
  const query = [
    phone.name,
    phone.storage ? phone.storage + "GB" : "",
    "unlocked",
  ]
    .filter(Boolean)
    .join(" ");
  const params = new URLSearchParams({
    _nkw: query,
    _sacat: "9355",
    LH_ItemCondition: ebayConditions[condition],
    LH_BIN: "1",
  });
  return (
    '<a href="https://www.ebay.com/sch/i.html?' +
    e(params) +
    '">Search ' +
    condition +
    " listings on eBay</a>"
  );
}

export function priceRows(phone, offers, detailed = false, history = []) {
  const best = bestByCondition(phone.id, offers || []);
  const launch =
    "<div><dt>Launch price</dt><dd>" + money(phone.msrp) + "</dd></div>";
  const rows = conditions.map((c) => {
    const o = best[c];
    const value = o ? money(o.price) : offers ? "No quote" : "Check listings";
    let note = "";
    if (o) {
      const own = o.origin === "personal";
      if (detailed) {
        const seller = own ? "Your quote" : e(o.seller);
        const source =
          !own && /^https:\/\//i.test(o.url || "")
            ? '<a href="' + e(o.url) + '">' + seller + "</a>"
            : seller;
        const seen = new Date(o.seen);
        note =
          source +
          ' · <time datetime="' +
          e(o.seen) +
          '">' +
          e(
            seen.toLocaleString(undefined, {
              dateStyle: "medium",
              timeStyle: "short",
            }),
          ) +
          "</time>";
      } else if (own) note = "Your quote";
      if (o.shippingKnown === false) {
        const terms = detailed
          ? e(o.grade) +
            " · Shipping and handling at checkout. Free U.S. buyer account required."
          : "Plus shipping";
        note = note ? note + " · " + terms : terms;
      }
    } else if (detailed) {
      const previous = history
        .filter((r) => r.id === phone.id && r.condition === c)
        .sort((a, b) => b.date.localeCompare(a.date))[0];
      if (previous)
        note =
          "Last recorded " +
          money(previous.price) +
          " on " +
          e(previous.date) +
          " (UTC). ";
      note += searchLink(phone, c);
    }
    return (
      '<div data-condition="' +
      c +
      '"><dt>' +
      labels[c] +
      "</dt><dd>" +
      value +
      (note ? "<small>" + note + "</small>" : "") +
      "</dd></div>"
    );
  });
  return launch + rows.join("");
}

export function priceBlock(phone, offers, detailed = false) {
  return (
    '<dl class="price-rows' +
    (detailed ? " expanded" : "") +
    '" data-price-id="' +
    e(phone.id) +
    '" data-name="' +
    e(phone.name) +
    '" data-storage="' +
    e(phone.storage) +
    '" data-msrp="' +
    e(phone.msrp) +
    '">' +
    priceRows(phone, offers, detailed) +
    "</dl>"
  );
}

export function costComparison(phone, offers) {
  const best = bestByCondition(phone.id, offers);
  const reference = best.refurbished || best.new;
  if (
    !best.used ||
    !reference ||
    reference.shippingKnown === false ||
    best.used.price >= reference.price
  )
    return "";
  const gap = money(
    Math.round((reference.price - best.used.price) * 100) / 100,
  );
  const extras =
    best.used.shippingKnown === false
      ? "shipping, handling and any repairs"
      : "any repairs";
  return (
    "The used phone costs " +
    gap +
    " less than the " +
    reference.condition +
    " option before " +
    extras +
    ". If those costs reach " +
    gap +
    ", the two options cost the same before tax."
  );
}

export function shoppingNotes(p) {
  const activation =
    p.os === "iOS"
      ? 'Check battery health and parts history in Settings. Ask the seller to erase the iPhone and confirm it activates without the previous owner’s account. <a href="https://support.apple.com/en-us/104999">Apple’s preowned iPhone checklist</a>'
      : 'Ask the seller to remove their Google account before resetting the phone. Confirm you can complete setup with your own account. <a href="https://support.google.com/android/answer/9459346">Google’s device protection guide</a>';
  return (
    '<section class="panel"><h2>Before you pay</h2><ul class="buying-checks"><li><strong>New.</strong> Compare the full unlocked price including shipping. Check whether the advertised discount requires a trade-in or a new line.</li><li><strong>Refurbished.</strong> Ask who did the refurbishment, what battery capacity they guarantee, who handles warranty claims and how long you have to return it.</li><li><strong>Used.</strong> Check the exact model with your carrier and test charging, cameras and speakers. ' +
    activation +
    "</li></ul></section>"
  );
}
