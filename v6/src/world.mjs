import { prepareDistrict } from "../../dist/plots.mjs";
import { streets, distance } from "../../dist/streets.mjs";
import {
  canDrive,
  canWalk,
  trafficStep,
  makeTraffic,
  yieldTraffic,
} from "../../dist/sim.mjs";
import { cityWalkers, pedestrianStep } from "../../dist/actors.mjs";

export const clamp = (v, low, high) => Math.max(low, Math.min(high, v));
export const angle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const damp = (a, b, rate, dt) =>
  a + (b - a) * (1 - Math.exp(-rate * dt));
export const bearing = (p, q) => Math.atan2(q.x - p.x, p.z - q.z);
export { distance };
const project = (lat, lon) => ({
  x: (lon - 72.57556) * 111320 * Math.cos((23.0164 * Math.PI) / 180),
  z: (23.0164 - lat) * 111320,
});
export const gate = project(23.0243491, 72.5845551); // OSM node 2377178507
export const square = project(23.02361, 72.58861); // approximate published square centre
export const signal = { x: -267.89, z: -145.02 };
export const stopLine = signal.z + 7;
export const lightAt = (t) =>
  t % 22 < 9 ? "red" : t % 22 < 19 ? "green" : "amber";
export const fort = { x: 633, z: -844.62 };
export const startBike = { x: -265.6, z: 28.8, a: -0.021 };
export const startAuto = { x: 935, z: -885.5, a: 1.55 };
export const merchants = [
  { x: -168, z: 26, a: Math.PI, name: "Jitu", shop: "Riverfront kitli" },
  { x: 659, z: -868, a: Math.PI, name: "Reva", shop: "Bhadra • Kite paper" },
  { x: 899, z: -890, a: Math.PI, name: "Iqbal", shop: "Teen Darwaja • Patang" },
  {
    x: square.x,
    z: square.z - 6,
    a: Math.PI,
    name: "Nisha",
    shop: "Manek Chowk • Bhaji pav",
  },
];

export const stalls = merchants
  .slice(1)
  .map((m, i) => ({ ...m, kind: [0, 1, 2][i] }));
for (let i = 0; i < 17; i++) {
  const x = 671 + i * 13;
  stalls.push({ x, z: -869 - (x - 671) * 0.08, a: Math.PI, kind: i % 4 });
  if (i % 2 === 0)
    stalls.push({
      x: x + 3,
      z: -859 - (x - 671) * 0.08,
      a: 0,
      kind: (i + 1) % 4,
    });
}
for (let i = -4; i <= 4; i++) {
  if (i)
    stalls.push({
      x: square.x + i * 5,
      z: square.z - 6,
      a: Math.PI,
      kind: (i + 5) % 4,
    });
  stalls.push({
    x: square.x + i * 5,
    z: square.z + 6,
    a: 0,
    kind: (i + 6) % 4,
  });
}
const obstacles = stalls.map((p) => ({ ...p, w: 1.94, d: 1.03, h: 3.1 }));
for (const side of [-1, 1])
  obstacles.push({
    x: square.x,
    z: square.z + side * 12.7,
    w: 33.55,
    d: 3.3,
    h: 12,
  });
obstacles.push({ x: square.x + 43, z: square.z, w: 3.8, d: 24, h: 12 });
obstacles.push(
  { x: -168, z: 26, w: 2.15, d: 1.18, h: 3.5 },
  { x: signal.x - 4, z: signal.z, w: 0.17, d: 0.17, h: 4.8 },
  { x: 616, z: -845, w: 1.2, d: 5.5, h: 17 },
);
for (const offset of [-11.6, -4, 4, 11.6])
  obstacles.push({ x: gate.x, z: gate.z + offset, w: 2.85, d: 1.27, h: 14 });
for (const side of [-1, 1])
  obstacles.push({ x: 614, z: -845 + side * 12.46, w: 5.45, d: 5.55, h: 16 });
export function propHit(x, z, y = 0, r = 0) {
  if (x < 600 && Math.abs(x + 168) > 5 && Math.abs(z - signal.z) > 3)
    return false;
  return obstacles.some(
    (o) =>
      y < o.h && Math.abs(x - o.x) < o.w + r && Math.abs(z - o.z) < o.d + r,
  );
}

