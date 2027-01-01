import assert from "node:assert/strict";
import * as T from "../../dist/vendor/three.module.min.js";
import { Clock, STEP, drive, ride } from "../src/motion.mjs";
import { CameraRig, boomLimit } from "../src/camera.mjs";
import {
  makeWorld,
  fort,
  gate,
  startBike,
  footClear,
  signal,
  stopLine,
  distance,
} from "../src/world.mjs";
import { Evening } from "../src/game.mjs";
import source from "../../dist/map.json" with { type: "json" };

const world = makeWorld(source);
world.traffic = [];
world.peds = [];
const session = () => {
  const g = new Evening(world);
  g.current = 1;
  g.yaw = startBike.a;
  return g;
};
function record(hz) {
  const g = session(),
    timer = new Clock();
  for (let i = 0; i < hz * 3; i++)
    timer.advance(1 / hz, (dt) =>
      g.step({ move: 1, turn: g.ticks < 25 ? 0.04 : 0 }, dt),
    );
  assert.equal(g.ticks, 180);
  return g.player;
}
const sixty = record(60);
for (const hz of [24, 30, 45, 90, 120, 144])
  assert.deepEqual(record(hz), sixty);
assert.ok(sixty.v > 12);
function stopping(kind, weather) {
  const g = session();
  g.weather = weather;
  const car = ride(kind, { x: -264, z: 25, a: 0 });
  g.rides[g.current] = car;
  car.v = 11;
  for (let i = 0; i < 400 && car.v > 0.001; i++)
    drive(g, { turn: 0, move: -1 }, STEP);
  assert.ok(car.v < 0.001);
  return 25 - car.z;
}
const bike = stopping("bike", "clear"),
  wet = stopping("bike", "rain"),
  auto = stopping("auto", "clear");
assert.ok(bike < wet && bike < auto);
console.log("Stop from 11 m/s", { bike, wet, auto });
const g = session();
g.player.v = 7;
drive(g, { turn: 1, move: 0, handbrake: true }, STEP);
assert.ok(g.player.v < 7 && g.player.steer > 0 && g.player.roll > 0);
for (let i = 0; i < 130; i++) drive(g, { turn: 0, move: -1 }, STEP);
assert.ok(g.player.v < 0);
g.player.v = 9;
g.player.a = -Math.PI / 2;
for (let i = 0; i < 30; i++) drive(g, { turn: 0, move: 0 }, STEP);
assert.ok(g.player.damage > 0 && g.player.x > -267);
g.recover();
assert.equal(g.player.v, 0);
Object.assign(g.player, { x: signal.x, z: stopLine + 0.1, a: 0, v: 10 });
drive(g, { turn: 0, move: 0 }, STEP);
assert.equal(g.money, 70);
const other = ride("car", { x: -264, z: 14, a: 0 });
Object.assign(g.player, { x: -264, z: 20, a: 0, v: 9 });
world.traffic = [other];
for (let i = 0; i < 45; i++) drive(g, { turn: 0, move: 0 }, STEP);
assert.ok(distance(g.player, other) > 2.4 && g.player.v < 1);
world.traffic = [];
assert.ok(
  !footClear(world, gate.x, gate.z + 4) && footClear(world, gate.x, gate.z),
);
const player = new Evening(world);
player.yaw = Math.PI / 2;
const first = player.walk.x;
player.action("jump");
player.step({ move: 1 });
assert.ok(player.walk.y > 0 && player.walk.x > first);
for (let i = 0; i < 75; i++) player.step({ move: 1 });
assert.equal(player.walk.y, 0);
const valid = player.save();
for (const bad of [
  "",
  null,
  "{}",
  "[]",
  JSON.stringify({ ...JSON.parse(valid), money: -20 }),
  JSON.stringify({ ...JSON.parse(valid), walk: { x: 8000, z: 200, a: 0 } }),
])
  assert.equal(player.restore(bad), false);
assert.equal(player.save(), valid);
const rig = new CameraRig(),
  camera = new T.PerspectiveCamera(60, 16 / 9, 0.1, 800);
rig.update(camera, player, player.walk, STEP);
const f = camera.fov;
assert.ok(rig.arm > 2);
player.view = 1;
rig.update(camera, player, player.walk, STEP);
assert.ok(camera.fov > f && Math.abs(camera.position.y - 1.64) < 0.01);
const a = new T.Vector3(-168, 1.4, 29),
  b = new T.Vector3(-168, 2.4, 23);
assert.ok(boomLimit(player, a, b) < 2);
player.view = 0;
player.walk = { ...player.walk, ...fort };
rig.update(camera, player, player.walk, STEP);
assert.ok(camera.position.distanceTo(new T.Vector3(fort.x, 0, fort.z)) < 6);
Object.assign(player.walk, { x: -265.6, z: 25 });
const wallStart = new T.Vector3(-265.6, 1.1, 25),
  wallEnd = new T.Vector3(-265.6, 1.4, 31);
assert.ok(boomLimit(player, wallStart, wallEnd) < 3);
console.log(
  "Fixed steps, steering, reverse, grip, damage, recovery, signal, collisions, camera and corrupt saves passed.",
);
