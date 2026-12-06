import { models } from "./models.mjs";
import { scalePreviewLink } from "./ar.mjs";
import { drawDemo, guides, newDemo, tasks } from "./demo.mjs";

const byId = (id) => document.getElementById(id);
const room = byId("shop-scene"),
  dialog = byId("shop-bench"),
  stage = byId("bench-stage");
const compare = byId("bench-compare"),
  slider = byId("rotation"),
  task = byId("demo-task");
const screens = models.map(newDemo);
const poses = new Map();
const calibration = byId("calibration-scale"),
  scaleStatus = byId("scale-status");
let first = 0,
  second = null,
  degrees = 0,
  tilt = 0,
  calibrated = null;
const held = () => (second === null ? [first] : [first, second]);
const dimensions = (i) => (poses.get(i) ? models[i].fold : models[i]);

function makePhone(i) {
  const m = models[i],
    node = document.createElement("div");
  node.className = "model-slot";
  node.setAttribute("role", "group");
  node.setAttribute("aria-label", m.name);
  node.dataset.index = i;
  node.style.setProperty("--finish", m.color);
  const pose = poses.get(i) || 0;
  const folded = m.fold && pose === 0;
  const flex = m.fold && pose === 90;
  node.classList.toggle("flex-pose", !!flex);
  node.classList.toggle("book-open", m.fold?.axis === "book" && pose === 180);
  node.innerHTML =
    '<div class="handset ' +
    m.skin +
    (folded ? " cover" : "") +
    '"><div class="back"><div class="cameras"><i></i><i></i><i></i><i></i><i></i></div><span class="flash"></span><span class="maker">' +
    m.brand +
    "</span></div>" +
    '<i class="rail rail-left"></i><i class="rail rail-right"></i><i class="end end-top"></i><i class="end end-bottom"><b></b></i>' +
    (flex
      ? '<div class="hinge-base"></div><div class="hinge-wing"></div>'
      : "") +
    '<div class="front ' +
    m.cut +
    '"><div class="glass"></div>' +
    (m.cut === "home"
      ? '<button class="hardware-home" aria-label="Press iPhone Home button"></button>'
      : "") +
    "</div>" +
    '</div><span class="model-caption">' +
    m.name +
    "</span>" +
    '<button class="power-key" aria-label="Wake or lock ' +
    m.name +
    '">Wake / lock</button>' +
    (m.feature === "alert-slider"
      ? '<label class="hinge-select">Alert Slider<select aria-label="OnePlus Alert Slider"><option>Silent</option><option>Vibrate</option><option>Ring</option></select></label><output class="hardware-status" aria-live="polite"></output>'
      : m.feature === "glyph"
        ? '<button class="power-key glyph-toggle" aria-pressed="false">Try Glyph lights</button>'
        : "") +
    (m.fold
      ? '<label class="hinge-select">Hinge<select aria-label="Hinge on ' +
        m.name +
        '"><option value="0">Closed</option><option value="90">Half open</option><option value="180">Fully open</option></select></label>'
      : "");
  if (m.feature === "alert-slider") {
    const control = node.querySelector("select"),
      status = node.querySelector("output");
    control.value = screens[i].alert;
    control.onchange = () => {
      screens[i].alert = control.value;
      status.textContent = control.value + " mode";
    };
  } else if (m.feature === "glyph") {
    const toggle = node.querySelector(".glyph-toggle");
    function showGlyph() {
      node.classList.toggle("glyph-on", screens[i].glyph);
      toggle.setAttribute("aria-pressed", String(screens[i].glyph));
    }
    showGlyph();
    toggle.onclick = () => {
      screens[i].glyph = !screens[i].glyph;
      showGlyph();
      if (screens[i].glyph) rotate(180, 0);
    };
  }
  if (m.fold) {
    const hinge = node.querySelector(".hinge-select select");
    hinge.value = pose;
    hinge.onchange = () => {
      const next = Number(hinge.value);
      poses.set(i, next);
      screens[i].app =
        next === 0
          ? "Lock"
          : next === 90
            ? "Flex"
            : task.value === "Split" && m.fold.axis === "book"
              ? "Split"
              : "Home";
      if (screens[i].app === "Flex") rotate(0, 0);
      render();
      stage
        .querySelector('[data-index="' + i + '"] select')
        .focus({ preventScroll: true });
    };
  }
  drawDemo(node, m, screens[i]);
  return node;
}

