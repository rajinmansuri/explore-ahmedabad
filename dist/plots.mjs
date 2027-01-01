// Art direction for the Riverfront district. Only the supplied footprints are map data.
// New lots are a reproducible interpretation of the gaps, never cadastral records.
import { indexStreets, inside, segDist, roadWidths, drivable } from "./sim.mjs";

export function randomStream(id) {
  let n = 2166136261;
  for (const ch of String(id)) n = Math.imul(n ^ ch.charCodeAt(0), 16777619);
  return () => (n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296;
}
export function bounds(p) {
  let x = p.map((v) => v[0]),
    z = p.map((v) => v[1]);
  return [Math.min(...x), Math.min(...z), Math.max(...x), Math.max(...z)];
}
function apart(a, b, r) {
  return (
    a[0] > b[2] + r || a[2] < b[0] - r || a[1] > b[3] + r || a[3] < b[1] - r
  );
}
function cross(p, q, r) {
  return (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
}
function close(a, b, c, d, r) {
  if (
    cross(a, b, c) * cross(a, b, d) < 0 &&
    cross(c, d, a) * cross(c, d, b) < 0
  )
    return true;
  return (
    segDist(...a, c, d) <= r ||
    segDist(...b, c, d) <= r ||
    segDist(...c, a, b) <= r ||
    segDist(...d, a, b) <= r
  );
}
export function overlaps(p, q, r = 0) {
  if (inside(...p[0], q) || inside(...q[0], p)) return true;
  for (let i = 0; i < p.length; i++)
    for (let j = 0; j < q.length; j++)
      if (close(p[i], p[(i + 1) % p.length], q[j], q[(j + 1) % q.length], r))
        return true;
  return false;
}
export function reserve(map) {
  const bins = new Map();
  function each(b, gap, fn) {
    for (
      let i = Math.floor((b[0] - gap) / 32);
      i <= Math.floor((b[2] + gap) / 32);
      i++
    )
      for (
        let j = Math.floor((b[1] - gap) / 32);
        j <= Math.floor((b[3] + gap) / 32);
        j++
      )
        if (fn(i * 256 + j)) return true;
    return false;
  }
  const add = (path, gap) => {
    const o = { path, gap, box: bounds(path) };
    each(o.box, gap, (k) => {
      if (!bins.has(k)) bins.set(k, []);
      bins.get(k).push(o);
    });
  };
  for (const p of map.water) add(p, 14);
  for (const p of map.parks) add(p.path, 2);
  for (const b of map.buildings) add(b.path, 2.5);
  for (const r of [...map.roads, map.bridge]) {
    const gap =
      r === map.bridge
        ? 21
        : (roadWidths[r.type] || 4) / 2 + (drivable(r) ? 3 : 1.8);
    for (let i = 1; i < r.path.length; i++)
      add(r.path.slice(i - 1, i + 1), gap);
  }
  const clear = (p) => {
    const b = bounds(p);
    return !each(b, 0, (k) =>
      bins
        .get(k)
        ?.some((o) => !apart(b, o.box, o.gap) && overlaps(p, o.path, o.gap)),
    );
  };
  return { add, clear };
}
export function infill(map) {
  const { add, clear } = reserve(map),
    out = [];
  const [left, top, right, bottom] = map.bounds;
  function attempt(id, x, z, dx, dz, w, d, front) {
    // Keep public banks, bridge approaches and the civic forecourt open.
    let path = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([a, b]) => [
      x + (a * dx * w) / 2 - (b * dz * d) / 2,
      z + (a * dz * w) / 2 + (b * dx * d) / 2,
    ]);
    if (
      path.some(
        ([u, v]) =>
          u < left + 2 ||
          u > right - 2 ||
          v < top + 2 ||
          v > bottom - 2 ||
          (u < 195 && u > -272),
      )
    )
      return false;
    if (!clear(path)) return false;
    const rnd = randomStream(id);
    const low = x > 0 && z > -170,
      shops = id.startsWith("market") || (front && rnd() < 0.72);
    const levels = shops
      ? 2 + Math.floor(rnd() * 3)
      : low
        ? 2 + Math.floor(rnd() * 3)
        : 3 + Math.floor(rnd() * 6);
    out.push({
      id,
      name: "",
      type: shops ? "shops" : low ? "courtyard" : "apartments",
      levels,
      path,
      fictional: true,
    });
    add(path, 2.15);
    return true;
  }
  // Shallow commercial frontage on the western approach.
  for (const [n, x, z] of [
    [1, -280.2, 90],
    [2, -282.7, 106],
    [3, -284.5, 122],
    [4, -278, 74],
  ])
    attempt("market-" + n, x, z, -0.075, 0.99718, 13, 8, true);
  const roads = map.roads
    .filter(drivable)
    .sort(
      (a, b) =>
        (roadWidths[b.type] || 4) - (roadWidths[a.type] || 4) ||
        a.id.localeCompare(b.id),
    );
  for (const r of roads) {
    if (!r.path.length) continue;
    let lengths = [0];
    for (let i = 1; i < r.path.length; i++)
      lengths.push(
        lengths[i - 1] +
          Math.hypot(
            r.path[i][0] - r.path[i - 1][0],
            r.path[i][1] - r.path[i - 1][1],
          ),
      );
    for (const side of [-1, 1]) {
      const key = "street-" + r.id + "-" + r.path[0].join("_") + "-" + side;
      let rnd = randomStream(key),
        i = 1;
      for (let s = 9, n = 0; s < lengths.at(-1) - 3; n++) {
        while (lengths[i] < s) i++;
        let [ax, az] = r.path[i - 1],
          [bx, bz] = r.path[i],
          l = lengths[i] - lengths[i - 1] || 1;
        let dx = (bx - ax) / l,
          dz = (bz - az) / l,
          w = 10 + Math.floor(12 * rnd()),
          d = 12 + Math.floor(9 * rnd());
        const offset =
          ((roadWidths[r.type] || 4) / 2 + 4.3 + d / 2 + rnd() * 2) * side;
        const ok = attempt(
          key + "-" + n,
          ax + (s - lengths[i - 1]) * dx - dz * offset,
          az + (s - lengths[i - 1]) * dz + dx * offset,
          dx,
          dz,
          w,
          d,
          true,
        );
        s += ok ? w + 3 : 5;
      }
    }
  }
  // Short, loosely aligned rear blocks with lanes between the rows.
  for (let side of [-1, 1])
    for (let i = 0; i < 9; i++)
      for (let j = 0; j < 38; j++) {
        let x = side < 0 ? -449 + i * 22 : 415 - i * 22,
          z = -447 + j * 22;
        if (x > -286 && x < 222) continue;
        const id = "lane-" + side + "-" + i + "-" + j,
          rnd = randomStream(id),
          ang = side > 0 ? -0.13 : 0.05;
        attempt(
          id,
          x,
          z,
          Math.cos(ang),
          Math.sin(ang),
          12 + rnd() * 6,
          12 + rnd() * 6,
          false,
        );
      }
  return out;
}
export function prepareDistrict(m) {
  if (m.infill) return;
  indexStreets(m);
  m.infill = infill(m);
  m.buildings.push(...m.infill);
  const tiles = new Map();
  for (const b of m.buildings) {
    const [x, z, u, v] = bounds(b.path);
    for (let i = Math.floor(x / 32); i <= Math.floor(u / 32); i++)
      for (let j = Math.floor(z / 32); j <= Math.floor(v / 32); j++) {
        const k = i + "," + j;
        if (!tiles.has(k)) tiles.set(k, []);
        tiles.get(k).push(b);
      }
  }
  m.blocked = (x, z) =>
    tiles
      .get(Math.floor(x / 32) + "," + Math.floor(z / 32))
      ?.some((b) => inside(x, z, b.path)) || false;
}
