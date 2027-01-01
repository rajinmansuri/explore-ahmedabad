// All distances in metres. Detail geometry is instanced per neighbourhood and culled by range.
import * as T from "./vendor/three.module.min.js";
import { randomStream, bounds } from "./plots.mjs";
import {
  closestOnRoad,
  inside,
  roadWidths,
  drivable,
  canWalk,
} from "./sim.mjs";
const PI = Math.PI;
export function paint(w, h, fn) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  fn(c.getContext("2d"), w, h);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
export function board(title, sub, bg = "#843530", fg = "#fff2c7") {
  const map = paint(512, 128, (c) => {
    c.fillStyle = bg;
    c.fillRect(0, 0, 512, 128);
    c.strokeStyle = fg;
    c.lineWidth = 3;
    c.strokeRect(6, 6, 500, 116);
    c.fillStyle = fg;
    c.textAlign = "center";
    c.font = 'bold 55px "District Gujarati", "Noto Sans Gujarati", Arial';
    c.fillText(title, 256, 69, 467);
    c.font = "bold 24px Arial";
    c.fillText(sub, 256, 105, 480);
  });
  return new T.MeshStandardMaterial({
    map,
    emissiveMap: map,
    emissive: 0xffffff,
    emissiveIntensity: 0.24,
    roughness: 0.65,
  });
}
const storefronts = [
  ["આશા ડેરી", "ASHA DAIRY", "#194c70"],
  ["ચા અને નાસ્તો", "CHAI  •  SNACKS", "#9e3625"],
  ["સૂરજ પતંગ", "SURAJ KITES", "#a22842"],
  ["નવરંગ ફરસાણ", "NAVRANG  •  FARSAN", "#852c1e"],
  ["સાબર બુક સ્ટોર", "SABAR BOOKS", "#164a44"],
  ["ફાફડા જલેબી", "FRESH FAFDA  +  JALEBI", "#fdac39", "#60261a"],
  ["સાયકલ સર્વિસ", "CYCLE REPAIRS", "#254b58"],
  ["કાપડ ભંડાર", "COTTON HOUSE", "#913e2e"],
];
const wallColors = [
  "#dcb48a",
  "#ebc495",
  "#e8dbbe",
  "#e9d1b8",
  "#db9e7d",
  "#e5cfad",
  "#cec5af",
  "#eae6d6",
  "#a2b9ad",
];
const dark = "#374344",
  stone = "#d4c9b6",
  light = "#efe3c9",
  metal = "#586464",
  clay = "#954c32";
const box = new T.BoxGeometry(),
  cyl = new T.CylinderGeometry(1, 1, 1, 10),
  orb = new T.IcosahedronGeometry(1, 0),
  plane = new T.PlaneGeometry();
