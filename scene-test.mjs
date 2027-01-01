import { prepareDistrict } from "./dist/plots.mjs";
import fs from "node:fs";
import * as T from "./dist/vendor/three.module.min.js";
import assert from "node:assert/strict";
import { Renderer } from "./dist/render.mjs";
// Exercise scene construction without requiring a GPU. Canvas is simulated only for procedural texture generation.
const context = {
  createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
  putImageData() {},
  fillRect() {},
  strokeRect() {},
  beginPath() {},
  moveTo() {},
  lineTo() {},
  stroke() {},
  fillText() {},
};
globalThis.document = {
  createElement: () => ({ width: 256, height: 256, getContext: () => context }),
};
const test = Object.create(Renderer.prototype);
test.map = JSON.parse(fs.readFileSync("dist/map.json"));
test.map.skyline = JSON.parse(fs.readFileSync("dist/skyline.json"));
prepareDistrict(test.map);
test.world = new T.Group();
test.textures = {
  asphalt: new T.Texture(),
  wall: new T.Texture(),
  concrete: new T.Texture(),
  grass: new T.Texture(),
};
test.setupMap();
let n = 0;
test.world.traverse((x) => {
  if (x.isMesh) n++;
});
assert(n > 100);
test.batchStatic();
test.blocks.build();
test.blocks.update(-265, 125);
let batched = 0;
test.world.traverse((x) => {
  if (x.isMesh) {
    batched++;
    assert(x.geometry.attributes.position.count > 0);
  }
});
assert(batched < n);
console.log(
  "3D mesh construction PASS; original meshes:",
  n,
  "batched:",
  batched,
);
