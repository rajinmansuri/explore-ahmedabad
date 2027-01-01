import * as T from "../../dist/vendor/three.module.min.js";
import { ids, V } from "./rig.mjs";
import { TAU, smooth } from "./curves.mjs";
export const blend = (a, b, t) => [a, b, smooth(t)];
export const tint = (color, k) => new T.Color(color).multiplyScalar(k);
const spow = (n, k) => Math.sign(n) * Math.abs(n) ** k;

// The neutral texel serves skin and hardware. Other rows hold woven cotton,
// resist dots, and a two-colour diamond border on a repeated cloth atlas.
function cloth() {
  const n = 256,
    data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = 4 * (y * n + x),
        row = y >> 6;
      const grain =
        (Math.sin(7.1 * x + 2.67 * y) + Math.cos(x * 2.2 - y * 4)) * 0.029;
      const u = (x % 32) - 16,
        v = (y % 32) - 16;
      const diamond = Math.abs(u) + Math.abs(v);
      const stitch =
        row === 2 && (Math.abs(diamond - 10) < 1.6 || diamond < 3.5);
      const trim =
        row === 3 &&
        (Math.abs(diamond - 14) < 3 || diamond < 5 || Math.abs(v) > 13);
      const f =
        row === 0
          ? 1
          : stitch || trim
            ? 1
            : 0.834 + grain + ((x + y) % 3) * 0.036;
      data[i] = Math.min(255, 255 * f);
      data[i + 1] = 255 * f * (trim ? 0.87 : 1);
      data[i + 2] = 255 * f * (trim ? 0.58 : 1);
      data[i + 3] = 255;
    }
  const tex = new T.DataTexture(data, n, n);
  tex.wrapS = T.RepeatWrapping;
  tex.magFilter = T.LinearFilter;
  tex.minFilter = T.LinearMipMapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}
export const fabric = new T.MeshStandardMaterial({
  map: cloth(),
  vertexColors: true,
  roughness: 0.79,
  metalness: 0,
  side: T.DoubleSide,
});
const samples = new Map();
function colorValue(c) {
  if (c.isColor) return c;
  if (!samples.has(c)) samples.set(c, new T.Color(c));
  return samples.get(c);
}
// Mesh builder keeps positions and skin weights aligned, including at seams.
export class Surface {
  constructor(detail) {
    this.detail = detail;
    this.position = [];
    this.colors = [];
    this.skin = [];
    this.weights = [];
    this.uv = [];
    this.faces = [];
  }
  vertex(p, c, bind, u = 0, v = 0.125, shade = 1) {
    const [a, b, w] = typeof bind === "string" ? [bind, bind, 0] : bind;
    if (ids[a] === undefined || ids[b] === undefined)
      throw Error("Missing joint " + a + " / " + b);
    this.position.push(...p);
    const col = colorValue(c);
    this.colors.push(col.r * shade, col.g * shade, col.b * shade);
    this.skin.push(ids[a], ids[b], 0, 0);
    this.weights.push(1 - w, w, 0, 0);
    this.uv.push(u, v);
  }
  grid(cols, rows, point) {
    const first = this.position.length / 3;
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= cols; i++) {
        point(i / cols, j / rows, j, i);
        if (j === 0 || i === 0) continue;
        const d = first + j * (cols + 1) + i,
          c = d - 1,
          b = d - cols - 1,
          a = b - 1;
        this.faces.push(a, c, b, b, c, d);
      }
  }
  // Section record [height, half width, half depth, z centre, x centre, shade].
  loft(sections, c, bone, { n = 16, power = 1, pattern = 0, shape } = {}) {
    const cols = this.detail ? n : Math.max(6, Math.ceil(n * 0.5));
    this.grid(cols, sections.length - 1, (u, v, j) => {
      const [y, w, d, z = 0, x = 0, shade = 1] = sections[j];
      const a = TAU * (u - 0.5),
        sx = Math.sin(a),
        front = Math.cos(a);
      const p = [x + w * spow(sx, power), y, z - d * spow(front, power)];
      if (shape) shape(p, sx, front, j);
      const skin = typeof bone === "function" ? bone(...p) : bone;
      const coord = pattern ? (pattern + 0.04 + 0.92 * v) / 4 : 0.125;
      this.vertex(p, c, skin, pattern ? u * 2 : 0, coord, shade);
    });
  }
  oval(bone, c, x, y, z, w, h, d, rot = 0, n = 12) {
    const m = this.detail ? n : Math.max(6, n >> 1);
    this.grid(m, Math.max(4, m >> 1), (u, v) => {
      const a = TAU * (u - 0.5),
        b = Math.PI * (v - 0.5);
      const dx = w * Math.cos(b) * Math.sin(a),
        dy = h * Math.sin(b);
      this.vertex(
        [
          x + dx * Math.cos(rot) - dy * Math.sin(rot),
          y + dx * Math.sin(rot) + dy * Math.cos(rot),
          z - d * Math.cos(b) * Math.cos(a),
        ],
        c,
        bone,
        0,
        0.125,
        0.91 + 0.09 * Math.sin(b),
      );
    });
  }
  // Smooth tapered cords, hair, seam piping and facial contours.
  stroke(bone, c, r, points, n = 6) {
    const path = new T.CatmullRomCurve3(points.map((q) => V(...q)));
    const steps = this.detail
      ? Math.max(3, (points.length - 1) * 2)
      : points.length - 1;
    const frames = path.computeFrenetFrames(steps, false);
    const cols = this.detail ? n : 4;
    this.grid(cols, steps, (u, v, j) => {
      const point = path.getPointAt(v),
        width = typeof r === "function" ? r(v) : r;
      point.addScaledVector(frames.normals[j], width * Math.cos(u * TAU));
      point.addScaledVector(frames.binormals[j], width * Math.sin(u * TAU));
      const skin = typeof bone === "function" ? bone(...point.toArray()) : bone;
      this.vertex(point.toArray(), c, skin);
    });
  }
  finish() {
    const geo = new T.BufferGeometry();
    const set = (name, array, size) =>
      geo.setAttribute(name, new T.Float32BufferAttribute(array, size));
    set("position", this.position, 3);
    set("color", this.colors, 3);
    set("uv", this.uv, 2);
    geo.setAttribute("skinIndex", new T.Uint16BufferAttribute(this.skin, 4));
    set("skinWeight", this.weights, 4);
    geo.setIndex(this.faces);
    geo.computeVertexNormals();
    return geo;
  }
}
