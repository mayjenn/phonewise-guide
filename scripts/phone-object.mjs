import {
  BoxGeometry,
  CircleGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  Shape,
  Vector3,
  Box3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

function roundedOutline(w, h, r) {
  const x = w / 2,
    y = h / 2;
  r = Math.min(r, x, y);
  const s = new Shape();
  s.moveTo(-x + r, -y);
  s.lineTo(x - r, -y);
  s.quadraticCurveTo(x, -y, x, -y + r);
  s.lineTo(x, y - r);
  s.quadraticCurveTo(x, y, x - r, y);
  s.lineTo(-x + r, y);
  s.quadraticCurveTo(-x, y, -x, y - r);
  s.lineTo(-x, -y + r);
  s.quadraticCurveTo(-x, -y, -x + r, -y);
  return s;
}

const material = (color, roughness = 0.42, metalness = 0) =>
  new MeshStandardMaterial({ color, roughness, metalness });

export function buildPhone(model, { open = false, screen = null } = {}) {
  const { w, h, d } = open && model.fold ? model.fold : model;
  const skin = new Set(model.skin.split(" "));
  const handset = new Group();
  handset.name = model.id + (open ? "-open" : "");
  const rail = material(model.color, 0.28, 0.54),
    back = material(model.color, 0.42, 0.13);
  const glass = material("#12171b", 0.28);
  const cameraGlass = material("#152e3d", 0.19, 0.27);
  const light = material("#fff4d7", 0.33);
  const trim = material("#353e42", 0.3, 0.52);
  const radius = skin.has("square")
    ? 3
    : skin.has("ultra")
      ? 5.5
      : Math.min(10, h * 0.11);
  function part(geo, mat, x, y, z) {
    const obj = new Mesh(geo, mat);
    obj.position.set(x, y, z);
    handset.add(obj);
    return obj;
  }
  function plate(pw, ph, r, depth, mat, x, y, z, bevel = 0.25) {
    const geometry = new ExtrudeGeometry(
      roundedOutline(pw - 2 * bevel, ph - 2 * bevel, r),
      {
        depth: depth - 2 * bevel,
        bevelEnabled: bevel > 0,
        bevelSegments: 1,
        bevelSize: bevel,
        bevelThickness: bevel,
        curveSegments: 4,
      },
    );
    geometry.translate(0, 0, -(depth - 2 * bevel) / 2);
    return part(geometry, mat, x, y, z);
  }
  function backLens(x, y, r, z) {
    const ring = part(
      new CylinderGeometry(r, r, 0.78, 18),
      trim,
      x,
      y,
      z - 0.39,
    );
    ring.rotation.x = Math.PI / 2;
    const lens = part(
      new CircleGeometry(r * 0.78, 18),
      cameraGlass,
      x,
      y,
      z - 0.82,
    );
    lens.rotation.y = Math.PI;
    const coating = part(
      new CircleGeometry(r * 0.34, 10),
      glass,
      x,
      y,
      z - 0.83,
    );
    coating.rotation.y = Math.PI;
  }
  function island(iw, ih, r, x, y, depth, mat = rail) {
    plate(iw, ih, r, depth, mat, x, y, -d / 2 - depth / 2, 0.2);
    return -d / 2 - depth;
  }
  function flash(x, y) {
    const disc = part(new CircleGeometry(1.7, 12), light, x, y, -d / 2 - 0.32);
    disc.rotation.y = Math.PI;
  }

  plate(w, h, radius, d, rail, 0, 0, 0, 0.42);
  plate(w - 0.7, h - 0.7, radius - 0.2, 0.58, back, 0, 0, -d / 2 + 0.23, 0.13);
  plate(w - 0.5, h - 0.5, radius - 0.2, 0.32, glass, 0, 0, d / 2 - 0.13, 0.08);
  if (screen)
    part(new PlaneGeometry(w * 0.96, h * 0.96), screen, 0, 0, d / 2 + 0.055);
  else {
    const selfie =
      model.cut === "home" ? 1.15 : model.cut === "hole" ? 1.75 : 1.25;
    part(
      new CircleGeometry(selfie, 14),
      cameraGlass,
      model.cut === "island" ? 3.5 : 0,
      h / 2 - 4.5,
      d / 2 + 0.053,
    );
  }
  const cameraX = w * 0.27,
    top = h * 0.39;
  if (skin.has("apple")) {
    if (skin.has("air")) {
      const z = island(w * 0.88, h * 0.13, 7, 0, top, 1.8);
      backLens(cameraX, top, 6.1, z);
      flash(-cameraX, top);
    } else if (skin.has("pro")) {
      const z = island(34, 36, 7, cameraX - 2, top - 6, 1.8);
      backLens(cameraX + 4, top + 2, 6.1, z);
      backLens(cameraX + 4, top - 14, 6.1, z);
      backLens(cameraX - 12, top - 6, 6.1, z);
      flash(cameraX - 12, top + 5);
    } else if (skin.has("single")) {
      backLens(cameraX, top, model.cut === "home" ? 3.9 : 6.5, -d / 2 - 0.4);
      flash(cameraX - 10, top);
    } else {
      const vertical = skin.has("vertical");
      const z = island(vertical ? 17 : 24, 29, 5, cameraX, top - 5, 1.5);
      backLens(cameraX + (vertical ? 0 : 4), top + 1, 5.4, z);
      backLens(cameraX - (vertical ? 0 : 4), top - 11, 5.4, z);
      flash(cameraX - 15, top);
    }
  } else if (skin.has("pixel") && !skin.has("book")) {
    const inset = skin.has("inset");
    const z = island(
      inset ? w * 0.35 : w * 0.93,
      inset ? 8 : 13,
      inset || skin.has("capsule") ? 6 : 1.5,
      inset ? cameraX : 0,
      top,
      inset ? 0.45 : 1.6,
      inset ? trim : rail,
    );
    backLens(inset ? cameraX + 4 : cameraX, top, inset ? 2.85 : 4.4, z);
    backLens(inset ? cameraX - 5 : cameraX - 11, top, inset ? 2.85 : 4.4, z);
    if (skin.has("triple")) backLens(cameraX - 22, top, 4.4, z);
    flash(-cameraX, top);
  } else if (skin.has("oxygen")) {
    const islandCenter = w * 0.2;
    const housing = part(
      new CylinderGeometry(21, 21, 2, 32),
      rail,
      islandCenter,
      top - 9,
      -d / 2 - 1,
    );
    housing.rotation.x = Math.PI / 2;
    for (const [x, y] of [
      [7, 7],
      [-7, 7],
      [7, -7],
    ])
      backLens(islandCenter + x, top - 9 + y, 5.6, -d / 2 - 2);
  } else if (skin.has("glyph")) {
    const z = island(w * 0.7, 17, 8, 0, top, 1.5, glass);
    for (const x of [-13, 0, 13]) backLens(x, top, 3.9, z);
    for (const [x, y, ww] of [
      [0, top + 12, 27],
      [17, top - 12, 15],
      [-17, top - 12, 15],
    ]) {
      plate(ww, 1.4, 0.64, 0.19, light, x, y, -d / 2 - 0.3, 0.04);
    }
  } else if (skin.has("moto")) {
    const z = island(29, 30, 6, cameraX, top - 5, 1.2);
    backLens(cameraX + 5, top + 1, 5.5, z);
    backLens(cameraX + 5, top - 12, 5.5, z);
    flash(cameraX - 5, top + 2);
  } else if (skin.has("flip")) {
    backLens(cameraX, top, 4.8, -d / 2 - 0.3);
    backLens(cameraX - 11, top, 4.8, -d / 2 - 0.3);
    flash(cameraX - 20, top);
  } else {
    const edge = skin.has("edge"),
      pill = skin.has("a-series") || skin.has("book");
    const z =
      edge || pill
        ? island(edge ? 17 : 18, edge ? 27 : 39, 6, cameraX, top - 9, 1.35)
        : -d / 2 - 0.5;
    backLens(cameraX, top + 1, 5.7, z);
    backLens(cameraX, top - 12, 5.5, z);
    if (!edge) backLens(cameraX, top - 25, 5.5, z);
    if (skin.has("ultra")) {
      backLens(cameraX - 13, top + 1, 3.1, z);
      backLens(cameraX - 13, top - 19, 4.1, z);
    }
    flash(cameraX - 13, top - 7);
  }

  if (model.fold) {
    if (open) {
      if (model.fold.axis === "book")
        part(new BoxGeometry(0.52, h - 5, 0.06), trim, 0, 0, d / 2 + 0.04);
      else part(new BoxGeometry(w - 5, 0.52, 0.06), trim, 0, 0, d / 2 + 0.04);
    } else if (model.fold.axis === "book") {
      part(new BoxGeometry(0.28, h - 5, 0.4), trim, w / 2 - 0.02, 0, 0);
    } else {
      part(new BoxGeometry(w - 5, 0.28, 0.4), trim, 0, h / 2 - 0.06, 0);
    }
  }

  const buttons = skin.has("apple")
    ? [
        [1, 22, 13],
        [-1, 30, 7],
        [-1, 20, 7],
      ]
    : [
        [1, 29, 18],
        [1, 12, 8],
      ];
  if (model.feature === "alert-slider") buttons.push([-1, 31, 7]);
  for (const [edge, y, size] of buttons)
    part(new BoxGeometry(0.76, size, 1.75), rail, edge * (w / 2), y, 0);
  part(
    new BoxGeometry(model.port === "Lightning" ? 6.3 : 8.4, 0.16, 2.5),
    glass,
    0,
    -h / 2 - 0.02,
    0,
  );
  for (const side of [-1, 1])
    for (let n = 0; n < 5; n++) {
      const hole = part(
        new CircleGeometry(0.33, 7),
        glass,
        side * (8 + n * 2),
        -h / 2 - 0.033,
        0,
      );
      hole.rotation.x = Math.PI / 2;
    }
  const batches = new Map();
  for (const obj of [...handset.children]) {
    obj.updateMatrix();
    const source = obj.geometry;
    const geometry = source.index ? source.toNonIndexed() : source;
    geometry.applyMatrix4(obj.matrix);
    if (!batches.has(obj.material)) batches.set(obj.material, []);
    batches.get(obj.material).push(geometry);
    handset.remove(obj);
    if (source !== geometry) source.dispose();
  }
  for (const [surface, geometries] of batches) {
    handset.add(new Mesh(mergeGeometries(geometries), surface));
    geometries.forEach((geometry) => geometry.dispose());
  }
  return handset;
}

export function tabletopObject(model, open) {
  const phone = buildPhone(model, { open });
  phone.scale.setScalar(0.001);
  phone.rotation.x = -Math.PI / 2;
  phone.updateMatrixWorld(true);
  const bounds = new Box3().setFromObject(phone, true);
  const center = bounds.getCenter(new Vector3());
  phone.position.set(-center.x, -bounds.min.y, -center.z);
  return phone;
}