function layout() {
  const ids = held(),
    width = stage.clientWidth;
  if (!width) return;
  const maxWidth =
    (width - (ids.length === 2 ? 32 : 24)) /
    ids.reduce((sum, i) => sum + dimensions(i).w, 0);
  const fit = Math.min(
    2.65,
    maxWidth,
    Math.min(440, Math.max(252, window.innerHeight * 0.48)) / 163,
  );
  const actual = calibrated !== null && calibrated <= maxWidth;
  const scale = actual ? calibrated : fit;
  scaleStatus.textContent =
    calibrated === null
      ? ""
      : actual
        ? "Calibrated scale applied."
        : "Both phones fit at a reduced scale. Inspect one phone for the calibrated size.";
  stage.style.setProperty(
    "--bench-height",
    Math.ceil(
      Math.max(...ids.map((i) => dimensions(i).h)) * scale +
        (ids.some((i) => models[i].fold || models[i].feature) ? 145 : 88),
    ) + "px",
  );
  stage.querySelectorAll(".model-slot").forEach((slot) => {
    const m = dimensions(Number(slot.dataset.index));
    for (const k of ["w", "h", "d"])
      slot.style.setProperty("--" + k, m[k] * scale + "px");
  });
}
function rotate(value, up = tilt) {
  degrees = Number(value);
  tilt = up;
  slider.value = degrees;
  stage.style.setProperty("--yaw", degrees + "deg");
  stage.style.setProperty("--tilt", tilt + "deg");
  const away = Math.abs(degrees) >= 75 || Math.abs(tilt) >= 65;
  stage.querySelectorAll(".front").forEach((v) => {
    v.inert = away;
  });
  byId("flip").textContent = away ? "Show front" : "Show back";
}
function describe(a, b) {
  const changes = [
    ["w", "wider", "mm"],
    ["h", "taller", "mm"],
    ["d", "thicker", "mm"],
    ["weight", "heavier", "g"],
  ].flatMap(([key, label, unit]) => {
    const delta = Math.round(Math.abs(a[key] - b[key]) * 100) / 100;
    return delta
      ? [
          (a[key] > b[key] ? a.name : b.name) +
            " is " +
            delta +
            " " +
            unit +
            " " +
            label +
            ".",
        ]
      : [];
  });
  return changes.join(" ");
}
function switchTask(app) {
  if (app === "Split") {
    for (const i of held()) {
      if (models[i].fold?.axis === "book") {
        poses.set(i, 180);
        screens[i].app = "Split";
      } else screens[i].app = "Home";
    }
    render();
    byId("demo-hint").textContent = tasks.Split;
    rotate(0, 0);
    return;
  }
  for (const slot of stage.querySelectorAll(".model-slot")) {
    const i = Number(slot.dataset.index);
    screens[i].app = app;
    drawDemo(slot, models[i], screens[i]);
  }
  byId("demo-hint").textContent =
    tasks[app] || "Unlock the screen or pick an activity to try.";
  rotate(0, 0);
}
function render() {
  const ids = held();
  byId("bench-title").textContent = ids.map((i) => models[i].name).join(" & ");
  stage.replaceChildren(...ids.map(makePhone));
  byId("bench-info").innerHTML = ids
    .map((i) => {
      const m = models[i];
      const size = dimensions(i);
      return (
        '<div data-phone-info="' +
        i +
        '"><strong>' +
        m.name +
        "</strong><p>" +
        m.finish +
        (m.fold
          ? poses.get(i) === 90
            ? " · Half-open hinge · unfolded body"
            : poses.get(i)
              ? " · Open"
              : " · Closed"
          : "") +
        " · " +
        size.h +
        " × " +
        size.w +
        " × " +
        size.d +
        " mm · " +
        m.weight +
        " g · " +
        m.port +
        "</p>" +
        '<a href="/phones/' +
        m.id +
        '/">Prices &amp; specs</a> · <a href="' +
        m.source +
        '">Dimensions</a> · <a href="' +
        (guides[m.brand] || m.source) +
        '">Gesture reference</a></div>'
      );
    })
    .join("");
  for (const i of ids) {
    const model = models[i],
      pose = poses.get(i) || 0;
    if (pose === 90) continue;
    byId("bench-info")
      .querySelector('[data-phone-info="' + i + '"]')
      .append(scalePreviewLink(model, pose === 180));
  }
  if (second !== null) {
    const a = { ...models[first], ...dimensions(first) },
      b = { ...models[second], ...dimensions(second) };
    byId("bench-info").insertAdjacentHTML(
      "beforeend",
      '<p class="size-diff">' +
        describe(a, b) +
        ' <a href="/compare/?a=' +
        a.id +
        "&amp;b=" +
        b.id +
        '">Compare all specifications</a></p>',
    );
  }
  layout();
  rotate(degrees);
}

