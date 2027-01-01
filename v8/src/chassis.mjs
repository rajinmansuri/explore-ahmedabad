import { models } from "../../v6/src/motion.mjs";
import { clamp } from "../../v6/src/world.mjs";

// Fictional, tuned vehicles. Lengths in metres, mass includes a driver.
// ratios include the final drive. Contacts are [lateral x, longitudinal z].
const tuning = {
  bike: {
    title: "Raahi 180",
    mass: 218,
    radius: 0.316,
    idle: 1340,
    limit: 8500,
    torque: 22,
    ratios: [22, 16, 12.2, 10, 8.6],
    drag: 0.32,
    rolling: 0.018,
    lag: 13,
    tank: 12,
    efficiency: 40,
    spring: 15,
    contacts: [
      [0, -0.67],
      [0, 0.67],
    ],
    colors: ["#9e2521", "#0c5257", "#d68b23", "#343745"],
  },
  auto: {
    title: "Savaari",
    mass: 436,
    radius: 0.246,
    idle: 1150,
    limit: 5900,
    torque: 26,
    ratios: [20, 14, 10.2, 8.2],
    drag: 0.61,
    rolling: 0.022,
    lag: 10,
    tank: 9,
    efficiency: 24,
    spring: 10,
    contacts: [
      [0, -0.98],
      [-0.57, 0.98],
      [0.57, 0.98],
    ],
    colors: ["#08714d", "#12594d", "#156556", "#358238"],
  },
  car: {
    title: "Kesar LX",
    mass: 1120,
    radius: 0.307,
    idle: 840,
    limit: 6550,
    torque: 138,
    ratios: [14.2, 9.5, 6.8, 5.3, 4.1],
    drag: 0.38,
    rolling: 0.014,
    lag: 8,
    tank: 38,
    efficiency: 15,
    spring: 12,
    contacts: [
      [-0.717, -1.23],
      [0.717, -1.23],
      [-0.717, 1.23],
      [0.717, 1.23],
    ],
    colors: ["#ab4225", "#1c4968", "#dde0d9", "#44414d"],
  },
};
export const specs = Object.fromEntries(
  Object.entries(tuning).map(([kind, m]) => [
    kind,
    { ...models[kind], ...m, kind },
  ]),
);
export const fleet = ["auto", "bike", "car"];
export function resetDynamics(p) {
  Object.assign(p, {
    yawRate: 0,
    gear: 1,
    rpm: specs[p.kind].idle,
    spin: 0,
    shift: 0,
    blink: 0,
    signal: 0,
    heave: 0,
    heaveV: 0,
    pitchV: 0,
    rollV: 0,
    pitch: 0,
    roll: 0,
    braking: false,
    throttle: 0,
    steer: 0,
    slip: 0,
    skid: 0,
    travel: specs[p.kind].contacts.map(() => 0),
  });
}
export function setup(p, stored) {
  resetDynamics(p);
  p.paint = stored?.paint ?? 0;
  p.fuel = stored?.fuel ?? specs[p.kind].tank;
  p.metres = stored?.metres ?? 0;
}

// Both the renderer and the suspension sample these same authored road features.
export const bumps = [
  { x: -265.8, z: -47, width: 3.1, length: 1.2, rise: 0.085 },
  { x: -269.5, z: 83, width: 3, length: 1.04, rise: 0.073 },
  { x: -265.1, z: -78, width: 0.47, length: 0.59, rise: -0.057 },
  { x: -268.9, z: 58, width: 0.54, length: 0.64, rise: -0.064 },
];
export function roadY(x, z) {
  for (const b of bumps) {
    const u = Math.abs(x - b.x) / b.width,
      v = Math.abs(z - b.z) / b.length;
    if (u <= 1 && v <= 1)
      return (
        b.rise * (0.5 + 0.5 * Math.cos(Math.PI * v)) * clamp((1 - u) * 4, 0, 1)
      );
  }
  return 0;
}

// Semi-implicit damped heave, pitch and roll. Wheel positions stay constrained
// to the road while the chassis responds to surface displacement and inertia.
function spring(p, key, goal, omega, dt) {
  const v = key + "V";
  p[v] += ((goal - p[key]) * omega ** 2 - 1.46 * omega * p[v]) * dt;
  p[key] += dt * p[v];
}
export function suspension(p, ax, ay, dt) {
  const m = specs[p.kind],
    s = Math.sin(p.a),
    c = Math.cos(p.a);
  let front = 0,
    rear = 0,
    side = 0;
  for (const [i, [x, z]] of m.contacts.entries()) {
    const h = roadY(p.x + x * c - z * s, p.z + x * s + z * c);
    p.travel[i] = h;
    if (z < 0) front += h;
    else rear += h;
    side += Math.sign(x) * h;
  }
  if (p.kind === "car") {
    front *= 0.5;
    side *= 0.5;
  }
  if (p.kind !== "bike") rear *= 0.5;
  const tilt = (front - rear) / m.wheelbase;
  const lean =
    p.kind === "bike"
      ? Math.atan(ay / 9.81) * 0.81
      : p.kind === "auto"
        ? -0.014 * ay
        : -0.008 * ay;
  const track = p.kind === "auto" ? 1.14 : 1.434;
  spring(p, "heave", (front + rear) * 0.5, m.spring, dt);
  spring(
    p,
    "pitch",
    clamp(tilt + ax * (p.kind === "bike" ? 0.008 : 0.005), -0.095, 0.095),
    m.spring * 1.22,
    dt,
  );
  spring(p, "roll", clamp(lean - side / track, -0.57, 0.57), m.spring, dt);
}
