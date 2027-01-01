import assert from "node:assert/strict";
import source from "../../dist/map.json" with { type: "json" };
import { Clock, models } from "../../v6/src/motion.mjs";
import { makeWorld, startBike } from "../../v6/src/world.mjs";
import { Evening as Old, SAVE as V6 } from "../../v6/src/game.mjs";
import { Evening, SAVE } from "../src/game.mjs";
import { V, joints, reach } from "../src/rig.mjs";
import { players, outfits } from "../src/wardrobe.mjs";
import { body, human } from "../src/human.mjs";
import { stride } from "../src/curves.mjs";
import { animate, stepTarget } from "../src/animation.mjs";
import { playerPose } from "../src/cast.mjs";
import { accessories } from "../src/props.mjs";

const series = (n) => Array.from({ length: n }, (_, i) => i);
const near = (x, y, e = 0.0001) =>
  assert.ok(Math.abs(x - y) < e, x + " vs " + y);
let variants = 0;
function check(g) {
  const { skinWeight: w, skinIndex: j, position: p } = g.attributes;
  assert.ok(w.count === j.count && j.count === p.count);
  for (const attr of Object.values(g.attributes))
    assert.ok(attr.array.every(Number.isFinite));
  assert.ok(g.index.array.every((i) => i < p.count));
  assert.ok(j.array.every((i) => i < joints.length));
  assert.ok(w.array.every((i) => i >= 0 && i <= 1));
  let mixed = 0;
  for (let i = 0; i < w.count; i++) {
    near(w.getX(i) + w.getY(i) + w.getZ(i) + w.getW(i), 1);
    if (w.getY(i) > 0 && w.getY(i) < 1) mixed++;
  }
  assert.ok(mixed > 50);
  variants++;
}
for (const i of players.keys())
  for (const j of outfits.keys()) check(body(i, j));
for (const i of series(8))
  for (const full of [true, false]) check(body(3 + i, 0, full));
assert.equal(body(1, 1), body(1, 1));
assert.ok(body(4, 0, false).index.count < body(4).index.count / 2);
console.log(
  variants + " valid meshes, " + joints.length + " joints per skeleton",
);
const a = human(0),
  b = a.bones;
const equip = accessories(a);
const at = (name) => b[name].getWorldPosition(V());
const render = (state) => {
  animate(a, state);
  equip(state);
  for (const bone of a.mesh.skeleton.bones)
    assert.ok(bone.matrixWorld.elements.every(Number.isFinite));
};
const visible = (name) => a.mesh.getObjectByName(name).visible;
let maxError = 0,
  lipError = 0;
for (const i of series(101)) {
  const steer = models.bike.lock * (i / 50 - 1),
    time = i * 0.17;
  render({ time, ride: 1, vehicle: 1, steer });
  for (const s of [-1, 1]) {
    const grip = V(s * 0.285, 1.05, 0.302).applyAxisAngle(V(0, 1), -steer);
    grip.z -= 0.67;
    const actual = at(s < 0 ? "gripL" : "gripR");
    maxError = Math.max(maxError, actual.distanceTo(grip));
  }
  render({ time, sip: 1 });
  const lip = b.head.localToWorld(V(0, 0.014, -0.089));
  const rim = a.mesh.getObjectByName("chai").localToWorld(V(0, 0.052, 0.04));
  lipError = Math.max(lipError, lip.distanceTo(rim));
}
for (const frame of series(61)) {
  const fraction = frame / 60;
  render({ time: fraction, sip: fraction });
  assert.ok(at("elbowR").x > 0.13 && at("elbowR").y < at("armR").y);
  if (fraction > 0.3 && fraction < 0.95) assert.ok(at("gripR").z < -0.16);
}
console.log(
  "Maximum bike palm error",
  maxError,
  "m, lip to rim",
  lipError,
  "m",
);
assert.ok(maxError < 0.008);
assert.ok(lipError < 0.003);
render({ ride: 1, vehicle: 0 });
near(at("gripR").distanceTo(V(0.25, 1.19, -0.726)), 0);
render({ phone: 1 });
assert.ok(visible("phone") && !visible("chai"));
render({ carry: 1 });
assert.ok(visible("kite-paper") && !visible("phone"));
for (const speed of [1.2, 2.16, 4.1, 5.85]) {
  const a = stepTarget(0.04, speed),
    b = stepTarget(0.09, speed);
  near(b.z - a.z, 0.05 * stride(speed));
  near(a.y, 0);
  near(b.y, 0);
  for (const phase of series(50))
    render({ speed, phase: phase / 50, time: 0.2 * phase });
}
render({ ground: (x) => x * 0.05 });
near(at("footR").y, 0.082 + 0.127 * 0.05);
near(at("footL").y, 0.082 - 0.127 * 0.05);
render({ air: 1 });
assert.ok(at("footR").y > 0.18);
render({ sit: 1 });
near(at("hips").y, 0.696);
render({ time: 2.87, talk: 1 });
assert.ok(b.eyes.scale.y < 0.1 && b.jaw.rotation.x < 0);
// The solver must return a finite rotation even for unreachable or collinear targets.
for (const v of [b.armL.position.clone(), V(0, -25), V(0, 100)]) {
  reach(b.armL, b.elbowL, b.handL, v, V(), b.handR.quaternion.clone());
  for (const joint of [b.armL, b.elbowL, b.handL])
    assert.ok(joint.quaternion.toArray().every(Number.isFinite));
}
const world = makeWorld(source),
  g = new Evening(world);
