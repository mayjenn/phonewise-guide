import { fitsExtras } from "./preferences.mjs";
import { validOffer } from "./engine.mjs";
import { displayOffers, select } from "./ui.mjs";
import { cards, table, sources } from "./specs.mjs";
import { escapeHTML as e } from "./engine.mjs";
const norm = (s) =>
  String(s)
    .toLowerCase()
    .replace(/\+/g, "plus")
    .replace(/[^a-z0-9]/g, "");
const includes = (p, q) => {
  const text = norm([p.brand, p.name, p.id, ...(p.models || [])].join(" "));
  return String(q)
    .trim()
    .split(/\s+/)
    .every((word) => text.includes(norm(word)));
};
export function directory(catalog, market) {
  const search = document.querySelector("#catalog-search"),
    brand = document.querySelector("#catalog-brand"),
    list = document.querySelector("#phone-list"),
    more = document.querySelector("#more-phones"),
    status = document.querySelector("#catalog-count");
  let limit = 30;
  const extra = document.querySelector("#refine");
  const filters = [
    [
      "Operating system",
      "os",
      [
        ["", "Any"],
        ["Android", "Android"],
        ["iOS", "iOS"],
      ],
    ],
    [
      "Storage",
      "storage",
      [
        [0, "Any"],
        [64, "64 GB or more"],
        [128, "128 GB or more"],
        [256, "256 GB or more"],
        [512, "512 GB or more"],
      ],
    ],
    [
      "Refresh rate",
      "hz",
      [
        [0, "Any"],
        [90, "90 Hz or more"],
        [120, "120 Hz or more"],
        [144, "144 Hz or more"],
      ],
    ],
    [
      "Size",
      "size",
      [
        ["", "Any"],
        ["compact", "Up to 6.3 inches"],
        ["large", "At least 6.6 inches"],
      ],
    ],
    [
      "Introduced",
      "after",
      [
        [0, "Any year"],
        [2020, "2020 or newer"],
        [2023, "2023 or newer"],
        [2025, "2025 or newer"],
        [2026, "2026 or newer"],
      ],
    ],
    [
      "Offer condition",
      "condition",
      [
        ["", "All models"],
        ["any", "Any fresh offer"],
        ["new", "New offer"],
        ["refurbished", "Refurbished offer"],
        ["used", "Used offer"],
      ],
    ],
    [
      "Maximum delivered price",
      "budget",
      [
        [0, "No price limit"],
        [250, "$250"],
        [400, "$400"],
        [600, "$600"],
        [1000, "$1,000"],
      ],
    ],
  ];
  extra.innerHTML =
    '<div class="fields">' +
    filters.map(([l, k, opts]) => select(l, k, opts, opts[0][0])).join("") +
    '</div><div class="options">' +
    [
      ["dex", "Samsung DeX"],
      ["telephoto", "Dedicated telephoto lens"],
      ["wireless", "Wireless charging"],
      ["fold", "Folding phone"],
      ["us", "U.S. buying guides"],
    ]
      .map(
        ([k, l]) =>
          '<label><input type="checkbox" name="' + k + '"> ' + l + "</label>",
      )
      .join("") +
    "</div>";
  function render() {
    const n = Object.fromEntries(new FormData(extra));
    const offers = displayOffers(market).filter((o) => validOffer(o));
    const matches = catalog.filter(
      (p) =>
        (!brand.value || p.brand === brand.value) &&
        includes(p, search.value) &&
        (!n.os || n.os === p.os) &&
        (!n.us || !p.directory) &&
        (!n.dex || p.dex === true) &&
        (!n.fold ||
          p.fold === true ||
          /fold|flip|razr|iphone duo/i.test(p.name)) &&
        (!Number(n.storage) || p.storage >= Number(n.storage)) &&
        (!Number(n.hz) || p.hz >= Number(n.hz)) &&
        fitsExtras(p, n) &&
        (!(n.condition || Number(n.budget)) ||
          offers.some(
            (o) =>
              o.id === p.id &&
              (!n.condition ||
                n.condition === "any" ||
                o.condition === n.condition) &&
              (!Number(n.budget) ||
                (o.shippingKnown !== false && o.price <= Number(n.budget))),
          )),
    );
    list.innerHTML = cards(matches.slice(0, limit), offers);
    status.textContent = matches.length
      ? matches.length + " matching phone configurations"
      : "No matching models. Try clearing a filter or changing the search.";
    more.hidden = matches.length <= limit;
  }
  search.oninput =
    brand.onchange =
    extra.onchange =
      () => {
        limit = 30;
        render();
      };
  extra.onsubmit = (ev) => ev.preventDefault();
  more.onclick = () => {
    limit += 30;
    render();
  };
  document.querySelector("#clear-filters").onclick = () => {
    search.value = brand.value = "";
    extra.reset();
    limit = 30;
    render();
  };
  render();
}
export function setupComparison(catalog) {
  const pair = document.querySelector("#pair");
  if (!pair) return;
  const params = new URLSearchParams(location.search),
    a = catalog.find((p) => p.id === params.get("a")),
    b = catalog.find((p) => p.id === params.get("b"));
  if (a && b && a.id !== b.id) {
    document.querySelector(".intro h1").textContent = a.name + " vs. " + b.name;
    document.title = a.name + " vs. " + b.name + " | Phonewise";
    pair.elements.a.value = a.id;
    pair.elements.b.value = b.id;
    document.querySelector("#spec-table").innerHTML = table(a, b);
    const quote = document.querySelector("#pair-prices");
    quote.dataset.a = a.id;
    quote.dataset.b = b.id;
    document.querySelector("#price-links").innerHTML = [a, b]
      .map(
        (p) =>
          '<a href="/prices/?phone=' +
          p.id +
          '">' +
          e(p.name) +
          " prices by condition</a>",
      )
      .join("");
    document.querySelector("#pair-sources").innerHTML =
      sources([...new Set([...a.sources, ...b.sources])]) +
      (a.directory || b.directory ? license : "");
  }
  const first = catalog.find((p) => p.id === params.get("first"));
  if (first && !a && !b) {
    const other = catalog.find((p) => p.id !== first.id);
    location.replace(
      "/compare/?" + new URLSearchParams({ a: first.id, b: other.id }),
    );
    return;
  }
  for (const input of pair.querySelectorAll("[data-search-select]")) {
    const select = pair.elements[input.dataset.searchSelect];
    input.oninput = () => {
      const rows = catalog.filter((p) => includes(p, input.value));
      select.replaceChildren(
        ...rows.map(
          (p) =>
            new Option(
              p.name +
                " · " +
                p.brand +
                (p.directory ? " · " + p.id.slice(3) : ""),
              p.id,
            ),
        ),
      );
      select.disabled = !rows.length;
      pair.querySelector("output").textContent = rows.length
        ? ""
        : "No matching phone.";
    };
  }
}
export const license =
  '<p class="small muted">Regional hardware facts adapted from the LineageOS Wiki by its contributors under <a href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA 3.0</a>. Model names, units and fields have been normalized.</p>';
