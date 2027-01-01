import { drivable, roadWidths, canWalk, canDrive } from "./sim.mjs";
import { stop } from "./stops.mjs";
export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const pos = ([x, z]) => ({ x, z });
// Road graph keeps grade-separated ways distinct unless the map shares a junction.
// Split long straight bridges into short intervals for pinning arbitrary points.
export function streets(m) {
  const nodes = new Map(),
    edges = [];
  function make(x, z) {
    const k = x + "," + z;
    if (!nodes.has(k)) nodes.set(k, { x, z, links: [] });
    return nodes.get(k);
  }
  for (const r of m.roads.filter(drivable)) {
    for (let i = 1; i < r.path.length; i++) {
      const a = pos(r.path[i - 1]),
        b = pos(r.path[i]),
        n = Math.ceil(distance(a, b) / 10);
      let u = make(a.x, a.z);
      for (let j = 1; j <= n; j++) {
        let v =
          j === n
            ? make(b.x, b.z)
            : make(a.x + ((b.x - a.x) * j) / n, a.z + ((b.z - a.z) * j) / n);
        const len = distance(u, v);
        if (!len || !canDrive(m, (u.x + v.x) / 2, (u.z + v.z) / 2)) {
          u = v;
          continue;
        }
        const cost = len * (r.type === "service" ? 1.42 : 1);
        u.links.push({ v, cost: cost * (r.oneway === "-1" ? 4 : 1) });
        v.links.push({ v: u, cost: cost * (r.oneway === "yes" ? 4 : 1) });
        edges.push({ u, v, r });
        u = v;
      }
    }
  }
  function nearest(p, pool) {
    let d = Infinity,
      n;
    for (let q of pool) {
      let dd = (p.x - q.x) ** 2 + (p.z - q.z) ** 2;
      if (dd < d) {
        n = q;
        d = dd;
      }
    }
    return n;
  }
  const first = nearest(stop(m, 125), nodes.values()),
    network = new Set([first]);
  for (const n of network) for (const { v } of n.links) network.add(v);
  function route(a, b) {
    const start = nearest(a, network),
      end = nearest(b, network);
    const prev = new Map(),
      open = new Set([start]),
      scores = new Map([[start, 0]]),
      estimate = new Map([[start, distance(start, end)]]);
    while (open.size) {
      let best = Infinity,
        current = null;
      for (const p of open) {
        let f = estimate.get(p);
        if (f < best) {
          current = p;
          best = f;
        }
      }
      if (current === end) {
        const path = [[b.x, b.z]];
        for (let p = end; p; p = prev.get(p)) path.push([p.x, p.z]);
        path.push([a.x, a.z]);
        return path.reverse();
      }
      open.delete(current);
      for (const { v, cost } of current.links) {
        const g = scores.get(current) + cost;
        if (g >= (scores.get(v) ?? Infinity)) continue;
        prev.set(v, current);
        scores.set(v, g);
        estimate.set(v, g + distance(v, end));
        open.add(v);
      }
    }
    return [];
  }
  function bay(x, z, name, skipBridges = false) {
    let best = Infinity,
      found;
    for (const { u, v, r } of edges) {
      if (!network.has(u) || (skipBridges && r.bridge === "yes")) continue;
      const px = (u.x + v.x) / 2,
        pz = (u.z + v.z) / 2;
      const score = Math.hypot(px - x, pz - z) + (r.type === "service" ? 5 : 0);
      if (score >= best) continue;
      const a =
          Math.atan2(v.x - u.x, u.z - v.z) + (r.oneway === "-1" ? Math.PI : 0),
        w = (roadWidths[r.type] || 4) / 2;
      const offset = (d) => ({
        x: px - Math.cos(a) * d,
        z: pz - Math.sin(a) * d,
      });
      const car = offset(w * 0.42),
        curb = offset(w + 0.88);
      if (
        !canDrive(m, car.x, car.z) ||
        (!canWalk(m, curb.x, curb.z) && skipBridges)
      )
        continue;
      found = { ...car, name, a, curb, road: r };
      best = score;
    }
    return found;
  }
  const locations = [
    [-268, 108, "Kitli Lane", "A row of shopfronts beside the west bank."],
    [
      -118,
      -687,
      "Ellis Bridge",
      "Steel arches sit between the two road decks.",
    ],
    [
      645,
      -849,
      "Bhadra Fort",
      "Look west from the square for the clock and stone gateway.",
    ],
    [499, 518, "Jamalpur Market", "Look for the awnings near the market."],
    [1, 584, "Sardar Bridge", "Cross the Sabarmati south of Atal Bridge."],
    [-457, 364, "Tagore Hall", "Look south for the folded concrete walls."],
    [
      -645,
      -325,
      "Ashram Road",
      "Take the long diagonal road through the west side.",
    ],
    [256, 155, "East Riverfront", "Head west on foot to reach the promenade."],
    [-258, 6, "Atal Bridge", "Leave the auto and walk east to the footbridge."],
    [-255, -137, "Flower Park", "Walk east towards the gardens by the river."],
  ].map(([x, z, name, hint], i) => {
    const { curb, ...spot } = bay(x, z, name);
    return { ...spot, id: "city-" + i, hint };
  });
  const jobs = [
    [-268, 110, -260, -143, "Mira", "Flower Park", 145],
    [-255, -186, 255, 155, "Ayaan", "East Riverfront", 395],
    [-268, 94, -459, 365, "Neel", "Tagore Hall", 225],
    [-268, 111, 502, 520, "Zoya", "Jamalpur Market", 440],
    [256, 151, 648, -851, "Kabir", "Bhadra Fort", 295],
    [-650, -325, -267, 99, "Avni", "Kitli Lane", 210],
  ].map(([x, z, u, v, client, dest, fare], i) => {
    const from = i === 0 ? stop(m, 110) : bay(x, z, "Pickup", true),
      to = i === 0 ? stop(m, -145) : bay(u, v, dest, true);
    const type = [2, 4].includes(i) ? "courier" : "auto";
    return {
      client,
      dest,
      fare,
      type,
      from: {
        ...from,
        name: (type === "auto" ? "Meet " : "Collect from ") + client,
        action: type === "auto" ? "Pick up" : "Collect",
      },
      to: {
        ...to,
        name: dest,
        action: type === "auto" ? "Drop off" : "Deliver",
      },
    };
  });
  return { locations, jobs, route, bay, size: network.size };
}
