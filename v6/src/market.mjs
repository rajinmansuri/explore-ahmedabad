import * as T from "../../dist/vendor/three.module.min.js";
import { board, paint } from "../../dist/district.mjs";
import { randomStream } from "../../dist/plots.mjs";
import { gate, square, stalls, signal, stopLine } from "./world.mjs";
const pi = Math.PI;
const brick = new T.BoxGeometry(),
  face = new T.PlaneGeometry(),
  round = new T.CylinderGeometry(0.5, 0.5, 1, 12),
  fruit = new T.IcosahedronGeometry(0.5, 1);

export function buildMarket(renderer) {
  const b = renderer.blocks,
    rng = randomStream("Bhadra-evening");
  const put = (x, y, z, w, h, d, c, geo = brick, a = 0, range = 90, mat) =>
    b.put(geo, c, x, y, z, w, h, d, a, range, mat);
  const luminous = new T.MeshBasicMaterial({ color: 0xffdb94 });
  const signs = [
    board("પતંગ બજાર", "REVA  •  KITE PAPER", "#8c3430"),
    board("ઇકબાલ પતંગ", "IQBAL  •  HANDMADE KITES", "#15524d"),
    board("નિશા ભાજી પાવ", "NISHA  •  BHAJI PAV     ₹35", "#964428"),
    board("રંગોળી કાપડ", "RANGOLI  •  COTTON PRINTS", "#283953"),
    board("ફળ બજાર", "FRESH FRUIT", "#466341"),
    board("મસાલા ઢોસા", "BUTTER DOSA", "#ae5426"),
    board("જલેબી", "FRESH JALEBI", "#994228"),
    board("કુલ્ફી", "KESAR KULFI", "#285b51"),
    board("બાંધણી", "BANDHANI", "#793553"),
    board("ખમણ", "KHAMAN", "#b97932"),
    board("કાચી કેરી", "MANGO  •  LIME", "#576239"),
    board("ઘૂઘરા", "HOT GHUGHRA", "#82312c"),
  ];
  const fabric = ["#992b32", "#14665f", "#d37c31", "#285577", "#738943"];
  // Raised stone and market carts along the public square.
  put(765, -0.043, -875, 287, 0.09, 34, "#bca58a", brick, 0.077, 245);
  put(square.x, -0.045, square.z, 76, 0.095, 23, "#b6a08a", brick, 0, 245);
  for (const [index, s] of stalls.entries()) {
    const { x, z, a } = s,
      side = a === pi ? 1 : -1,
      type = index < 3 ? index : 3 + ((index * 5 + Math.floor(index / 7)) % 9);
    const part = (dx, y, dz, w, h, d, col, geo = brick, mat, range = 75) =>
      put(x + dx, y, z + dz * side, w, h, d, col, geo, 0, range, mat);
    const color = fabric[type % 5];
    part(0, 0.63, 0.28, 3.52, 0.72, 0.87, color);
    part(0, 0.997, 0.28, 3.63, 0.064, 1, "#ba875d");
    part(0, 1.23, -0.76, 3.52, 2.32, 0.09, "#6f4e36");
    for (const k of [-1, 1]) {
      part(k * 1.69, 1.3, 0.67, 0.054, 2.65, 0.054, "#50443e", round);
      part(k * 1.38, 0.23, 0.39, 0.13, 0.45, 0.45, "#292832");
      part(k * 1.38, 0.225, 0.39, 0.15, 0.28, 0.28, "#988a7a");
      part(k * 1.46, 2.25, 0.7, 0.105, 0.15, 0.105, "#ffffff", fruit, luminous);
    }
    part(0, 2.63, 0, 3.87, 0.14, 2.55, color);
    for (let j = 0; j < 13; j++)
      part(
        (j - 6) * 0.297,
        2.472,
        1.24,
        0.299,
        0.24,
        0.073,
        j % 3 ? color : "#f7e5b0",
      );
    put(
      x,
      3.05,
      z + side * 0.98,
      3.46,
      0.83,
      1,
      "#ffffff",
      face,
      a === pi ? 0 : pi,
      155,
      signs[type],
    );
    part(0, 2.31, 0.29, 1.88, 0.046, 0.053, "#ffffff", brick, luminous);
    for (let j = -2; j <= 2; j++) {
      const u = 0.62 * j;
      if ([4, 6, 10].includes(type)) {
        part(u, 1.11, 0.33, 0.59, 0.18, 0.74, "#70543a");
        for (let f = 0; f < 12; f++)
          part(
            u + ((f % 3) - 1) * 0.17,
            1.24 + 0.055 * rng(),
            0.095 + 0.15 * Math.floor(f / 3),
            0.17,
            0.16,
            0.17,
            ["#ad3024", "#e0961b", "#9aa540"][(j + 2) % 3],
            fruit,
          );
      } else if ([2, 5, 7, 9, 11].includes(type)) {
        part(u, 1.142, 0.37, 0.46, 0.235, 0.46, "#a3977a", round);
        part(
          u,
          1.266,
          0.37,
          0.405,
          0.025,
          0.405,
          j === 1 ? "#b84419" : "#e6ae54",
          round,
        );
        for (let n = 0; n < 4; n++)
          part(
            u + 0.15 * (n % 2) - 0.07,
            1.31,
            0.28 + Math.floor(n / 2) * 0.15,
            0.14,
            0.11,
            0.135,
            "#dfa554",
            fruit,
          );
      } else {
        for (let f = 0; f < 3 + Math.floor(rng() * 3); f++)
          part(
            u,
            1.06 + f * 0.069,
            0.36,
            0.55,
            0.067,
            0.62,
            fabric[(j + f + 3) % 5],
          );
      }
    }
  }
  // Kite displays, loosely strung cloth flags and awning braces.
  const kite = new T.PlaneGeometry(1, 1).rotateZ(Math.PI / 4);
  const cloth = new T.MeshStandardMaterial({
    side: T.DoubleSide,
    roughness: 0.82,
  });
  for (const stall of stalls.slice(0, 2)) {
    for (let j = -2; j <= 2; j++) {
      put(
        stall.x + j * 0.54,
        1.92,
        stall.z - 0.61,
        0.44,
        0.44,
        1,
        fabric[j + 2],
        kite,
        0,
        80,
        cloth,
      );
    }
  }
  for (const [cx, cz, n, interval] of [
    [square.x - 20, square.z, 9, 5],
    [675, -864, 16, 14],
  ]) {
    for (let j = 0; j < n; j++) {
      const u = cx + j * interval,
        v = cz - (interval > 5 ? j * 1.12 : 0);
      for (let side of [-1, 1])
        put(u, 2.61, v + side * 6.65, 0.06, 5.22, 0.06, "#48332d", round);
      if (j % 2 === 1)
        for (let k = -5; k <= 5; k++)
          put(
            u,
            3.63 + 0.035 * k * k,
            v + k,
            0.37,
            0.48,
            1,
            fabric[(k + 5 + j) % 5],
            kite,
            1.57,
            105,
            cloth,
          );
    }
  }
  // Close the vista with a lit arcade across the far side of the square.
  for (let j = -4; j <= 4; j++) {
    const z = square.z + j * 5.4,
      h = 10 + ((j + 4) % 3);
    put(square.x + 43, h / 2, z, 7, h, 5.41, "#946449", brick, 0, 199);
    put(square.x + 39.4, 1.86, z, 0.39, 3.7, 4.68, "#39312d");
    for (let f = 0; f < 2; f++) {
      put(square.x + 39, 4 + f * 3, z, 1.59, 0.18, 5.41, "#4e2f26");
      for (let k = -1; k <= 1; k++)
        put(
          square.x + 39.3,
          5.46 + f * 3,
          z + k * 1.46,
          0.55,
          1.93,
          1,
          k === j % 3 ? "#d28243" : "#352924",
          brick,
          0,
          155,
          k === j % 3 ? luminous : undefined,
        );
    }
  }
  // Festoon cables sag between facing stalls. Each bulb is instanced.
  const cable = (x, z, span, along) => {
    for (let i = 0; i < 25; i++) {
      const t = i / 24 - 0.5,
        h = 3.96 + t * t * 4.8;
      put(
        x + (along ? span * t : 0),
        h,
        z + (along ? 0 : span * t),
        along ? span / 24 + 0.02 : 0.025,
        0.023,
        along ? 0.025 : span / 24 + 0.02,
        "#41382b",
      );
      if (i % 2 === 0)
        put(
          x + (along ? span * t : 0),
          h - 0.087,
          z + (along ? 0 : span * t),
          0.106,
          0.16,
          0.106,
          "#ffffff",
          fruit,
          0,
          155,
          luminous,
        );
    }
  };
  for (let i = -4; i <= 4; i++) cable(square.x + i * 5, square.z, 14, false);
  for (let i = 0; i < 16; i++) cable(675 + i * 14, -864 - i * 1.12, 13, false);
  // Timber balconies and shuttered upper rooms behind the night market.
  for (const side of [-1, 1])
    for (let j = -5; j <= 5; j++) {
      const x = square.x + j * 6.1,
        z = square.z + side * 12.7;
      const h = 8 + 3 * (j % 2 === 0 ? 1 : 0) + rng(),
        c = ["#ba885b", "#c5a27b", "#985942", "#b09b77"][(j + 5) % 4];
      put(x, h / 2, z, 6.08, h, 6.4, c, brick, 0, 245);
      for (let f = 3; f < h - 1; f += 3) {
        const z0 = z - side * 3.3;
        put(x, f, z0, 6.14, 0.21, 1.65, "#68452f");
        put(x, f + 0.84, z0 - side * 0.78, 5.9, 0.085, 0.09, "#50362b");
        for (let i = -2; i <= 2; i++) {
          put(x + i * 1.12, f + 1.29, z0, 0.88, 1.88, 0.14, "#302b2b");
          put(
            x + i * 1.12,
            f + 1.33,
            z0 - side * 0.08,
            0.66,
            1.61,
            0.04,
            rng() < 0.32 ? "#ffffff" : "#515957",
            brick,
            0,
            105,
            rng() < 0.25 ? luminous : undefined,
          );
          put(
            x + i * 1.12 - 0.46,
            f + 1.41,
            z0 - side * 0.71,
            0.095,
            2.76,
            0.13,
            "#553627",
          );
        }
        for (let n = -12; n <= 12; n++)
          put(
            x + n * 0.236,
            f + 0.42,
            z0 - side * 0.78,
            0.055,
            0.79,
            0.052,
            "#68452f",
          );
      }
      put(x, h, z, 6.42, 0.25, 7.3, "#623a2e");
    }
  // Three clear archways, spandrels, stone voussoirs, galleries and parapet.
  const { x, z } = gate;
  const stone = ["#aa704a", "#b87d4e", "#ca925e", "#bb8058"];
  const ledge = (dz, y, length, h, depth, color) =>
    put(x, y, z + dz, depth, h, length, color, brick, 0, 245);
  for (const d of [-11.6, -4, 4, 11.6]) {
    ledge(d, 5, 2.65, 10, 5.5, stone[0]);
    for (let j = 0; j < 15; j++)
      ledge(d, j * 0.495 + 0.27, 2.5, 0.472, 5.54, stone[j % 4]);
    for (let y of [0.25, 0.67, 5.66, 5.97, 7.77])
      ledge(d, y, 2.89, 0.17, 5.93, stone[2]);
  }
  for (let dz of [-7.8, 0, 7.8]) {
    const rise = dz === 0 ? 3.8 : 2.88;
    // Extrude the actual opening so that the soffit remains smooth in close-up.
    const arch = (width, height, depth, colour) => {
      const sh = new T.Shape();
      sh.moveTo(-width, 5.82);
      sh.quadraticCurveTo(-width, 5.82 + height * 0.6, 0, 5.82 + height);
      sh.quadraticCurveTo(width, 5.82 + height * 0.6, width, 5.82);
      sh.lineTo(width, 10.31);
      sh.lineTo(-width, 10.31);
      sh.closePath();
      const geo = new T.ExtrudeGeometry(sh, {
        depth,
        bevelEnabled: false,
        curveSegments: 18,
      }).rotateY(Math.PI / 2);
      const m = new T.Mesh(
        geo,
        new T.MeshStandardMaterial({ color: colour, roughness: 0.85 }),
      );
      m.position.set(x - depth * 0.5, 0, z + dz);
      m.castShadow = m.receiveShadow = true;
      renderer.world.add(m);
    };
    arch(2.7, rise, 5.52, stone[2]);
    arch(2.82, rise + 0.27, 5.67, stone[0]);
    arch(2.96, rise + 0.46, 5.82, stone[1]);
    for (const s of [-1, 1]) {
      put(x + s * 3, 10.4, z + dz, 1.51, 0.3, 4.62, stone[0], brick, 0, 245);
      for (let n = -2; n <= 2; n++)
        put(
          x + s * 3.4,
          11.49,
          z + dz + n * 0.86,
          0.21,
          2.1,
          0.13,
          stone[2],
          brick,
          0,
          245,
        );
      put(
        x + s * 3.27,
        12.54,
        z + dz,
        1.45,
        0.17,
        4.79,
        stone[2],
        brick,
        0,
        245,
      );
    }
  }
  ledge(0, 11.52, 25.75, 2.48, 5.5, stone[0]);
  for (let j = -12; j <= 12; j++) {
    for (let k of [-1, 1])
      put(
        x + 2.77 * k,
        11.52,
        z + j,
        0.09,
        1.51,
        0.63,
        "#44332b",
        brick,
        0,
        199,
      );
    ledge(j, 13.51, 0.61, 1, 5.6, stone[1]);
  }
  for (let y of [9.97, 10.22, 12.78, 13.09])
    ledge(0, y, 26.51, 0.17, 6.19, stone[2]);
  // Road furniture and transverse paint on the northbound carriageway.
  put(signal.x - 4, 2.23, signal.z, 0.14, 4.6, 0.14, "#413e38", round);
  put(signal.x - 2.38, 4.48, signal.z, 3.39, 0.13, 0.15, "#363536");
  put(signal.x - 1, 3.94, signal.z, 0.68, 1.87, 0.46, "#28292b");
  put(signal.x, 0.069, stopLine, 6.78, 0.018, 0.24, "#f8ead4");
  for (let j = -4; j <= 4; j++)
    put(
      signal.x + j * 0.76,
      0.07,
      stopLine - 2.59,
      0.39,
      0.015,
      2.98,
      "#dddbca",
    );
  const lamps = ["red", "amber", "green"].map((name, i) => {
    const m = new T.Mesh(
      new T.SphereGeometry(0.205, 14, 9),
      new T.MeshBasicMaterial(),
    );
    m.position.set(signal.x - 1, 4.5 - i * 0.55, signal.z + 0.21);
    renderer.scene.add(m);
    return { m, name };
  });
  const pool = paint(128, 128, (c) => {
    const grad = c.createRadialGradient(64, 64, 1, 64, 64, 64);
    grad.addColorStop(0, "rgba(255,170,68,.51)");
    grad.addColorStop(1, "rgba(255,149,40,0)");
    c.fillStyle = grad;
    c.fillRect(0, 0, 128, 128);
  });
  const glow = new T.MeshBasicMaterial({
    map: pool,
    transparent: true,
    depthWrite: false,
  });
  for (const s of stalls) {
    const m = new T.Mesh(new T.PlaneGeometry(8.5, 7), glow);
    m.position.set(s.x, 0.094, s.z + (s.a === pi ? 1 : -1));
    m.rotation.x = -pi / 2;
    renderer.world.add(m);
  }
  const lights = [-1, 1].map(() => {
    const l = new T.PointLight("#ffb765", 0, 12, 1.5);
    renderer.scene.add(l);
    return l;
  });
  return (phase, night, p) => {
    for (const { m, name } of lamps)
      m.material.color.set(
        name === phase
          ? { red: "#ff2314", amber: "#ffbf2b", green: "#00ff88" }[name]
          : "#393c37",
      );
    signs.forEach((m) => (m.emissiveIntensity = night ? 0.95 : 0.19));
    glow.opacity = night ? 0.9 : 0.08;
    lights.forEach((l, i) => {
      l.position.set(p.x, 3.28, p.z + (i ? 3.5 : -3.5));
      l.visible = night;
      l.intensity = night && p.x > 620 && p.z < -766 ? 23 : 0;
    });
  };
}
