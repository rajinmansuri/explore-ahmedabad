import fs from "node:fs";
import assert from "node:assert/strict";
import { infill, prepareDistrict, reserve } from "./dist/plots.mjs";
import { canDrive, canWalk, closestOnRoad } from "./dist/sim.mjs";
import { stop, stopped, atStop, stall } from "./dist/stops.mjs";
const m = JSON.parse(fs.readFileSync("dist/map.json"));
const reserves = reserve(m),
  planned = infill(m);
prepareDistrict(m);
assert.deepEqual(m.infill, planned);
const n = m.buildings.length;
prepareDistrict(m);
assert.equal(n, m.buildings.length);
assert.equal(new Set(m.buildings.map((b) => b.id)).size, n);
for (const { id, path } of planned) {
  assert(reserves.clear(path), "clearance " + id);
  reserves.add(path, 2.15);
  const [cx, cz] = [0, 1].map(
    (i) => path.reduce((s, a) => s + a[i], 0) / path.length,
  );
  assert.equal(canWalk(m, cx, cz), false);
  assert.equal(canDrive(m, cx, cz), false);
}
for (const z of [110, 55, -145, -235]) {
  const point = stop(m, z);
  assert(canDrive(m, point.x, point.z));
  assert(canWalk(m, point.curb.x, point.curb.z));
  assert.equal(point.road.id, "326198721");
  assert(atStop(point, point));
  assert(!atStop({ ...point, x: point.x + 5 }, point));
}
assert(!stopped({ v: 3 }) && !stopped({ v: -1 }) && stopped({ v: 0 }));
assert(!canWalk(m, stall.x, stall.z));
for (let i = 0; i < 100; i++) {
  const f = i / 100;
  assert(canWalk(m, -165.6 - 2.4 * f, 35 - 7.2 * f));
  const [a, b] = m.bridge.path;
  assert(canWalk(m, a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f));
}
for (const [x, z] of [
  [-155, -100],
  [158.06, -1.42],
  [-161.64, 1.04],
  [-156.64, 1.04],
])
  assert(canWalk(m, x, z));
const lane = m.roads.find((r) => r.id === "326198721");
for (let j = 1; j < lane.path.length; j++) {
  const [x, z] = lane.path[j - 1],
    [u, v] = lane.path[j];
  for (let i = 0; i < 100; i++) {
    const px = x + ((u - x) * i) / 100,
      pz = z + ((v - z) * i) / 100;
    if (pz >= -235 && pz <= 125) assert(canDrive(m, px, pz));
  }
}
console.log(
  "District PASS",
  planned.length,
  "infill lots,",
  n,
  "playable-area buildings. Every new footprint clears reserved geometry. Stops, paths and bridge checked.",
);
