import {
  angle,
  bearing,
  clamp,
  damp,
  distance,
  footClear,
  roadClear,
  lightAt,
  signal,
  stopLine,
} from "./world.mjs";
export const STEP = 1 / 60;
export class Clock {
  remainder = 0;
  advance(seconds, step) {
    // Cap only time debt after a long stall. Never change the integrator step.
    this.remainder += clamp(seconds, 0, 0.25);
    while (this.remainder + 1e-10 >= STEP) {
      step(STEP);
      this.remainder -= STEP;
    }
    return Math.max(0, this.remainder / STEP);
  }
}
export const models = {
  bike: {
    name: "Motorcycle",
    wheelbase: 1.34,
    max: 24,
    thrust: 6.5,
    brake: 9.3,
    lock: 0.55,
    r: 0.36,
    axle: 0.58,
    grip: 9.2,
  },
  auto: {
    name: "Auto-rickshaw",
    wheelbase: 1.96,
    max: 15.5,
    thrust: 4.4,
    brake: 6.6,
    lock: 0.67,
    r: 0.74,
    axle: 0.76,
    grip: 6.5,
  },
  car: {
    name: "Hatchback",
    wheelbase: 2.46,
    max: 27,
    thrust: 5.6,
    brake: 8.4,
    lock: 0.59,
    r: 0.87,
    axle: 1.14,
    grip: 8.2,
  },
};
export const ride = (kind, { x, z, a }) => ({
  kind,
  x,
  z,
  a,
  v: 0,
  steer: 0,
  slip: 0,
  roll: 0,
  pitch: 0,
  throttle: 0,
  braking: false,
  gear: 1,
  damage: 0,
  lights: false,
});
const approach = (a, b, d) => a + clamp(b - a, -d, d);
export function hits(p, x, z, r) {
  const { axle, r: radius } = models[
    p.kind === "scooter" ? "bike" : p.kind
  ] ?? { axle: 0, r: 0.31 };
  const dx = x - p.x,
    dz = z - p.z;
  const u = Math.abs(dx * Math.sin(p.a) - dz * Math.cos(p.a));
  return (
    (dx * Math.cos(p.a) + dz * Math.sin(p.a)) ** 2 +
      Math.max(0, u - axle) ** 2 <
    (radius + r) ** 2
  );
}
export function clearStep(g, x, z, ignore) {
  return (
    footClear(g.world, x, z) &&
    !g.rides.some((v) => v !== ignore && hits(v, x, z, 0.27)) &&
    !g.world.traffic.some((v) => hits(v, x, z, 0.27))
  );
}
export function walk(g, input, dt) {
  const p = g.walk,
    yaw = g.yaw;
  if (g.stamina <= 0) g.windDown = true;
  if (g.stamina > 15) g.windDown = false;
  const run = input.sprint && !g.windDown;
  const speed = run ? 5.85 : 2.16;
  const k = speed / Math.max(1, Math.hypot(input.turn, input.move));
  const vx = k * (Math.sin(yaw) * input.move + Math.cos(yaw) * input.turn);
  const vz = k * (-Math.cos(yaw) * input.move + Math.sin(yaw) * input.turn);
  p.vx = damp(p.vx, vx, p.y ? 3 : 15, dt);
  p.vz = damp(p.vz, vz, p.y ? 3 : 15, dt);
  const x = p.x + p.vx * dt,
    z = p.z + p.vz * dt;
  const ok = (x, z) =>
    clearStep(g, x, z) &&
    !g.world.peds.some(
      (q) =>
        distance(q, { x, z }) < 0.46 && distance(q, p) > distance(q, { x, z }),
    );
  if (ok(x, p.z)) p.x = x;
  else p.vx = 0;
  if (ok(p.x, z)) p.z = z;
  else p.vz = 0;
  p.v = Math.hypot(p.vx, p.vz);
  if (p.v > 0.12)
    p.a += angle(Math.atan2(p.vx, -p.vz) - p.a) * (1 - Math.exp(-16 * dt));
  if (g.jumpBuffer > 0 && !p.y) {
    p.vy = 4.9;
    g.jumpBuffer = 0;
  }
  g.jumpBuffer -= dt;
  p.vy -= 13 * dt;
  p.y = Math.max(0, p.y + p.vy * dt);
  if (!p.y) p.vy = 0;
  g.stamina = clamp(g.stamina + (run && p.v > 3 ? -2.8 : 6) * dt, 0, 100);
}

