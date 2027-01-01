import * as T from "../../dist/vendor/three.module.min.js";
import { paint } from "../../dist/district.mjs";
import {
  block,
  rod,
  group,
  part,
  pi,
  oval,
  ring,
  batch,
} from "./coachwork.mjs";

export function instruments(parent, spec, x, y, z, w, angle) {
  const map = paint(512, 208, () => {});
  map.generateMipmaps = false;
  map.minFilter = T.LinearFilter;
  const display = part(
    parent,
    new T.MeshBasicMaterial({ map, toneMapped: false }),
    new T.PlaneGeometry(w, (w * 208) / 512),
    x,
    y,
    z,
  );
  display.rotation.x = angle;
  let last = "";
  return (p, lit) => {
    const speed = Math.round(Math.abs(p.v) * 3.6),
      rpm = Math.round((p.rpm / spec.limit) * 30),
      fuel = Math.ceil((p.fuel / spec.tank) * 12);
    const indicators = lit ? p.signal : 0,
      km = (p.metres / 1000).toFixed(1);
    const next = [speed, rpm, fuel, indicators, km, p.lights, p.gear].join("/");
    if (last === next) return;
    last = next;
    const c = map.image.getContext("2d");
    c.fillStyle = "#111e26";
    c.fillRect(0, 0, 512, 208);
    c.fillStyle = "#a2dfcb";
    c.font = "bold 27px Arial";
    c.fillText(spec.title.toUpperCase(), 18, 37, 252);
    c.fillText(km + " km", 328, 37, 155);
    c.fillStyle = "#fee5ab";
    c.font = "bold 78px Arial";
    c.fillText(p.gear < 0 ? "R" : String(p.gear), 24, 125);
    c.fillStyle = "#faffed";
    c.font = "bold 94px Arial";
    c.fillText(String(speed), 134, 129, 182);
    c.font = "bold 24px Arial";
    c.fillText("km/h", 327, 125);
    c.fillStyle = "#6bf9ac";
    if (indicators === 2 || indicators === -1) c.fillText("◀", 19, 163);
    if (indicators === 2 || indicators === 1) c.fillText("▶", 458, 163);
    if (p.lights) {
      c.fillStyle = "#67caff";
      c.fillText("HI", 425, 94);
    }
    for (let i = 0; i < 30; i++) {
      c.fillStyle = i >= rpm ? "#2d404b" : i < 23 ? "#88d9d3" : "#f36836";
      c.fillRect(18 + i * 10, 175, 8, 18);
    }
    for (let i = 0; i < 12; i++) {
      c.fillStyle = i >= fuel ? "#2d404b" : fuel > 2 ? "#ffce67" : "#ff5c35";
      c.fillRect(350 + i * 12, 175, 9, 18);
    }
    map.needsUpdate = true;
  };
}
export function seat(g, p, x, y, z, width, head = true) {
  const cushion = p.seat;
  block(g, cushion, x, y, z, width, 0.146, 0.49, 0.062);
  block(
    g,
    cushion,
    x,
    y + 0.31,
    z + 0.224,
    width,
    0.61,
    0.133,
    0.054,
  ).rotation.x = 0.158;
  for (const s of [-1, 1]) {
    const edge = x + s * (width * 0.5 - 0.036);
    block(g, p.piping, edge, y + 0.058, z, 0.008, 0.032, 0.419, 0.004);
    block(
      g,
      p.piping,
      edge,
      y + 0.326,
      z + 0.152,
      0.008,
      0.506,
      0.019,
    ).rotation.x = 0.158;
  }
  if (head) {
    for (const s of [-1, 1])
      rod(
        g,
        p.alloy,
        0.012,
        [x + s * 0.072, y + 0.592, z + 0.26],
        [x + s * 0.072, y + 0.724, z + 0.26],
      );
    block(g, cushion, x, y + 0.724, z + 0.272, 0.28, 0.156, 0.111, 0.05);
  }
}
export function mirror(g, p, x, y, z, w) {
  block(g, p.black, x, y, z, w, 0.118, 0.066, 0.027);
  part(
    g,
    p.mirror,
    new T.PlaneGeometry(w - 0.021, 0.094),
    x,
    y,
    z + 0.034,
  ).userData.moving = true;
}
export function wiper(g, p, x, y, z, length, tilt) {
  const base = group(g, x, y, z);
  base.rotation.x = tilt;
  const pivot = group(base);
  rod(pivot, p.black, 0.008, [0, 0, 0], [0, length * 0.68, 0]);
  rod(pivot, p.trim, 0.012, [0, length * 0.24, 0], [0, length, 0]);
  batch(pivot);
  return pivot;
}
export function steering(g, p) {
  const column = group(g, 0.32, 1.02, -0.383);
  column.rotation.x = -0.33;
  const wheel = group(column);
  ring(wheel, p.black, 0, 0, 0, 0.168, 0.018);
  for (const a of [0, pi, 1.5 * pi])
    rod(
      wheel,
      p.trim,
      0.025,
      [0, 0, 0],
      [0.164 * Math.cos(a), 0.164 * Math.sin(a), 0],
    );
  rod(column, p.black, 0.048, [0, 0, -0.267], [0, 0, -0.012]);
  oval(wheel, p.black, 0, 0, 0.007, 0.093, 0.067, 0.034);
  ring(wheel, p.alloy, 0, 0.002, 0.042, 0.023, 0.003);
  batch(wheel);
  return wheel;
}
