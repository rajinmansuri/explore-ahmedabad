// Replay a drive using only the same controls as a keyboard player.
// No teleports once each pickup has started. Dynamic agents disabled in this geometry test.
import fs from "node:fs";
import assert from "node:assert/strict";
import { prepareDistrict } from "./dist/plots.mjs";
import { stepVehicle } from "./dist/sim.mjs";
import { streets, distance } from "./dist/streets.mjs";
import { stopped, atStop } from "./dist/stops.mjs";
const m = JSON.parse(fs.readFileSync("dist/map.json"));
prepareDistrict(m);
const lib = streets(m);
for (const job of lib.jobs) {
  const s = { ...job.from, v: 0 };
  const path = lib.route(job.from, job.to).map(([x, z]) => ({ x, z }));
  let i = 0,
    stuck = 0,
    rev = 0,
    dest = job.to,
    time = 0;
  while (time < 1200) {
    const d = distance(s, dest);
    if (atStop(s, dest) && stopped(s)) break;
    while (i + 1 < path.length && distance(s, path[i]) < 2.18) i++;
    let p = i;
    if (d < 5) p = path.length - 1;
    const delta = Math.atan2(path[p].x - s.x, s.z - path[p].z) - s.a;
    const diff = Math.atan2(Math.sin(delta), Math.cos(delta));
    if (Math.abs(s.v) < 0.17) stuck++;
    else stuck = 0;
    if (stuck > 9) {
      rev = 27;
      stuck = 0;
    }
    const back = rev > 0 || (Math.abs(diff) > 1.8 && s.v < 0.2);
    let slow = 0;
    if (p + 1 < path.length) {
      const t = path[p + 1];
      const corner = Math.atan2(t.x - s.x, s.z - t.z) - s.a;
      slow = Math.abs(Math.atan2(Math.sin(corner), Math.cos(corner)));
    }
    let speed = Math.min(
      Math.min(8, 1.6 + distance(s, path[p]) * 0.61) /
        (1 + Math.abs(diff) * 3 + slow * 3),
      Math.max(0, d - 1.1) * 1.2,
    );
    if (back) speed = -2.8;
    const keys = {
      up: s.v < speed - 0.1,
      down: back && s.v > speed,
      left: back ? diff > 0.03 : diff < -0.03,
      right: back ? diff < -0.03 : diff > 0.03,
      brake: !back && s.v > speed + 0.3,
    };
    if (d < 3.9) Object.assign(keys, { up: false, down: false, brake: true });
    stepVehicle(s, keys, 0.025, m);
    rev--;
    time += 0.025;
  }
  console.log(
    job.client,
    i + "/" + path.length,
    time.toFixed(2),
    distance(s, dest).toFixed(2),
    "m",
    s.x,
    s.z,
  );
  if (!atStop(s, dest) || !stopped(s)) process.exitCode = 1;
}