export function drive(g, input, dt) {
  const p = g.player,
    m = models[p.kind],
    speed = Math.abs(p.v),
    wet = g.weather === "rain";
  const grip = m.grip * (wet ? 0.68 : 1) * (input.handbrake ? 0.5 : 1);
  const old = p.v;
  const reversing = input.move < 0;
  const opposing = input.move * p.v < -0.03;
  p.braking = !!(input.handbrake || opposing || input.brake);
  p.throttle = approach(p.throttle, p.braking ? 0 : input.move, dt * 4.7);
  if (p.braking) {
    const decel =
      m.brake *
      (wet ? 0.76 : 1) *
      (input.handbrake ? 1.2 : input.brake || Math.abs(input.move));
    p.v = approach(p.v, 0, decel * dt);
  } else {
    const torque =
      m.thrust *
      (1 - 0.62 * (speed / m.max) ** 2) *
      (reversing ? 0.56 : 1) *
      (1 - p.damage * 0.003);
    p.v = clamp(p.v + p.throttle * torque * dt, -4.6, m.max);
    p.v = approach(p.v, 0, (0.38 + 0.006 * p.v * p.v) * dt);
  }
  const lock = m.lock / (1 + 0.014 * speed * speed);
  p.steer = approach(
    p.steer,
    lock * input.turn,
    dt * (p.kind === "bike" ? 3.3 : 2.3),
  );
  const requested = (p.v * Math.tan(p.steer)) / m.wheelbase;
  const maxYaw = grip / Math.max(0.2, speed);
  const yaw = clamp(requested, -maxYaw, maxYaw);
  const sideForce = clamp((requested - yaw) * p.v, -12, 12);
  p.slip = damp(
    p.slip,
    -sideForce * (input.handbrake ? 0.55 : 0.18),
    wet ? 4 : 7,
    dt,
  );
  p.roll = damp(
    p.roll,
    (p.kind === "bike" ? 1 : -0.12) * Math.atan((yaw * p.v) / 10),
    7,
    dt,
  );
  p.pitch = damp(
    p.pitch,
    clamp(((p.v - old) / dt) * 0.007, -0.07, 0.05),
    8,
    dt,
  );
  p.gear = p.v < -0.15 ? -1 : Math.min(5, 1 + Math.floor(speed / 5.4));
  const a = p.a + yaw * dt,
    x = p.x + (Math.sin(a) * p.v + Math.cos(a) * p.slip) * dt,
    z = p.z + (-Math.cos(a) * p.v + Math.sin(a) * p.slip) * dt;
  const solids = [
    ...g.rides.filter((q) => q !== p),
    ...g.world.traffic,
    ...g.world.peds,
  ].filter((q) => Math.abs(q.x - x) < 5 && Math.abs(q.z - z) < 5);
  for (const offset of [0, m.axle, -m.axle]) {
    const cx = x + offset * Math.sin(a),
      cz = z - offset * Math.cos(a);
    if (
      !roadClear(g.world, cx, cz, m.r) ||
      solids.some(
        (q) => hits(q, cx, cz, m.r) && distance(q, { x, z }) < distance(q, p),
      )
    ) {
      if (speed > 4) {
        p.damage = Math.min(100, p.damage + Math.round(speed * 0.66));
        g.say("Impact • Brake or reverse to clear");
      }
      p.v = speed > 2 ? -0.12 * old : 0;
      p.slip = 0;
      p.throttle = 0;
      return;
    }
  }
  if (
    Math.abs(x - signal.x) < 4 &&
    p.z > stopLine &&
    z <= stopLine &&
    lightAt(g.time) === "red"
  ) {
    const fine = Math.min(g.money, 10);
    g.money -= fine;
    g.say("Red light    −₹" + fine);
    g.dirty = true;
  }
  Object.assign(p, { x, z, a: angle(a) });
}

// Pure pursuit supplies the same steering, throttle and brake inputs as a driver.
export function assist(g) {
  const p = g.player,
    path = g.path,
    m = models[p.kind],
    { s, d } = path.nearest(p);
  const ahead = clamp(2.4 + p.v * 0.43, 2.4, 8);
  const goal = path.at(s + ahead);
  const error = angle(bearing(p, goal) - p.a);
  const steer = Math.atan(
    (2 * m.wheelbase * Math.sin(error)) / Math.max(1, distance(p, goal)),
  );
  let target = Math.min(
    13,
    m.max * 0.78,
    Math.sqrt(Math.max(0, (path.length - s - 1) * 6)),
  );
  // Ease down to walking speed through the forecourt and night market.
  if (path.length - s < 46) target = Math.min(target, 3.25);
  let curve = false;
  for (const offset of [3, 7, 12, 18, 25, 34]) {
    const from = path.at(s + offset - 3),
      to = path.at(s + offset + 3);
    if (distance(from, to) < 0.2) continue;
    const bend = Math.abs(angle(bearing(from, to) - p.a));
    if (offset <= 18 && bend > 0.26) curve = true;
    if (bend > 0.18)
      target = Math.min(
        target,
        Math.sqrt(
          Math.max(0, offset - 5) * 6 + Math.max(2, 4.2 / (bend + 0.3)) ** 2,
        ),
      );
  }
  if (
    Math.abs(p.x - signal.x) < 7 &&
    p.z > stopLine &&
    lightAt(g.time) !== "green"
  )
    target = Math.min(target, Math.sqrt(Math.max(0, p.z - stopLine - 2.4) * 6));
  // On bends, leave room for a neighbouring lane's swept rear axle.
  // Its driver starts turning before our heading changes.
  for (const other of [...g.world.traffic, ...g.world.peds]) {
    const dx = other.x - p.x,
      dz = other.z - p.z;
    const along = dx * Math.sin(p.a) - dz * Math.cos(p.a);
    if (along <= 0 || along > 22) continue;
    const extra =
      other.kind && (curve || Math.abs(Math.sin(other.a - p.a)) > 0.36)
        ? 1.08
        : 0;
    if (
      Math.abs(dx * Math.cos(p.a) + dz * Math.sin(p.a)) <
      m.r + (other.kind ? 0.94 : 0.4) + extra
    )
      target = Math.min(target, Math.sqrt(Math.max(0, along - 3.9) * 6));
  }
  if (d > 7 || (Math.abs(error) > 1.9 && target > 1)) {
    g.guided = false;
    g.say("Face the gold route to engage assistance");
    return { turn: 0, move: 0, brake: 1 };
  }
  const turn = clamp((steer * (1 + 0.014 * p.v * p.v)) / m.lock, -1, 1);
  return {
    turn,
    move: clamp((target - p.v) * 1.4, 0, 1),
    brake: target < p.v - 0.12 || target < 0.15 ? 1 : 0,
  };
}