function pick(i) {
  if (!models[i]) return;
  first = i;
  second = null;
  poses.clear();
  degrees = tilt = 0;
  task.value = "";
  byId("demo-hint").textContent =
    "Unlock the screen or pick an activity to try.";
  screens[i].app = "Lock";
  compare.replaceChildren(
    new Option("One phone", ""),
    ...models.filter((_, n) => n !== i).map((m) => new Option(m.name, m.id)),
  );
  document.body.classList.add("holding-phone");
  if (!dialog.open) dialog.showModal();
  render();
  dialog.scrollTop = 0;
}
document
  .querySelectorAll("[data-pick]")
  .forEach((b) => (b.onclick = () => pick(Number(b.dataset.pick))));
byId("put-back").onclick = () => dialog.close();
dialog.addEventListener("close", () =>
  document.body.classList.remove("holding-phone"),
);
compare.onchange = () => {
  second =
    compare.value === ""
      ? null
      : models.findIndex((m) => m.id === compare.value);
  if (second !== null) {
    if (task.value === "Split") {
      switchTask("Split");
      return;
    }
    screens[second].app = task.value || "Lock";
  }
  render();
};
task.onchange = () => switchTask(task.value || "Lock");
slider.oninput = () => rotate(slider.value, 0);
byId("flip").onclick = () =>
  rotate(Math.abs(degrees) < 75 && Math.abs(tilt) < 65 ? 180 : 0, 0);
byId("profile").onclick = () => rotate(90, 0);
let drag = null;
stage.onpointerdown = (e) => {
  if (e.target.closest(".glass,button") || e.button !== 0) return;
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, deg: degrees, tilt };
  stage.setPointerCapture(e.pointerId);
};
stage.onpointermove = (e) => {
  if (!drag || drag.id !== e.pointerId) return;
  const yaw = Math.round(
    ((((drag.deg + (e.clientX - drag.x) * 0.9 + 180) % 360) + 360) % 360) - 180,
  );
  rotate(
    yaw,
    Math.max(-72, Math.min(72, drag.tilt - (e.clientY - drag.y) * 0.6)),
  );
};
stage.onlostpointercapture = () => {
  drag = null;
};
new ResizeObserver(layout).observe(stage);
calibration.oninput = () =>
  calibration
    .closest("details")
    .style.setProperty("--reference", calibration.value + "px");
byId("actual-size").onclick = () => {
  calibrated = calibration.valueAsNumber / 50;
  layout();
};
byId("fit-size").onclick = () => {
  calibrated = null;
  layout();
};

const search = byId("shop-search"),
  brand = byId("shop-brand");
function filter() {
  let shown = 0;
  for (const b of document.querySelectorAll("[data-pick]")) {
    const m = models[b.dataset.pick],
      query = search.value.trim().toLowerCase();
    b.hidden =
      !!(brand.value && m.brand !== brand.value) ||
      !m.name.toLowerCase().includes(query);
    if (!b.hidden) shown++;
  }
  byId("shop-results").textContent = shown
    ? shown + (shown === 1 ? " phone" : " phones")
    : "No matching phones. Try another model or brand.";
}
search.oninput = brand.onchange = filter;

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
const param = new URLSearchParams(location.search);
const initial = models.findIndex((m) => m.id === param.get("phone"));
if (initial >= 0) {
  pick(initial);
  if (param.get("pose") === "open" && models[initial].fold) {
    poses.set(initial, 180);
    render();
  }
  if (
    [...compare.options].some((option) => option.value === param.get("compare"))
  ) {
    compare.value = param.get("compare");
    compare.onchange();
  }
}
import("./room.bundle.mjs").then((m) => m.openRoom(room, pick)).catch(fallback);
