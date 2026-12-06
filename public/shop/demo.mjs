const styleByBrand = {
  Apple: "ios",
  Google: "material",
  Samsung: "one-ui",
  OnePlus: "oxygen-os",
  Motorola: "material",
  Nothing: "nothing-os",
};
const groupedShade = (model) =>
  ["Google", "Motorola", "Nothing"].includes(model.brand);
export const guides = {
  Apple:
    "https://support.apple.com/guide/iphone/use-and-customize-control-center-iph59095ec58/ios",
  Google: "https://support.google.com/pixelphone/answer/6111329",
  Samsung: "https://www.samsung.com/us/support/answer/ANS10004612/",
  OnePlus: "https://www.oneplus.com/us/13/specs",
  Nothing: "https://support.nothing.tech/hc/en-us/search?query=Glyph+Interface",
};
export const tasks = {
  Split:
    "A book-style foldable opens a larger screen. Try framing a photo while the notes pane stays open.",
  Home: "Unlock each phone. Try opening the app grid and returning Home.",
  Controls:
    "From Home, swipe down from the top right on Face ID iPhones and Galaxy. Swipe down twice on Pixel. On iPhone SE, swipe up from the bottom edge.",
  Camera:
    "Frame the same scene on both phones. Try the available focal lengths and open each captured preview.",
  Settings:
    "Try changing text size. The setting applies to that phone’s preview.",
  Notes:
    "Type a short note. On Galaxy Ultra models, open the separate S Pen pad to try handwriting.",
  Reach:
    "Start at the bottom dot and try reaching the other corners without moving your grip. On a touchscreen, calibrate the size and try one phone at a time.",
};

const names = ["Lagoon", "Apricot", "Twilight"];
const icons = {
  Camera: ["◉", "#3b4548"],
  Gallery: ["✦", "#935772"],
  Notes: ["▤", "#9d6827"],
  Settings: ["⚙", "#446472"],
  Wallpapers: ["◒", "#2c7868"],
  "S Pen": ["✎", "#6065a1"],
};
const appButton = (name) =>
  '<button data-app="' +
  name +
  '"><b style="--icon:' +
  icons[name][1] +
  '" aria-hidden="true">' +
  icons[name][0] +
  "</b>" +
  name +
  "</button>";
export const newDemo = (m) => ({
  app: "Lock",
  paper: m.group % names.length,
  alert: "Ring",
  glyph: false,
  large: false,
  note: "",
  zoom: 1,
  saved: null,
  wifi: true,
  bluetooth: true,
  airplane: false,
  brightness: 100,
  ink: [],
  reached: [],
});

function zoomOptions(m) {
  const options = m.ultraWide
    ? [
        ["Samsung", "OnePlus", "Motorola", "Nothing"].includes(m.brand)
          ? 0.6
          : 0.5,
        1,
      ]
    : [1];
  if (m.additionalLens) options.push(m.additionalLens);
  if (m.zoom) options.push(m.zoom);
  return options;
}

function scene(zoom) {
  return (
    '<div class="camera-scene" style="--zoom:' +
    zoom +
    '"><img src="/assets/showroom-camera.webp" alt="Sample showroom scene"></div>'
  );
}
function quickPanel(m, s) {
  const heading = m.brand === "Apple" ? "Control Center" : "Quick settings";
  const toggles = [
    ["Wi-Fi", "wifi", "◌"],
    ["Bluetooth", "bluetooth", "⌁"],
    ["Airplane", "airplane", "✈"],
  ];
  return (
    '<div class="demo-panel quick"><h3>' +
    heading +
    '</h3><div class="toggle-grid">' +
    toggles
      .map(
        ([label, key, symbol]) =>
          '<button data-toggle="' +
          key +
          '" aria-pressed="' +
          s[key] +
          '"><b aria-hidden="true">' +
          symbol +
          "</b>" +
          label +
          "</button>",
      )
      .join("") +
    '</div><label>Brightness<input type="range" min="35" max="100" value="' +
    s.brightness +
    '" data-brightness></label>' +
    (groupedShade(m)
      ? '<p class="notice">No new notifications</p>'
      : '<button class="demo-action" data-app="Notifications">Notifications</button>') +
    "</div>"
  );
}

