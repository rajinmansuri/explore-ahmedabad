import fs from "node:fs";
import assert from "node:assert/strict";
import { prepareDistrict } from "./dist/plots.mjs";
import { canDrive, canWalk, stepVehicle } from "./dist/sim.mjs";
import { streets } from "./dist/streets.mjs";
import { beginTransfer, advanceTransfer } from "./dist/journey.mjs";
const m = JSON.parse(fs.readFileSync("dist/map.json"));
prepareDistrict(m);
const lib = streets(m);
assert.equal(lib.jobs.length, 6);
assert.equal(lib.locations.length, 10);
function probe(a, b) {
  const p = lib.route(a, b);
  assert(p.length >= 2);
  for (let i = 1; i < p.length; i++) {
    for (let j = 0; j < 16; j++) {
      const [x, z] = p[i].map((v, k) => (v * j + p[i - 1][k] * (16 - j)) / 16);
      assert(canDrive(m, x, z), "route out of bounds at " + x + " " + z);
    }
  }
  return p;
}
for (const p of lib.locations) {
  assert(canDrive(m, p.x, p.z));
  probe(lib.locations[0], p);
  for (const d of [5.4, 11.2])
    assert(canDrive(m, p.x - d * Math.sin(p.a), p.z + d * Math.cos(p.a)));
}
for (const job of lib.jobs) {
  const { from, to, type, client } = job;
  probe(lib.locations[0], from);
  const p = probe(from, to);
  for (const [stage, t] of [from, to].entries()) {
    assert(canWalk(m, t.curb.x, t.curb.z));
    const boarding = beginTransfer(type, stage, { ...t, v: 0 }, t);
    assert(boarding && advanceTransfer(boarding, 10));
    assert(!advanceTransfer(boarding, 1));
  }
  console.log(client, type, p.length, "GPS points");
}
for (const i of [1, 4]) {
  const t = lib.locations[i];
  assert(canDrive(m, t.x, t.z));
  assert(canWalk(m, t.x, t.z));
}
assert(!canDrive(m, 0, 0));
assert(!canDrive(m, 0, 400));
assert(!canWalk(m, 0, 400));
for (const i of [0, 1, 2]) {
  const car = { ...lib.locations[0], v: 0 };
  for (let j = 0; j < 40; j++) stepVehicle(car, { up: true }, 0.025, m, [], i);
  assert(car.v > 2);
  for (let j = 0; j < 40; j++)
    stepVehicle(car, { brake: true }, 0.025, m, [], i);
  assert.equal(Math.abs(car.v), 0);
}
console.log(
  "City tests passed. " +
    lib.size +
    " connected graph nodes, ten locations, two road crossings, six pickup/drop-off pairs and three vehicle types.",
);
