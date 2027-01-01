export const roadWidths = {
  primary: 9,
  primary_link: 6,
  path: 2,
  secondary: 8,
  tertiary: 7,
  secondary_link: 6,
  tertiary_link: 6,
  residential: 5,
  unclassified: 5,
  service: 4,
  living_street: 4,
  cycleway: 3,
  footway: 2.2,
  steps: 2,
  pedestrian: 5,
};
export const drivable = (r) =>
  !["path", "cycleway", "footway", "steps", "pedestrian"].includes(r.type);
export function segDist(x, z, a, b) {
  let dx = b[0] - a[0],
    dz = b[1] - a[1],
    t = Math.max(
      0,
      Math.min(
        1,
        ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1),
      ),
    );
  return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
}
export function inside(x, z, p) {
  let yes = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const a = p[i],
      b = p[j];
    if (
      a[1] > z != b[1] > z &&
      x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]
    )
      yes = !yes;
  }
  return yes;
}
// Segment lookup for collisions, frontage orientation and bridge decks.
export function indexStreets(m) {
  const bins = new Map();
  for (const r of m.roads)
    for (let i = 1; i < r.path.length; i++) {
      const a = r.path[i - 1],
        b = r.path[i];
      for (
        let u = Math.floor((Math.min(a[0], b[0]) - 12) / 40);
        u <= Math.floor((Math.max(a[0], b[0]) + 12) / 40);
        u++
      )
        for (
          let v = Math.floor((Math.min(a[1], b[1]) - 12) / 40);
          v <= Math.floor((Math.max(a[1], b[1]) + 12) / 40);
          v++
        ) {
          const k = u * 512 + v;
          if (!bins.has(k)) bins.set(k, new Set());
          bins.get(k).add(r);
        }
    }
  m.nearby = (x, z) =>
    bins.get(Math.floor(x / 40) * 512 + Math.floor(z / 40)) || [];
  m.decks = m.roads.filter((r) => r.bridge === "yes");
}
export function onDeck(m, x, z, driver = false) {
  for (const r of m.decks || m.roads) {
    if (r.bridge !== "yes" || (driver && !drivable(r))) continue;
    for (let i = 1; i < r.path.length; i++)
      if (
        segDist(x, z, r.path[i - 1], r.path[i]) <
        (roadWidths[r.type] || 4) * 0.5 - (driver ? 0.63 : 0.12)
      )
        return true;
  }
  return false;
}
export function nearRoad(map, x, z) {
  let best = Infinity;
  for (const r of map.nearby?.(x, z) || map.roads) {
    if (!drivable(r)) continue;
    for (let i = 1; i < r.path.length; i++) {
      let d =
        segDist(x, z, r.path[i - 1], r.path[i]) -
        ((roadWidths[r.type] || 4) / 2 - 0.63);
      if (d < best) best = d;
    }
  }
  return best;
}
export function closestOnRoad(map, x, z, filter = drivable, full = false) {
  let best = { d: Infinity };
  for (const r of !full && map.nearby ? map.nearby(x, z) : map.roads) {
    if (!filter(r)) continue;
    for (let i = 1; i < r.path.length; i++) {
      let a = r.path[i - 1],
        b = r.path[i],
        dx = b[0] - a[0],
        dz = b[1] - a[1],
        t = Math.max(
          0,
          Math.min(
            1,
            ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1),
          ),
        );
      let xx = a[0] + dx * t,
        zz = a[1] + dz * t,
        d = Math.hypot(x - xx, z - zz);
      if (d < best.d)
        best = { x: xx, z: zz, a: Math.atan2(dx, -dz), d, road: r };
    }
  }
  if (!full && map.nearby && best.d > 12)
    return closestOnRoad(map, x, z, filter, true);
  return best;
}
export function bridgeHeight(map, x, z) {
  const [a, b] = map.bridge.path,
    dx = b[0] - a[0],
    dz = b[1] - a[1],
    len = Math.hypot(dx, dz);
  let t = ((x - a[0]) * dx + (z - a[1]) * dz) / (len * len);
  if (t < 0 || t > 1 || segDist(x, z, a, b) > 5.4) return 0;
  return Math.min(4.8, t * len * 0.14, (1 - t) * len * 0.14);
}
export function canWalk(map, x, z) {
  const [xmin, zmin, xmax, zmax] = map.bounds;
  if (x < xmin + 2 || x > xmax - 2 || z < zmin + 2 || z > zmax - 2)
    return false;
  if (
    map.blocked
      ? map.blocked(x, z)
      : map.buildings.some((b) => inside(x, z, b.path))
  )
    return false;
  const [a, b] = map.bridge.path;
  if (segDist(x, z, a, b) < 4.9) return true;
  return (
    (!map.water.some((p) => inside(x, z, p)) || onDeck(map, x, z)) &&
    !(Math.abs(x + 168) < 1.83 && Math.abs(z - 26) < 1.13)
  );
}
export function canDrive(map, x, z) {
  const [xmin, zmin, xmax, zmax] = map.bounds;
  return (
    x > xmin + 2 &&
    x < xmax - 2 &&
    z > zmin + 2 &&
    z < zmax - 2 &&
    nearRoad(map, x, z) < 0 &&
    (!map.water.some((p) => inside(x, z, p)) || onDeck(map, x, z, true)) &&
    !(map.blocked
      ? map.blocked(x, z)
      : map.buildings.some((b) => inside(x, z, b.path)))
  );
}
export function stepVehicle(s, keys, dt, map, traffic = [], type = 0) {
  const input = (keys.up ? 1 : 0) - (keys.down ? 1 : 0),
    turn = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  if (keys.guide) {
    const { speed, steering } = keys.guide;
    s.a += steering * dt;
    s.v += Math.max(-8 * dt, Math.min(5 * dt, speed - s.v));
  } else if (keys.brake) {
    s.v = Math.sign(s.v) * Math.max(0, Math.abs(s.v) - 12 * dt);
  } else {
    s.v += input * (input < 0 ? 10 : [5.8, 7.3, 8.8][type]) * dt;
    s.v *= Math.exp(-(input ? 0.4 : 1.6) * dt);
    s.v = Math.max(-3.8, Math.min([15, 18, 22][type], s.v));
    s.a +=
      turn *
      [1.65, 2.02, 1.42][type] *
      Math.min(1, Math.abs(s.v) / 2.4) *
      dt *
      Math.sign(s.v);
  }
  const x = s.x + Math.sin(s.a) * s.v * dt,
    z = s.z - Math.cos(s.a) * s.v * dt;
  if (
    canDrive(map, x, z) &&
    !traffic.some(
      (p) =>
        Math.hypot(x - p.x, z - p.z) < [1.8, 1.36, 2.08][type] &&
        Math.hypot(x - p.x, z - p.z) < Math.hypot(s.x - p.x, s.z - p.z),
    )
  ) {
    s.x = x;
    s.z = z;
  } else {
    s.v *= 0.2;
  }
}
export function stepWalk(s, k, dt, map) {
  let turn = (k.right ? 1 : 0) - (k.left ? 1 : 0);
  s.a += turn * 2.0 * dt;
  let i = (k.up ? 1 : 0) - (k.down ? 1 : 0);
  s.v = i * (k.shift ? 4.5 : 2.45);
  let x = s.x + Math.sin(s.a) * s.v * dt,
    z = s.z - Math.cos(s.a) * s.v * dt;
  if (canWalk(map, x, z)) {
    s.x = x;
    s.z = z;
  } else s.v = 0;
}
export function makeTraffic(map) {
  let roads = map.roads.filter(
    (r) =>
      ["primary", "secondary", "tertiary"].includes(r.type) &&
      r.path.length > 1,
  );
  let result = [];
  for (let j = 0; j < roads.length; j++) {
    let road = roads[j],
      lengths = [],
      total = 0;
    for (let i = 1; i < road.path.length; i++) {
      let a = road.path[i - 1],
        b = road.path[i];
      const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
      lengths.push(d);
      total += d;
    }
    if (total < 55) continue;
    for (let n = 0; n < Math.min(3, Math.floor(total / 90) + 1); n++) {
      result.push({
        path: road.path,
        lane: road.id === "326198721" ? -1.53 : 0,
        kind:
          (j + n) % 4 === 0 ? "auto" : (j + n) % 4 === 1 ? "scooter" : "car",
        lengths,
        total,
        t: ((n + 0.2) * total) / Math.min(3, Math.floor(total / 90) + 1),
        speed: 5 + ((j + n) % 4),
        colour: j % 5,
        oneway: road.oneway === "yes",
        direction: road.oneway === "-1" ? -1 : 1,
        x: 0,
        z: 0,
        a: 0,
      });
    }
  }
  // Keep directionally and geographically diverse traffic, even on straight bridges.
  const startPath = map.roads.find((r) => r.id === "326198721")?.path;
  const priority = (t) =>
    t.path === startPath ? 0 : t.total > 400 ? 1 : t.total > 220 ? 2 : 3;
  return result.sort((a, b) => priority(a) - priority(b)).slice(0, 64);
}
export function trafficStep(t, dt) {
  t.t = (t.t + dt * t.speed * t.direction + t.total) % t.total;
  let s = t.t,
    i = 0;
  while (i < t.lengths.length - 1 && s > t.lengths[i]) {
    s -= t.lengths[i];
    i++;
  }
  let a = t.path[i],
    b = t.path[i + 1],
    d = t.lengths[i] || 1,
    dx = (b[0] - a[0]) / d,
    dz = (b[1] - a[1]) / d;
  let side = t.oneway ? (t.lane ?? 0) : 1.6 * t.direction;
  t.x = a[0] + dx * s + dz * side;
  t.z = a[1] + dz * s - dx * side;
  t.a = Math.atan2(dx * t.direction, -dz * t.direction);
}

// Brake before reaching a stationary player or a slower vehicle in the same lane.
export function yieldTraffic(list, vehicle, dt, extras = []) {
  for (const t of list) {
    let pace = t.speed;
    const dx = Math.sin(t.a),
      dz = -Math.cos(t.a);
    function check(p) {
      if (t === p) return;
      const x = p.x - t.x,
        z = p.z - t.z,
        along = x * dx + z * dz;
      if (along <= 0 || along > 16 || Math.abs(x * dz - z * dx) > 1.78) return;
      pace = Math.min(pace, Math.max(0, (along - 4.25) * 1.8));
    }
    check(vehicle);
    extras.forEach(check);
    list.forEach(check);
    t.pace = Math.min(pace, (t.pace ?? pace) + dt * 3.5);
    trafficStep(t, (dt * t.pace) / t.speed);
  }
}
