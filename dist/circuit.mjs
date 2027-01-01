import * as T from "./vendor/three.module.min.js";
import { board, paint, foliage } from "./district.mjs";
import { randomStream } from "./plots.mjs";
import { places } from "./story.mjs";
import {
  base,
  block,
  point,
  red,
  poseAt,
  fleet,
  coats,
  paints,
} from "./trip.mjs";

const box = new T.BoxGeometry(),
  round = new T.CylinderGeometry(1, 1, 1, 9),
  crown = new T.IcosahedronGeometry(1, 1),
  flat = new T.PlaneGeometry();
const PI = Math.PI;
const paintMat = new T.MeshStandardMaterial({ roughness: 0.83 });
const glassMat = new T.MeshStandardMaterial({
  color: "#8ab6c5",
  roughness: 0.23,
  metalness: 0.26,
  emissive: "#f8b254",
  emissiveIntensity: 0,
});
const litMat = new T.MeshBasicMaterial({ color: "#ffdf97" });
const wood = "#6c3626",
  ivory = "#f7db9f",
  slate = "#22393e";
const colors = [
  "#d6473a",
  "#178c8b",
  "#ffb438",
  "#1f587b",
  "#da547e",
  "#68ae63",
];
const signs = [
  ["રવિ પતંગ", "RAVI KITES"],
  ["ગરમ ચા", "MASALA CHAI"],
  ["કાપડ બજાર", "COTTON MARKET"],
  ["મીઠાઈ ઘર", "SWEET SHOP"],
  ["જલેબી ફાફડા", "FAFDA & JALEBI"],
  ["ફૂલ બજાર", "FLOWER MARKET"],
  ["દવાખાનું", "CLINIC"],
  ["ગરબા", "GARBA GROUND"],
  ["ચિત્ર મંદિર", "CHITRA CINEMA"],
  ["છાપખાનું", "PRINT WORKS"],
  ["સાયકલ", "CYCLE WORKS"],
  ["વાસણ ભંડાર", "BRASS HOUSE"],
];
let leaves;
const lamps = new T.MeshBasicMaterial({ color: "#ffd997" });
function add(parent, geo, material, x, y, z, w = 1, h = 1, d = 1, rot = 0) {
  const o = new T.Mesh(geo, material);
  o.position.set(x, y, z);
  o.scale.set(w, h, d);
  o.rotation.y = rot;
  parent.add(o);
  return o;
}
function batch(g) {
  const batches = new Map(),
    tmp = new T.Object3D();
  function part(
    c,
    x,
    y,
    z,
    w,
    h,
    d,
    geo = box,
    mat = paintMat,
    ry = 0,
    rz = 0,
    rx = 0,
  ) {
    const key = geo.id + "-" + mat.id;
    if (!batches.has(key)) batches.set(key, { geo, mat, parts: [] });
    tmp.position.set(x, y, z);
    tmp.scale.set(w, h, d);
    tmp.rotation.set(rx, ry, rz, "YXZ");
    tmp.updateMatrix();
    batches.get(key).parts.push([tmp.matrix.clone(), new T.Color(c)]);
  }
  function finish() {
    for (const { geo, mat, parts } of batches.values()) {
      const m = new T.InstancedMesh(geo, mat, parts.length);
      parts.forEach(([matrix, color], i) => {
        m.setMatrixAt(i, matrix);
        m.setColorAt(i, color);
      });
      m.castShadow = mat === paintMat;
      m.receiveShadow = true;
      m.computeBoundingSphere();
      g.add(m);
    }
  }
  return [part, finish];
}
const styleFor = (i) =>
  [0, 3, 4, 1, 2, 3, 3, 2, 4, 2, 1, 0, 2, 2, 2, 3, 0, 2, 4, 1, 4, 3, 1, 4, 3][
    i
  ];
