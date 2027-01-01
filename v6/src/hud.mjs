import * as T from "../../dist/vendor/three.module.min.js";
import { roadWidths } from "../../dist/sim.mjs";
import {
  bearing,
  clamp,
  distance,
  fort,
  gate,
  lightAt,
  merchants,
  signal,
  square,
  stopLine,
} from "./world.mjs";
import { models } from "./motion.mjs";

const gold = "#ffcb69",
  cream = "#fff9ed",
  dark = "rgba(9,20,24,.86)",
  mint = "#89e2bd";
function text(
  c,
  s,
  x,
  y,
  size,
  color = cream,
  weight = 600,
  align = "left",
  family = "Arial",
) {
  c.font = weight + " " + size + "px " + family;
  c.fillStyle = color;
  c.textAlign = align;
  c.textBaseline = "middle";
  c.fillText(s, x, y);
}
function rect(c, x, y, w, h, r, fill = dark) {
  c.fillStyle = fill;
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fill();
}
function dot(c, x, y, r, color) {
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fillStyle = color;
  c.fill();
}
function line(c, points, color, w, fill = false) {
  c.beginPath();
  for (const [x, z] of points) c.lineTo(x, z);
  if (fill) {
    c.fillStyle = color;
    c.fill();
  } else {
    c.lineWidth = w;
    c.strokeStyle = color;
    c.stroke();
  }
}
const lengthLabel = (d) =>
  d >= 1000 ? (d / 1000).toFixed(1) + " km" : Math.round(d) + " m";
