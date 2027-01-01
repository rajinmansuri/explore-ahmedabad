import fs from "node:fs";
import assert from "node:assert/strict";
import { prepareDistrict } from "./dist/plots.mjs";
import {
  stepVehicle,
  trafficStep,
  makeTraffic,
  yieldTraffic,
} from "./dist/sim.mjs";
import { stop } from "./dist/stops.mjs";
import {
  laneAssist,
  beginTransfer,
  advanceTransfer,
  sampleTransfer,
} from "./dist/journey.mjs";
const map = JSON.parse(fs.readFileSync("dist/map.json"));
prepareDistrict(map);
for (const [mode, points] of [
  ["auto", [110, -145]],
  ["courier", [55, -235]],
]) {
  const car = { ...stop(map, 125), v: 0 },
    traffic = makeTraffic(map);
  traffic.forEach((t) => trafficStep(t, 0));
  for (let stage = 0; stage < points.length; stage++) {
    const t = stop(map, points[stage]);
    let f = 0;
    for (; f < 2100; f++) {
      yieldTraffic(traffic, car, 0.025);
      const guide = laneAssist(car, t);
      assert(guide, "left route");
      if (guide.done) {
        car.v = 0;
        break;
      }
      stepVehicle(car, { guide }, 0.025, map, traffic);
    }
    assert(f < 2100, "route stuck");
    assert(!beginTransfer(mode, stage, { ...car, v: 3 }, t));
    const action = beginTransfer(mode, stage, car, t);
    assert(action);
    let prev = sampleTransfer(action, car),
      completions = 0;
    for (let i = 0; i < 300; i++) {
      if (advanceTransfer(action, 0.025)) completions++;
      let sample = sampleTransfer(action, car);
      for (const prop of ["actor", "parcel"])
        assert(
          Math.hypot(
            sample[prop].x - prev[prop].x,
            sample[prop].z - prev[prop].z,
          ) < 0.14,
        );
      prev = sample;
    }
    assert.equal(completions, 1);
    console.log(
      mode,
      stage,
      "stop reached in",
      f / 40,
      "s, transfer",
      action.duration.toFixed(2),
      "s",
    );
  }
}
