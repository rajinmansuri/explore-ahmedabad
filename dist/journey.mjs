// Short, uninterruptible transfers in local rickshaw coordinates.
// +X is the right side of the vehicle, +Z points towards its rear bench.
import { stopped, atStop } from "./stops.mjs";
const limit = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(v, hi));
const smooth = (t) => t * t * (3 - 2 * t);
export function localPoint(car, x, z) {
  const c = Math.cos(car.a),
    s = Math.sin(car.a);
  return { x: car.x + x * c - z * s, z: car.z + x * s + z * c };
}
const lerp = (a, b, t) => a + (b - a) * t;
export function beginTransfer(mode, stage, car, t) {
  if (
    !["auto", "courier"].includes(mode) ||
    !t?.curb ||
    !atStop(car, t) ||
    !stopped(car)
  )
    return null;
  const dx = t.curb.x - car.x,
    dz = t.curb.z - car.z;
  const cx = dx * Math.cos(car.a) + dz * Math.sin(car.a);
  const cz = dz * Math.cos(car.a) - dx * Math.sin(car.a);
  const side = cx > 0 ? 1 : -1,
    door = 1.09 * side;
  const walk = Math.hypot(cx - door, cz - 0.44) / 1.65;
  const duration =
    Math.max(0.6, walk) * (mode === "courier" && stage ? 2 : 1) +
    (mode === "auto" ? 1.29 : 0.98);
  return {
    mode,
    drop: stage === 1,
    elapsed: 0,
    duration,
    door,
    cx,
    cz,
    side,
    approach: Math.max(0.6, walk),
  };
}
export function sampleTransfer(event, car) {
  const { mode, drop, duration, elapsed, door, cx, cz, side, approach } = event;
  const approachEmpty = mode === "courier" && drop && elapsed < approach;
  const t = approachEmpty ? elapsed : drop ? duration - elapsed : elapsed;
  const p = limit(t / approach),
    w = limit((t - approach) / (mode === "auto" ? 1.29 : 0.98));
  const passenger = mode === "auto";
  const slide = passenger ? smooth(w) : 0;
  const x = lerp(lerp(cx, door, p), -0.17, slide);
  const z = lerp(lerp(cz, 0.44, p), 0.57, slide);
  const turn = Math.atan2(door - cx, cz - 0.44);
  const facing = drop && !approachEmpty ? turn + Math.PI : turn;
  const doorway = (-side * Math.PI) / 2;
  const angle =
    facing +
    Math.atan2(Math.sin(doorway - facing), Math.cos(doorway - facing)) *
      smooth(limit((p - 0.64) / 0.36));
  const seated = passenger ? smooth(limit((w - 0.13) / 0.82)) : 0;
  const yaw =
    car.a + Math.atan2(Math.sin(angle), Math.cos(angle)) * (1 - seated);
  const speed = p < 1 ? Math.hypot(cx - door, cz - 0.44) / approach : 0;
  const actor = {
    ...localPoint(car, x, z),
    yaw,
    speed,
    seat: passenger ? seated : 0,
    y: 0.055 + 0.042 * slide,
  };
  const boxPoint = localPoint(car, 0.23, 0.59),
    handoff = approachEmpty ? 1 : smooth(w);
  const parcel = {
    x: lerp(actor.x + Math.sin(yaw) * 0.355, boxPoint.x, handoff),
    z: lerp(actor.z - Math.cos(yaw) * 0.355, boxPoint.z, handoff),
    y: 0.929 + 0.096 * handoff + 0.09 * Math.sin(w * Math.PI),
    yaw: lerp(yaw, car.a, handoff),
  };
  return { actor, parcel };
}
export function advanceTransfer(event, dt) {
  if (event.elapsed >= event.duration) return false;
  event.elapsed = Math.min(event.duration, event.elapsed + dt);
  return event.elapsed >= event.duration;
}
// A lane guide only for the two missions on the northbound Riverfront road.
// It steers the same simulation as manual controls. It never teleports the car.
export function laneAssist(car, target) {
  if (!target?.curb || !target.road) return null;
  const path = target.road.path;
  const ahead = car.z - target.z;
  if (ahead < -1 || car.z > path[0][1] || Math.cos(car.a) < 0.6) return null;
  function point(z) {
    for (let i = 1; i < path.length; i++) {
      const [x0, z0] = path[i - 1],
        [x1, z1] = path[i];
      if (z <= z0 && z >= z1)
        return x0 + ((x1 - x0) * (z - z0)) / (z1 - z0) - 1.34;
    }
    return target.x;
  }
  if (Math.abs(car.x - point(car.z)) > 3.28) return null;
  const dist = Math.hypot(car.x - target.x, ahead);
  const look = Math.max(3, Math.min(10, car.v * 0.8 + 3));
  const aim = Math.atan2(point(car.z - look) - car.x, look);
  const diff = Math.atan2(Math.sin(aim - car.a), Math.cos(aim - car.a));
  const speed = Math.min(
    11,
    Math.sqrt(Math.max(0, 2 * 6 * (ahead - 0.53))),
    Math.max(0, ahead) * 2,
  );
  return {
    steering: limit(diff * 2.9, -0.68, 0.68),
    speed,
    done: dist < 1.38 && car.v < 1.95,
  };
}