// Reserve the civic space before generating plots, without drawing it as parkland.
export function makeWorld(source) {
  const map = structuredClone(source);
  const edge = map.bounds[2];
  map.bounds[2] = square.x + 45;
  const way = map.roads.find((r) => r.id === "323895531");
  const end = project(23.0243875, 72.5861874); // node 429460375 in original extract
  way.path.push([end.x, end.z]);
  const extension = {
    id: "illustrative-chowk",
    type: "secondary",
    name: "Manek Chowk approach",
    oneway: "",
    bridge: "",
    fictional: true,
    path: [
      [end.x, end.z],
      [1162, -888],
      [1213, -881],
      [1250, -861],
      [1289, -824],
      [1312, square.z],
      [square.x, square.z],
      [square.x + 32, square.z],
    ],
  };
  map.roads.push(extension);
  const reserve = [
    {
      path: [
        [617, -904],
        [926, -904],
        [926, -866],
        [620, -845],
      ],
    },
    {
      path: [
        [1301, square.z - 14],
        [square.x + 40, square.z - 14],
        [square.x + 40, square.z + 14],
        [1301, square.z + 14],
      ],
    },
  ];
  map.parks.push(...reserve);
  prepareDistrict(map);
  map.parks.splice(-reserve.length);
  // Keep the bounds outside the easterly extension closed to empty terrain.
  const original = map.blocked;
  map.blocked = (x, z) =>
    original(x, z) || (x > edge && (z > -753 || z < -938));
  const network = streets(map);
  const route = network.route(startBike, fort).map(([x, z]) => ({ x, z }));
  // Start on a shoulder, avoid a backwards jog to the nearest graph sample.
  while (route.length > 1 && route[1].z > startBike.z - 2) route.splice(1, 1);
  route[0] = { ...startBike };
  const autoRoute = [
    startAuto,
    ...way.path.filter(([x]) => x > 940).map(([x, z]) => ({ x, z })),
    ...extension.path.slice(1, -1).map(([x, z]) => ({ x, z })),
  ];
  const paths = [new Path(route), new Path(autoRoute)];
  const traffic = makeTraffic(map).filter(
    (t) =>
      t.path !== map.roads.find((r) => r.id === "326198721").path &&
      !t.path.some(([x, z]) => x > 600 && z < -790),
  );
  // Continuous outbound stream in the left lane of the approach and bridge.
  const path = route.filter((p) => p.x < 380).map((p) => [p.x, p.z]);
  const lengths = path
    .slice(1)
    .map(([x, z], i) => Math.hypot(x - path[i][0], z - path[i][1]));
  const total = lengths.reduce((a, b) => a + b, 0);
  for (let i = 0; i < 14; i++)
    traffic.push({
      path,
      lengths,
      total,
      t: 45 + (i * total) / 14,
      direction: 1,
      oneway: true,
      lane: 1.53,
      kind: ["car", "auto", "scooter"][i % 3],
      colour: i % 5,
      speed: 7 + (i % 3) * 1.1,
      local: true,
    });
  traffic.forEach((t) => trafficStep(t, 0));
  const peds = cityWalkers(map).filter(
    (p) => p.path[0][0] < 615 || p.path[0][1] > -800,
  );
  for (const [a, b, n] of [
    [[623, -858], [640, -857], 7],
    [[623, -849], [622, -831], 6],
    [[649, -862], [888, -881], 38],
    [[667, -864], [888, -882], 18],
    [[1308, square.z + 3.6], [1356, square.z + 3.6], 12],
    [[1308, square.z - 3.6], [1356, square.z - 3.6], 10],
  ]) {
    const len = Math.hypot(a[0] - b[0], a[1] - b[1]);
    for (let i = 0; i < n; i++)
      peds.push({
        path: [a, b],
        total: len,
        lengths: [len],
        t: ((i + 0.25) * len) / n,
        direction: i % 2 ? 1 : -1,
        side: (((i * 5) % 7) - 3) * 0.28,
        speed: 0.84 + (i % 5) * 0.11,
        pause: 0,
      });
  }
  peds.forEach((p) => pedestrianStep(p, 0));
  return { map, network, edge, traffic, peds, paths };
}
export class Path {
  constructor(points) {
    this.points = points;
    this.s = [0];
    for (let i = 1; i < points.length; i++)
      this.s.push(this.s.at(-1) + distance(points[i - 1], points[i]));
    this.length = this.s.at(-1);
  }
  at(s) {
    const i = this.s.findIndex((v) => v >= s);
    if (i <= 0) return this.points[i === 0 ? 0 : this.points.length - 1];
    const a = this.points[i - 1],
      b = this.points[i],
      f = (s - this.s[i - 1]) / (this.s[i] - this.s[i - 1] || 1);
    return { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f };
  }
  nearest(p) {
    let best = Infinity,
      s = 0;
    for (let i = 1; i < this.points.length; i++) {
      const a = this.points[i - 1],
        b = this.points[i],
        dx = b.x - a.x,
        dz = b.z - a.z;
      const k = clamp(
        ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1),
        0,
        1,
      );
      const d = (p.x - a.x - k * dx) ** 2 + (p.z - a.z - k * dz) ** 2;
      if (d < best) {
        best = d;
        s = this.s[i - 1] + k * (this.s[i] - this.s[i - 1]);
      }
    }
    return { s, d: Math.sqrt(best) };
  }
}
export function roadClear(world, x, z, r = 0) {
  return canDrive(world.map, x, z) && !propHit(x, z, 0, r);
}
export function footClear(world, x, z) {
  return canWalk(world.map, x, z) && !propHit(x, z, 0, 0.23);
}
export function citizens(g, dt) {
  const { peds, traffic, map } = g.world,
    p = g.player;
  const extras = g.rides.filter((o) => o !== p);
  if (lightAt(g.time) !== "green")
    extras.push({ x: signal.x, z: stopLine - 3.5 });
  yieldTraffic(traffic, p, dt, extras);
  for (const actor of peds) {
    const close = distance(actor, p) < 55;
    if (!close && g.ticks % 6) continue;
    const { x, z, t } = actor;
    pedestrianStep(actor, dt * (close ? 1 : 6));
    if (
      close &&
      (!canWalk(map, actor.x, actor.z) ||
        propHit(actor.x, actor.z) ||
        [p, ...extras].some(
          (v) =>
            distance(v, actor) < (v.kind ? 1.55 : 0.72) &&
            distance(actor, v) < distance({ x, z }, v),
        ))
    ) {
      Object.assign(actor, {
        x,
        z,
        t,
        direction: -actor.direction,
        pause: 0.45,
        pace: 0,
      });
    }
  }
}