function shell(m, s) {
  switch (s.app) {
    case "Flex":
      return (
        '<div class="flex-screen">' +
        scene(s.zoom) +
        '<button data-capture aria-label="Take flex-mode demo photo">' +
        (s.saved === null ? "Capture" : "Capture again") +
        '</button><button data-app="Gallery">Gallery</button></div>'
      );
    case "Split":
      return (
        '<div class="split-screen"><div><h3>Camera</h3>' +
        scene(s.zoom) +
        '<button class="demo-action" data-capture>' +
        (s.saved === null ? "Capture" : "Photo saved") +
        '</button></div><div><h3>Notes</h3><textarea aria-label="Demo note on ' +
        m.name +
        '" maxlength="500" placeholder="Type while the camera stays open"></textarea></div></div>'
      );
    case "Lock":
      return (
        '<div class="lock-clock"><span>Tuesday, December 8</span><strong>09:41</strong></div><button class="unlock" data-app="Home">' +
        (m.cut === "home"
          ? "Press Home to unlock"
          : m.brand === "Apple"
            ? "Swipe up or tap to unlock"
            : "Try fingerprint unlock") +
        "</button>"
      );
    case "Home": {
      const shortcuts =
        m.brand === "Apple"
          ? ["Camera", "Gallery", "Notes", "Settings"]
          : ["Camera", "Gallery", "Settings"];
      return (
        '<div class="demo-widget"><span>Tuesday</span><strong>09:41</strong><small>72° · Clear</small></div><div class="demo-launch">' +
        shortcuts.map(appButton).join("") +
        '</div><button class="demo-library" data-app="Apps">' +
        (m.brand === "Apple" ? "App Library" : "All apps ↑") +
        "</button>"
      );
    }
    case "Apps":
      return (
        '<div class="demo-panel"><h3>' +
        (m.brand === "Apple" ? "App Library" : "All apps") +
        '</h3><div class="demo-launch">' +
        [
          "Camera",
          "Gallery",
          "Notes",
          "Settings",
          "Wallpapers",
          ...(m.pen ? ["S Pen"] : []),
        ]
          .map(appButton)
          .join("") +
        "</div></div>"
      );
    case "Controls":
      return quickPanel(m, s);
    case "Shade":
      return '<div class="demo-panel quick"><h3>Notifications</h3><button class="demo-action" data-app="Controls">Expand quick settings</button><p class="notice">Calendar<br>Try a phone in the showroom</p></div>';
    case "Notifications":
      return '<div class="demo-panel"><h3>Notifications</h3><p class="notice">Calendar<br>Try a phone in the showroom</p><button class="demo-action" data-app="Controls">Open quick controls</button></div>';
    case "Camera":
      return (
        '<div class="camera-app">' +
        scene(s.zoom) +
        '<div class="lens-list" aria-label="Camera framing">' +
        zoomOptions(m)
          .map(
            (z) =>
              '<button data-zoom="' +
              z +
              '" aria-label="' +
              (z < 1
                ? "Ultrawide " + z + "×"
                : z === 1
                  ? "Main camera 1×"
                  : z + "× " + (m.opticalCrop ? "sensor crop" : "telephoto")) +
              '" aria-pressed="' +
              (z === s.zoom) +
              '">' +
              z +
              "×</button>",
          )
          .join("") +
        '</div><div class="shutter-row"><button data-app="Gallery" aria-label="Open gallery">▧</button><button data-capture aria-label="Take demo photo"></button><output>' +
        (s.saved === null ? "" : "Photo saved") +
        "</output></div></div>"
      );
    case "Gallery":
      return (
        '<div class="demo-panel"><h3>Gallery</h3>' +
        (s.saved === null
          ? '<p>No demo photos yet.</p><button class="demo-action" data-app="Camera">Open camera</button>'
          : scene(s.saved) + "<p>Sample image · " + s.saved + "× framing</p>") +
        "</div>"
      );
    case "Notes":
      return (
        '<div class="demo-panel"><h3>Notes</h3><textarea aria-label="Demo note on ' +
        m.name +
        '" maxlength="500" placeholder="Type a note…"></textarea></div>'
      );
    case "Reach":
      return (
        '<div class="reach-screen" aria-label="Thumb reach targets">' +
        ["Top left", "Top right", "Middle left", "Middle right", "Bottom"]
          .map(
            (position, i) =>
              '<button data-reach="' +
              i +
              '" aria-label="' +
              position +
              '" aria-pressed="' +
              s.reached.includes(i) +
              '">' +
              (s.reached.includes(i) ? "✓" : "·") +
              "</button>",
          )
          .join("") +
        '<output aria-live="polite">' +
        s.reached.length +
        " of 5 reached</output><button data-reset-reach>Reset</button></div>"
      );
    case "S Pen":
      return '<div class="demo-panel"><h3>S Pen pad</h3><canvas class="ink-pad" width="280" height="300" aria-label="Practice handwriting with a pointer"></canvas><button data-clear class="demo-action">Clear writing</button></div>';
    case "Wallpapers":
      return (
        '<div class="demo-panel"><h3>Wallpapers</h3>' +
        names
          .map(
            (n, i) =>
              '<button class="swatch wallpaper-' +
              i +
              '" data-paper="' +
              i +
              '" aria-pressed="' +
              (s.paper === i) +
              '">' +
              n +
              "</button>",
          )
          .join("") +
        "</div>"
      );
    default:
      return (
        '<div class="demo-panel"><h3>Settings</h3><p>' +
        (m.brand === "Apple"
          ? "Display & Brightness"
          : m.brand === "Google"
            ? "Display size and text"
            : "Font size and style") +
        '</p><button class="demo-action" data-type aria-pressed="' +
        s.large +
        '">' +
        (s.large ? "Large text" : "Standard text") +
        '</button><p class="type-sample">A quick look at how text reads on this display.</p><button class="demo-action" data-app="Wallpapers">Wallpapers</button></div>'
      );
  }
}

