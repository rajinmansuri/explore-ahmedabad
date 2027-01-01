// Horizontal cross sections [y, half width, half depth, z centre, x centre] in metres.
import * as T from "./vendor/three.module.min.js";
import { mergeGeometries } from "./vendor/BufferGeometryUtils.js";
import { paint } from "./district.mjs";
const tau = Math.PI * 2;
export function sections(rings, power = 1, n = 20) {
  let pos = [],
    uv = [],
    idx = [];
  for (let i = 0; i < rings.length; i++) {
    const [h, w, d, z = 0, x = 0] = rings[i];
    const val = (t) => Math.sign(t) * Math.pow(Math.abs(t), power);
    for (let j = 0; j < n; j++) {
      const a = (tau * j) / n;
      pos.push(x + w * val(Math.cos(a)), h, z + d * val(Math.sin(a)));
      uv.push(j / n, i / (rings.length - 1));
      if (i) {
        const u = i * n + j,
          v = i * n + ((j + 1) % n);
        idx.push(u - n, u, v, v, v - n, u - n);
      }
    }
  }
  const k = (rings.length - 1) * n;
  for (let j = 1; j < n - 1; j++) idx.push(0, j, j + 1, k, k + j + 1, k + j);
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}
function frame(w, h, r, hole = false) {
  const s = hole ? new T.Path() : new T.Shape(),
    x = w / 2,
    y = h / 2;
  s.moveTo(-x + r, -y);
  s.lineTo(x - r, -y);
  s.quadraticCurveTo(x, -y, x, -y + r);
  s.lineTo(x, y - r);
  s.quadraticCurveTo(x, y, x - r, y);
  s.lineTo(-x + r, y);
  s.quadraticCurveTo(-x, y, -x, y - r);
  s.lineTo(-x, -y + r);
  s.quadraticCurveTo(-x, -y, -x + r, -y);
  return s;
}
function collapse(group) {
  const sets = new Map();
  for (const o of [...group.children]) {
    if (!o.isMesh) continue;
    o.updateMatrix();
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry;
    g.applyMatrix4(o.matrix);
    if (!sets.has(o.material)) sets.set(o.material, []);
    sets.get(o.material).push(g);
    o.removeFromParent();
  }
  for (const [m, parts] of sets) {
    const mesh = new T.Mesh(mergeGeometries(parts), m);
    mesh.receiveShadow = true;
    mesh.castShadow = !m.transparent;
    group.add(mesh);
  }
}
let distant;
export function rickshaw(parent, color, hero) {
  const root = new T.Group();
  parent.add(root);
  if (!hero && distant) {
    root.add(distant.clone());
    root.userData.wheels = [];
    return root;
  }
  const g = new T.Group();
  root.add(g);
  function coat(c, roughness = 0.5, metalness = 0.16, extra = {}) {
    return new T.MeshStandardMaterial({
      color: c,
      roughness,
      metalness,
      ...extra,
    });
  }
  const enamel = coat(hero ? color : "#008053", 0.28, 0.32),
    dark = coat("#131b1f", 0.74, 0.06),
    chrome = coat("#d3d8d6", 0.22, 0.78),
    gold = coat("#fbc336", 0.59, 0.09),
    trim = coat("#006445", 0.39, 0.25),
    seat = coat("#392e29", 0.54, 0.03),
    sand = coat("#e6c492"),
    sky = coat("#224953", 0.22, 0.1, {
      transparent: true,
      depthWrite: false,
      opacity: 0.19,
      side: T.DoubleSide,
    }),
    red = coat("#cc2420", 0.31, 0.12, {
      emissive: "#a31109",
      emissiveIntensity: 0.6,
    }),
    amber = coat("#ee760f", 0.25),
    milk = coat("#fbeed4", 0.18, 0.16);
  function put(geo, m, x = 0, y = 0, z = 0, parent = g) {
    const o = new T.Mesh(geo, m);
    parent.add(o);
    o.position.set(x, y, z);
    return o;
  }
  function form(m, r, p = 0.42, x = 0, y = 0, z = 0) {
    return put(sections(r, p, hero ? 40 : 20), m, x, y, z);
  }
  function pad(m, x, y, z, w, h, d, r = 0.03) {
    r = Math.min(r, w * 0.45, h * 0.45);
    return put(
      new T.ExtrudeGeometry(frame(w, h, r), {
        steps: 1,
        depth: d,
        bevelEnabled: false,
        curveSegments: hero ? 5 : 2,
      }).translate(0, 0, -d / 2),
      m,
      x,
      y,
      z,
    );
  }
  function rod(m, r, a, b, parent = g, n = 10) {
    const v = new T.Vector3(...a),
      u = new T.Vector3(...b),
      dir = u.clone().sub(v);
    return put(
      new T.CylinderGeometry(r, r, dir.length(), n),
      m,
      ...v.lerp(u, 0.5).toArray(),
      parent,
    ).quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize());
  }
  function wire(m, r, p) {
    return put(
      new T.TubeGeometry(
        new T.CatmullRomCurve3(p.map((a) => new T.Vector3(...a))),
        p.length * 4,
        r,
        7,
        false,
      ),
      m,
    );
  }
  function decal(text, bg, fg, x, y, z, w, h, rot = 0, font = "Arial") {
    const tex = paint(512, 128, (c) => {
      c.fillStyle = bg;
      c.fillRect(0, 0, 512, 128);
      c.strokeStyle = c.fillStyle = fg;
      c.lineWidth = 5;
      c.strokeRect(6, 6, 500, 116);
      c.font = "bold 83px " + font;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText(text, 256, 70, 462);
    });
    const o = put(
      new T.PlaneGeometry(w, h),
      coat("#ffffff", 0.48, 0, { map: tex }),
      x,
      y,
      z,
    );
    o.rotation.y = rot;
    return o;
  }
  // Pressed chassis, belly pan, rear power unit and footwell.
  form(dark, [
    [0.25, 0.48, 0.84, 0.23],
    [0.35, 0.64, 1.04, 0.11],
    [0.426, 0.654, 1.055, 0.11],
  ]);
  form(enamel, [
    [0.32, 0.65, 1.02, 0.18],
    [0.365, 0.709, 1.104, 0.17],
    [0.47, 0.714, 1.086, 0.16],
    [0.48, 0.686, 1.065, 0.16],
  ]);
  form(
    enamel,
    [
      [0.36, 0.54, 0.31, 0.96],
      [0.43, 0.68, 0.39, 0.95],
      [0.74, 0.716, 0.411, 0.94],
      [1.12, 0.711, 0.414, 0.926],
      [1.18, 0.68, 0.394, 0.92],
    ],
    0.32,
  );
  form(
    trim,
    [
      [0.39, 0.6, 0.33, 0.975],
      [0.428, 0.68, 0.37, 0.984],
      [0.45, 0.685, 0.373, 0.981],
    ],
    0.38,
  );
  form(
    enamel,
    [
      [0.456, 0.498, 0.186, -0.804],
      [0.548, 0.573, 0.264, -0.865],
      [0.69, 0.648, 0.377, -0.938],
      [0.81, 0.653, 0.409, -0.949],
      [1.05, 0.618, 0.38, -0.962],
      [1.138, 0.585, 0.289, -0.974],
    ],
    0.72,
  );
  form(
    gold,
    [
      [1.043, 0.626, 0.387, -0.962],
      [1.094, 0.61, 0.36, -0.964],
      [1.134, 0.596, 0.327, -0.981],
    ],
    0.71,
  );
  form(
    dark,
    [
      [1.124, 0.59, 0.321, -0.976],
      [1.15, 0.59, 0.314, -0.973],
    ],
    0.69,
  );
  // Curved windshield. The taper leaves the dashboard and forward sightline open.
  const wind = new T.CylinderGeometry(
    0.849,
    0.917,
    0.75,
    32,
    1,
    true,
    Math.PI - 0.75,
    1.5,
  );
  put(wind, sky, 0, 1.509, -0.358).rotation.x = 0.13;
  const cap = [
    [1.838, 0.705, 1.238, 0.086],
    [1.87, 0.734, 1.271, 0.085],
    [1.933, 0.724, 1.267, 0.087],
    [2.048, 0.666, 1.196, 0.1],
    [2.116, 0.495, 1.068, 0.119],
    [2.137, 0.275, 0.939, 0.134],
    [2.141, 0.11, 0.645, 0.159],
  ];
  form(
    dark,
    [
      [1.8, 0.695, 1.242, 0.089],
      [1.842, 0.732, 1.267, 0.085],
      [1.864, 0.729, 1.26, 0.085],
    ],
    0.39,
  );
  form(gold, cap, 0.39);
  // Rear curtain with a real opening and layered gasket.
  function curtain(m, w, h, d, z, iw, ih, r) {
    const s = frame(w, h, r);
    s.holes.push(frame(iw, ih, 0.078, true));
    put(
      new T.ExtrudeGeometry(s, {
        depth: d,
        bevelEnabled: false,
        curveSegments: 6,
      }),
      m,
      0,
      1.499,
      z,
    );
  }
  curtain(dark, 1.385, 0.727, 0.055, 1.235, 0.916, 0.374, 0.118);
  curtain(seat, 1.011, 0.466, 0.025, 1.288, 0.927, 0.377, 0.1);
  curtain(sand, 0.976, 0.436, 0.012, 1.311, 0.945, 0.404, 0.092);
  put(new T.ShapeGeometry(frame(0.951, 0.402, 0.089)), sky, 0, 1.5, 1.286);
  form(
    gold,
    [
      [1.128, 0.706, 0.335, 1.014],
      [1.145, 0.72, 0.337, 1.014],
      [1.19, 0.71, 0.33, 1.014],
    ],
    0.42,
  );
  for (const s of [-1, 1]) {
    let x = s * 0.668;
    form(
      dark,
      [
        [1.14, 0.046, 0.281, 0.988],
        [1.79, 0.054, 0.361, 0.918],
        [1.86, 0.038, 0.361, 0.922],
      ],
      0.52,
      x,
    );
    rod(dark, 0.043, [s * 0.608, 1.107, -1.043], [s * 0.58, 1.846, -0.942]);
    rod(gold, 0.018, [s * 0.645, 1.086, -1.044], [s * 0.619, 1.84, -0.934]);
    rod(chrome, 0.025, [x, 0.44, 0.012], [x, 1.83, 0.012]);
    rod(dark, 0.038, [x, 0.58, 0.718], [x, 1.83, 0.608]);
    rod(chrome, 0.021, [x, 0.749, 0.037], [x, 0.749, 0.78]);
    rod(dark, 0.029, [x, 0.737, 0.048], [x, 0.738, 0.38]);
    pad(chrome, s * 0.704, 0.322, 0.019, 0.174, 0.049, 1.096);
    pad(dark, s * 0.707, 0.363, 0.019, 0.168, 0.04, 1.093);
    wire(chrome, 0.018, [
      [s * 0.626, 1.12, -0.991],
      [s * 0.804, 1.179, -0.954],
      [s * 0.857, 1.39, -0.99],
    ]);
    pad(dark, s * 0.85, 1.428, -0.99, 0.167, 0.218, 0.074, 0.071).rotation.y =
      -s * 0.33;
    pad(
      chrome,
      s * 0.844,
      1.428,
      -0.95,
      0.144,
      0.192,
      0.012,
      0.061,
    ).rotation.y = -s * 0.33;
    pad(dark, s * 0.513, 0.737, 1.325, 0.183, 0.394, 0.051, 0.065);
    for (const [m, h, y] of [
      [amber, 0.103, 0.861],
      [red, 0.157, 0.723],
      [milk, 0.071, 0.596],
    ])
      pad(m, s * 0.513, y, 1.365, 0.147, h, 0.036, 0.025);
    rod(
      chrome,
      0.121,
      [s * 0.373, 0.897, -1.206],
      [s * 0.373, 0.897, -1.315],
      g,
      24,
    );
    rod(
      milk,
      0.1,
      [s * 0.373, 0.897, -1.312],
      [s * 0.373, 0.897, -1.328],
      g,
      24,
    );
    pad(amber, s * 0.538, 0.975, -1.191, 0.093, 0.081, 0.071);
    // Rear fender lips.
    const arch = new T.TorusGeometry(0.327, 0.039, 8, 24, Math.PI);
    put(arch, enamel, s * 0.697, 0.317, 0.857).rotation.y = Math.PI * 0.5;
    pad(dark, s * 0.627, 0.221, 1.182, 0.202, 0.27, 0.022);
    if (hero) {
      for (let j = 0; j < 7; j++)
        rod(
          chrome,
          0.009,
          [s * 0.649, 1.209 + j * 0.085, 1.296],
          [s * 0.649, 1.217 + j * 0.085, 1.296],
        );
      wire(sand, 0.007, [
        [x, 1.17, 1.294],
        [x, 1.762, 1.294],
        [s * 0.596, 1.831, 1.301],
        [0, 1.832, 1.338],
      ]);
      wire(gold, 0.009, [
        [s * 0.714, 1.18, 0.71],
        [s * 0.722, 1.46, 0.656],
        [s * 0.714, 1.807, 0.578],
      ]);
      for (let i = 0; i < 2; i++) {
        const z = -0.51 + i * 1.27;
        wire(amber, 0.005, [
          [0, 2.14, z],
          [s * 0.45, 2.108, z],
          [s * 0.654, 2.024, z],
          [s * 0.727, 1.878, z],
        ]);
      }
      for (let i = 0; i < 6; i++)
        rod(
          red,
          0.003,
          [s * 0.513 - 0.059, 0.66 + i * 0.023, 1.385],
          [s * 0.513 + 0.059, 0.66 + i * 0.023, 1.385],
        );
      decal(
        "C N G",
        "#086b4c",
        "#fff1c2",
        s * 0.72,
        0.985,
        0.928,
        0.308,
        0.102,
        (s * Math.PI) / 2,
      );
    }
  }
  // Engine hatch with inset vents and twin protector bars.
  pad(trim, 0, 0.816, 1.345, 0.819, 0.475, 0.023, 0.068);
  pad(enamel, 0, 0.821, 1.359, 0.796, 0.45, 0.013, 0.052);
  for (let j = 0; j < 4; j++) {
    pad(dark, 0, 0.864 - 0.055 * j, 1.372, 0.62, 0.034, 0.013);
    pad(trim, 0, 0.88 - 0.055 * j, 1.38, 0.62, 0.014, 0.019);
  }
  pad(chrome, 0, 0.984, 1.37, 0.205, 0.042, 0.02);
  pad(dark, 0, 0.382, 1.373, 1.445, 0.094, 0.067);
  for (let y of [0.33, 0.451])
    wire(chrome, 0.022, [
      [-0.707, y, 1.194],
      [-0.666, y, 1.384],
      [0, y, 1.43],
      [0.666, y, 1.384],
      [0.707, y, 1.194],
    ]);
  for (let x of [-0.5, 0.5]) pad(dark, x, 0.39, 1.417, 0.071, 0.187, 0.052);
  wire(chrome, 0.019, [
    [-0.59, 0.702, -1.09],
    [-0.515, 0.635, -1.322],
    [0, 0.592, -1.424],
    [0.515, 0.635, -1.322],
    [0.59, 0.702, -1.09],
  ]);
  for (let s of [-1, 1]) {
    pad(trim, s * 0.535, 0.813, -1.174, 0.125, 0.064, 0.026);
    if (hero) {
      for (let k = 0; k < 5; k++)
        pad(chrome, s * 0.535, 0.798 + 0.009 * k, -1.189, 0.095, 0.003, 0.004);
      wire(chrome, 0.012, [
        [s * 0.635, 0.469, -0.622],
        [s * 0.672, 0.58, -0.68],
        [s * 0.668, 0.87, -0.668],
        [s * 0.55, 1.087, -0.72],
      ]);
      rod(seat, 0.023, [s * 0.649, 0.461, -0.443], [s * 0.649, 0.466, -0.213]);
    }
  }
  pad(amber, 0, 0.552, 1.361, 0.554, 0.148, 0.044);
  pad(gold, 0, 0.693, -1.383, 0.528, 0.121, 0.03);
  if (hero) {
    decal(
      "GJ  01  AD  1753",
      "#ffb929",
      "#1c1d19",
      0,
      0.553,
      1.386,
      0.542,
      0.135,
    );
    decal(
      "GJ  01  AD  1753",
      "#ffb929",
      "#1c1d19",
      0,
      0.694,
      -1.4,
      0.517,
      0.117,
      Math.PI,
    );
    decal(
      "અમદાવાદ",
      "#10312c",
      "#ebc881",
      0,
      1.054,
      1.382,
      0.359,
      0.081,
      0,
      '"District Gujarati"',
    );
    decal(
      "જવા દો",
      "#161c1f",
      "#e2c77e",
      0,
      1.773,
      1.315,
      0.36,
      0.084,
      0,
      '"District Gujarati"',
    );
    wire(dark, 0.007, [
      [0.451, 1.139, -1.235],
      [0.19, 1.203, -1.292],
      [-0.089, 1.231, -1.263],
    ]);
    rod(dark, 0.009, [-0.321, 1.204, -1.229], [0.238, 1.24, -1.245]);
    rod(chrome, 0.034, [0, 0.56, -0.836], [0, 1.13, -0.774]);
    rod(chrome, 0.019, [-0.363, 1.129, -0.755], [0.363, 1.129, -0.755]);
    for (let s of [-1, 1])
      rod(dark, 0.034, [s * 0.19, 1.13, -0.755], [s * 0.37, 1.13, -0.755]);
    pad(dark, 0, 1.146, -0.842, 0.319, 0.155, 0.145);
    const speed = paint(256, 128, (c) => {
      c.fillStyle = "#101a20";
      c.fillRect(0, 0, 256, 128);
      c.fillStyle = "#fff3bf";
      c.font = "bold 14px Arial";
      c.textAlign = "center";
      for (let j = 0; j <= 8; j++) {
        let a = (j * Math.PI) / 8;
        c.fillText(j * 10, 128 - Math.cos(a) * 91, 110 - 84 * Math.sin(a));
      }
    });
    put(
      new T.PlaneGeometry(0.28, 0.13),
      coat("#fcf5df", 0.7, 0, { map: speed }),
      0,
      1.15,
      -0.765,
    );
    const pivotNeedle = new T.Group();
    root.add(pivotNeedle);
    pivotNeedle.position.set(0, 1.108, -0.76);
    put(new T.BoxGeometry(0.077, 0.005, 0.004), red, -0.035, 0, 0, pivotNeedle);
    root.needle = pivotNeedle;
    pad(dark, -0.427, 1.195, -0.872, 0.227, 0.159, 0.169);
    decal(
      "₹  25.00",
      "#321a18",
      "#ff8f48",
      -0.427,
      1.215,
      -0.785,
      0.199,
      0.062,
    );
    for (const x of [-0.49, -0.43, -0.37])
      pad(red, x, 1.156, -0.784, 0.031, 0.021, 0.01);
    pad(dark, 0, 1.762, -0.914, 0.268, 0.092, 0.052);
    pad(chrome, 0, 1.762, -0.883, 0.242, 0.069, 0.017);
    for (let k = 0; k < 12; k++)
      rod(
        k % 3 ? amber : gold,
        0.017,
        [0.19, 1.83 - k * 0.013, -0.875],
        [0.19, 1.821 - k * 0.013, -0.875],
      );
  }
  pad(seat, 0, 0.765, -0.225, 0.615, 0.139, 0.426, 0.067);
  pad(seat, 0, 1.011, 0.001, 0.594, 0.417, 0.101, 0.056);
  pad(seat, 0, 0.845, 0.617, 1.249, 0.154, 0.446, 0.074);
  pad(seat, 0, 1.147, 0.845, 1.25, 0.556, 0.131, 0.075);
  for (let x = -0.55; x <= 0.55; x += 0.11)
    pad(dark, x, 1.161, 0.777, 0.007, 0.438, 0.009);
  pad(dark, 0, 0.604, -0.222, 0.452, 0.251, 0.361);
  const wheels = [],
    pivot = new T.Group();
  g.add(pivot);
  pivot.position.set(0, 0.301, -1.213);
  for (let s of [-1, 1])
    rod(chrome, 0.023, [s * 0.112, 0, 0], [s * 0.112, 0.482, 0.068], pivot);
  put(
    new T.TorusGeometry(0.355, 0.079, 12, 25, Math.PI * 0.78),
    enamel,
    0,
    0,
    0,
    pivot,
  ).rotation.set(0.0, Math.PI / 2, 0.35);
  for (const s of [-1, 0, 1]) {
    const o = new T.Group();
    (s ? g : pivot).add(o);
    if (s) o.position.set(s * 0.626, 0.302, 0.857);
    const tire = put(
      new T.TorusGeometry(0.226, 0.068, 12, 32),
      dark,
      0,
      0,
      0,
      o,
    );
    tire.rotation.y = Math.PI / 2;
    tire.scale.z = 1.34;
    rod(chrome, 0.169, [-0.078, 0, 0], [0.078, 0, 0], o, 24);
    rod(trim, 0.126, [-0.084, 0, 0], [0.084, 0, 0], o, 24);
    rod(chrome, 0.059, [-0.096, 0, 0], [0.096, 0, 0], o, 20);
    if (hero)
      for (let j = 0; j < 8; j++) {
        const y = Math.cos((j * tau) / 8) * 0.092,
          z = Math.sin((j * tau) / 8) * 0.092;
        rod(chrome, 0.014, [-0.09, y, z], [0.09, y, z], o);
      }
    collapse(o);
    wheels.push(o);
  }
  collapse(pivot);
  collapse(g);
  if (!hero) distant = g;
  root.userData = {
    wheels,
    bodyPaint: enamel,
    trimPaint: trim,
    brakeLamp: red,
    pivot,
    g,
  };
  return root;
}