function facade(index) {
  const rnd = randomStream("store" + index);
  const tex = paint(512, 512, (c) => {
    const cols = ["#debb86", "#e3c8a8", "#d69766", "#99b1b2", "#a85538"];
    c.fillStyle = cols[index];
    c.fillRect(0, 0, 512, 512);
    for (let t = 0; t < 3500; t++) {
      c.fillStyle = "rgba(57,31,12," + rnd() * 0.065 + ")";
      c.fillRect(rnd() * 512, rnd() * 512, rnd() * 28, 1 + rnd() * 5);
    }
    for (let j = 0; j < 4; j++) {
      for (let i = 0; i < 4; i++) {
        const x = i * 128,
          y = j * 128;
        c.fillStyle = "#333934";
        c.fillRect(x + 18, y + 20, 94, 88);
        c.fillStyle =
          index === 2 ? "#754b36" : index === 3 ? "#446979" : "#32525d";
        c.fillRect(x + 23, y + 24, 84, 80);
        c.fillStyle = "rgba(213,218,201,.24)";
        c.fillRect(x + 25, y + 25, 80, 29 + rnd() * 33);
        c.fillStyle = "#e4bf87";
        c.fillRect(x + 63, y + 24, 4, 80);
        if (index === 2) {
          c.fillStyle = wood;
          for (let j = 0; j < 4; j++)
            c.fillRect(x + 26 + j * 20, y + 24, 5, 80);
        }
        c.fillStyle = "#443323";
        c.fillRect(x + 12, y + 14, 104, 9);
        c.fillStyle = "#fae7c5";
        c.fillRect(x + 12, y + 12, 104, 6);
      }
      c.fillStyle = "#f1d8af";
      c.fillRect(0, 124 + j * 128, 512, 4);
    }
  });
  return new T.MeshStandardMaterial({ map: tex, roughness: 0.85 });
}
function buildTile(style, seed, mats, labels) {
  const g = new T.Group(),
    [put, finish] = batch(g),
    r = randomStream("pol" + seed);
  const brick = style === 4,
    old = style === 2,
    modern = style === 3,
    green = style === 1,
    water = style === 0;
  const tints = ["#dba580", "#dfc196", "#a9765e", "#f9e9d0", "#aacac0"];
  // Modules occupy 130 m. Clear the last 22 m at every junction.
  for (const s of [-1, 1]) {
    const edge = s * 7.2;
    put("#c8bdaa", s * 11.1, 0.003, 0, 8.1, 0.21, 130);
    for (let i = 0; i < 43; i++)
      put(
        i % 2 ? "#f7eacc" : "#2c3736",
        s * 7.16,
        0.124,
        i * 3 - 63,
        0.24,
        0.25,
        2.99,
      );
    for (let j = 0; j < 9; j++) {
      const z = (j - 4) * 13,
        gate = Math.abs(z) > 40;
      if (!gate && !(water && s === 1) && !(green && j % 2)) {
        const height = old
          ? 7 + r() * 5
          : modern
            ? 18 + r() * 19
            : brick
              ? 9 + r() * 5
              : 10 + r() * 10;
        const hue = tints[Math.floor(r() * 5)],
          accent = colors[Math.floor(r() * colors.length)];
        put(
          "#fdfbf8",
          s * 24,
          height / 2,
          z,
          18,
          height,
          12 + r() * 0.94,
          box,
          mats[style],
        );
        put(hue, s * 23, height + 0.12, z, 17, 0.37, 12.8);
        put(slate, s * 22, height + 1, z, 0.98, 1.88, 0.98, round);
        put("#d0c9a7", s * 22, height + 2, z, 1.05, 0.1, 1.05, round);
        const shops = 1 + Math.floor(r() * 2);
        for (let b = 0; b < shops; b++) {
          const at = z + (b + 0.5 - shops / 2) * 5.85,
            w = shops === 1 ? 11 : 5.75;
          put("#172e2c", s * 14.97, 1.59, at, 0.2, 3, w);
          for (let t of [-1, 1]) {
            put(
              old ? wood : "#d7b978",
              s * 14.68,
              1.65,
              at + t * (w * 0.48),
              0.43,
              3.3,
              0.27,
            );
            put(
              "#dfca90",
              s * 14.64,
              0.31,
              at + t * w * 0.48,
              0.63,
              0.54,
              0.46,
            );
          }
          put(accent, s * 14.09, 3.19, at, 1.97, 0.14, w);
          for (let k = -3; k <= 3; k++)
            put(
              k % 2 ? accent : "#ffeac1",
              s * 13.13,
              3.01,
              at + (k * w) / 7,
              0.1,
              0.32,
              w / 7,
            );
          put(
            "#ffffff",
            s * 14.36,
            3.99,
            at,
            Math.min(5.7, w - 0.06),
            1.37,
            1,
            flat,
            labels[(seed + j + b * 3 + (s + 1) * 2) % labels.length],
            (-s * PI) / 2,
          );
          if (r() > 0.62) {
            put("#668176", s * 14.75, 1.37, at, 0.28, 2.59, w - 0.68);
            for (let k = 0; k < 7; k++)
              put(
                "#455650",
                s * 14.57,
                0.47 + k * 0.32,
                at,
                0.06,
                0.04,
                w - 0.72,
              );
          } else {
            put(wood, s * 13.82, 0.48, at, 1.1, 0.84, w * 0.68);
            put("#eee4c5", s * 13.82, 0.91, at, 1.16, 0.08, w * 0.72);
            for (let k = 0; k < 7; k++)
              put(
                colors[(k + seed) % 6],
                s * 13.65,
                1.1,
                at + (k - 3) * 0.42,
                0.15,
                0.22,
                0.16,
                round,
              );
          }
        }
        for (let t of [-1, 1]) {
          put(wood, s * 14.9, 3.86, z + t * 6, 0.42, 7.6, 0.25);
          if (old) {
            put(wood, s * 14.24, 5.71, z + t * 3.1, 1.78, 2.51, 5.68);
            put("#392e26", s * 13.31, 5.95, z + t * 3.1, 0.08, 1.8, 4.82);
            for (let k = -5; k <= 5; k++)
              put(
                "#c48651",
                s * 13.21,
                5.9,
                z + t * 3.1 + k * 0.45,
                0.15,
                1.83,
                0.11,
              );
            for (let dy of [4.6, 5.27, 6.92])
              put("#cf9960", s * 13.23, dy, z + t * 3.1, 0.31, 0.14, 5.19);
            put("#944630", s * 14.2, 7.21, z + t * 3.1, 2.72, 0.24, 6.1);
          } else if (!brick) {
            for (let h = 5.18; h < height - 1.75; h += 4.5) {
              put(hue, s * 14.26, h, z + t * 3.07, 1.8, 0.23, 5.48);
              put(
                "#62878c",
                s * 13.43,
                h + 0.54,
                z + t * 3.07,
                0.08,
                0.84,
                5.38,
                box,
                glassMat,
              );
              put(slate, s * 13.43, h + 0.99, z + t * 3.07, 0.08, 0.054, 5.41);
              if (r() > 0.65)
                put(
                  accent,
                  s * 13.34,
                  h + 0.66,
                  z + t * 3.18,
                  0.08,
                  0.81,
                  1.48,
                );
            }
          }
        }
        if (brick && j === 3) {
          put("#953d2a", s * 29, 15, z, 1.64, 30, 1.64, round);
          for (let h = 22; h < 31; h += 3)
            put("#efc291", s * 29, h, z, 1.7, 0.9, 1.7, round);
        }
      }
      if ((green || water || j % 3 !== 1) && !gate) {
        for (let n = 0; n < (green ? 4 : 1); n++) {
          const x = s * (10.5 + n * 5),
            a = z + r() * 4 - 2;
          put("#784828", x, 2.61, a, 0.19, 5.19, 0.19, round);
          leaves ??= foliage();
          for (let k = 0; k < 5; k++) {
            const tx = x + Math.cos(k * 2) * 1.12,
              ty = 5.1 + r() * 1.7,
              tz = a + Math.sin(k * 2) * 1.24;
            put("#425733", tx, ty, tz, 1.14, 1.29, 1.2, crown);
            for (let l = 0; l < 3; l++)
              put(
                "#f1f3d4",
                tx,
                ty,
                tz,
                4.92,
                4.8,
                1,
                flat,
                leaves,
                (l * PI) / 3 + 0.13 * k,
                0,
                l === 2 ? 0.96 : 0,
              );
          }
        }
      }
      if (j % 2 === 1) {
        put("#455457", s * 8.59, 3.92, z, 0.071, 7.88, 0.071, round);
        put(slate, s * 7.56, 7.89, z, 2.23, 0.12, 0.14);
        put("#ffdb93", s * 6.51, 7.8, z, 0.87, 0.11, 0.36, box, litMat);
      }
    }
    if (water && s === 1) {
      put("#468393", 49, -0.029, 0, 68, 0.05, 130, box, glassMat);
      for (let j = 0; j < 30; j++)
        put(slate, 14.4, 0.67, j * 4.36 - 63, 0.08, 1.08, 0.09);
      for (let y of [0.45, 1.14]) put(slate, 14.4, y, 0, 0.12, 0.08, 130);
      for (let j = 0; j < 10; j++)
        put(
          "#a1c6bd",
          23 + r() * 32,
          0.01,
          r() * 120 - 60,
          0.22,
          0.018,
          6 + r() * 9,
        );
    }
    if (green) put("#71945a", s * 36, -0.04, 0, 44, 0.1, 130);
    for (let i = -2; i <= 2; i++)
      put(
        tints[(i + 5 + seed) % 5],
        s * 96,
        3,
        i * 23,
        25,
        15 + r() * 43,
        22,
        box,
        mats[modern ? 3 : 1],
      );
  }
  // Painted centre divider, lane dashes and suspended pennants.
  for (let i = -7; i <= 7; i++) {
    for (let side of [-1, 1])
      put("#f6e7c3", side * 3.55, 0.062, i * 8.6, 0.11, 0.014, 3.5);
  }
  put("#edc06b", 0, 0.055, 0, 0.18, 0.01, 130);
  for (let z of [-26, 26]) {
    put("#3b4144", 0, 7.44, z, 21, 0.045, 0.044);
    for (let i = -13; i <= 13; i++) {
      const h = 7.18 + 0.0036 * i * i;
      put(
        colors[(i + seed + 18) % 6],
        i * 0.65,
        h,
        z,
        0.41,
        0.41,
        0.052,
        box,
        lamps,
        0,
        0.785,
      );
    }
  }
  finish();
  return g;
}
function trackedGroup(parent) {
  const g = new T.Group();
  parent.add(g);
  return g;
}
function prop(parent, type) {
  const g = trackedGroup(parent),
    [p, done] = batch(g);
  if (type === "stamp") {
    p("#ffbf31", 0, 1.38, 0, 0.96, 0.96, 0.15, box, litMat, 0, PI / 4);
    p("#743617", 0, 1.38, 0.088, 0.52, 0.52, 0.016, box, paintMat, 0, PI / 4);
    p("#ffcf40", 0, 1.38, 0.115, 0.24, 0.24, 0.015, box, litMat);
    for (let i = 0; i < 4; i++)
      p("#ffd45c", 0, 0.41 + i * 0.1, 0, 0.09, 0.09, 0.09);
  } else if (type === "energy") {
    p("#18aa78", 0, 1, 0, 1.05, 1.53, 0.44);
    p("#b3ffce", 0, 1.04, 0.24, 0.78, 0.185, 0.06, box, litMat);
    p("#b3ffce", 0, 1.04, 0.24, 0.18, 0.78, 0.06, box, litMat);
  } else if (type === "cone") {
    for (let i = -1; i <= 1; i++) {
      p("#413534", i * 0.82, 0.13, 0, 0.63, 0.15, 0.62);
      p(
        "#ed431e",
        i * 0.82,
        0.58,
        0,
        0.29,
        0.86,
        0.29,
        new T.CylinderGeometry(0.15, 1, 1, 10),
      );
      p("#ffe7b4", i * 0.82, 0.54, 0, 0.21, 0.16, 0.21, round, litMat);
    }
  } else if (type === "crack") {
    p("#20181a", 0, 0.082, 0, 2.64, 0.034, 1.78);
    for (let i = -1; i <= 1; i++)
      p("#e79529", i * 0.71, 0.1, 0.68, 0.44, 0.016, 0.16);
  } else {
    p("#fff3d7", 0, 0.076, 0, 6.73, 0.01, 0.46);
    p(slate, -4.8, 3.59, 0, 0.11, 7.2, 0.11, round);
    p(slate, -2.25, 7, 0, 5.38, 0.16, 0.16);
    p("#191a1f", 0, 6.35, 0, 1.08, 2.3, 0.46);
    const lights = (g.userData.lights = []);
    for (let i = 0; i < 2; i++)
      lights.push(
        add(
          g,
          crown,
          new T.MeshBasicMaterial(),
          0,
          6.86 - i,
          0.27,
          0.39,
          0.39,
          0.13,
        ),
      );
    for (let i = -2; i <= 2; i++)
      p("#efe3cc", i * 1.22, 0.061, -3, 0.56, 0.01, 3.71);
    // Municipal checkpoint booth with a striped awning.
    p("#ece4cb", -7.65, 1.32, 0, 2.6, 2.6, 2.46);
    p("#335664", -7.65, 1.76, 0.02, 2.66, 1.08, 2.52);
    p("#be4328", -7.65, 2.72, 0, 2.98, 0.22, 2.75);
    // A uniformed traffic officer stationed beside the booth.
    for (let k of [-1, 1]) {
      p("#806748", -5.78 + 0.105 * k, 0.49, 1.42, 0.15, 0.8, 0.17);
      p("#2a211d", -5.78 + 0.105 * k, 0.115, 1.47, 0.169, 0.12, 0.265);
      p("#b89462", -5.78 + 0.21 * k, 1.22, 1.42, 0.109, 0.29, 0.15);
      p("#985b3c", -5.78 + 0.21 * k, 0.974, 1.42, 0.09, 0.28, 0.125);
    }
    p("#d2b179", -5.78, 1.12, 1.42, 0.39, 0.55, 0.28);
    p("#562c26", -5.78, 0.94, 1.42, 0.4, 0.073, 0.29);
    p("#a76543", -5.78, 1.56, 1.42, 0.125, 0.17, 0.13, crown);
    p("#f4efe1", -5.78, 1.712, 1.44, 0.145, 0.081, 0.15, round);
    p("#382c20", -5.78, 1.68, 1.54, 0.25, 0.023, 0.155);
  }
  done();
  return g;
}
export class Circuit {
  constructor(scene, asphalt, paving) {
    this.root = trackedGroup(scene);
    this.tilePool = [];
    this.active = [];
    const kits = new Map(),
      mats = Array.from({ length: 5 }, (_, i) => facade(i));
    const labels = signs.map(([a, b], i) => board(a, b, colors[i % 6]));
    const cityMat = new T.MeshStandardMaterial({ color: "#bba887" });
    add(
      this.root,
      box,
      cityMat,
      base + 2 * block,
      -0.22,
      base + 2 * block,
      block * 8,
      0.34,
      block * 8,
    ).receiveShadow = true;
    for (let n = 0; n < 25; n++) {
      const a = point(n);
      for (const inc of [1, 5]) {
        if (inc === 1 ? n % 5 === 4 : n >= 20) continue;
        const rot = inc === 1 ? PI / 2 : 0;
        const dx = Math.sin(rot),
          dz = Math.cos(rot);
        const x = a.x + (dx * block) / 2,
          z = a.z + (dz * block) / 2;
        const road = add(
          this.root,
          box,
          asphalt,
          x,
          -0.033,
          z,
          14,
          0.142,
          block + 14,
          rot,
        );
        road.geometry = roadGeo;
        road.receiveShadow = true;
        for (let i = 0; i < 3; i++) {
          const style = styleFor(i === 0 ? n : n + inc);
          const seed = style * 3 + ((i + n) % 3);
          if (!kits.has(seed))
            kits.set(seed, buildTile(style, seed, mats, labels));
          const group = new T.Group();
          for (const mesh of kits.get(seed).children) {
            // Shared geometry and matrices, one visible tile at each street location.
            const clone = new T.InstancedMesh(
              mesh.geometry,
              mesh.material,
              mesh.count,
            );
            clone.instanceMatrix = mesh.instanceMatrix;
            clone.instanceColor = mesh.instanceColor;
            clone.castShadow = mesh.castShadow;
            clone.receiveShadow = true;
            group.add(clone);
          }
          group.position.set(x + dx * (i - 1) * 130, 0, z + dz * (i - 1) * 130);
          group.rotation.y = rot;
          this.root.add(group);
          this.tilePool.push(group);
        }
      }
      const plaza = trackedGroup(this.root);
      plaza.position.set(a.x, 0, a.z);
      const [p, finish] = batch(plaza),
        tone = colors[n % 6];
      // District gateway and a four-sided sign at the approach to each square.
      const sign = board("અમદાવાદ", places[n].toUpperCase(), "#155548");
      for (let i = 0; i < 4; i++) {
        const angle = (PI / 2) * i,
          dx = Math.sin(angle),
          dz = Math.cos(angle);
        if (
          (i === 0 && n >= 20) ||
          (i === 1 && n % 5 === 4) ||
          (i === 2 && n < 5) ||
          (i === 3 && n % 5 === 0)
        )
          continue;
        const u = (x, y, z, w, h, d, c, geo = box, mat = paintMat) =>
          p(c, dx * z + dz * x, y, dz * z - dx * x, w, h, d, geo, mat, angle);
        for (let s of [-1, 1]) {
          u(s * 7.89, 3.92, 12, 0.58, 7.84, 0.58, "#954d2a", round);
          u(s * 7.89, 0.46, 12, 0.8, 0.92, 0.8, ivory, round);
          u(s * 7.89, 7.77, 12, 1.06, 0.91, 1.06, ivory);
        }
        u(0, 8.15, 12, 16.7, 0.53, 0.79, tone);
        u(0, 7.65, 12, 7.14, 1.84, 0.15, "#ffffff", flat, sign);
        for (let b = -7; b <= 7; b++)
          u(
            b,
            8.56,
            12,
            0.36,
            0.36,
            0.36,
            colors[(b + 12 + n) % 6],
            crown,
            litMat,
          );
      }
      for (let s of [-1, 1])
        for (let t of [-1, 1]) {
          const x = s * 19,
            z = t * 19;
          p("#efd9aa", x, 0.066, z, 13, 0.12, 13);
          if (styleFor(n) === 1 || n === 16) {
            p("#78964d", x, 0.16, z, 12, 0.11, 12);
            for (let k = 0; k < 9; k++) {
              p(
                colors[(k + n) % 6],
                x + Math.sin(k * 0.7) * 4,
                0.63,
                z + Math.cos(k * 0.7) * 4,
                0.81,
                0.56,
                0.76,
                crown,
              );
            }
          } else {
            p(wood, x, 2, z, 0.43, 4, 0.43, round);
            p("#b54c33", x, 4, z, 2.1, 0.39, 2.1, round);
            for (let k = -1; k <= 1; k++)
              p(ivory, x + 1.05 * k, 4.69, z, 0.14, 1.35, 0.14, round);
            p(tone, x, 5.77, z, 2.5, 1.27, 2.5, spire);
            p("#ffa23f", x, 6.56, z, 0.17, 0.6, 0.17, round);
          }
        }
      finish();
      this.tilePool.push(plaza);
    }
    this.props = {};
    for (const kind of ["stamp", "crack", "cone", "energy", "light"])
      this.props[kind] = [
        prop(this.root, kind),
        prop(this.root, kind),
        prop(this.root, kind),
      ];
    this.kites = Array.from({ length: 21 }, (_, i) => {
      const g = trackedGroup(this.root);
      const mat = new T.MeshBasicMaterial({
        color: colors[i % 6],
        side: T.DoubleSide,
      });
      add(g, flat, mat, 0, 0, 0, 1.65, 1.65, 0.05).rotation.z = PI / 4;
      for (let k = 0; k < 3; k++)
        add(
          g,
          flat,
          mat,
          Math.sin(k) * 0.1,
          -1.29 - k * 0.31,
          0,
          0.15,
          0.29,
          0.03,
        );
      return g;
    });
  }
  update(r, car, settings, time) {
    const night = settings.time === "night";
    glassMat.emissiveIntensity = night ? 0.62 : 0;
    for (const o of this.tilePool) {
      const x = o.position.x - car.x,
        z = o.position.z - car.z;
      o.visible = x * x + z * z < (settings.quality === "Low" ? 285 : 398) ** 2;
    }
    const used = {};
    for (const pool of Object.values(this.props))
      for (const g of pool) g.visible = false;
    for (const e of r.events) {
      if (e.done || e.at - r.d > 198) continue;
      const i = used[e.kind] || 0;
      used[e.kind] = i + 1;
      const g = this.props[e.kind][i];
      if (!g) continue;
      const p = poseAt(r, e.at, e.lane);
      g.visible = true;
      g.position.set(p.x, 0, p.z);
      g.rotation.y = -p.a;
      if (e.kind === "stamp" || e.kind === "energy") {
        g.position.y = 0.08 * Math.sin(time * 3);
        g.rotation.y += 0.32 * Math.sin(time * 3);
      }
      if (e.kind === "light") {
        const [a, b] = g.userData.lights;
        a.material.color.set(red(e, r) ? "#ff3421" : "#42221b");
        b.material.color.set(red(e, r) ? "#0d392a" : "#20ff89");
      }
    }
    this.kites.forEach((g, i) => {
      const a = i * 2.4,
        t = time * 0.56 + i;
      g.position.set(
        car.x + Math.sin(a) * (33 + i * 2) + Math.cos(t) * 3,
        14 + (i % 7) * 3 + Math.sin(t) * 2,
        car.z + Math.cos(a) * (33 + i * 2) + Math.cos(t) * 2,
      );
      g.lookAt(car.x, 1.4, car.z);
      g.rotateZ(0.34 * Math.sin(t));
    });
  }
}
const spire = new T.ConeGeometry(1, 1, 8);
const roadGeo = box.clone();
const uv = roadGeo.getAttribute("uv");
for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 3, uv.getY(i) * 85);
export function tuneCar(renderer, session) {
  const g = renderer.auto;
  const v = session?.car ?? 0,
    col = session ? paints[session.color] || fleet[v].color : "#00844c",
    shirt = coats[session?.coat ?? 0];
  if (g.userData.configuration === v + col + shirt) return;
  g.userData.configuration = v + col + shirt;
  if (!g.userData.extras) {
    const electric = trackedGroup(g),
      sport = trackedGroup(g);
    for (let [o, c] of [
      [electric, "#0ad2d6"],
      [sport, "#e6bd8c"],
    ]) {
      const [p, finish] = batch(o);
      p("#282932", 0, 2.18, 0.22, 1.09, 0.09, 1.39);
      if (o === electric) {
        p("#173e56", 0, 2.254, 0.23, 1, 0.1, 1.32);
        for (let k = -3; k <= 3; k++)
          p("#a6d7e2", k * 0.14, 2.31, 0.23, 0.01, 0.014, 1.31);
      } else {
        p("#94442a", -0.23, 2.39, 0.38, 0.51, 0.36, 0.92);
        p("#bd9451", 0.26, 2.39, 0.17, 0.41, 0.33, 0.69);
        for (let k of [-1, 1])
          p("#273135", -0.23, 2.39, 0.38 + 0.24 * k, 0.52, 0.38, 0.061);
      }
      for (let s of [-1, 1]) p(c, s * 0.578, 1.551, 1.255, 0.055, 0.31, 0.035);
      finish();
    }
    g.userData.extras = [electric, sport];
  }
  g.userData.extras.forEach((o, i) => (o.visible = i + 1 === v));
  g.userData.bodyPaint.color.set(col);
  g.userData.trimPaint.color.set(col).multiplyScalar(0.69);
  for (const person of [renderer.driver, renderer.person]) {
    const old = new T.Color(person.userData.lastCoat || coats[0]),
      next = new T.Color(shirt);
    if (!old.equals(next))
      person.traverse((obj) => {
        const c = obj.geometry?.attributes.color;
        if (!c) return;
        for (let i = 0; i < c.count; i++)
          if (
            Math.abs(c.getX(i) - old.r) +
              Math.abs(c.getY(i) - old.g) +
              Math.abs(c.getZ(i) - old.b) <
            0.0001
          )
            c.setXYZ(i, next.r, next.g, next.b);
        c.needsUpdate = true;
      });
    person.userData.lastCoat = shirt;
  }
}
export function boulevardTraffic(r, session, car, time) {
  const t = [];
  // Spread vehicles along the active road and keep the oncoming lane clear.
  for (let i = 0; i < 20; i++) {
    const d = ((i * r.len) / 20 - time * 6 + 20000 * r.len) % r.len;
    const pos = poseAt(r, d, 4.4);
    t[i] = { ...pos, a: pos.a + PI, pace: 6 };
  }
  const walkers = Array.from({ length: 37 }, (_, i) => {
    const d = ((i * r.len) / 37 + time * (1 + (i % 3) * 0.15)) % r.len;
    const p = poseAt(r, d, i % 2 ? 9.04 : -4.45);
    return { ...p, speed: 1.21 };
  });
  return { t, walkers };
}