function inkPad(canvas, s) {
  const ctx = canvas.getContext("2d");
  const draw = () => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = "#283830";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const stroke of s.ink) {
      ctx.beginPath();
      ctx.moveTo(...stroke[0]);
      for (const p of stroke) ctx.lineTo(...p);
      ctx.stroke();
    }
  };
  let stroke = null;
  function point(e) {
    const r = canvas.getBoundingClientRect();
    return [
      ((e.clientX - r.left) * canvas.width) / r.width,
      ((e.clientY - r.top) * canvas.height) / r.height,
    ];
  }
  canvas.onpointerdown = (e) => {
    if (e.button !== 0 || s.ink.length >= 60) return;
    canvas.setPointerCapture(e.pointerId);
    stroke = [point(e)];
    s.ink.push(stroke);
  };
  canvas.onpointermove = (e) => {
    if (
      stroke &&
      stroke.length < 400 &&
      canvas.hasPointerCapture(e.pointerId)
    ) {
      stroke.push(point(e));
      draw();
    }
  };
  canvas.onlostpointercapture = () => {
    stroke = null;
  };
  draw();
}

export function drawDemo(slot, m, s) {
  const glass = slot.querySelector(".glass");
  glass.className =
    "glass " +
    styleByBrand[m.brand] +
    " wallpaper-" +
    s.paper +
    (s.large ? " large-type" : "");
  glass.style.setProperty("--brightness", s.brightness / 100);
  glass.innerHTML =
    '<i class="cutout ' +
    m.cut +
    '" aria-hidden="true"></i><div class="demo-status"><span>9:41</span><span aria-label="Battery 87 percent">▰</span></div>' +
    '<button class="panel-left" data-app="Notifications" aria-label="Open notifications"></button><button class="panel-right" data-app="Controls" aria-label="Open quick controls"></button>' +
    shell(m, s) +
    '<button class="home-key" data-app="Home" aria-label="Return to demo home screen"><span></span></button>';
  const note = glass.querySelector("textarea");
  if (note) {
    note.value = s.note;
    note.oninput = () => {
      s.note = note.value;
    };
  }
  const pad = glass.querySelector("canvas");
  if (pad) inkPad(pad, s);
  const brightness = glass.querySelector("[data-brightness]");
  if (brightness)
    brightness.oninput = () => {
      s.brightness = Number(brightness.value);
      glass.style.setProperty("--brightness", s.brightness / 100);
    };
  const redraw = () => drawDemo(slot, m, s);
  glass.onclick = (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.app) s.app = b.dataset.app;
    else if (b.hasAttribute("data-paper")) s.paper = Number(b.dataset.paper);
    else if (b.hasAttribute("data-type")) s.large = !s.large;
    else if (b.hasAttribute("data-zoom")) s.zoom = Number(b.dataset.zoom);
    else if (b.hasAttribute("data-capture")) s.saved = s.zoom;
    else if (b.hasAttribute("data-clear")) s.ink = [];
    else if (b.hasAttribute("data-reset-reach")) s.reached = [];
    else if (b.hasAttribute("data-reach")) {
      const i = Number(b.dataset.reach);
      if (!s.reached.includes(i)) s.reached.push(i);
    } else if (b.dataset.toggle) {
      const key = b.dataset.toggle;
      s[key] = !s[key];
      if (key === "airplane" && s.airplane) s.wifi = false;
    }
    const focusKey = [
      "toggle",
      "zoom",
      "paper",
      "type",
      "capture",
      "clear",
      "reach",
      "reset-reach",
    ].find((k) => b.hasAttribute("data-" + k));
    redraw();
    if (focusKey) {
      const value = b.getAttribute("data-" + focusKey);
      const selector = value
        ? "[data-" + focusKey + '="' + value + '"]'
        : "[data-" + focusKey + "]";
      glass.querySelector(selector)?.focus({ preventScroll: true });
    } else if (e.detail === 0) {
      glass
        .querySelector(
          "textarea,.demo-panel button,.demo-launch button,.lens-list button,.home-key",
        )
        ?.focus({ preventScroll: true });
    }
  };
  let start = null;
  const gestureStart = (e) => {
    if (e.target.closest("textarea,input,canvas")) return;
    const r = glass.getBoundingClientRect();
    start = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      u: (e.clientX - r.left) / r.width,
      v: (e.clientY - r.top) / r.height,
    };
  };
  glass.onpointerdown = gestureStart;
  glass.onpointercancel = () => {
    start = null;
  };
  glass.onpointerup = (e) => {
    if (!start || e.pointerId !== start.id) return;
    const from = start;
    start = null;
    const dy = e.clientY - from.y,
      dx = e.clientX - from.x;
    let app = null;
    if (
      dy > 19 &&
      Math.abs(dy) > Math.abs(dx) &&
      (from.v < 0.3 || s.app === "Shade")
    ) {
      app = groupedShade(m)
        ? s.app === "Shade"
          ? "Controls"
          : "Shade"
        : from.u > 0.57 && m.cut !== "home"
          ? "Controls"
          : "Notifications";
    } else if (dy < -19 && Math.abs(dy) > Math.abs(dx)) {
      if (s.app === "Lock") app = "Home";
      else if (m.cut === "home" && from.v > 0.8) app = "Controls";
      else if (from.v > 0.88) app = "Home";
      else if (s.app === "Home" && m.brand !== "Apple") app = "Apps";
    } else if (Math.abs(dx) > 24 && Math.abs(dx) > Math.abs(dy)) {
      if (s.app === "Home" && m.brand === "Apple" && dx < 0) app = "Apps";
      else if (s.app === "Apps" && m.brand === "Apple" && dx > 0) app = "Home";
      else if (
        m.brand === "Samsung" &&
        from.v < 0.38 &&
        s.app === "Notifications"
      )
        app = "Controls";
      else if (m.brand === "Samsung" && from.v < 0.38 && s.app === "Controls")
        app = "Notifications";
    }
    if (app) {
      s.app = app;
      redraw();
    }
  };
  slot.querySelector(".power-key").onclick = () => {
    s.app = s.app === "Lock" ? "Home" : "Lock";
    redraw();
  };
  if (m.cut === "home")
    slot.querySelector(".hardware-home").onclick = () => {
      s.app = "Home";
      redraw();
    };
}
