import { sampleTransfer, localPoint } from "./journey.mjs";
import { person, pose } from "./people.mjs";

function place(o, p) {
  o.position.set(p.x, p.y, p.z);
  o.rotation.y = -p.yaw;
}
export function createActors(r) {
  r.sender = person(r.scene, 6, "sender");
  r.recipient = person(r.scene, 1, "recipient");
  r.former = person(r.scene, 4, "passenger");
  r.bystanders = [];
  // People frequent the shopfronts, the fruit cart and the plaza on the west bank.
  for (const [x, z, a, id, activity] of [
    [-275.15, 102.05, 2.12, 9, "serve"],
    [-273.41, 103.05, -1.13, 11, ""],
    [-277.75, 108.1, 1.39, 10, ""],
    [-280.6, 121.7, -1.51, 14, ""],
    [-164.3, 27.2, -1.15, 16, ""],
    [-163.3, 27.6, -1.36, 15, "carry"],
    [-158.8, 4.65, 1.03, 19, ""],
    [-159.43, 4.04, 1.29, 18, ""],
    [-158.4, -3.1, 0.8, 7, ""],
    [161.3, 1.6, -1.52, 12, ""],
  ]) {
    const model = person(r.scene, id);
    model.position.set(x, 0.053, z);
    model.rotation.y = -a;
    r.bystanders.push({ model, activity });
  }
}
export function updateActors(r, state, car, target, dt, time) {
  const fare = state.mode === "auto",
    courier = state.mode === "courier",
    loaded = !!state.stage;
  const transfer = state.transfer,
    after = state.after;
  r.rider.visible = fare;
  r.sender.visible = courier && !loaded;
  r.recipient.visible = courier && (loaded || !!after);
  r.former.visible = fare && !!after;
  r.parcel.visible = courier;
  if (after) {
    const person = fare ? r.former : r.recipient;
    const { x, z, yaw } = after.end.actor;
    const steps = Math.min(after.t, 4) * 1.05;
    const hx = Math.sin(yaw) * steps,
      hz = -Math.cos(yaw) * steps;
    place(person, { x: x + hx, z: z + hz, y: 0.05, yaw });
    pose(person, time, after.t < 4 ? 1.05 : 0, dt, fare ? "" : "carry");
    if (courier)
      place(r.parcel, {
        ...after.end.parcel,
        x: after.end.parcel.x + hx,
        z: after.end.parcel.z + hz,
      });
  }
  if ((fare || courier) && target?.curb) {
    const actor = fare ? r.rider : loaded ? r.recipient : r.sender;
    if (transfer) {
      const sample = sampleTransfer(transfer, car);
      place(actor, sample.actor);
      pose(
        actor,
        time,
        sample.actor.speed,
        dt,
        fare ? "" : "carry",
        sample.actor.seat,
      );
      if (courier) place(r.parcel, sample.parcel);
    } else {
      const face = target.a + Math.PI / 2;
      if (fare && loaded) {
        place(actor, { ...localPoint(car, -0.17, 0.57), y: 0.097, yaw: car.a });
        pose(actor, time, 0, dt, "sit");
      } else {
        place(actor, { ...target.curb, y: 0.053, yaw: face });
        pose(actor, time, 0, dt, fare || loaded ? "hail" : "carry");
      }
      if (courier && !after) {
        if (loaded)
          place(r.parcel, {
            ...localPoint(car, 0.23, 0.59),
            y: 1.025,
            yaw: car.a,
          });
        else
          place(r.parcel, {
            x: target.curb.x + 0.355 * Math.sin(face),
            z: target.curb.z - 0.355 * Math.cos(face),
            y: 0.929,
            yaw: face,
          });
      }
    }
  }
  for (const o of [r.rider, r.sender, r.recipient, r.former, r.parcel]) {
    if (o.visible)
      o.visible =
        Math.hypot(o.position.x - state.x, o.position.z - state.z) < 125;
  }
  for (const { model, activity } of r.bystanders) {
    model.visible =
      Math.hypot(model.position.x - state.x, model.position.z - state.z) < 55;
    if (model.visible) pose(model, time, 0, dt, activity);
  }
}
// Pedestrian loops use a turning point and a short pause, rather than wrapping
// instantly back to the beginning of the walk.
export function cityWalkers(map) {
  const routes = [
    [
      [-279.1, 156],
      [-274.35, 117],
      [-272.95, 103],
      [-270.4, 56],
    ],
    [
      [-270.7, 56],
      [-273.55, 104],
      [-275, 119],
      [-280.14, 159],
    ],
    [
      [-151.02, 54],
      [-150.08, 24],
      [-149.4, 0.25],
      [-148.5, -23],
    ],
    [
      [-155.1, 1],
      [-47.5, 0.13],
      [38, -0.48],
      [156, -1.4],
    ],
    [
      [-155.1, 1],
      [-47.5, 0.13],
      [38, -0.48],
      [156, -1.4],
    ],
  ];
  const walkers = [];
  routes.forEach((path, i) => {
    const lengths = path
      .slice(1)
      .map(([x, z], j) => Math.hypot(x - path[j][0], z - path[j][1]));
    const total = lengths.reduce((a, b) => a + b);
    const count = i > 2 ? 4 : 3;
    for (let k = 0; k < count; k++) {
      const speed = k === 1 && i === 2 ? 3.3 : 1.09 + ((k + i) % 4) * 0.13;
      walkers.push({
        path,
        total,
        lengths,
        t: (total * (k + 0.17 + 0.05 * i)) / count,
        direction: i % 2 ? 1 : -1,
        speed,
        pace: speed,
        side: i === 3 ? 1.18 : i === 4 ? -1.2 : 0,
        pause: 0,
      });
    }
  });
  // Independent sidewalk and market routes, with staggered steps and pauses.
  for (const [a, b, count] of [
    [[621, -861], [621, -814], 6],
    [[630, -862], [633, -812], 5],
    [[625, -857], [640, -855], 3],
    [[485, 538], [514, 524], 6],
    [[523, 519], [536, 515], 3],
    [[-487, 357], [-435, 377], 5],
    [[-134, -666], [75, -652], 5],
    [[-647, -339], [-605, -394], 5],
    [[249, 139], [251, 196], 4],
    [[-270.7, 88], [-275.1, 132], 4],
    [[-205.25, -679.73], [163, -654.15], 6],
    [[-34, 583], [38, 596], 4],
  ]) {
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (let i = 0; i < count; i++) {
      let p = {
        path: [a, b],
        total: d,
        lengths: [d],
        t: (d * (i + 0.47)) / count,
        direction: i % 2 ? 1 : -1,
        speed: 1.06 + ((i * 3) % 5) * 0.115,
        side: ((i % 3) - 1) * 0.62,
        pause: 0,
      };
      pedestrianStep(p, 0);
      walkers.push(p);
    }
  }
  return walkers;
}
export function pedestrianStep(p, dt) {
  if (p.pause > 0) {
    p.pause -= dt;
    p.pace = 0;
    return;
  }
  p.pace = p.speed;
  p.t += dt * p.pace * p.direction;
  if (p.t < 0 || p.t > p.total) {
    p.t = Math.max(0, Math.min(p.total, p.t));
    p.direction *= -1;
    p.pause = 1.2;
    p.pace = 0;
  }
  let j = 0,
    t = p.t;
  while (j < p.lengths.length - 1 && t > p.lengths[j]) t -= p.lengths[j++];
  const [x, z] = p.path[j],
    [u, v] = p.path[j + 1],
    len = p.lengths[j] || 1;
  const dx = (u - x) / len,
    dz = (v - z) / len;
  p.x = x + dx * t + dz * p.side;
  p.z = z + dz * t - dx * p.side;
  p.a = Math.atan2(dx * p.direction, -dz * p.direction);
}
