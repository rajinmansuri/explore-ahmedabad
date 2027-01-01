import { missions, places } from "./story.mjs";
export const block = 390,
  base = 3200;
export const point = (n) => ({
  x: base + (n % 5) * block,
  z: base + Math.floor(n / 5) * block,
});
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const fleet = [
  {
    name: "Classic",
    price: 0,
    speed: 13.5,
    rate: 1,
    power: 4.9,
    color: "#068253",
    description: "Your family’s green and gold three-wheeler.",
  },
  {
    name: "City Electric",
    price: 1200,
    speed: 14.5,
    rate: 0.57,
    power: 6.4,
    color: "#008bab",
    description: "Longer range, quiet motor and a rooftop battery.",
  },
  {
    name: "Suraj Express",
    price: 2800,
    speed: 17,
    rate: 1.14,
    power: 7.3,
    color: "#b83f36",
    description: "A touring auto with a roof rack and fast acceleration.",
  },
];
export const shops = [
  ["brakes", "Disc brakes", 300, "Stop sooner at crossings."],
  ["tank", "Extra capacity", 460, "Increase your range by half."],
  ["tea", "Chai cart", 680, "Earn ₹55 per new completed job."],
  ["stall", "Kite stall", 1450, "Earn ₹110 per new completed job."],
  ["guard", "Suspension", 820, "Protect your load on broken roads."],
];
export const coats = ["#126967", "#ba4636", "#5c4889", "#faf0c7", "#db9522"];
export const paints = ["#088751", "#13799f", "#bc4031", "#6b4889", "#db9622"];
export const fresh = () => ({
  v: 1,
  id: 0,
  leg: 0,
  cash: 160,
  owned: [0],
  gear: [],
  car: 0,
  color: -1,
  coat: 0,
  energy: 100,
  choices: [],
  stars: [],
  best: [],
  seconds: 0,
  meters: 0,
  visited: [21],
  stamps: 0,
  fines: 0,
  run: runStats(),
});
export function runStats() {
  return { time: 0, mistakes: 0, stamps: 0, hits: 0, fees: 0 };
}
export function loadSlot(raw) {
  const o = JSON.parse(raw);
  const whole = (n, max) => Number.isInteger(n) && n >= 0 && n <= max;
  const ok = (n) => Number.isFinite(n) && n >= 0 && n < 1e12;
  if (
    !o ||
    o.v !== 1 ||
    !whole(o.id, 36) ||
    !whole(o.leg, 2) ||
    o.leg >= (missions[o.id]?.stops.length || 1) ||
    !whole(o.car, 2) ||
    !whole(o.color + 1, paints.length) ||
    !whole(o.coat, coats.length - 1) ||
    !Array.isArray(o.owned) ||
    !o.owned.includes(0) ||
    !o.owned.includes(o.car) ||
    !o.owned.every((n) => whole(n, 2)) ||
    !Array.isArray(o.gear) ||
    !o.gear.every((k) => shops.some((s) => s[0] === k)) ||
    !Array.isArray(o.choices) ||
    o.choices.length !==
      Math.floor(o.id / 6) +
        Number(
          !!missions[o.id]?.stops
            .slice(0, o.leg)
            .some((dest) => dest.type === "d"),
        ) ||
    !o.choices.every((n) => whole(n, 1)) ||
    !Array.isArray(o.stars) ||
    o.stars.length !== o.id ||
    !o.stars.every((n) => whole(n, 3) && n > 0) ||
    !Array.isArray(o.best) ||
    o.best.length !== o.id ||
    !o.best.every(ok) ||
    !Array.isArray(o.visited) ||
    !o.visited.every((n) => whole(n, 24)) ||
    ![
      o.cash,
      o.energy,
      o.seconds,
      o.meters,
      o.stamps,
      o.fines,
      ...Object.keys(runStats()).map((k) => o.run?.[k]),
    ].every(ok) ||
    o.energy > 100
  )
    throw Error("Invalid campaign save");
  return o;
}
export function purchase(s, key) {
  if (key === "refill") {
    const price = Math.ceil((100 - s.energy) * 0.8);
    if (price > s.cash && s.energy > 20) return false;
    s.cash = Math.max(0, s.cash - price);
    s.energy = 100;
    return true;
  }
  if (key.startsWith("auto")) {
    const n = Number(key.slice(4)),
      car = fleet[n];
    if (!car) return false;
    if (!s.owned.includes(n)) {
      if (s.cash < car.price) return false;
      s.owned.push(n);
      s.cash -= car.price;
    }
    s.car = n;
    s.color = -1;
    return true;
  }
  const item = shops.find((i) => i[0] === key);
  if (!item || s.gear.includes(key) || item[2] > s.cash) return false;
  s.cash -= item[2];
  s.gear.push(key);
  return true;
}
export function route(a, b, seed = 0) {
  const ns = [a];
  while (a !== b) {
    const dx = (b % 5) - (a % 5),
      dz = Math.floor(b / 5) - Math.floor(a / 5);
    if (dx && (seed++ % 2 === 0 || !dz)) a += Math.sign(dx);
    else a += Math.sign(dz) * 5;
    ns.push(a);
  }
  return ns;
}
export function section(job, leg) {
  const start = leg === 0 ? job.start : job.stops[leg - 1].to;
  return route(start, job.stops[leg].to, job.id + leg);
}
export function length(job) {
  return job.stops.reduce(
    (sum, _, i) => sum + (section(job, i).length - 1) * block - 36,
    0,
  );
}
export const parTime = (m) => Math.ceil(length(m) / 10.5 + 9 * m.stops.length);
export function createRide(job, leg) {
  const ns = section(job, leg),
    len = (ns.length - 1) * block;
  const events = [];
  for (let n = 0; n < ns.length - 1; n++) {
    const b = n * block,
      i = job.id * 7 + leg * 3 + n,
      side = i % 2 ? -1 : 1;
    // Two marked lanes run on the left half of each road.
    const pattern = i % 5;
    const boosts = i % 4 === 1 ? "energy" : "stamp";
    function add(at, lane, kind) {
      events.push({ at: b + at, lane, kind, phase: (i * 3) % 11 });
    }
    if (pattern === 0) {
      add(82, side, "stamp");
      add(168, side, "cone");
      add(242, -side, boosts);
      add(317, 0, "light");
    } else if (pattern === 1) {
      add(55, -side, boosts);
      add(122, side, "crack");
      add(180, -side, "stamp");
      add(259, 0, "light");
      add(327, side, "stamp");
    } else if (pattern === 2) {
      add(64, side, "cone");
      add(129, -side, "cone");
      add(192, side, "cone");
      add(247, -side, "stamp");
      add(312, side, boosts);
    } else if (pattern === 3) {
      add(63, -side, "stamp");
      add(133, 0, "light");
      add(206, side, "stamp");
      add(275, -side, "crack");
      add(339, side, boosts);
    } else {
      add(65, side, "crack");
      add(145, -side, boosts);
      add(216, side, "cone");
      add(289, -side, "stamp");
      add(333, 0, "light");
    }
  }
  return {
    ns,
    len,
    events,
    d: 18,
    lane: -1,
    offset: -1,
    speed: 0,
    time: 0,
    cruise: false,
    arrived: false,
    warning: "",
    warn: 0,
  };
}
export function poseAt(r, d, offset = 0) {
  const j = clamp(Math.floor(d / block), 0, r.ns.length - 2);
  const node = point(r.ns[j]),
    to = point(r.ns[j + 1]);
  const dx = (to.x - node.x) / block,
    dz = (to.z - node.z) / block;
  const dist = d - j * block,
    lateral = 3.45 - offset * 1.49;
  let x = node.x + dx * dist + dz * lateral,
    z = node.z + dz * dist - dx * lateral,
    angle = Math.atan2(dx, -dz);
  // Ease through bends with a quadratic arc that is tangent to the incoming and outgoing streets.
  const radius = 14;
  const k = dist < radius ? j : dist > block - radius ? j + 1 : 0;
  if (k > 0 && k < r.ns.length - 1) {
    const p = point(r.ns[k - 1]),
      q = point(r.ns[k]),
      u = point(r.ns[k + 1]);
    const ax = (q.x - p.x) / block,
      az = (q.z - p.z) / block,
      bx = (u.x - q.x) / block,
      bz = (u.z - q.z) / block;
    if (ax !== bx || az !== bz) {
      const t = (d - k * block + radius) / (2 * radius),
        s = 1 - t;
      const cx = q.x + (az + bz) * lateral,
        cz = q.z - (ax + bx) * lateral;
      x =
        s * s * (q.x - ax * radius + az * lateral) +
        2 * s * t * cx +
        t * t * (q.x + bx * radius + bz * lateral);
      z =
        s * s * (q.z - az * radius - ax * lateral) +
        2 * s * t * cz +
        t * t * (q.z + bz * radius - bx * lateral);
      angle = Math.atan2(ax * s + bx * t, -az * s - bz * t);
    }
  }
  return { x, z, a: angle, v: r.speed };
}
export const laneName = (lane) => (lane < 0 ? "left" : "right");
export const red = (e, r) => (r.time + e.phase) % 11 < 4.6;
export function advise(r) {
  return r.events.find((e) => e.at >= r.d && !e.done);
}
export function drive(r, s, input, dt) {
  if (r.arrived) return;
  const car = fleet[s.car];
  r.time += dt;
  r.warn -= dt;
  const brake = input.brake || input.down;
  if (brake) r.cruise = false;
  const goal = Math.max(0, r.len - 18 - r.d);
  if (s.energy <= 0) {
    // Never strand a player. Roadside assistance uses available cash only.
    s.cash = Math.max(0, s.cash - 45);
    s.energy = 35;
    r.warning = "Roadside refill · 35%";
    r.warn = 3;
  }
  const maximum = Math.min(car.speed, Math.sqrt(2 * 6.5 * goal));
  let v = r.speed;
  if (brake) v -= (s.gear.includes("brakes") ? 13 : 8.6) * dt;
  else if (input.up || r.cruise) v += car.power * dt;
  else v -= dt * 2.5;
  r.speed = clamp(v, 0, maximum);
  r.offset += clamp(r.lane - r.offset, -3.9 * dt, 3.9 * dt);
  const prev = r.d;
  r.d = Math.min(r.len - 18, r.d + r.speed * dt);
  s.meters += r.d - prev;
  s.seconds += dt;
  s.run.time += dt;
  s.energy = Math.max(
    0,
    s.energy - ((r.d - prev) * car.rate) / (s.gear.includes("tank") ? 126 : 84),
  );
  for (const ev of r.events) {
    if (ev.done || ev.at > r.d) continue;
    ev.done = true;
    const near = Math.abs(r.offset - ev.lane) < 0.94;
    if (ev.kind === "light") {
      if (red(ev, r)) {
        s.fines++;
        s.run.fees += 25;
        s.run.mistakes++;
        r.warning = "Red light · ₹25 off this fare";
      } else r.warning = "Clean crossing";
    } else if (!near) continue;
    else if (ev.kind === "stamp") {
      s.run.stamps++;
      s.stamps++;
      r.warning = "Film ticket · +₹5";
    } else if (ev.kind === "energy") {
      s.energy = Math.min(100, s.energy + 12);
      r.warning = "Fuel collected · +12%";
    } else if (r.speed < 4.5) {
      r.warning = "Safe crossing";
    } else if (s.gear.includes("guard") && ev.kind === "crack") {
      r.warning = "Suspension protected your load";
    } else {
      r.speed *= 0.32;
      s.run.hits++;
      s.run.mistakes++;
      r.warning = "Bumpy ride · switch lanes or slow down";
    }
    r.warn = 1.9;
  }
  if (goal < 0.14 || r.d >= r.len - 18) {
    s.meters += r.len - 18 - r.d;
    r.d = r.len - 18;
    r.arrived = true;
    r.cruise = false;
    r.speed = 0;
  }
}
export function settle(s, job, leg, choice = null) {
  if (job.id !== s.id || leg !== s.leg || !job.stops[leg]) return null;
  const dst = job.stops[leg];
  if (dst.type === "d") {
    if (choice !== 0 && choice !== 1) return null;
    s.choices.push(choice);
  }
  if (!s.visited.includes(dst.to)) s.visited.push(dst.to);
  if (++s.leg < job.stops.length) return { next: true };
  const stats = s.run;
  const stars =
    1 + Number(stats.time <= parTime(job)) + Number(stats.mistakes === 0);
  const ticket = stats.stamps * 5,
    bonus = (stars - 1) * 45;
  const income =
    (s.gear.includes("tea") ? 55 : 0) + (s.gear.includes("stall") ? 110 : 0);
  const total = Math.max(60, job.pay + bonus + income + ticket - stats.fees);
  s.cash += total;
  s.id++;
  s.leg = 0;
  s.stars.push(stars);
  s.best.push(stats.time);
  s.run = runStats();
  return { total, ticket, bonus, stars, income, stats };
}
export function eventText(e, r) {
  if (!e) return "Pulling in at " + places[r.ns.at(-1)];
  const d = Math.max(0, Math.ceil(e.at - r.d));
  if (e.kind === "light") {
    const left = 4.6 - ((r.time + e.phase) % 11);
    return red(e, r)
      ? "RED · Brake before the line · " + d + " m · " + Math.ceil(left) + "s"
      : "GREEN · Crossing in " + d + " m";
  }
  const lane = laneName(e.lane);
  if (e.kind === "cone" || e.kind === "crack")
    return (
      (e.kind === "cone" ? "Cones" : "Broken road") +
      " · " +
      lane +
      " lane · " +
      d +
      " m"
    );
  return (
    (e.kind === "energy" ? "Fuel" : "Ticket") +
    " · " +
    lane +
    " lane · " +
    d +
    " m"
  );
}
