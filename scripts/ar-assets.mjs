import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { Box3, Scene, Vector3 } from "three";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { USDZExporter } from "three/addons/exporters/USDZExporter.js";
import { unzipSync } from "three/addons/libs/fflate.module.js";
import { tabletopObject } from "./phone-object.mjs";

// For texture-free GLB export, Three reads Blob data through FileReader.
class BinaryFileReader {
  async readAsArrayBuffer(blob) {
    try {
      this.result = await blob.arrayBuffer();
      this.onloadend();
    } catch (error) {
      this.onerror?.(error);
      throw error;
    }
  }
}

export async function buildAR(models, directory) {
  globalThis.FileReader ??= BinaryFileReader;
  const android = join(directory, "android"),
    ios = join(directory, "ios");
  await Promise.all([
    mkdir(android, { recursive: true }),
    mkdir(ios, { recursive: true }),
  ]);
  const gltf = new GLTFExporter(),
    usdz = new USDZExporter();
  for (const model of models)
    for (const open of model.fold ? [false, true] : [false]) {
      const scene = new Scene();
      const phone = tabletopObject(model, open);
      scene.add(phone);
      const bounds = new Box3().setFromObject(phone, true);
      const size = bounds.getSize(new Vector3()).multiplyScalar(1000);
      const body = open ? model.fold : model;
      assert(Math.abs(size.x - body.w) < 1.5, model.id + " width");
      assert(Math.abs(size.z - body.h) < 1.5, model.id + " height");
      assert(
        size.y >= body.d - 0.1 && size.y < body.d + 6,
        model.id + " depth",
      );
      assert(Math.abs(bounds.min.y) < 1e-7, model.id + " rests on plane");
      const file = model.id + (open ? "-open" : "");
      const glb = await gltf.parseAsync(scene, { binary: true });
      const usd = await usdz.parseAsync(scene, { quickLookCompatible: true });
      const files = unzipSync(usd);
      assert.match(
        new TextDecoder().decode(files["model.usda"]),
        /metersPerUnit = 1/,
      );
      assert(
        glb.byteLength < 800000 && usd.byteLength < 1200000,
        file + " exceeds the mobile asset budget",
      );
      await Promise.all([
        writeFile(join(android, file + ".glb"), new Uint8Array(glb)),
        writeFile(join(ios, file + ".usdz"), usd),
      ]);
      phone.traverse((o) => {
        o.geometry?.dispose();
        o.material?.dispose();
      });
    }
}
