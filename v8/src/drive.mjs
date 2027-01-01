import {
  clamp,
  damp,
  distance,
  roadClear,
  lightAt,
  stopLine,
  signal,
} from "../../v6/src/world.mjs";
import { hits } from "../../v6/src/motion.mjs";
import { specs, suspension } from "./chassis.mjs";

const approach = (a, b, step) => a + clamp(b - a, -step, step);
function powertrain(p, m, input, dt) {
  const speed = Math.abs(p.v);
  const movingBack = input.move < 0;
  const braking = !!(input.brake || input.handbrake || input.move * p.v < 0);
  p.braking = braking;
  p.throttle = approach(
    p.throttle,
    braking || !p.fuel ? 0 : input.move,
    dt * 5.1,
  );
  const rpmPerRatio = (speed * 30) / (Math.PI * m.radius);
  // Converter slip at launch keeps the motor running below clutch lockup.
  const gear =
    p.v < -0.06 || (!braking && movingBack && speed < 0.06)
      ? -1
      : Math.max(1, p.gear);
  p.gear = gear;
  p.shift = Math.max(0, p.shift - dt);
  if (gear > 0 && !p.shift) {
    const rpm = rpmPerRatio * m.ratios[gear - 1];
    if (
      gear < m.ratios.length &&
      rpm > m.limit * (0.6 + 0.19 * Math.abs(p.throttle))
    )
      p.gear++;
    else if (gear > 1 && rpm < m.limit * 0.32) p.gear--;
    if (gear !== p.gear) p.shift = 0.16;
  }
  const ratio = m.ratios[Math.max(0, p.gear - 1)];
  const shaft = Math.max(
    m.idle * (1 + Math.abs(p.throttle) * 0.72),
    rpmPerRatio * ratio,
  );
  p.rpm = damp(p.rpm, p.fuel ? Math.min(m.limit, shaft) : 0, 19, dt);
  const torque = m.torque * (1 - 1.12 * (p.rpm / m.limit - 0.59) ** 2);
  const power = (torque * ratio * 0.89) / (m.radius * m.mass);
  const engine =
    p.fuel && p.rpm < m.limit * 0.985
      ? power * (p.shift ? 0.22 : 1) * (1 - p.damage * 0.004)
      : 0;
  const drag =
    m.rolling * 9.81 +
    (m.drag * speed * speed) / m.mass +
    (!p.throttle ? 0.21 : 0);
  const accel = braking ? 0 : p.throttle * engine * (movingBack ? 0.57 : 1);
  p.fuel = Math.max(
    0,
    p.fuel -
      dt *
        (0.00009 +
          (speed / 1000 / m.efficiency) * (0.74 + 0.5 * Math.abs(p.throttle)) +
          0.0004 * Math.abs(p.throttle)),
  );
  return { braking, accel, drag };
}

function collision(g, p, x, z, a, m) {
  const c = Math.cos(a),
    s = Math.sin(a);
  const nearby = [...g.rides, ...g.world.traffic, ...g.world.peds].filter(
    (q) => q !== p && Math.abs(q.x - x) < 5 && Math.abs(q.z - z) < 5,
  );
  for (const offset of [m.axle, 0, -m.axle]) {
    const cx = x + offset * s,
      cz = z - offset * c;
    if (
      !roadClear(g.world, cx, cz, m.r) ||
      nearby.some(
        (q) => hits(q, cx, cz, m.r) && distance(q, { x, z }) < distance(q, p),
      )
    )
      return true;
  }
  return false;
}

export function drive(g, input, dt) {
  const p = g.player,
    m = specs[p.kind],
    old = p.v,
    speed = Math.abs(old);
  const { braking, accel, drag } = powertrain(p, m, input, dt);
  const grip = m.grip * (g.weather === "rain" ? 0.69 : 1);
  const force =
    (input.handbrake ? 0.76 : input.brake || Math.abs(input.move)) * m.brake;
  const service = braking ? Math.min(grip, force) : 0;
  p.v = approach(
    clamp(old + clamp(accel, -grip, grip) * dt, -4.6, m.max),
    0,
    (drag + service) * dt,
  );
  const ax = (p.v - old) / dt;
  const lock = m.lock / (1 + 0.014 * speed * speed);
  p.steer = approach(
    p.steer,
    input.turn * lock,
    dt * (p.kind === "bike" ? 3.5 : 2.55),
  );
  const request = (p.v * Math.tan(p.steer)) / m.wheelbase;
  // The tyres share a traction budget between braking and turning.
  const reserve = Math.sqrt(Math.max(0.15, 1 - (ax / grip) ** 2));
  const lateral = grip * reserve * (input.handbrake ? 0.46 : 1);
  const maxYaw = lateral / Math.max(0.25, speed);
  p.yawRate = damp(
    p.yawRate,
    clamp(request, -maxYaw, maxYaw),
    speed < 1 ? 23 : m.lag,
    dt,
  );
  const excess =
    clamp(request * p.v, -18, 18) - clamp(request * p.v, -lateral, lateral);
  p.slip = damp(
    p.slip,
    -excess * (input.handbrake ? 0.46 : 0.13),
    g.weather === "rain" ? 4.3 : 8,
    dt,
  );
  p.skid = clamp(
    ((Math.abs(excess) * 0.11 + (input.handbrake ? 0.52 : 0)) * speed) / 7,
    0,
    1,
  );
  const a = p.a + p.yawRate * dt;
  const x = p.x + (Math.sin(a) * p.v + Math.cos(a) * p.slip) * dt;
  const z = p.z + (-Math.cos(a) * p.v + Math.sin(a) * p.slip) * dt;
  if (collision(g, p, x, z, a, m)) {
    if (speed > 4) {
      p.damage = Math.min(100, p.damage + Math.round(speed * 0.74));
      g.say("Impact • Brake or reverse to clear");
      g.dirty = true;
    }
    p.v = speed > 2 ? -0.11 * old : 0;
    p.yawRate = 0;
    p.slip = 0;
    p.throttle = 0;
    p.pitchV -= Math.sign(old) * Math.min(speed * 0.1, 1.2);
  } else {
    if (
      Math.abs(x - signal.x) < 4 &&
      p.z > stopLine &&
      z <= stopLine &&
      lightAt(g.time) === "red"
    ) {
      const fine = Math.min(10, g.money);
      g.money -= fine;
      g.say("Red light    −₹" + fine);
      g.dirty = true;
    }
    p.metres += Math.hypot(x - p.x, z - p.z);
    p.spin -= (p.v * dt) / m.radius;
    Object.assign(p, { x, z, a: Math.atan2(Math.sin(a), Math.cos(a)) });
  }
  p.blink = (p.blink + dt) % 0.84;
  suspension(p, clamp(ax, -12, 10), p.v * p.yawRate, dt);
}
