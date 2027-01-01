import * as T from "../../dist/vendor/three.module.min.js";
import { mergeGeometries } from "../../dist/vendor/BufferGeometryUtils.js";
import { paint } from "../../dist/district.mjs";

export const pi = Math.PI;
export const material = (color, metalness = 0.1, roughness = 0.58) =>
  new T.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    side: T.DoubleSide,
  });
export function palette(spec) {
  const lamp = (color, emissive) =>
    Object.assign(material(color, 0.1, 0.25), {
      emissive: new T.Color(emissive),
      emissiveIntensity: 0.08,
    });
  const glass = material("#78a5b4", 0.17, 0.21);
  Object.assign(glass, { transparent: true, opacity: 0.19, depthWrite: false });
  return {
    enamel: material(spec.colors[0], 0.32, 0.26),
    alloy: material("#c6c4bd", 0.71, 0.23),
    black: material("#1a2026", 0.16, 0.48),
    trim: material("#36404b"),
    gold: material("#f6b623", 0.22, 0.33),
    seat: material("#56372f", 0, 0.89),
    piping: material("#c29a70", 0.08, 0.54),
    rubber: material("#17181b", 0, 0.87),
    mirror: material("#a1bec7", 0.84, 0.14),
    glass,
    beam: lamp("#ffefcf", "#fff5d3"),
    stop: lamp("#ae1423", "#ff291a"),
    reverse: lamp("#bfbcb7", "#f5faef"),
    indicators: [lamp("#ce6010", "#ff9917"), lamp("#ce6010", "#ff9917")],
  };
}
export function group(parent, x = 0, y = 0, z = 0) {
  const o = new T.Group();
  parent.add(o);
  o.position.set(x, y, z);
  return o;
}
export function part(parent, mat, geo, x = 0, y = 0, z = 0) {
  const o = new T.Mesh(geo, mat);
  parent.add(o);
  o.position.set(x, y, z);
  o.castShadow = !mat.transparent && !mat.isMeshBasicMaterial;
  o.receiveShadow = o.castShadow;
  return o;
}
export function oval(parent, m, x, y, z, a, b, c) {
  const o = part(parent, m, new T.SphereGeometry(1, 20, 12), x, y, z);
  o.scale.set(a, b, c);
  return o;
}
export function rod(parent, m, r, from, to, n = 12) {
  const a = new T.Vector3(...from),
    b = new T.Vector3(...to),
    mid = a.clone().lerp(b, 0.5);
  const o = part(
    parent,
    m,
    new T.CylinderGeometry(r, r, a.distanceTo(b), n),
    mid.x,
    mid.y,
    mid.z,
  );
  o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.sub(a).normalize());
  return o;
}
export function ring(parent, m, x, y, z, r, t, axis = "z", arc = pi * 2) {
  const tor = part(parent, m, new T.TorusGeometry(r, t, 10, 40, arc), x, y, z);
  if (axis === "x") tor.rotation.y = pi / 2;
  if (axis === "y") tor.rotation.x = pi / 2;
  return tor;
}
function sheet(points, faces) {
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(points.flat(), 3));
  geo.setIndex(faces);
  geo.computeVertexNormals();
  return geo;
}
export function panel(parent, m, ...corners) {
  const faces = [];
  for (let i = 2; i < corners.length; i++) faces.push(0, i - 1, i);
  return part(parent, m, sheet(corners, faces));
}
// Cross-sections run from nose to tail. Each defines z, bottom, top, half
// width at the sill and at the shoulder, with a small bevel on each corner.
export function shell(parent, mat, sections, r = 0.037) {
  const points = [],
    faces = [];
  for (const [z, low, high, w, top = w] of sections) {
    const k = Math.min(r, (high - low) * 0.34, w * 0.4, top * 0.4);
    const start = points.length;
    const profile = [
      [-w + k, low],
      [-w, low + k],
      [-top, high - k],
      [-top + k, high],
      [top - k, high],
      [top, high - k],
      [w, low + k],
      [w - k, low],
    ];
    for (const [x, y] of profile) points.push([x, y, z]);
    if (start)
      for (let i = 0; i < 8; i++) {
        const a = start + i,
          b = start + ((i + 1) % 8);
        faces.push(a - 8, a, b, b, b - 8, a - 8);
      }
  }
  const end = points.length - 8;
  for (let j = 2; j < 8; j++)
    faces.push(0, j - 1, j, end, end + j, end + j - 1);
  return part(parent, mat, sheet(points, faces));
}
export function block(parent, m, x, y, z, w, h, d, r = 0) {
  if (!r) return part(parent, m, new T.BoxGeometry(w, h, d), x, y, z);
  const k = Math.min(r, w * 0.34, h * 0.34, d * 0.34),
    u = w / 2,
    v = h / 2,
    t = d / 2;
  const o = shell(
    parent,
    m,
    [
      [-t, -v + k, v - k, u - k],
      [-t + k, -v, v, u],
      [t - k, -v, v, u],
      [t, -v + k, v - k, u - k],
    ],
    k,
  );
  o.position.set(x, y, z);
  return o;
}
export function sign(parent, label, fg, bg, x, y, z, w, h, side = 0) {
  const map = paint(512, 128, (c) => {
    c.fillStyle = bg;
    c.fillRect(0, 0, 512, 128);
    c.strokeStyle = fg;
    c.lineWidth = 4;
    c.strokeRect(6, 6, 500, 116);
    c.fillStyle = fg;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.font = "bold 72px 'District Gujarati', Arial";
    c.fillText(label, 256, 68, 470);
  });
  const plane = part(
    parent,
    new T.MeshBasicMaterial({ map }),
    new T.PlaneGeometry(w, h),
    x,
    y,
    z,
  );
  plane.rotation.y = side;
  return plane;
}

