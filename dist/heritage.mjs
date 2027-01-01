// Original architectural studies. Coordinates follow the extract and details are interpreted.
import * as T from "./vendor/three.module.min.js";
import { paint } from "./district.mjs";
import { randomStream } from "./plots.mjs";
export function heritage(world, map, { mat, box, rod, cylinder, mesh, sign }) {
  const pi = Math.PI,
    rng = randomStream("ashlar");
  const sand = mat("#bc7a50"),
    dusk = mat("#8c5237"),
    edge = mat("#d6a375"),
    iron = mat("#394345", 0.56, 0.43),
    black = mat("#231e1b"),
    cement = mat("#c2b69e"),
    pale = mat("#ebd2a5"),
    steel = mat("#544238", 0.57, 0.4),
    glass = mat("#344447", 0.22, 0.36);
  function group(x, z, yaw) {
    const g = new T.Group();
    world.add(g);
    g.position.set(x, 0, z);
    g.rotation.y = yaw;
    return g;
  }
  function beam(g, m, x, y, z, X, Y, Z, r) {
    rod(g, new T.Vector3(x, y, z), new T.Vector3(X, Y, Z), r, m, 7);
  }
  const stone = paint(512, 512, (c) => {
    c.fillStyle = "#8c6546";
    c.fillRect(0, 0, 512, 512);
    for (let j = 0; j < 16; j++)
      for (let i = -1; i < 8; i++) {
        c.fillStyle =
          "hsl(" + (26 + rng() * 3) + ", 40%, " + (52 + rng() * 8) + "%)";
        c.fillRect(i * 64 + (j % 2) * 32, j * 32, 63, 31);
      }
    for (let j = 0; j < 13000; j++) {
      c.fillStyle = rng() > 0.4 ? "#4422001a" : "#ffdcaa22";
      c.fillRect(rng() * 512, rng() * 512, 1 + rng() * 3, 1 + rng() * 2);
    }
  });
  stone.wrapS = stone.wrapT = T.RepeatWrapping;
  stone.repeat.set(2, 1);
  const wall = new T.MeshStandardMaterial({ map: stone, roughness: 0.91 });
  // Sabarmati retaining wall. The river sits below the bridge decks.
  for (const p of map.water)
    for (let i = 1; i < p.length; i++) {
      const [x, z] = p[i - 1],
        [X, Z] = p[i];
      if (Math.abs(z - Z) < 0.2) continue;
      const o = group((X + x) / 2, (Z + z) / 2, Math.atan2(x - X, z - Z));
      box(
        o,
        0.43,
        3.3,
        Math.hypot(X - x, Z - z) + 0.4,
        0,
        -1.62,
        0,
        cement,
        false,
      );
    }
  // Flanking road decks and pedestrian steel trusses.
  for (const r of map.roads) {
    if (
      ![
        "605630971",
        "29376004",
        "172926521",
        "142748770",
        "140028906",
      ].includes(r.id)
    )
      continue;
    const old = r.id === "605630971";
    const a = r.path[0],
      b = r.path.at(-1),
      l = Math.hypot(b[0] - a[0], b[1] - a[1]),
      n = Math.round(l / 23.4),
      pitch = l / n;
    function sample(f) {
      const x = a[0] + (b[0] - a[0]) * f;
      let i = 1;
      while (i < r.path.length - 1 && (r.path[i][0] - x) * (b[0] - a[0]) < 0)
        i++;
      const [X, Z] = r.path[i - 1],
        [u, v] = r.path[i];
      return [x, Z + ((v - Z) * (x - X)) / (u - X)];
    }
    const width = old ? 6.86 : r.type === "primary" ? 9.6 : 8.7;
    for (let j = 0; j < n; j++) {
      const [x, z] = sample(j / n),
        [X, Z] = sample((j + 1) / n);
      const g = group(x, z, Math.atan2(X - x, Z - z)),
        len = Math.hypot(X - x, Z - z);
      box(
        g,
        width,
        0.43,
        len + 0.2,
        0,
        -0.232,
        len * 0.5,
        old ? steel : cement,
      );
      box(g, width - 0.79, 0.62, 0.91, 0, -0.65, 0, cement);
      for (let s of [-1, 1]) {
        const k = s * (width * 0.5 - 0.17);
        cylinder(g, 0.59, 0.82, 2.8, k * 0.66, -1.69, 0, cement, 10);
        if (!old) {
          if (j < 4 || j >= n - 2) continue;
          box(g, 0.32, 0.44, len + 0.04, k, 0.222, len / 2, cement);
          for (let y of [0.65, 0.94]) beam(g, iron, k, y, 0, k, y, len, 0.038);
          for (let h = 0; h < 8; h++)
            box(g, 0.09, 0.64, 0.11, k, 0.68, (h * len) / 8, iron);
          if (s === 1 && j % 2 === 0) {
            beam(g, iron, k, 0, 0, k, 6.3, 0, 0.072);
            beam(g, iron, k, 6.3, 0, k - 1.55, 6.63, 0, 0.052);
            box(g, 0.78, 0.14, 0.23, k - 1.57, 6.62, 0, pale);
          }
          continue;
        }
        const rise = (t) => 0.51 + 4.68 * 4 * t * (1 - t);
        box(g, 0.37, 0.38, len, k, 0.22, len / 2, steel);
        for (let i = 0; i < 10; i++) {
          const v = i / 10,
            w = (i + 1) / 10,
            h = rise(v),
            H = rise(w);
          beam(g, iron, k, h, v * len, k, H, w * len, 0.144);
          beam(g, iron, k, 0.35, v * len, k, h, v * len, 0.076);
          beam(
            g,
            steel,
            k,
            i < 5 ? 0.38 : h,
            v * len,
            k,
            i < 5 ? H : 0.38,
            w * len,
            0.067,
          );
          if (s === 1 && i >= 4 && i <= 6)
            beam(g, iron, k, h, v * len, -k, h, v * len, 0.087);
        }
      }
    }
  }
  // Bhadra's east-facing gate in local facade coordinates.
  const f = group(613, -845, pi / 2 - 0.023);
  function arch(g, x, y, z, w, h, m) {
    const p = new T.Shape(),
      r = w * 0.5;
    p.moveTo(-r, 0);
    p.lineTo(-r, h * 0.58);
    p.quadraticCurveTo(-r, h * 0.839, 0, h);
    p.quadraticCurveTo(r, h * 0.839, r, h * 0.58);
    p.lineTo(r, 0);
    p.closePath();
    mesh(
      new T.ExtrudeGeometry(p, {
        depth: 0.088,
        bevelEnabled: false,
        curveSegments: 10,
      }),
      m,
      g,
      x,
      y,
      z,
    );
  }
  box(f, 82, 10.48, 64, 0, 5.24, -32, wall);
  box(f, 32, 14.6, 5, 0, 7.3, -1, wall);
  box(f, 14.6, 16.8, 4, 0, 8.4, 0.52, sand);
  for (const s of [-1, 1]) {
    const x = s * 12.46;
    cylinder(f, 5.72, 6.28, 15.7, x, 7.84, 1.03, wall, 32);
    for (let y of [1.2, 1.53, 6.97, 7.32, 13.98, 14.58, 15.48])
      cylinder(
        f,
        6.19 - y * 0.016,
        6.29 - y * 0.016,
        0.21,
        x,
        y,
        1.03,
        y === 14.58 ? dusk : edge,
        32,
      );
    for (let i = 0; i < 24; i++) {
      let t = (pi * i) / 12;
      box(
        f,
        0.79,
        0.94,
        0.69,
        x + 5.35 * Math.sin(t),
        16,
        1.03 + 5.35 * Math.cos(t),
        sand,
      ).rotation.y = t;
    }
    for (let j = 0; j < 5; j++) {
      let a = j * 0.52 - 1.04;
      box(
        f,
        0.38,
        1.32,
        0.13,
        x + 5.92 * Math.sin(a),
        10.83,
        1.03 + 5.92 * Math.cos(a),
        black,
      ).rotation.y = a;
    }
    for (let k = 0; k < 5; k++) {
      let u = s * (19 + k * 4.49);
      arch(f, u, 0.01, 0.12, 3.84, 5.96, dusk);
      arch(f, u, 0.01, 0.22, 3.4, 5.6, black);
      arch(f, u, 7.27, 0.12, 1.16, 2.04, black);
    }
    for (let j = 0; j < 3; j++)
      box(
        f,
        0.32,
        13.91,
        0.54,
        s * (5.63 + j * 0.54),
        7.12,
        2.48,
        j === 1 ? edge : dusk,
      );
  }
  for (let [w, h, c, k] of [
    [10.8, 13.2, edge, 2.61],
    [10.3, 12.94, dusk, 2.73],
    [9.74, 12.6, sand, 2.84],
    [9.11, 12.3, edge, 2.95],
    [8.66, 12.01, black, 3.07],
  ])
    arch(f, 0, 0.03, k, w, h, c);
  for (let y of [13.67, 14.1, 16.43, 16.8])
    box(f, 14.78, 0.23, 0.95, 0, y, 2.69, edge);
  for (let i = -4; i <= 4; i++)
    arch(f, i * 1.48, 14.36, 2.56, 0.84, 1.65, black);
  box(f, 5.88, 4.48, 2.5, 0, 18.74, 1.2, wall);
  box(f, 6.26, 0.36, 3.03, 0, 21, 1.21, edge);
  for (let i = -2; i <= 2; i++)
    box(f, 0.72, 0.85, 1.1, i * 1.22, 21.48, 1.72, sand);
  for (let [r, z, m] of [
    [1.94, 2.58, black],
    [1.74, 2.7, pale],
  ])
    cylinder(f, r, r, 0.18, 0, 18.84, z, m, 48).rotation.x = pi / 2;
  for (let j = 0; j < 12; j++) {
    const a = (j * pi) / 6;
    box(
      f,
      0.11,
      0.33,
      0.08,
      1.42 * Math.sin(a),
      18.84 + 1.42 * Math.cos(a),
      2.84,
      black,
    ).rotation.z = -a;
  }
  beam(f, black, 0, 18.84, 2.91, -0.84, 19.23, 2.91, 0.079);
  beam(f, black, 0, 18.84, 2.91, 0.43, 20, 2.91, 0.055);
  // Tagore Hall. Each double fold has two tilted concrete planes and a cast shadow.
  const hall = group(-460.6, 390.5, -0.311);
  box(hall, 58, 16.3, 30, 0, 8.18, 0, glass);
  for (let j = -7; j <= 7; j++) {
    let x = j * 3.94;
    for (let s of [-1, 1]) {
      for (let k of [-1, 1]) {
        box(
          hall,
          2.75,
          17,
          0.19,
          x + k * 0.98,
          8.53,
          s * 15.98,
          cement,
        ).rotation.y = s * k * 0.752;
        box(
          hall,
          2.75,
          0.19,
          33.84,
          x + k * 0.98,
          17.88,
          0,
          cement,
        ).rotation.z = -k * 0.752;
      }
      box(hall, 1.1, 13.2, 0.18, 29.19 * s, 9, j * 1.84, edge);
    }
  }
  for (let s of [-1, 1])
    box(hall, 3.58, 0.24, 29.57, s * 30.1, 4.07, 0, cement);
  sign(hall, "TAGORE HALL", 3, -19.64, pi, "ટાગોર હોલ");
  // Produce tables at the north edge of the Jamalpur market.
  const fruit = [
      mat("#bd4428"),
      mat("#e49a34"),
      mat("#81902f"),
      mat("#87a844"),
    ],
    cloth = [mat("#ac4533"), mat("#d39236"), mat("#1c7568")];
  for (let j = 0; j < 6; j++) {
    const g = group(491 + 4 * j, 537 - 1.9 * j, pi - 0.43);
    box(g, 3.94, 0.104, 2.87, 0, 2.45, 0.12, cloth[j % 3]).rotation.x = 0.11;
    for (let s of [-1, 1])
      box(g, 0.06, 2.41, 0.06, s * 1.83, 1.19, 0.78, steel);
    box(g, 3.5, 0.84, 1.19, 0, 0.43, 0, steel);
    for (let i = 0; i < 4; i++) {
      box(g, 0.83, 0.23, 0.85, i * 0.85 - 1.27, 0.956, 0, dusk);
      for (let a = 0; a < 12; a++)
        mesh(
          new T.IcosahedronGeometry(0.118, 1),
          fruit[(i + j) % 4],
          g,
          i * 0.85 - 1.58 + (a % 4) * 0.195,
          1.09 + rng() * 0.074,
          Math.floor(a / 4) * 0.21 - 0.21,
        );
    }
  }
}
