import { models } from "./models.mjs";
const byId = (id) => document.getElementById(id);
const room = byId("shop-scene"),
  dialog = byId("shop-bench"),
  stage = byId("bench-stage"),
  compare = byId("bench-compare"),
  slider = byId("rotation");
const screens = models.map((m) => ({
  app: "Home",
  paper: m.brand === "Samsung" ? 2 : m.brand === "Apple" ? 1 : 0,
  large: false,
  note: "",
}));
let first = 0,
  second = null,
  degrees = 0;
const names = ["Lagoon", "Apricot", "Twilight"];
function applyScreen(el, i) {
  const s = screens[i],
    m = models[i],
    front = el.querySelector(".glass");
  front.className =
    "glass wallpaper-" + s.paper + (s.large ? " large-type" : "");
  const home =
    '<button class="home-key" data-app="Home" aria-label="Return to demo home screen"><span></span></button>';
  let body = "";
  if (s.app === "Home") {
    body =
      '<div class="demo-clock">09:41</div><div class="demo-apps">' +
      [
        ["Wallpapers", "◒"],
        ["Notes", "▤"],
        ["Settings", "⚙"],
      ]
        .map(
          ([name, sym]) =>
            '<button data-app="' +
            name +
            '"><b>' +
            sym +
            "</b>" +
            name +
            "</button>",
        )
        .join("") +
      "</div>";
  } else if (s.app === "Wallpapers") {
    body =
      '<div class="demo-pane"><h3>Wallpapers</h3>' +
      names
        .map(
          (n, k) =>
            '<button class="swatch wallpaper-' +
            k +
            '" data-paper="' +
            k +
            '" aria-pressed="' +
            (s.paper === k) +
            '">' +
            n +
            "</button>",
        )
        .join("") +
      "</div>" +
      home;
  } else if (s.app === "Notes") {
    body =
      '<div class="demo-pane"><h3>Notes</h3><textarea maxlength="500" aria-label="Demo note on ' +
      m.name +
      '" placeholder="Try typing a note…"></textarea></div>' +
      home;
  } else {
    body =
      '<div class="demo-pane"><h3>Settings</h3><p>Display size</p><button class="font-choice" data-type aria-pressed="' +
      s.large +
      '">' +
      (s.large ? "Large text" : "Standard text") +
      '</button><p class="type-sample">The quick brown fox jumps over the lazy dog.</p></div>' +
      home;
  }
  front.innerHTML =
    '<i class="cutout ' + m.cut + '" aria-hidden="true"></i>' + body;
  const note = front.querySelector("textarea");
  if (note) {
    note.value = s.note;
    note.oninput = () => {
      s.note = note.value;
    };
  }
  front.onclick = (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.app) s.app = b.dataset.app;
    else if (b.hasAttribute("data-paper")) s.paper = Number(b.dataset.paper);
    else if (b.hasAttribute("data-type")) s.large = !s.large;
    applyScreen(el, i);
    const focus = front.querySelector(
      s.app === "Home"
        ? "[data-app]"
        : b.hasAttribute("data-type")
          ? "[data-type]"
          : b.hasAttribute("data-paper")
            ? '[aria-pressed="true"]'
            : "textarea,button",
    );
    focus?.focus({ preventScroll: true });
  };
}
function phone(i) {
  const m = models[i],
    node = document.createElement("div");
  node.className = "model-slot";
  node.setAttribute("role", "group");
  node.setAttribute("aria-label", m.name);
  node.innerHTML =
    '<div class="handset ' +
    m.skin +
    '"><div class="back"><div class="cameras"><i></i><i></i><i></i><i></i><i></i></div><span class="flash"></span><span class="maker">' +
    m.brand +
    '</span></div><i class="rail rail-left"></i><i class="rail rail-right"></i>' +
    Array.from(
      { length: 7 },
      (_, j) =>
        '<i class="rim" style="--slice:' + ((j + 1) / 8 - 0.5) + '"></i>',
    ).join("") +
    '<div class="front"><div class="glass"></div></div></div><span class="model-caption">' +
    m.name +
    "</span>";
  node.style.setProperty("--finish", m.color);
  node.dataset.index = i;
  applyScreen(node, i);
  return node;
}
function layout() {
  const ids = second === null ? [first] : [first, second];
  const width = stage.clientWidth;
  if (!width) return;
  const scale = Math.min(
    2.45,
    (width - (ids.length === 2 ? 42 : 28)) /
      ids.reduce((sum, i) => sum + models[i].w, 0),
    Math.min(410, Math.max(252, window.innerHeight * 0.46)) / 165,
  );
  stage.style.setProperty("--scale", scale);
  stage.style.setProperty("--bench-height", Math.ceil(165 * scale + 56) + "px");
  stage.querySelectorAll(".model-slot").forEach((slot) => {
    const m = models[Number(slot.dataset.index)];
    for (const k of ["w", "h", "d"])
      slot.style.setProperty("--" + k, m[k] * scale + "px");
  });
}
function rotation(value) {
  degrees = Number(value);
  slider.value = degrees;
  stage.style.setProperty("--yaw", degrees + "deg");
  const away = Math.abs(degrees) >= 85;
  stage.querySelectorAll(".front").forEach((v) => {
    v.inert = away;
  });
  byId("flip").textContent = away ? "Show front" : "Show back";
}
function render() {
  const ids = second === null ? [first] : [first, second];
  byId("bench-title").textContent = ids.map((i) => models[i].name).join(" & ");
  stage.replaceChildren(...ids.map(phone));
  byId("bench-info").innerHTML = ids
    .map((i) => {
      const m = models[i];
      return (
        "<div><strong>" +
        m.name +
        "</strong><p>" +
        m.finish +
        " · " +
        m.h +
        " × " +
        m.w +
        " × " +
        m.d +
        ' mm</p><a href="/phones/' +
        m.id +
        '/">Prices &amp; specs</a> · <a href="' +
        m.source +
        '">Manufacturer dimensions</a></div>'
      );
    })
    .join("");
  if (second !== null) {
    const a = models[first],
      b = models[second],
      delta = Math.abs(a.w - b.w).toFixed(1);
    byId("bench-info").insertAdjacentHTML(
      "beforeend",
      '<p class="size-diff">' +
        (a.w > b.w ? a.name : b.name) +
        " is " +
        delta +
        ' mm wider. <a href="/compare/?a=' +
        a.id +
        "&amp;b=" +
        b.id +
        '">Compare all specifications</a></p>',
    );
  }
  layout();
  rotation(degrees);
}
function pick(i) {
  first = i;
  second = null;
  degrees = 0;
  screens[i].app = "Home";
  compare.replaceChildren(
    new Option("One phone", ""),
    ...models.flatMap((m, n) =>
      n === i ? [] : [new Option(m.name, String(n))],
    ),
  );
  if (!dialog.open) dialog.showModal();
  render();
  dialog.scrollTop = 0;
}
document
  .querySelectorAll("[data-pick]")
  .forEach((b) => (b.onclick = () => pick(Number(b.dataset.pick))));