// Merge only rigid children sharing a material and a coordinate frame.
// Pivot groups, textured faces and lights can still be animated independently.
export function batch(parent) {
  const bins = new Map();
  for (const o of [...parent.children]) {
    if (!o.isMesh || o.material.map || o.userData.moving) continue;
    o.updateMatrix();
    const geo = o.geometry.index
      ? o.geometry.toNonIndexed()
      : o.geometry.clone();
    geo.applyMatrix4(o.matrix);
    geo.deleteAttribute("uv");
    if (!bins.has(o.material)) bins.set(o.material, []);
    bins.get(o.material).push(geo);
    parent.remove(o);
    o.geometry.dispose();
  }
  for (const [mat, list] of bins) {
    part(parent, mat, mergeGeometries(list));
    list.forEach((g) => g.dispose());
  }
}
export function wheel(parent, p, spec, side) {
  const pivot = group(parent),
    hub = group(pivot),
    r = spec.radius,
    w = spec.kind === "bike" ? 0.055 : spec.kind === "car" ? 0.092 : 0.069;
  const rim = r * 0.66;
  // A rounded tyre shoulder with tread grooves and a recessed cast wheel.
  rod(hub, p.rubber, r * 0.947, [-w * 0.82, 0, 0], [w * 0.82, 0, 0], 40);
  for (const s of [-1, 1]) {
    ring(hub, p.rubber, s * w * 0.48, 0, 0, r - 0.53 * w, 0.53 * w, "x");
    ring(hub, p.alloy, s * w * 0.855, 0, 0, rim, 0.012, "x");
    ring(hub, p.trim, s * w * 0.87, 0, 0, r * 0.74, 0.004, "x");
  }
  rod(hub, p.black, rim, [-w * 0.854, 0, 0], [w * 0.854, 0, 0], 32);
  rod(hub, p.trim, 0.061, [-w * 1.04, 0, 0], [w * 1.04, 0, 0], 16);
  for (const s of side ? [side] : [-1, 1]) {
    const x = s * w * 0.916;
    for (let i = 0; i < 10; i++) {
      const a = pi * i * 0.2;
      const spoke = block(
        hub,
        p.alloy,
        x,
        Math.cos(a) * rim * 0.58,
        Math.sin(a) * rim * 0.58,
        0.014,
        rim * 0.84,
        0.024,
      );
      spoke.rotation.x = a;
      if (i % 2 === 0)
        rod(
          hub,
          p.alloy,
          0.009,
          [x, 0.037 * Math.cos(a), 0.037 * Math.sin(a)],
          [s * w * 1.09, 0.037 * Math.cos(a), 0.037 * Math.sin(a)],
          6,
        );
    }
  }
  for (let i = 0; i < 36; i++) {
    const a = (i * pi) / 18;
    block(
      hub,
      p.rubber,
      0,
      Math.cos(a) * r * 0.993,
      Math.sin(a) * r * 0.993,
      w * 1.38,
      0.006,
      0.021,
    ).rotation.set(a, 0.19, 0);
  }
  batch(hub);
  return { pivot, hub };
}
