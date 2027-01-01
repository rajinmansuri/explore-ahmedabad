import { point, base, block, red, poseAt } from "./trip.mjs";
import { places } from "./story.mjs";
export function cityMap(
  c,
  w,
  h,
  r,
  car,
  near = false,
  big = false,
  night = false,
) {
  const scale = near
    ? Math.min(w, h) / (big ? 114 : 174)
    : Math.min(w, h) / (block * 4 + 250);
  const cx = near ? car.x : base + block * 2,
    cz = near ? car.z : base + block * 2;
  const X = (x) => w * 0.5 + (x - cx) * scale,
    Z = (z) => h * 0.5 + (z - cz) * scale;
  const ink = night ? "#0b2633" : "#ebdfbf";
  c.fillStyle = ink;
  c.fillRect(0, 0, w, h);
  function line(a, b, color, width) {
    c.beginPath();
    c.moveTo(X(a.x), Z(a.z));
    c.lineTo(X(b.x), Z(b.z));
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke();
  }
  function dot(x, y, rad, color) {
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, rad, 0, Math.PI * 2);
    c.fill();
  }
  for (let i = 0; i < 5; i++) {
    const ax = point(i),
      az = point(i * 5);
    for (const [a, b] of [
      [ax, point(i + 20)],
      [az, point(i * 5 + 4)],
    ]) {
      line(a, b, night ? "#64868e" : "#9d9481", Math.max(5, scale * 17));
      line(a, b, night ? "#2a4655" : "#faf6e3", Math.max(3, scale * 14));
    }
  }
  for (let i = 0; i < r.ns.length - 1; i++) {
    const a = point(r.ns[i]),
      b = point(r.ns[i + 1]);
    line(
      a,
      b,
      i < Math.floor(r.d / block) ? "#93b7ac" : "#ed9033",
      near ? Math.max(2, scale * 1.3) : 4,
    );
  }
  for (let i = 0; i < 25; i++) {
    const p = point(i),
      x = X(p.x),
      z = Z(p.z);
    dot(x, z, near ? 5 : 4, i === r.ns.at(-1) ? "#c33821" : "#21655c");
    if (big) {
      c.font = "bold 13px Arial";
      c.fillStyle = night ? "#ffffff" : "#143636";
      c.textAlign = "center";
      c.fillText(places[i], x, z - 12);
    }
  }
  for (const e of r.events) {
    if (!near || e.done || e.at - r.d > 152) continue;
    const p = poseAt(r, e.at, e.lane),
      x = X(p.x),
      y = Z(p.z);
    let color =
      e.kind === "energy"
        ? "#009588"
        : e.kind === "stamp"
          ? "#ffa320"
          : e.kind === "light" && !red(e, r)
            ? "#00ac79"
            : "#db4129";
    if (e.kind === "light") {
      line(poseAt(r, e.at, -2.2), poseAt(r, e.at, 2.2), color, big ? 6 : 3);
    }
    dot(x, y, big ? 7 : 3.9, color);
  }
  c.save();
  c.translate(X(car.x), Z(car.z));
  c.rotate(car.a);
  c.fillStyle = "#083940";
  c.strokeStyle = "#ffffff";
  c.lineWidth = 2;
  c.beginPath();
  const n = big ? 14 : 10;
  c.moveTo(0, -n);
  c.lineTo(n * 0.8, n);
  c.lineTo(0, n * 0.54);
  c.lineTo(-n * 0.8, n);
  c.closePath();
  c.fill();
  c.stroke();
  c.restore();
  // An edge beacon shows which way to the next junction.
  if (near) {
    const next = point(
      r.ns[Math.min(r.ns.length - 1, Math.floor(r.d / block) + 1)],
    );
    const dx = X(next.x) - w * 0.5,
      dz = Z(next.z) - h * 0.5,
      fit = Math.max(
        1,
        Math.abs(dx) / (w * 0.5 - 13),
        Math.abs(dz) / (h * 0.5 - 13),
      );
    dot(w * 0.5 + dx / fit, h * 0.5 + dz / fit, 8, "#f2a333");
  }
}
export function itinerary(m, leg = 0) {
  const ns = [m.start, ...m.stops.map((t) => t.to)];
  return (
    '<ol class="itinerary">' +
    ns
      .map(
        (p, i) =>
          '<li class="' +
          (i === leg + 1 ? "next" : i <= leg ? "past" : "") +
          '"><i>' +
          (i <= leg ? "✓" : i) +
          "</i>" +
          places[p] +
          "</li>",
      )
      .join("") +
    "</ol>"
  );
}
export function cityPlan(save) {
  let svg =
    '<svg viewBox="0 0 400 255" role="img" aria-label="District stamps"><rect width="400" height="255" rx="12" fill="#142f36"/>';
  for (let i = 0; i < 5; i++)
    svg +=
      '<path d="M' +
      (39 + 80 * i) +
      " 24v190 M39 " +
      (24 + 47.5 * i) +
      'h320" stroke="#457076" stroke-width="2.8" />';
  for (let i = 0; i < 25; i++) {
    const x = 39 + 80 * (i % 5),
      y = 24 + 47.5 * Math.floor(i / 5),
      done = save.visited.includes(i);
    svg +=
      '<circle cx="' +
      x +
      '" cy="' +
      y +
      '" r="6.1" fill="' +
      (done ? "#ffc25d" : "#0c2429") +
      '" stroke="#90b4b0"/><text x="' +
      x +
      '" y="' +
      (y + 18) +
      '" font-size="8.3" text-anchor="middle" font-weight="600" fill="' +
      (done ? "#fff2d2" : "#9fb9b7") +
      '">' +
      places[i] +
      "</text>";
  }
  return svg + "</svg>";
}