byId("put-back").onclick = () => dialog.close();
compare.onchange = () => {
  second = compare.value === "" ? null : Number(compare.value);
  if (second !== null) screens[second].app = "Home";
  render();
};
slider.oninput = () => rotation(slider.value);
byId("flip").onclick = () => rotation(Math.abs(degrees) < 85 ? 180 : 0);
let drag = null;
stage.onpointerdown = (e) => {
  if (e.target.closest("button,textarea") || e.button !== 0) return;
  drag = { x: e.clientX, deg: degrees };
  stage.setPointerCapture(e.pointerId);
};
stage.onpointermove = (e) => {
  if (drag)
    rotation(
      Math.round(
        ((((drag.deg + (e.clientX - drag.x) * 0.9 + 540) % 360) + 360) % 360) -
          180,
      ),
    );
};
stage.onpointercancel = stage.onpointerup = () => {
  drag = null;
};
new ResizeObserver(layout).observe(stage);
function fallback() {
  room.classList.add("no-render");
  const status = room.querySelector(".room-status");
  status.hidden = false;
  status.textContent =
    "The 3D room is unavailable on this device. Pick a phone below to rotate it, compare sizes and try its screen.";
  document.querySelector(".shop-bar").hidden = true;
  document.querySelector(".shop-bar + p").hidden = true;
}
room.addEventListener("roomunavailable", fallback);
const initial = models.findIndex(
  (m) => m.id === new URLSearchParams(location.search).get("phone"),
);
if (initial >= 0) pick(initial);
import("./room.bundle.mjs").then((m) => m.openRoom(room, pick)).catch(fallback);
