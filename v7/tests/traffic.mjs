import assert from "node:assert/strict";
import { makeWorld, distance, fort } from "../../v6/src/world.mjs";
import { Evening } from "../src/game.mjs";
import map from "../../dist/map.json" with { type: "json" };
// Leave traffic in motion across trials. Each run meets the queue at a different point.
const world = makeWorld(map);
for (let trial = 0; trial < 6; trial++) {
  const g = new Evening(world);
  g.current = 1;
  g.time = trial * 3.7;
  g.action("guide");
  for (let j = 0; j < 60 * 360 && g.guided; j++) g.step();
  assert.ok(distance(g.player, fort) < 2, "Missed parking bay on run " + trial);
  assert.equal(g.player.damage, 0);
  assert.equal(g.money, 80, "Signal penalty on run " + trial);
}
console.log(
  "Six assisted motorcycle drives completed with varying traffic and signal timing.",
);
