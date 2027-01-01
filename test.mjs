import assert from "node:assert/strict";
import fs from "node:fs";
import {
  canDrive,
  canWalk,
  closestOnRoad,
  drivable,
  stepVehicle,
  stepWalk,
  bridgeHeight,
  makeTraffic,
  trafficStep,
} from "./dist/sim.mjs";
const m = JSON.parse(fs.readFileSync("dist/map.json"));
assert(
  m.roads.length === 778 &&
    m.buildings.length === 513 &&
    m.water.length === 1 &&
    m.bridge.path.length === 2,
);
const road = (x, z) =>
  closestOnRoad(
    m,
    x,
    z,
    (r) =>
      drivable(r) &&
      r.name.includes("Riverfront") &&
      r.path.every((p) => p[0] < 0),
  );
const start = road(-268, 125),
  pick = road(-256, 55),
  drop = road(-243, -235);
console.log({
  start: [start.x, start.z, start.a],
  pick: [pick.x, pick.z],
  drop: [drop.x, drop.z],
});
for (const p of [start, pick, drop, road(-265, 110), road(-248, -145)])
  assert(canDrive(m, p.x, p.z));
assert(canWalk(m, 0, 0));
assert(!canDrive(m, 0, 0));
assert(bridgeHeight(m, 0, 0) > 4);
assert(!canWalk(m, 0, 40));
const walk = {
  x: m.bridge.path[0][0] - 7,
  z: m.bridge.path[0][1],
  a: Math.PI / 2,
  v: 0,
};
console.log("west plaza walkable", canWalk(m, walk.x, walk.z));
assert(canWalk(m, walk.x, walk.z));
for (let i = 0; i < 100; i++) stepWalk(walk, { up: true }, 0.025, m);
assert(walk.x > m.bridge.path[0][0] - 2);
let v = { ...start, v: 0 };
for (let i = 0; i < 120; i++) stepVehicle(v, { up: true }, 0.025, m);
assert(Math.hypot(v.x - start.x, v.z - start.z) > 1);
let traffic = makeTraffic(m);
assert(traffic.length > 0);
traffic.forEach((t) => {
  trafficStep(t, 0.25);
  assert(Number.isFinite(t.x) && Number.isFinite(t.z));
});
console.log(
  "Simulation, real map, vehicle motion, bridge walking, NPC paths: PASS",
  traffic.length,
  "traffic agents.",
);
