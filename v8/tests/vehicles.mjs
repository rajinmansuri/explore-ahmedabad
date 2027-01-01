import assert from "node:assert/strict";
import { makeWorld, startBike } from "../../v6/src/world.mjs";
import { Clock, STEP } from "../../v6/src/motion.mjs";
import { Evening as Previous, SAVE as OLD } from "../../v7/src/game.mjs";
import { Evening, SAVE } from "../src/game.mjs";
import { specs, bumps, roadY, suspension } from "../src/chassis.mjs";
import { entry } from "../src/vehicle.mjs";
import { arms, doorway } from "../src/occupant.mjs";
import { body } from "../../v7/src/human.mjs";
import source from "../../dist/map.json" with { type: "json" };

const world = makeWorld(source);
world.traffic = [];
world.peds = [];
const make = (i = 1) => {
  const g = new Evening(world);
  g.current = i;
  // Shared straight, clear section of Riverfront Road for like-for-like trials.
  g.rides[1].z = 155;
  Object.assign(g.player, { ...startBike, z: 26, a: 0 });
  g.player.x = -265.45;
  return g;
};
const run = (g, n, input) => {
  for (let i = 0; i < n; i++) g.step(input);
};
function stop(i, wet) {
  const g = make(i);
  const p = g.player;
  p.v = 11;
  if (wet) g.weather = "rain";
  let count = 0;
  while (p.v > 0 && count++ < 240) g.step({ move: -1 });
  assert.ok(count < 240 && p.damage === 0 && p.braking);
  assert.ok(p.pitch < 0);
  return p.metres;
}
const results = [];
for (let i = 0; i < 3; i++) {
  const g = make(i),
    p = g.player,
    m = specs[p.kind];
  const dry = stop(i, false),
    wet = stop(i, true);
  assert.ok(wet > dry * 1.2 && dry > 5);
  const state = (hz) => {
    const clock = new Clock(),
      g = make(i);
    for (let f = 0; f < hz * 3; f++)
      clock.advance(1 / hz, (dt) => g.step({ move: 1 }, dt));
    return g.player;
  };
  const stable = state(60);
  for (const hz of [24, 30, 45, 90, 120, 144])
    assert.deepEqual(state(hz), stable);
  assert.ok(
    stable.metres > 10 &&
      stable.damage === 0 &&
      stable.gear >= 2 &&
      stable.fuel < m.tank &&
      stable.spin < 0,
  );
  run(g, 65, { move: -1 });
  assert.ok(p.v < 0 && p.gear === -1);
  run(g, 115, { move: 1 });
  assert.ok(p.v > 0);
  p.v = 13;
  run(g, 5, { turn: 1, handbrake: true });
  assert.ok(p.skid > 0.2 && p.v < 13 && p.steer > 0);
  assert.ok(p.kind === "bike" ? p.roll > 0 : p.roll < 0);
  const peak = make(i).player;
  const bump = bumps[0];
  peak.x = bump.x;
  peak.z = bump.z + m.wheelbase / 2;
  suspension(peak, 0, 0, STEP);
  assert.ok(peak.travel[0] > 0.05 && peak.heave > 0 && peak.pitch > 0);
  peak.z = 0;
  for (let j = 0; j < 180; j++) suspension(peak, 0, 0, STEP);
  assert.ok(Math.abs(peak.heave) < 1e-5 && Math.abs(peak.pitch) < 1e-5);
  results.push({
    kind: p.kind,
    dry: +dry.toFixed(2),
    wet: +wet.toFixed(2),
    speed3s: +(stable.v * 3.6).toFixed(1),
    gear: stable.gear,
  });
}
console.table(results);
for (const b of bumps) assert.equal(roadY(b.x, b.z), b.rise);
const g = make(),
  p = g.player;
p.v = 10;
p.a = -Math.PI / 2;
run(g, 35, {});
assert.ok(p.damage > 0);
g.action("recover");
assert.equal(p.v, 0);
assert.equal(p.pitchV, 0);
p.fuel = 0;
run(g, 30, { move: 1 });
assert.equal(p.v, 0);
g.action("service");
assert.ok(p.fuel === specs.bike.tank && p.damage === 0 && g.money < 80);
g.action("leftLamp");
assert.equal(p.signal, -1);
g.action("rightLamp");
assert.equal(p.signal, 1);
g.action("hazards");
assert.equal(p.signal, 2);
g.action("hazards");
assert.equal(p.signal, 0);
const c = new Evening(world),
  car = c.rides[2];
c.current = 2;
for (const action of ["exit", "mount"]) {
  c.action("ride");
  assert.equal(c.transition?.kind, action);
  let maxOpen = 0,
    old;
  for (let i = 0; i < 110; i++) {
    if (c.transition) {
      const state = {};
      doorway(c, state);
      if (old) assert.ok(Math.hypot(state.x - old.x, state.z - old.z) < 0.14);
      old = state;
      maxOpen = Math.max(maxOpen, entry(c.transition).door);
    }
    c.step();
  }
  assert.equal(maxOpen, 1);
  assert.equal(c.onFoot, action === "exit");
}
assert.equal(c.current, 2);
assert.ok(arms(body(1, 2)).index.count < body(1, 2).index.count / 2);
car.paint = 2;
car.metres = 150.45;
car.damage = 4;
car.fuel = 3.111;
const saved = c.save(),
  next = new Evening(world);
assert.ok(next.restore(saved));
assert.equal(next.save(), saved);
for (const bad of [
  { paint: -1 },
  { paint: 6 },
  { metres: "8" },
  { fuel: 40 },
  { fuel: null },
  { metres: -20 },
]) {
  const data = JSON.parse(saved);
  Object.assign(data.rides[2], bad);
  assert.ok(!next.restore(JSON.stringify(data)));
  assert.equal(next.save(), saved);
}
assert.notEqual(SAVE, OLD);
const v7 = new Previous(world);
v7.money = 103;
v7.character = 1;
assert.ok(next.restore(v7.save()));
assert.equal(next.money, 103);
assert.equal(next.character, 1);
assert.equal(next.rides[0].fuel, specs.auto.tank);
console.log(
  "Driving, suspension, contact, door, signals, refuelling, appearance, migration and save tests passed.",
);
const blocked = new Evening(world);
const ride = blocked.rides[2];
const doorwayPoint = (sign) => ({
  x: ride.x + sign * 1.69 * Math.cos(ride.a),
  z: ride.z + sign * 1.69 * Math.sin(ride.a),
});
Object.assign(blocked.walk, doorwayPoint(-1));
blocked.action("ride");
assert.equal(blocked.transition, null);
assert.match(blocked.toast, /right front door/);
Object.assign(blocked.walk, doorwayPoint(1));
blocked.action("ride");
run(blocked, 120, {});
assert.equal(blocked.current, 2);
world.peds.push(doorwayPoint(1));
blocked.action("ride");
assert.equal(blocked.transition, null);
assert.match(blocked.toast, /door blocked/);
world.peds.length = 0;
blocked.money = 0;
ride.fuel = 0;
ride.damage = 20;
assert.ok(blocked.service.reserve);
blocked.action("service");
assert.equal(ride.fuel, 1);
assert.equal(ride.damage, 20);
assert.equal(blocked.money, 0);
blocked.action("service");
assert.equal(ride.fuel, 1);
console.log("Wrong-side entry, blocked exit and emergency fuel passed");
