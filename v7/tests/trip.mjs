import assert from "node:assert/strict";
import {
  bearing,
  distance,
  fort,
  gate,
  square,
  stopLine,
  lightAt,
  signal,
} from "../../v6/src/world.mjs";
import { Evening } from "../src/game.mjs";

export function play(g, frame = () => {}) {
  frame("Riverfront", g);
  function wait(t) {
    for (let i = 0; i < 60 * t; i++) g.step();
  }
  function go(x, z, range = 0.35) {
    const target = { x, z };
    let stalled = 0;
    for (let i = 0; i < 60 * 130; i++) {
      const p = g.player,
        d = distance(p, target);
      if (d < range) {
        wait(0.28);
        return;
      }
      g.yaw = bearing(p, target);
      g.step({ move: 1, sprint: d > 3 });
      if (p.v < 0.12) stalled++;
      else stalled = 0;
      if (stalled > 120) break;
    }
    assert.fail(
      "Stuck going to " +
        JSON.stringify(target) +
        " from " +
        JSON.stringify(g.player),
    );
  }
  function talk(n) {
    g.action("use");
    assert.equal(g.dialog?.i, n);
    frame(["Jitu", "Reva", "Iqbal", "Nisha"][n], g);
    g.answer(true);
    wait(1);
    if (n === 0 || n === 3) frame(n === 0 ? "Chai" : "Bhaji", g);
    wait(1.3);
  }
  function mount(id) {
    g.action("ride");
    assert.ok(g.transition);
    wait(0.5);
    if (id === 1) frame("Mount", g);
    wait(0.5);
    assert.equal(g.current, id);
  }
  function driveTo(target) {
    g.action("guide");
    let stopped = false,
      bridge = false;
    for (let i = 0; i < 60 * 360 && g.guided; i++) {
      g.step();
      const p = g.player;
      if (
        !stopped &&
        distance(p, signal) < 18 &&
        p.z > stopLine &&
        p.v < 0.3 &&
        lightAt(g.time) === "red"
      ) {
        stopped = true;
        frame("Signal", g);
      }
      if (target === fort && p.x > -146 && p.x < -145.76) frame("Ellis", g);
      if (target === square && p.x > 1319 && p.x < 1319.23) frame("Manek", g);
      if (Math.abs(p.x) < 0.25 && Math.abs(p.z + 676) < 4) bridge = true;
    }
    console.log(
      "Arrival",
      g.time.toFixed(1),
      g.location,
      g.player.x,
      g.player.z,
      g.player.damage,
      g.toast,
      { stopped, bridge },
    );
    assert.ok(distance(g.player, target) < 2);
    assert.equal(g.player.damage, 0);
    if (target === fort) {
      assert.ok(bridge);
      assert.ok(stopped);
    }
  }
  go(-168, 28);
  talk(0);
  assert.equal(g.money, 65);
  go(-263.9, 28.8);
  mount(1);
  wait((22 + 10 - (g.time % 22)) % 22);
  driveTo(fort);
  mount(-1);
  go(640, -853);
  g.yaw = -1.31;
  g.pitch = -0.34;
  g.view = 2;
  frame("Bhadra", g);
  g.pitch = 0;
  g.view = 0;
  go(659, -866);
  talk(1);
  assert.equal(g.delivery, 1);
  const mid = g.save();
  assert.ok(g.restore(mid));
  go(677, -865);
  go(885, -882);
  g.pitch = -0.105;
  frame("Teen", g);
  g.pitch = 0;
  go(892, -882.5);
  go(899, -888);
  talk(2);
  assert.equal(g.money, 210);
  assert.equal(g.delivery, 2);
  assert.equal(g.night, true);
  talk(2);
  assert.equal(g.money, 210);
  go(gate.x, gate.z);
  go(933.1, -885.5);
  mount(0);
  driveTo(square);
  mount(-1);
  go(square.x, square.z - 4);
  frame("Supper", g);
  talk(3);
  assert.equal(g.money, 175);
  const data = g.save();
  const loaded = new Evening(g.world);
  assert.ok(loaded.restore(data));
  assert.equal(loaded.save(), data);
  assert.ok(loaded.arrived);
  console.log("Continuous trip passed. Final wallet ₹" + g.money);
}
