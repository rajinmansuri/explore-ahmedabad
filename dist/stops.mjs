import { closestOnRoad, drivable } from "./sim.mjs";
export const stall = { x: -168, z: 26 };
export function stop(map, z) {
  const r = closestOnRoad(
    map,
    -270,
    z,
    (q) =>
      drivable(q) &&
      q.name.includes("Riverfront") &&
      q.path.every((p) => p[0] < 0) &&
      q.path.at(-1)[1] < q.path[0][1],
  );
  const dx = Math.cos(r.a),
    dz = Math.sin(r.a);
  return {
    ...r,
    x: r.x - 1.34 * dx,
    z: r.z - 1.34 * dz,
    curb: { x: r.x - 4.65 * dx, z: r.z - 4.65 * dz },
  };
}
export const atStop = (s, t) =>
  t && Math.hypot(t.x - s.x, t.z - s.z) < (t.walk ? 5.5 : 4.2);
export const stopped = (s) => Math.abs(s.v) < 0.65;