export function prompt(g, keys, touch) {
  if (g.transition || g.dialog) return "";
  const { vehicle, vendor } = g.nearby;
  if (vendor >= 0)
    return (touch ? "Talk" : keys.use) + "   •   " + merchants[vendor].name;
  if (vehicle >= 0)
    return (
      (touch ? "Ride" : keys.ride) +
      "   •   Start " +
      models[g.rides[vehicle].kind].name.toLowerCase()
    );
  if (!g.onFoot && Math.abs(g.player.v) < 0.46)
    return (touch ? "Exit" : keys.ride) + "   •   Get out";
  return "";
}
export class Hud {
  constructor(canvas, world) {
    this.canvas = canvas;
    const map = world.map;
    this.atlas = document.createElement("canvas");
    this.atlas.width = 2688;
    this.atlas.height = 2048;
    const c = this.atlas.getContext("2d");
    c.translate(1200, 1024);
    c.fillStyle = "#1c302f";
    c.fillRect(-1200, -1024, 2688, 2048);
    for (const p of map.water) line(c, p, "#1b5765", 0, true);
    for (const p of map.parks) line(c, p.path, "#375346", 0, true);
    for (const b of map.buildings) line(c, b.path, "#2d403e", 0, true);
    for (const r of [...map.roads, map.bridge]) {
      const w = roadWidths[r.type] || 4;
      if (r.fictional) c.setLineDash([8, 4]);
      line(
        c,
        r.path,
        r.fictional ? "#b38b70" : w >= 6 ? "#aab4aa" : "#5f726d",
        Math.max(2, w),
      );
      c.setLineDash([]);
    }
  }
  drawMap(c, g, x, y, r, full = false) {
    const p = g.player,
      scale = full ? r / 1300 : r / (g.onFoot ? 63 : 88 + Math.abs(p.v) * 4);
    const center = full ? { x: 120, z: -15 } : p;
    const point = (q) => [(q.x - center.x) * scale, (q.z - center.z) * scale];
    c.save();
    c.translate(x, y);
    if (!full) {
      dot(c, 0, 0, r + 3, "#061719bb");
      dot(c, 0, 0, r + 1, "#f7dfb58a");
      dot(c, 0, 0, r, "#1c302f");
      c.clip();
      c.rotate(-g.yaw);
    }
    c.drawImage(
      this.atlas,
      (-1200 - center.x) * scale,
      (-1024 - center.z) * scale,
      2688 * scale,
      2048 * scale,
    );
    if (full) {
      line(
        c,
        [
          [(g.world.edge - center.x) * scale, -969 * scale],
          [(g.world.edge - center.x) * scale, 968 * scale],
        ],
        "#dda483",
        1,
      );
      for (const path of g.world.paths)
        line(c, path.points.map(point), "#b8894f", 2.8);
    }
    const route = g.route;
    if (route.length) {
      c.setLineDash(g.onFoot ? [5, 4] : []);
      line(c, route.map(point), gold, full ? 2 : 3);
      c.setLineDash([]);
    }
    for (const q of g.rides) if (q !== p) dot(c, ...point(q), 3.2, mint);
    for (const q of merchants) dot(c, ...point(q), 3.4, "#fba782");
    if (g.target) dot(c, ...point(g.target), 4.6, gold);
    if (!full) {
      c.save();
      c.rotate(g.yaw);
      text(c, "N", 0, 10 - r, 10, cream, 800, "center");
      c.restore();
      const t = g.target;
      if (t && distance(t, p) * scale > r - 6) {
        const a = bearing(p, t);
        dot(c, Math.sin(a) * (r - 6), -Math.cos(a) * (r - 6), 4.3, gold);
      }
    } else {
      const places = [
        [merchants[0], "Riverfront", 15, 10],
        [{ x: -140, z: -686 }, "Ellis Bridge", -90, -17],
        [fort, "Bhadra", -42, 15],
        [gate, "Teen Darwaja", -83, -14],
        [square, "Manek Chowk", -70, 32],
      ];
      for (const [q, title, dx, dy] of places) {
        const [u, v] = point(q);
        dot(c, u, v, 4.5, gold);
        rect(c, u + dx - 4, v + dy - 9, title.length * 6.6 + 10, 18, 4);
        text(c, title, u + dx, v + dy, 11);
      }
    }
    c.translate(...point(p));
    c.rotate(g.onFoot ? g.yaw : p.a);
    line(
      c,
      [
        [0, -10],
        [7, 8],
        [0, 5],
        [-7, 8],
      ],
      cream,
      0,
      true,
    );
    c.restore();
  }
  fallback(g, w, h) {
    const canvas = document.getElementById("world"),
      c = canvas.getContext("2d");
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const p = g.player,
      scale = g.onFoot ? 21 : 7;
    c.fillStyle = "#182f30";
    c.fillRect(0, 0, w, h);
    c.save();
    c.translate(w / 2, h * 0.58);
    c.rotate(-g.yaw);
    c.scale(scale, scale);
    c.translate(-p.x, -p.z);
    c.drawImage(this.atlas, -1200, -1024);
    line(
      c,
      g.route.map((q) => [q.x, q.z]),
      gold,
      3 / scale,
    );
    for (const person of g.world.peds)
      dot(c, person.x, person.z, 0.3, "#f1c9a5");
    for (const q of [...g.world.traffic, ...g.rides]) {
      c.save();
      c.translate(q.x, q.z);
      c.rotate(q.a);
      const bike = q.kind === "bike" || q.kind === "scooter";
      rect(
        c,
        bike ? -0.32 : -0.8,
        bike ? -1 : -1.58,
        bike ? 0.64 : 1.6,
        bike ? 2 : 3.16,
        0.27,
        q === p ? cream : q.kind === "auto" ? gold : mint,
      );
      c.restore();
    }
    for (const m of merchants) {
      rect(c, m.x - 1.9, m.z - 1, 3.8, 2, 0.2, "#a94c2e");
      dot(c, m.x, m.z + 0.4, 0.37, gold);
    }
    dot(c, signal.x - 3, signal.z, 0.64, lightAt(g.time));
    if (g.onFoot) dot(c, p.x, p.z, 0.36, cream);
    c.restore();
  }
  draw(g, camera, options) {
    const { width: w, height: h, touch, keys, map, photo } = options;
    const c = this.canvas.getContext("2d");
    const ratio = Math.min(devicePixelRatio, 2);
    if (
      this.canvas.width !== Math.round(w * ratio) ||
      this.canvas.height !== Math.round(h * ratio)
    ) {
      this.canvas.width = Math.round(w * ratio);
      this.canvas.height = Math.round(h * ratio);
    }
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    c.clearRect(0, 0, w, h);
    if (photo) return;
    if (map) {
      c.fillStyle = "#0d1d20f7";
      c.fillRect(0, 0, w, h);
      const r = Math.min(w * 0.48, (h - 88) * 0.65);
      this.drawMap(c, g, w / 2, h / 2, r, true);
      text(c, "Evening route", 19, 22, 19, cream, 700, "left", "Georgia");
      text(
        c,
        "Gold   route     •     Mint   parked rides",
        18,
        h - 38,
        11,
        mint,
      );
      text(
        c,
        "East of the orange line is an artistic reconstruction.",
        18,
        h - 20,
        11,
        "#ffb695",
      );
      return;
    }
    const compact = h < 550 || w < 710,
      portrait = w < 540;
    const pad = compact ? 13 : 26;
    const p = g.player,
      t = g.target;
    const wash = c.createLinearGradient(0, 0, 0, compact ? 95 : 156);
    wash.addColorStop(0, "rgba(3,12,20,.66)");
    wash.addColorStop(1, "rgba(3,12,20,0)");
    c.fillStyle = wash;
    c.fillRect(0, 0, w, compact ? 95 : 156);
    c.shadowColor = "#101b1a";
    c.shadowBlur = 4;
    text(
      c,
      g.location,
      pad,
      pad + 7,
      compact ? 18 : 26,
      cream,
      700,
      "left",
      "Georgia",
    );
    const status =
      (g.night ? "NIGHT" : "SUNSET") +
      "    /    " +
      (g.weather === "rain" ? "MONSOON" : "CLEAR");
    text(
      c,
      status,
      pad,
      pad + (compact ? 29 : 36),
      compact ? 10 : 11,
      gold,
      700,
    );
    if (t) {
      const label = t.title;
      const d = g.onFoot
        ? distance(p, t)
        : g.path.nearest(p).d < 10
          ? g.path.length - g.path.nearest(p).s
          : distance(p, t);
      text(c, label, pad, pad + (compact ? 49 : 64), compact ? 12 : 15);
      if (!portrait)
        text(c, lengthLabel(d), pad, pad + (compact ? 67 : 85), 12, gold);
    }
    c.shadowBlur = 0;
    const moneyX = touch ? w - 105 : w - pad;
    if (!portrait)
      text(
        c,
        "₹" + g.money,
        moneyX,
        pad + 8,
        compact ? 17 : 22,
        cream,
        700,
        "right",
      );
    const radius = compact ? 46 : 74;
    const mx = touch ? w - pad - radius : pad + radius,
      my = touch ? (portrait ? 106 : radius + 53) : h - pad - radius - 15;
    this.drawMap(c, g, mx, my, radius);
    if (!touch)
      text(
        c,
        keys.map + "   MAP",
        mx,
        my + radius + 14,
        10,
        cream,
        700,
        "center",
      );
    if (g.onFoot && g.stamina < 99.95) {
      rect(c, w / 2 - 60, h - 35, 120, 5, 2);
      rect(c, w / 2 - 60, h - 35, Math.max(0.1, g.stamina * 1.2), 5, 2, mint);
    }
    if (!g.onFoot) {
      const x = touch ? w / 2 : w - pad - 59,
        y = touch ? h - 41 : h - 75;
      rect(c, x - 59, y - 24, 118, 59, 12);
      text(
        c,
        String(Math.round(Math.abs(p.v) * 3.6)),
        x - 5,
        y,
        29,
        cream,
        800,
        "right",
      );
      text(c, "km/h", x + 3, y, 11);
      text(
        c,
        (p.gear === -1 ? "R" : "D" + p.gear) + (p.lights ? "   ◉" : ""),
        x + 3,
        y + 14,
        10,
        mint,
      );
      rect(
        c,
        x - 44,
        y + 24,
        Math.max(1, (88 * (100 - p.damage)) / 100),
        3,
        2,
        p.damage > 48 ? "#ee7354" : gold,
      );
      if (!portrait)
        text(
          c,
          g.guided
            ? "ASSIST ON"
            : touch
              ? "Assist"
              : keys.guide + "  ROUTE ASSIST",
          x,
          y - 36,
          11,
          g.guided ? mint : cream,
          700,
          "center",
        );
      const dz = p.z - stopLine;
      if (Math.abs(p.x - signal.x) < 8 && dz > -2 && dz < 85) {
        const state = lightAt(g.time);
        rect(c, w / 2 - 63, 16, 126, 29, 15);
        dot(
          c,
          w / 2 - 46,
          30,
          6,
          { green: mint, amber: gold, red: "#ff6956" }[state],
        );
        text(
          c,
          state.toUpperCase() + "   " + lengthLabel(Math.max(0, dz)),
          w / 2 + 10,
          31,
          12,
          cream,
          700,
          "center",
        );
      }
    }
    if (t && camera && !g.dialog) {
      let waypoint = t;
      if (!g.onFoot) {
        const path = g.path,
          { s, d } = path.nearest(p);
        if (d < 12) waypoint = path.at(s + clamp(p.v * 1.8, 12, 30));
      }
      const projected = new T.Vector3(
        waypoint.x,
        g.onFoot ? 2.13 : 0.69,
        waypoint.z,
      ).project(camera);
      if (
        projected.z < 1 &&
        projected.z > 0 &&
        Math.abs(projected.x) < 0.97 &&
        Math.abs(projected.y) < 0.88
      ) {
        const x = ((projected.x + 1) * w) / 2,
          y = ((1 - projected.y) * h) / 2;
        c.lineCap = "round";
        c.lineJoin = "round";
        const shape = g.onFoot
          ? [
              [x - 7, y - 4],
              [x, y + 3],
              [x + 7, y - 4],
            ]
          : [
              [x - 10, y + 4],
              [x, y - 3],
              [x + 10, y + 4],
            ];
        line(c, shape, "#381d166e", 6);
        line(c, shape, gold, 3);
      }
    }
    const help = prompt(g, keys, touch);
    const note = g.time < g.until ? g.toast : "";
    const banner = (s, y, color) => {
      const size = compact ? 12 : 14;
      c.font = "bold " + size + "px Arial";
      const bw = Math.min(w - 16, c.measureText(s).width + 40);
      rect(c, (w - bw) / 2, y - 18, bw, 36, 18);
      c.fillStyle = color;
      c.textAlign = "center";
      c.fillText(s, w / 2, y, bw - 12);
    };
    if (help) banner(help, touch ? h - 119 : h - 84, gold);
    if (note) banner(note, compact ? Math.floor(h * 0.28) : h - 134, cream);
    if (!touch && !compact) {
      const controls = g.onFoot
        ? keys.up +
          " " +
          keys.left +
          " " +
          keys.down +
          " " +
          keys.right +
          "   Move      Drag   Look      " +
          keys.sprint +
          "   Run      " +
          keys.jump +
          "   Jump"
        : keys.up +
          "   Throttle      " +
          keys.down +
          "   Brake / reverse      " +
          keys.ride +
          "   Exit";
      c.shadowColor = "#08101a";
      c.shadowBlur = 5;
      text(
        c,
        controls +
          "      " +
          keys.camera +
          "   View      " +
          keys.pause +
          "   Pause",
        w / 2,
        h - 20,
        11,
        cream,
        600,
        "center",
      );
      c.shadowBlur = 0;
    }
  }
}
