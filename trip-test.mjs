import assert from "node:assert/strict";
import { missions, tasks, places } from "./dist/story.mjs";
import {
  fresh,
  drive,
  poseAt,
  createRide,
  loadSlot,
  settle,
  purchase,
  block,
  red,
  advise,
} from "./dist/trip.mjs";
import { beginTransfer, advanceTransfer } from "./dist/journey.mjs";
for (const version of [0, 2]) {
  let s = fresh(),
    previous,
    steps = 0;
  const types = new Set();
  for (let id = 0; id < missions.length; id++) {
    const m = missions[id];
    assert.equal(s.id, id);
    assert.equal(m.start, previous ?? 21);
    for (const [leg, dst] of m.stops.entries()) {
      assert(places[dst.to] && tasks[dst.type]);
      types.add(dst.type);
      assert.equal(s.leg, leg);
      const r = createRide(m, leg);
      assert(r.len > 0);
      let last = poseAt(r, r.d, -1);
      assert(places[r.ns[0]]);
      for (let i = 0; i < 2e4 && !r.arrived; i++) {
        const e = advise(r),
          brake =
            e?.kind === "light" &&
            red(e, r) &&
            e.at - r.d < (r.speed * r.speed) / 16 + 1.8;
        if (e?.lane)
          r.lane = ["stamp", "energy"].includes(e.kind) ? e.lane : -e.lane;
        drive(r, s, { up: true, brake }, 0.025);
        const now = poseAt(r, r.d, r.offset);
        assert(
          Math.hypot(now.x - last.x, now.z - last.z) < 1.05,
          "vehicle discontinuity",
        );
        last = now;
      }
      assert(r.arrived);
      const curb = {
        x: last.x - 3 * Math.cos(last.a),
        z: last.z - 3 * Math.sin(last.a),
      };
      const tr = beginTransfer(dst.type === "p" ? "auto" : "courier", 1, last, {
        ...last,
        curb,
      });
      assert(tr);
      assert(advanceTransfer(tr, 10));
      const result = settle(s, m, leg, version === 0 ? 0 : 1);
      assert(result);
      assert.equal(settle(s, m, leg, 0), null);
      s = loadSlot(JSON.stringify(s));
      previous = dst.to;
      steps++;
    }
    if (version === 2 && !s.owned.includes(2) && s.cash >= 2800)
      assert(purchase(s, "auto2"));
  }
  assert.equal(s.choices.length, 6);
  assert.equal(s.stars.length, 36);
  console.log({
    version,
    steps,
    seconds: s.seconds,
    km: s.meters / 1000,
    choices: s.choices.join(""),
    visited: s.visited.length,
    types: [...types],
  });
}
const x = fresh();
assert(!purchase(x, "auto2"));
x.cash = 400;
assert(purchase(x, "brakes"));
assert(!purchase(x, "brakes"));
assert.equal(x.cash, 100);
assert.throws(() => loadSlot("{}"));
