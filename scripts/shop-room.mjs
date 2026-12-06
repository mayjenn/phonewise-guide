import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { models } from "../public/shop/models.mjs";
import { buildPhone } from "./phone-object.mjs";
const names = ["Apple", "Google", "Samsung"];
const tones = [
  ["#d9eee1", "#255c50"],
  ["#e6efc7", "#52613a"],
  ["#e0d7f3", "#544264"],
  ["#d1e6ed", "#315264"],
  ["#eee0d2", "#5f493a"],
];
export function openRoom(host, pick) {
  const renderer = new T.WebGLRenderer({
    antialias: true,
    powerPreference: "low-power",
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  const canvas = renderer.domElement;
  canvas.setAttribute("aria-hidden", "true");
  host.prepend(canvas);
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(49, 1, 0.025, 45);
  scene.background = new T.Color(0xccc9bd);
  scene.add(new T.HemisphereLight(0xfffbec, 0x999e9b, 1.7));
  const sun = new T.DirectionalLight(0xfff6df, 2.1);
  sun.position.set(-5, 6, 4);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -6,
    right: 6,
    top: 5,
    bottom: -5,
    near: 0.1,
    far: 22,
  });
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.normalBias = 0.008;
  sun.shadow.camera.updateProjectionMatrix();
  scene.add(sun);
  const cool = new T.DirectionalLight(0xd2e1ff, 1.0);
  cool.position.set(5, 3, 1);
  scene.add(cool);
  const targets = [];
  function mesh(geo, mat, x, y, z, parent = scene) {
    const m = new T.Mesh(geo, mat);
    m.receiveShadow = mat.isMeshStandardMaterial;
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }
  const material = (color) =>
    new T.MeshStandardMaterial({ color, roughness: 0.62 });
  function box(w, h, d, color, x, y, z, parent) {
    return mesh(new T.BoxGeometry(w, h, d), material(color), x, y, z, parent);
  }
  function rounded(w, h, d, r, color, x, y, z, parent) {
    const m = mesh(
      new RoundedBoxGeometry(w, h, d, 3, r),
      material(color),
      x,
      y,
      z,
      parent,
    );
    m.castShadow = true;
    return m;
  }
  function graphic(w, h, draw) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    draw(c.getContext("2d"), w, h);
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    return map;
  }
  function picture(w, h, map, x, y, z, parent) {
    return mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({ map }),
      x,
      y,
      z,
      parent,
    );
  }
  const floor = graphic(512, 512, (c, w, h) => {
    c.fillStyle = "#cbbda7";
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 8; i++) {
      let x = i * 64;
      c.fillStyle = i % 3 ? "#c7b9a3" : "#cbbda7";
      c.fillRect(x, 0, 63, h);
      c.fillStyle = "#aea490";
      c.fillRect(x, 0, 1, h);
      c.fillRect(x, (i * 177) % h, 63, 1);
      for (let j = 1; j < 12; j++) {
        c.strokeStyle = "rgba(115,85,56,.08)";
        c.beginPath();
        c.moveTo(x + j * 5, 0);
        c.bezierCurveTo(x + j * 5 + 5, 123, x + j * 5 - 4, 295, x + j * 5, 512);
        c.stroke();
      }
    }
  });
  floor.wrapS = floor.wrapT = T.RepeatWrapping;
  floor.repeat.set(4, 4);
  const ground = mesh(
    new T.PlaneGeometry(13, 14),
    new T.MeshStandardMaterial({ map: floor }),
    0,
    0,
    2,
  );
  ground.rotation.x = -Math.PI / 2;
  box(12, 4.9, 0.18, "#bfc6b2", 0, 2.45, -1.65);
  box(0.16, 4.9, 12, "#c3cabc", -5.35, 2.45, 3);
  box(0.16, 4.9, 12, "#a3ad9e", 5.35, 2.45, 3);
  box(10.7, 4.9, 0.16, "#c6c9b9", 0, 2.45, 7.75);
  box(11, 0.12, 10, "#ddd9c8", 0, 4.4, 2.5);
  for (let i = -8; i <= 8; i++) {
    box(0.065, 0.14, 9, "#9d8366", i * 0.64, 4.22, 2.6);
  }
  for (const x of [-4.8, 4.8]) {
    box(0.03, 0.05, 8, "#fff4c9", x, 3.86, 2);
  }
  box(10.7, 0.11, 0.03, "#536658", 0, 0.055, -1.53);
  const slats = graphic(128, 128, (c, w, h) => {
    const shade = c.createLinearGradient(0, 0, w, 0);
    for (const [at, color] of [
      [0, "#705b46"],
      [0.1, "#ac9577"],
      [0.18, "#d5c2a5"],
      [0.79, "#c0a98b"],
      [0.93, "#85725d"],
      [1, "#655642"],
    ])
      shade.addColorStop(at, color);
    c.fillStyle = shade;
    c.fillRect(0, 0, w, h);
  });
  slats.wrapS = T.RepeatWrapping;
  slats.repeat.x = 155;
  mesh(
    new T.PlaneGeometry(10.5, 3.0),
    new T.MeshStandardMaterial({ map: slats }),
    0,
    1.74,
    -1.55,
  );
  const departments = [
    ["Find my phone", "/finder/"],
    ["Compare phones", "/compare/"],
    ["Price tracker", "/prices/"],
  ];
  departments.forEach(([title, route], i) => {
    const panel = picture(
      2.5,
      0.64,
      label(title + "  ↗"),
      (i - 1) * -3,
      2.8,
      7.62,
    );
    panel.rotation.y = Math.PI;
    panel.userData.route = route;
    targets.push(panel);
  });
  function sign(brand, k) {
    return graphic(768, 480, (c, w, h) => {
      const [p, a] = tones[k];
      c.fillStyle = a;
      c.fillRect(0, 0, w, h);
      c.save();
      c.beginPath();
      c.rect(w * 0.55, 0, w * 0.45, h);
      c.clip();
      c.translate(w * 0.96, h * 0.26);
      c.rotate(-0.39);
      for (let j = 0; j < 8; j++) {
        c.fillStyle = j % 2 ? p : a;
        c.beginPath();
        c.roundRect(
          -220 + j * 20,
          -300 + j * 19,
          425 - j * 37,
          840 - j * 50,
          195 - j * 17,
        );
        c.fill();
      }
      c.restore();
      c.fillStyle = p;
      c.font = "500 25px Arial";
      c.fillText("PHONEWISE", 43, 57);
      c.font = "500 76px Arial";
      c.fillText(brand, 39, 351);
      c.font = "26px Arial";
      c.fillText(
        [
          "iPhone collection",
          "Pixel collection",
          "Galaxy collection",
          "Book and flip phones",
          "Motorola, OnePlus and Nothing",
        ][k],
        43,
        402,
      );
    });
  }
  function label(text) {
    return graphic(640, 160, (c, w, h) => {
      c.fillStyle = "#233d36";
      c.fillRect(0, 0, w, h);
      c.fillStyle = "#edf3e5";
      c.textAlign = "center";
      c.font = "500 58px Arial";
      c.fillText(text, w / 2, 100);
    });
  }
  function handset(m, i, x, counter) {
    const g = new T.Group();
    counter.add(g);
    g.position.set(x, 1.03, 0.02);
    g.rotation.x = -0.18;
    const screen = graphic(180, 384, (c, W, H) => {
      const [p, a] = tones[m.group];
      let grad = c.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, a);
      grad.addColorStop(1, p);
      c.fillStyle = "#131c1c";
      c.fillRect(0, 0, W, H);
      c.fillStyle = grad;
      c.beginPath();
      c.roundRect(6, 6, W - 12, H - 12, 16);
      c.fill();
      c.strokeStyle = p;
      c.lineWidth = 13;
      for (let j = 0; j < 4; j++) {
        c.beginPath();
        c.ellipse(
          W * 0.97,
          H * 0.7,
          45 + 15 * j,
          125 + 14 * j,
          -0.5,
          0,
          Math.PI * 2,
        );
        c.stroke();
      }
      c.fillStyle = "#fff";
      c.font = "34px Arial";
      c.textAlign = "center";
      c.fillText("09:41", W / 2, 95);
      c.fillStyle = "#131c1c";
      if (m.cut !== "home") {
        const cut = m.cut === "notch" ? 78 : m.cut === "island" ? 53 : 12;
        c.beginPath();
        c.roundRect((W - cut) / 2, m.cut === "notch" ? 4 : 13, cut, 12, 6);
        c.fill();
      }
    });
    const phone = buildPhone(m, {
      screen: new T.MeshBasicMaterial({ map: screen }),
    });
    phone.scale.setScalar(0.002);
    phone.position.y = m.h * 0.001;
    g.add(phone);
    const stand = rounded(
      0.22,
      0.042,
      0.16,
      0.016,
      "#45574d",
      x,
      1.015,
      0.02,
      counter,
    );
    const plaque = picture(
      0.43,
      0.132,
      label(m.name),
      x,
      1.008,
      0.245,
      counter,
    );
    plaque.rotation.x = -0.68;
    const hit = box(0.43, 0.49, 0.36, "#fff", x, 1.15, 0.06, counter);
    hit.material.visible = false;
    for (const target of [hit, stand, plaque]) {
      target.userData.pick = i;
      targets.push(target);
    }
  }
  names.forEach((n, k) => {
    const x = (k - 1) * 2.65;
    rounded(2.42, 1.56, 0.09, 0.04, "#d9d4bc", x, 2.06, -1.5);
    picture(2.35, 1.47, sign(n, k), x, 2.06, -1.443);
    for (let row = 0; row < 2; row++) {
      const g = new T.Group();
      scene.add(g);
      g.position.set(row ? -x : x, 0, row ? 7 : 0);
      if (row) g.rotation.y = Math.PI;
      rounded(2.14, 0.1, 0.83, 0.048, "#d9be91", 0, 0.94, 0.02, g);
      rounded(
        1.82,
        0.82,
        0.56,
        0.045,
        ["#496559", "#687456", "#625d6a"][k],
        0,
        0.48,
        0.02,
        g,
      );
      box(1.73, 0.045, 0.48, "#403f38", 0, 0.045, 0.02, g);
      box(1.74, 0.018, 0.575, "#ae9975", 0, 0.16, 0.02, g);
      picture(1.05, 0.23, label(n), 0, 0.69, 0.305, g);
      const entries = models
        .map((m, i) => ({ m, i }))
        .filter(({ m }) => m.group === k)
        .slice(row * 4, row * 4 + 4);
      entries.forEach(({ m, i }, j) => handset(m, i, (j - 1.5) * 0.48, g));
    }
  });
  for (const [group, title, side, color] of [
    [3, "Foldables", -1, "#42606a"],
    [4, "More brands", 1, "#635047"],
  ]) {
    const counter = new T.Group();
    scene.add(counter);
    counter.position.set(side * 4.7, 0, 3.45);
    counter.rotation.y = (-side * Math.PI) / 2;
    rounded(2.18, 0.1, 0.83, 0.048, "#d9be91", 0, 0.94, 0.02, counter);
    rounded(1.82, 0.82, 0.56, 0.045, color, 0, 0.48, 0.02, counter);
    picture(2.05, 1.31, sign(title, group), 0, 2.04, -0.51, counter);
    models
      .flatMap((m, i) => (m.group === group ? [{ m, i }] : []))
      .forEach(({ m, i }, j) => handset(m, i, (j - 1.5) * 0.48, counter));
  }
  function plant(x, z) {
    mesh(
      new T.CylinderGeometry(0.25, 0.18, 0.44, 18),
      material("#ac8466"),
      x,
      0.22,
      z,
    );
    for (let i = 0; i < 13; i++) {
      let a = i * 2.39;
      let l = mesh(
        new T.SphereGeometry(1, 10, 8),
        material(i % 2 ? "#3b6350" : "#708563"),
        x + Math.sin(a) * 0.13,
        0.64 + (i % 3) * 0.1,
        z + Math.cos(a) * 0.13,
      );
      l.scale.set(0.055, 0.38, 0.09);
      l.rotation.z = 0.65 * Math.sin(a);
      l.rotation.x = 0.65 * Math.cos(a);
    }
  }
  plant(-4.35, -0.83);
  plant(4.35, -0.83);
  let x = 0,
    z = 4.6,
    yaw = 0,
    pitch = -0.13,
    frame = 0,
    last = 0,
    drag = null;
  const keys = new Set(),
    clamp = T.MathUtils.clamp;
  function draw() {
    camera.position.set(x, 1.54, z);
    camera.rotation.order = "YXZ";
    camera.rotation.set(pitch, yaw, 0, "YXZ");
    renderer.render(scene, camera);
  }
  function resize() {
    renderer.setSize(host.clientWidth, host.clientHeight, false);
    camera.aspect = host.clientWidth / host.clientHeight;
    camera.fov = camera.aspect < 1 ? 67 : 48;
    camera.updateProjectionMatrix();
    draw();
  }
  new ResizeObserver(resize).observe(host);
  function step(forward, side) {
    const nx = clamp(
      x - Math.sin(yaw) * forward + Math.cos(yaw) * side,
      -4.85,
      4.85,
    );
    const nz = clamp(
      z - Math.cos(yaw) * forward - Math.sin(yaw) * side,
      0.68,
      6.32,
    );
    x = nx;
    z = nz;
  }
  function tick(t) {
    const dt = Math.min((t - last) / 1000, 0.04);
    last = t;
    const has = (...s) => (s.some((v) => keys.has(v)) ? 1 : 0);
    yaw += (has("arrowleft") - has("arrowright")) * dt * 1.7;
    pitch = clamp(
      pitch + (has("look-up") - has("look-down")) * dt * 1.3,
      -0.85,
      0.75,
    );
    step(
      (has("w", "arrowup") - has("s", "arrowdown")) * dt * 2,
      (has("d") - has("a")) * dt * 2,
    );
    draw();
    frame = keys.size ? requestAnimationFrame(tick) : 0;
  }
  host.addEventListener("keydown", (e) => {
    const k = e.key.toLowerCase();
    if (
      [
        "w",
        "a",
        "s",
        "d",
        "arrowleft",
        "arrowright",
        "arrowup",
        "arrowdown",
      ].includes(k)
    ) {
      e.preventDefault();
      keys.add(k);
      if (!frame) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    }
  });
  host.addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
  host.addEventListener("blur", () => keys.clear());
  window.addEventListener("blur", () => keys.clear());
  canvas.onpointerdown = (e) => {
    host.focus({ preventScroll: true });
    canvas.setPointerCapture(e.pointerId);
    drag = {
      x: e.clientX,
      y: e.clientY,
      a: yaw,
      b: pitch,
      id: e.pointerId,
      moved: false,
    };
  };
  canvas.onpointermove = (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    let dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    if (Math.hypot(dx, dy) > 5) drag.moved = true;
    if (drag.moved) {
      yaw = drag.a - dx * 0.005;
      pitch = clamp(drag.b - dy * 0.004, -0.85, 0.75);
      draw();
    }
  };
  canvas.onpointercancel = () => {
    drag = null;
  };
  canvas.onpointerup = (e) => {
    if (!drag) return;
    const tap = !drag.moved;
    drag = null;
    if (!tap) return;
    const r = canvas.getBoundingClientRect(),
      ray = new T.Raycaster();
    ray.setFromCamera(
      new T.Vector2(
        (2 * (e.clientX - r.left)) / r.width - 1,
        1 - (2 * (e.clientY - r.top)) / r.height,
      ),
      camera,
    );
    const hit = ray.intersectObjects(targets, false)[0];
    if (hit?.object.userData.route) location.assign(hit.object.userData.route);
    else if (hit) pick(hit.object.userData.pick);
  };
  document.querySelectorAll("[data-station]").forEach(
    (b) =>
      (b.onclick = () => {
        const k = Number(b.dataset.station);
        const rear = k >= 3 && k < 6;
        const side = k === 6 ? -1 : k === 7 ? 1 : 0;
        x = side
          ? side * 3.15
          : k < 0
            ? 0
            : ((k % 3) - 1) * (rear ? -2.65 : 2.65);
        z = side ? 3.45 : k < 0 ? 4.6 : rear ? 5.45 : 1.55;
        yaw = side ? (-side * Math.PI) / 2 : k === -2 || rear ? Math.PI : 0;
        pitch = k === -2 ? 0.39 : k < 0 ? -0.13 : -0.22;
        document
          .querySelectorAll("[data-station]")
          .forEach((v) => v.setAttribute("aria-pressed", String(v === b)));
        draw();
      }),
  );
  const moveKeys = {
    left: "arrowleft",
    right: "arrowright",
    forward: "arrowup",
    back: "arrowdown",
    "look-up": "look-up",
    "look-down": "look-down",
  };
  for (const b of document.querySelectorAll("[data-move]")) {
    const action = b.dataset.move,
      key = moveKeys[action];
    let started = 0;
    b.onpointerdown = (e) => {
      if (e.button !== 0) return;
      started = performance.now();
      b.setPointerCapture(e.pointerId);
      keys.add(key);
      if (!frame) {
        last = started;
        frame = requestAnimationFrame(tick);
      }
    };
    b.onlostpointercapture = () => keys.delete(key);
    b.onclick = (e) => {
      if (e.detail > 0 && started && performance.now() - started > 160) return;
      if (action === "left" || action === "right")
        yaw += (action === "left" ? 1 : -1) * 0.23;
      else if (action.startsWith("look"))
        pitch = clamp(
          pitch + (action === "look-up" ? 1 : -1) * 0.19,
          -0.85,
          0.75,
        );
      else step(action === "forward" ? 0.28 : -0.28, 0);
      draw();
    };
  }
  resize();
  host.querySelector(".room-status").hidden = true;
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    keys.clear();
    host.dispatchEvent(new Event("roomunavailable"));
  });
}