assert.notEqual(SAVE, V6);
const old = new Old(world);
old.money = 98;
assert.ok(g.restore(old.save()));
assert.equal(g.money, 98);
assert.equal(g.character, 0);
g.character = 1;
g.outfit = 2;
const saved = g.save();
assert.ok(g.restore(saved));
assert.equal(g.save(), saved);
for (const bad of [
  { outfit: -1 },
  { character: 3 },
  { outfit: "1" },
  { character: 1.1 },
  { version: 4 },
  { walk: { x: null } },
]) {
  assert.equal(
    g.restore(JSON.stringify({ ...JSON.parse(saved), ...bad })),
    false,
  );
  assert.equal(g.save(), saved);
}
for (const x of [-170.55, -165.55]) {
  Object.assign(g.walk, { x, z: 27.92 });
  g.action("use");
  for (let i = 0; i < 60; i++) g.step();
  assert.equal(g.seated, 1);
  near(playerPose(g, g.sample(1), 1).z, 27.19);
  g.action("use");
  for (let i = 0; i < 60; i++) g.step();
  assert.equal(g.seat, null);
  near(g.walk.z, 27.92);
}
Object.assign(g.walk, { x: startBike.x + 1.45, z: startBike.z, a: 0 });
for (const direction of ["mount", "exit"]) {
  g.action("ride");
  assert.equal(g.transition.kind, direction);
  let prev;
  for (let i = 0; i < 60; i++) {
    g.step();
    const state = playerPose(g, g.sample(1), 1);
    render(state);
    const pos = V(state.x, state.y, state.z);
    if (prev) assert.ok(prev.distanceTo(pos) < 0.11);
    prev = pos;
  }
}
function trace(fps) {
  const game = new Evening({ ...world, peds: [], traffic: [] }),
    clock = new Clock();
  for (let f = 0; f < fps * 2; f++)
    clock.advance(1 / fps, (dt) => game.step({ move: -1, sprint: true }, dt));
  return game.gait;
}
assert.deepEqual(trace(30), trace(60));
assert.deepEqual(trace(144), trace(60));
console.log(
  "Animation, IK, chair, transfer, clock, V6 import and V7 persistence passed",
);

const collision = new Evening({ ...world, peds: [], traffic: [] });
collision.current = 1;
collision.player.v = 9;
collision.player.a = -Math.PI / 2;
let flinch = 0;
for (let i = 0; i < 30; i++) {
  collision.step();
  flinch = Math.max(flinch, collision.gait.impact);
}
assert.equal(flinch, 1);
render({ impact: 1, ride: 1, vehicle: 1 });
assert.ok(b.eyes.scale.y < 0.08);
for (let i = 0; i < 60; i++) collision.step();
assert.ok(collision.gait.impact < 0.002);
console.log("Collision recoil and recovery passed");