export class Blocks {
  constructor(scene) {
    this.scene = scene;
    this.batches = new Map();
    this.clusters = [];
    this.paint = new T.MeshStandardMaterial({ roughness: 0.84 });
    this.unit = new T.Object3D();
  }
  put(
    geo,
    color,
    x,
    y,
    z,
    w,
    h,
    d,
    angle = 0,
    range = 120,
    material = this.paint,
  ) {
    // Share one batch per visibility band within each 64 m tile.
    range =
      range <= 70
        ? 62
        : range <= 120
          ? 105
          : range <= 165
            ? 155
            : range <= 215
              ? 199
              : range <= 275
                ? 245
                : range;
    const ix = Math.floor(x / 64),
      iz = Math.floor(z / 64),
      k = [ix, iz, geo.id, material.id, range].join("|");
    let batch = this.batches.get(k);
    if (!batch) {
      batch = { geo, material, ix, iz, range, parts: [] };
      this.batches.set(k, batch);
    }
    const o = this.unit;
    o.position.set(x, y, z);
    o.rotation.set(0, angle, 0);
    o.scale.set(w, h, d);
    o.updateMatrix();
    batch.parts.push([o.matrix.clone(), new T.Color(color)]);
  }
  build() {
    for (const {
      parts,
      geo,
      material,
      range,
      ix,
      iz,
    } of this.batches.values()) {
      const mesh = new T.InstancedMesh(geo, material, parts.length);
      parts.forEach(([matrix, color], i) => {
        mesh.setMatrixAt(i, matrix);
        mesh.setColorAt(i, color);
      });
      mesh.castShadow = range <= 165 && geo !== plane;
      mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      mesh.matrixAutoUpdate = false;
      this.scene.add(mesh);
      this.clusters.push({ mesh, range, x: ix * 64 + 32, z: iz * 64 + 32 });
    }
    this.batches.clear();
  }
  update(x, z, ratio = 1) {
    for (const b of this.clusters)
      b.mesh.visible =
        (x - b.x) ** 2 + (z - b.z) ** 2 < (b.range * ratio + 46) ** 2;
  }
}
// Each 3.1m bay has a shaded reveal, glass, mullions, sill and a weathered plaster band.
function elevation(kind, night = false) {
  return paint(256, 256, (c) => {
    const rng = randomStream(kind);
    const rect = (col, x, y, w, h) => {
      c.fillStyle = col;
      c.fillRect(x, y, w, h);
    };
    rect(night ? "#000" : "#fffdf6", 0, 0, 256, 256);
    let left = [48, 27, 15, 62][kind],
      ww = 256 - 2 * left;
    if (!night) {
      rect("#a29d91", 0, 0, 256, 6);
      rect("#d2ccc1", 0, 6, 256, 9);
      for (let i = 0; i < 2800; i++)
        rect(
          "rgba(82,60,39,.045)",
          rng() * 256,
          rng() * 256,
          rng() * 3,
          1 + rng() * 5,
        );
      rect("#b2a595", left - 9, 46, ww + 18, 151);
      rect("#544f48", left - 4, 49, ww + 8, 138);
      rect("#587180", left, 54, ww, 128);
      rect("#405462", left, 54, ww, 44);
      rect("#779299", left, 143, ww, 36);
      rect("#34464a", left, 148, ww, 33);
      rect("#ebdfca", left + 2, 56, 7, 125);
      rect("#b2a793", left, 54, ww, 8);
      for (let i = 0; i < 5; i++)
        rect("#506268", left + 10 + i * 7, 66, 4, 111);
      rect("#c9c0ad", left - 12, 187, ww + 24, 9);
      rect("#958875", left - 8, 196, ww + 16, 5);
      rect("#fff6e3", left - 12, 184, ww + 24, 6);
      if (kind === 1) {
        rect("#c8baa9", 6, 0, 9, 256);
        rect("#ecddcc", 10, 0, 4, 256);
      }
      if (kind === 3)
        for (let i = 0; i < 4; i++) rect("#3b4946", left, 95 + i * 24, ww, 3);
    } else rect("#ffbf6d", left, 54, ww, 125);
    for (let i = 1; i < (kind === 2 ? 4 : 2); i++)
      rect(
        night ? "#000" : "#2a3938",
        left + (i * ww) / (kind === 2 ? 4 : 2),
        54,
        5,
        130,
      );
    rect(night ? "#000" : "#334647", left, 91, ww, 4);
  });
}
function shell(foot, height, storeys, group, material, roof, shadow) {
  const pts = foot.map(([x, z]) => new T.Vector2(x, -z));
  const pos = [],
    uv = [],
    idx = [];
  for (let i = 0; i < foot.length; i++) {
    let [x, z] = foot[i],
      [u, v] = foot[(i + 1) % foot.length],
      n = pos.length / 3;
    const l = Math.hypot(u - x, v - z);
    if (l < 0.01) continue;
    pos.push(x, -0.14, z, u, -0.14, v, u, height, v, x, height, z);
    const repeats = Math.max(1, Math.round(l / 3.35));
    uv.push(0, 0, repeats, 0, repeats, storeys, 0, storeys);
    idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  const top = new T.ShapeGeometry(new T.Shape(pts));
  top.rotateX(-PI / 2);
  top.translate(0, height, 0);
  for (const [geo, mat] of [
    [g, material],
    [top, roof],
  ]) {
    const o = new T.Mesh(geo, mat);
    o.castShadow = shadow;
    o.receiveShadow = true;
    group.add(o);
  }
}
export function buildCity(world, map, b) {
  const boards = storefronts.map((args) => board(...args));
  const walls = [],
    roof = new T.MeshStandardMaterial({ color: "#bfad95", roughness: 0.9 });
  const lit = [];
  for (let i = 0; i < 4; i++) {
    const tex = elevation(i),
      glow = elevation(i, true);
    for (let t of [tex, glow]) t.wrapS = t.wrapT = T.RepeatWrapping;
    for (let j = 0; j < 3; j++) {
      let material = new T.MeshStandardMaterial({
        map: tex,
        color: wallColors[i === 2 ? 7 : (3 * i + j) % wallColors.length],
        side: T.DoubleSide,
        emissiveMap: glow,
        emissive: 0xffffff,
        emissiveIntensity: 0,
      });
      walls.push(material);
      if (j !== 1) lit.push(material);
    }
  }
  function generate(item, far) {
    if (["310672930", "843168356", "1136222353"].includes(item.id)) return;
    const { id, type, name } = item,
      r = randomStream(id),
      p = item.path.slice();
    if (p.length > 3 && p[0][0] === p.at(-1)[0] && p[0][1] === p.at(-1)[1])
      p.pop();
    let area = 0;
    for (let i = 0; i < p.length; i++) {
      let a = p[i],
        c = p[(i + 1) % p.length];
      area += a[0] * c[1] - a[1] * c[0];
    }
    if (area < 0) p.reverse();
    const civic =
      ["public", "hospital"].includes(type) || name?.includes("College");
    const shop =
      type === "shops" ||
      type === "commercial" ||
      ["1270415294", "1270415295", "1270415296"].includes(id);
    const floors =
      item.levels ||
      Math.max(1, Math.round((item.height || 0) / 3.27)) +
        (item.height ? 0 : Math.floor(r() * 3) + 1);
    const h = item.height || floors * 3.26 + 0.22,
      style = civic ? 2 : type === "courtyard" ? 3 : Math.floor(r() * 2);
    shell(
      p,
      h,
      floors,
      world,
      walls[style * 3 + Math.floor(r() * 3)],
      roof,
      !far,
    );
    if (far) return;
    const edges = p.map(([x, z], i) => {
      let [u, v] = p[(i + 1) % p.length],
        len = Math.hypot(u - x, v - z);
      const nx = (v - z) / (len || 1),
        nz = -(u - x) / (len || 1);
      const rd = closestOnRoad(map, (x + u) / 2, (z + v) / 2);
      const dot = nx * (rd.x - (x + u) / 2) + nz * (rd.z - (z + v) / 2);
      return {
        x,
        z,
        nx,
        nz,
        len,
        score:
          rd.d +
          (dot < 0 ? 90 : 0) +
          (len < 4 ? 100 : 0) -
          Math.min(12, len) * 0.4,
      };
    });
    const front = id.startsWith("market")
      ? edges[0]
      : edges.reduce((a, e) => (a.score < e.score ? a : e));
    const accent = [clay, "#617875", "#a97148", "#74715b", "#bc7753"][
      Math.floor(r() * 5)
    ];
    for (const e of edges) {
      const { x, z, nx, nz, len } = e;
      if (len < 1.2) continue;
      if (
        e !== front &&
        item.fictional &&
        !id.startsWith("market") &&
        Math.abs(x) > 310
      )
        continue;
      const yaw = Math.atan2(nx, nz);
      // Local X travels opposite to the edge, so +Z points out of the facade.
      function part(color, s, y, t, w, a, d, range = 100, geo = box, mat) {
        b.put(
          geo,
          color,
          x - nz * s + nx * t,
          y,
          z + nx * s + nz * t,
          w,
          a,
          d,
          yaw,
          range,
          mat,
        );
      }
      const n = Math.max(1, Math.round(len / 3.35)),
        pitch = len / n,
        level = h / floors;
      part(stone, len / 2, h + 0.29, 0, len + 0.06, 0.58, 0.21, 240);
      part(light, len / 2, h + 0.59, 0, len + 0.12, 0.075, 0.3, 140);
      part("#86796b", len / 2, 0.26, 0.035, len, 0.56, 0.16, 130);
      if (len < 2.6) continue;
      let drain = 0.25 + r() * 0.3;
      part(metal, drain, h / 2, 0.13, 0.095, h, 0.09, 60);
      for (let f = 1; f < floors; f++) {
        let y = f * level;
        part(
          civic ? light : stone,
          len / 2,
          y,
          0.08,
          len,
          0.18,
          civic ? 0.8 : 0.32,
          180,
        );
      }
      for (let i = 0; i < n; i++) {
        let s = (i + 0.5) * pitch;
        if (i % 3 === 0)
          part(accent, s - pitch * 0.43, h / 2, 0.09, 0.22, h, 0.28, 145);
        if (e === front && shop) {
          const sh = boards[Math.floor(r() * boards.length)],
            open = r() > 0.43;
          part(
            open ? "#254349" : "#82796b",
            s,
            1.27,
            0.09,
            pitch * 0.9,
            2.45,
            0.21,
          );
          part("#402e24", s, 2.74, 0.16, pitch * 0.99, 0.84, 0.22);
          part("#ffffff", s, 2.74, 0.29, pitch * 0.96, 0.78, 1, 82, plane, sh);
          if (open) {
            part("#d39245", s, 1.99, 0.205, pitch * 0.83, 0.08, 0.06);
            part(light, s, 0.55, 0.32, pitch * 0.84, 0.79, 0.42);
            for (let k = -2; k < 3; k++)
              part(
                k % 2 ? clay : "#dfa445",
                s + k * 0.31,
                1.1,
                0.27,
                0.25,
                0.29,
                0.21,
                45,
              );
          } else
            for (let k = 0; k < 10; k++)
              part(
                metal,
                s,
                0.21 + 0.21 * k,
                0.21,
                pitch * 0.87,
                0.026,
                0.04,
                45,
              );
          part(
            i % 2 ? accent : "#b04932",
            s,
            2.25,
            0.48,
            pitch * 0.96,
            0.12,
            1,
            98,
          );
          for (let k = 0; k < 6; k++)
            part(
              light,
              s + (pitch * (k - 2.5)) / 6,
              2.25,
              0.99,
              pitch * 0.07,
              0.12,
              0.04,
              60,
            );
        } else if (e === front && i === Math.floor(n / 2)) {
          part("#583d2b", s, 1.28, 0.13, 2, 2.6, 0.32);
          part("#20343a", s, 1.19, 0.3, 1.64, 2.38, 0.08);
          part(stone, s, 0.11, 0.44, 2.3, 0.22, 1.05);
          part(accent, s, 2.68, 0.38, 2.5, 0.14, 1.1);
        }
        if (civic || pitch < 2.3) continue;
        const balcony = (i % 3 === 1 || n === 1) && e.len > 3.5;
        for (let f = 1; f < Math.min(10, floors); f++) {
          const y = f * level;
          if (balcony) {
            part(stone, s, y + 0.05, 0.52, pitch * 0.91, 0.2, 1.16, 160);
            part(accent, s, y + 0.41, 1.05, pitch * 0.91, 0.56, 0.12, 142);
            for (let k = -1; k <= 1; k++)
              part(
                dark,
                s + k * pitch * 0.42,
                y + 0.83,
                1.05,
                0.055,
                0.49,
                0.056,
                78,
              );
            part(dark, s, y + 1.07, 1.05, pitch * 0.9, 0.065, 0.086, 120);
            for (let k of [-1, 1])
              part(
                dark,
                s + k * pitch * 0.43,
                y + 1.07,
                0.54,
                0.05,
                0.06,
                1,
                75,
              );
            if (r() < 0.41) {
              part(clay, s - 0.6, y + 0.33, 0.73, 0.19, 0.39, 0.19, 70, cyl);
              part(
                "#517040",
                s - 0.6,
                y + 0.69,
                0.73,
                0.35,
                0.36,
                0.29,
                85,
                orb,
              );
            }
            if (r() < 0.3)
              part(
                ["#a95847", "#397483", "#bd8242"][i % 3],
                s + 0.48,
                y + 0.81,
                1.14,
                0.65,
                0.65,
                0.06,
                85,
              );
          } else if (r() < 0.3) {
            part(light, s + 0.76, y + 0.44, 0.29, 0.83, 0.57, 0.48, 82);
            part(metal, s + 0.68, y + 0.45, 0.54, 0.45, 0.41, 0.06, 66);
          }
        }
      }
    }
    const [x, z, u, v] = bounds(p),
      cx = (x + u) / 2,
      cz = (z + v) / 2;
    if (
      inside(cx, cz, p) &&
      [
        [-2, -2],
        [2, 2],
        [-2, 2],
        [2, -2],
      ].every(([a, c]) => inside(cx + a, cz + c, p))
    ) {
      b.put(box, stone, cx, h + 1, cz, 3.2, 2, 3.6, 0, 230);
      b.put(box, light, cx, h + 2.07, cz, 3.6, 0.16, 4, 0, 230);
      b.put(cyl, dark, cx, h + 2.89, cz, 0.83, 1.55, 0.83, 0, 250);
      for (let y of [2.25, 2.6, 3, 3.48, 3.69])
        b.put(cyl, "#475352", cx, h + y, cz, 0.865, 0.07, 0.865, 0, 128);
    }
  }
  map.buildings.forEach((item) => generate(item, false));
  map.skyline?.buildings.forEach((item) => generate(item, true));
  return (night) => {
    for (const m of lit) m.emissiveIntensity = night ? 0.66 : 0;
    for (const m of boards) m.emissiveIntensity = night ? 0.92 : 0.16;
  };
}
export function foliage() {
  const rng = randomStream("tamarind"),
    t = paint(256, 256, (c) => {
      // Irregular clusters of tiny leaves with lighter tips.
      for (let i = 0; i < 88; i++) {
        let a = rng() * PI * 2,
          l = Math.sqrt(rng()) * 94,
          x = 128 + l * Math.cos(a),
          y = 128 + l * Math.sin(a);
        let hue = 40 + rng() * 31;
        for (let j = 0; j < 86; j++) {
          let dx = rng() * 40 - 20,
            dy = rng() * 40 - 20;
          const v = Math.floor(
            24 + (0.5 - y / 256) * 26 + rng() * 23 - dy * 0.4,
          );
          c.fillStyle = "hsl(" + hue + ", 37%, " + v + "%)";
          c.fillRect(x + dx, y + dy, 3 + rng() * 6, 3 + rng() * 4);
        }
      }
    });
  return new T.MeshStandardMaterial({
    map: t,
    alphaTest: 0.48,
    side: T.DoubleSide,
    roughness: 1,
  });
}
export function landscape(map, b) {
  const r = randomStream("riverside"),
    leaves = foliage(),
    trees = [];
  const lamps = new T.MeshStandardMaterial({
    color: "#fff6da",
    emissive: "#ffd695",
  });
  // One instanced light decal per pole. No extra shadow maps or moving light sources.
  const shade = new Uint8Array(64 * 64 * 4);
  for (let j = 0; j < 64; j++)
    for (let i = 0; i < 64; i++) {
      const d = Math.hypot(i - 31.5, j - 31.5) / 31.5;
      shade.set(
        [255, 255, 255, Math.round(255 * (1 - Math.min(d, 1) ** 1.4) ** 3)],
        (j * 64 + i) * 4,
      );
    }
  const mask = new T.DataTexture(shade, 64, 64);
  mask.magFilter = mask.minFilter = T.LinearFilter;
  mask.needsUpdate = true;
  const pools = new T.MeshBasicMaterial({
    map: mask,
    color: "#ffd48c",
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    fog: false,
  });
  const ground = new T.PlaneGeometry().rotateX(-PI / 2);
  const plant = (x, z, scale) => {
    if (
      !canWalk(map, x, z) ||
      trees.some(([a, c]) => (a - x) ** 2 + (c - z) ** 2 < 16)
    )
      return;
    trees.push([x, z]);
    b.put(
      cyl,
      "#65503a",
      x,
      1.88 * scale,
      z,
      0.17 * scale,
      4.1 * scale,
      0.17 * scale,
      0,
      215,
    );
    for (let i = 0; i < 4; i++) {
      const a = i * 2.399 + r() * 0.3,
        xx = x + Math.cos(a) * scale * 1.04,
        zz = z + Math.sin(a) * scale * 1.04;
      let h = (4.25 + r() + i * 0.35) * scale;
      b.put(
        orb,
        "#485930",
        xx,
        h,
        zz,
        1.05 * scale,
        0.9 * scale,
        0.96 * scale,
        a,
        260,
      );
      for (let j = 0; j < 2; j++)
        b.put(
          plane,
          i % 2 ? "#a4bc87" : "#d7c986",
          xx,
          h,
          zz,
          6.45 * scale,
          5.55 * scale,
          1,
          a + (j * PI) / 2,
          200,
          leaves,
        );
    }
  };
  const reserve = (x, z) =>
    (Math.abs(z) < 10 && Math.abs(x) < 223) ||
    Math.hypot(x + 168, z - 26) < 10 ||
    Math.hypot(x + 272, z - 110) < 7 ||
    Math.hypot(x + 269, z - 55) < 6;
  for (const park of map.parks) {
    const [x, z, u, v] = bounds(park.path);
    for (let i = 0; i < 175; i++) {
      let a = x + r() * (u - x),
        c = z + r() * (v - z);
      if (
        !inside(a, c, park.path) ||
        reserve(a, c) ||
        closestOnRoad(map, a, c, () => true).d < 4
      )
        continue;
      if (park.name.includes("EVENT") && a > x + 40 && a < u - 26) continue;
      plant(a, c, 0.8 + r() * 0.67);
    }
  }
  for (const [x, z] of [
    [-275, 118],
    [-273.4, 100],
    [-272.2, 84],
    [-251, 78],
    [-252, 105],
    [-179, 32],
    [-176, 20],
    [-159, 23],
    [-162, 42],
    [-170, -9],
  ])
    plant(x, z, 1.14 + r() * 0.25);
  const pathways = map.roads.filter(
    (q) => q.name.includes("Riverfront") && drivable(q),
  );
  for (const road of pathways) {
    const w = roadWidths[road.type] || 6;
    let gap = 0,
      index = 0;
    for (let i = 1; i < road.path.length; i++) {
      const [x, z] = road.path[i - 1],
        [u, v] = road.path[i],
        l = Math.hypot(u - x, v - z);
      if (l < 0.1) continue;
      const dx = (u - x) / l,
        dz = (v - z) / l,
        yaw = Math.atan2(dx, dz),
        side = road.oneway === "-1" ? -1 : 1;
      for (let lane of [-1, 1]) {
        const off = lane * (w / 2 + 0.31);
        for (let s = 0; s < l; s += 2.2) {
          const length = Math.min(l - s, 2.2),
            ax = x + dx * (s + length / 2) + dz * off,
            az = z + dz * (s + length / 2) - dx * off;
          if (
            closestOnRoad(map, ax, az, (q) => drivable(q) && q.id !== road.id)
              .d < 3.9
          )
            continue;
          b.put(
            box,
            Math.floor(s / 2.2) % 2 ? "#ded5b8" : "#45443f",
            ax,
            0.098,
            az,
            0.29,
            0.21,
            length,
            yaw,
            148,
          );
        }
      }
      for (; gap < l; gap += 8.6, index++) {
        let offset = side * (w / 2 + 2.3),
          ax = x + dx * gap + dz * offset,
          az = z + dz * gap - dx * offset;
        if (
          reserve(ax, az) ||
          closestOnRoad(map, ax, az, (q) => q.id !== road.id).d < 2.35
        )
          continue;
        if (index % 3 === 0) {
          b.put(cyl, metal, ax, 3.62, az, 0.088, 7.28, 0.088, 0, 196);
          b.put(cyl, dark, ax, 0.45, az, 0.18, 0.91, 0.18, 0, 142);
          b.put(
            box,
            metal,
            ax - dz * side * 0.85,
            7.21,
            az + dx * side * 0.85,
            1.8,
            0.085,
            0.09,
            yaw,
            172,
          );
          b.put(
            box,
            dark,
            ax - dz * side * 1.8,
            7.18,
            az + dx * side * 1.8,
            0.87,
            0.15,
            0.42,
            yaw,
            172,
          );
          b.put(
            box,
            light,
            ax - dz * side * 1.8,
            7.09,
            az + dx * side * 1.8,
            0.78,
            0.05,
            0.35,
            yaw,
            172,
            lamps,
          );
          b.put(
            ground,
            "#ffffff",
            ax - dz * side * 2.15,
            0.066,
            az + dx * side * 2.15,
            13,
            1,
            16,
            yaw,
            190,
            pools,
          );
        } else plant(ax, az, 0.94 + r() * 0.5);
      }
      gap -= l;
    }
  }
  // Median planting follows the gap between carriageways without crossing junctions.
  const west = map.roads.find((q) => q.id === "326198721"),
    east = map.roads.find((q) => q.id === "326198723");
  if (west && east)
    for (let z = -263; z < 140; z += 1.65) {
      const a = closestOnRoad(map, -265, z, (q) => q === west),
        c = closestOnRoad(map, -256, z, (q) => q === east);
      const x = (a.x + c.x) * 0.5;
      if (
        c.x - a.x < 8.1 ||
        c.x - a.x > 11 ||
        closestOnRoad(map, x, z, (q) => q !== east && q !== west && drivable(q))
          .d < 5
      )
        continue;
      b.put(box, "#937f67", x, 0.134, z, 0.81, 0.28, 1.69, -a.a, 148);
      for (let k = -1; k <= 1; k++)
        b.put(
          orb,
          k ? "#536931" : "#7e943b",
          x,
          0.43 + r() * 0.08,
          z + k * 0.48,
          0.47,
          0.36 + r() * 0.13,
          0.61,
          r() * 0.7,
          144,
        );
      if (r() < 0.43)
        b.put(orb, "#e1854c", x, 0.81, z, 0.15, 0.11, 0.19, r(), 90);
    }
  for (let side of [-1, 1]) {
    for (let i = 0; i < 20; i++) {
      const x = -181 + i * 1.3,
        z = side * 6.7 + 1;
      if (!canWalk(map, x, z)) continue;
      b.put(box, stone, x, 0.16, z, 1.32, 0.38, 1.26, 0, 135);
      b.put(orb, "#455e32", x, 0.45, z, 1, 0.44, 0.75, 0, 112);
      for (let j = 0; j < 9; j++)
        b.put(
          orb,
          ["#ffb522", "#c13b44", "#f26431", "#ffdb78"][Math.floor(i / 4) % 4],
          x + r() * 1.2 - 0.6,
          0.79 + r() * 0.13,
          z + r() * 0.69 - 0.35,
          0.14,
          0.1,
          0.15,
          r(),
          60,
        );
    }
  }
  return (night) => {
    lamps.emissiveIntensity = night ? 3.8 : 0.2;
    pools.visible = night;
    pools.opacity = 0.36;
  };
}
export function makeSky() {
  const sky = new T.Mesh(
    new T.SphereGeometry(1150, 32, 20),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: {
        zenith: { value: new T.Color() },
        horizon: { value: new T.Color() },
        sun: { value: new T.Color() },
        dir: { value: new T.Vector3() },
      },
      vertexShader:
        "varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `varying vec3 ray;
 uniform vec3 zenith,horizon,sun,dir;
 void main(){
 vec3 v=normalize(ray);
 float y=clamp(v.y,0.,1.);
 float d=max(0.,dot(v,normalize(dir)));
 vec3 sky=mix(horizon,zenith,pow(y,.62));
 sky+=sun*(.42*pow(d,12.)+.87*pow(d,330.)+3.2*smoothstep(.99984,.99988,d));
 gl_FragColor=vec4(sky,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`,
    }),
  );
  sky.renderOrder = -10;
  sky.frustumCulled = false;
  sky.setTime = (key) => {
    const [top, low, glow, dx, dy, dz] = {
      morning: ["#477fad", "#efdbc1", "#ffe6a4", 0.8, 0.25, -0.65],
      afternoon: ["#1761a2", "#b7d5e7", "#ffefd6", 0.3, 0.78, -0.5],
      sunset: ["#476997", "#f6bc90", "#ffad53", 0.48, 0.19, -1],
      night: ["#040b1e", "#233955", "#263560", 0.52, 0.34, -1],
    }[key];
    const u = sky.material.uniforms;
    u.zenith.value.set(top);
    u.horizon.value.set(low);
    u.sun.value.set(glow);
    u.dir.value.set(dx, dy, dz);
  };
  return sky;
}
