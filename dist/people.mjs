import { sections } from "./bodywork.mjs";
// Original jointed figures. Geometry is baked into one coloured mesh per moving bone.
import * as T from "./vendor/three.module.min.js";
import { mergeGeometries } from "./vendor/BufferGeometryUtils.js";
const cloth = new T.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.84,
  side: T.DoubleSide,
});
const PI = Math.PI;
const skins = [
  "#995c3f",
  "#b57250",
  "#834934",
  "#bd8057",
  "#955632",
  "#a66544",
];
const shirts = [
  "#126967",
  "#a74430",
  "#e7ac40",
  "#728eb0",
  "#b24566",
  "#776aa6",
  "#f2e8d7",
  "#a65b29",
];
const ink = "#251e21",
  ivory = "#f1dfbd";
function group(parent, x = 0, y = 0, z = 0) {
  const o = new T.Group();
  o.position.set(x, y, z);
  parent.add(o);
  return o;
}
function piece(parent, fn) {
  const parts = [];
  function geo(g, col, x, y, z, rot = 0) {
    if (g.index) g = g.toNonIndexed();
    g.rotateZ(rot);
    g.translate(x, y, z);
    let c = new T.Color(col),
      attr = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < attr.length; i += 3) c.toArray(attr, i);
    g.setAttribute("color", new T.BufferAttribute(attr, 3));
    parts.push(g);
  }
  function oval(col, x, y, z, a, h, d, rot) {
    geo(new T.SphereGeometry(1, 12, 9).scale(a, h, d), col, x, y, z, rot);
  }
  function slab(col, x, y, z, w, h, d, rot) {
    geo(new T.BoxGeometry(w, h, d), col, x, y, z, rot);
  }
  function taper(col, x, y, z, a, b, h, d) {
    geo(new T.CylinderGeometry(a, b, h, 14).scale(1, 1, d), col, x, y, z);
  }
  fn(oval, slab, taper, (col, rings, power = 0.9) =>
    geo(sections(rings, power, 16), col, 0, 0, 0),
  );
  const o = new T.Mesh(mergeGeometries(parts), cloth);
  o.castShadow = o.receiveShadow = true;
  parent.add(o);
  return o;
}
// Reuse rig geometry and materials while keeping each pedestrian’s pose independent.
const templates = new Map();
export function person(parent, index = 0, role = "walker") {
  const key =
    role === "walker"
      ? "ped" + (index % 24)
      : ["driver", "rider"].includes(role) && index !== 0
        ? role + index
        : null;
  if (key && templates.has(key)) {
    const ref = templates.get(key),
      root = group(parent),
      pairs = new Map();
    function copy(o, p) {
      const next = o.isMesh
        ? new T.Mesh(o.geometry, o.material)
        : new T.Group();
      next.position.copy(o.position);
      next.quaternion.copy(o.quaternion);
      next.scale.copy(o.scale);
      next.visible = o.visible;
      next.castShadow = o.castShadow;
      next.receiveShadow = o.receiveShadow;
      pairs.set(o, next);
      p.add(next);
      for (const c of o.children) if (ref.members.has(c)) copy(c, next);
    }
    root.scale.copy(ref.root.scale);
    for (const c of ref.root.children) if (ref.members.has(c)) copy(c, root);
    const u = ref.root.userData;
    root.userData = {
      index,
      role,
      body: pairs.get(u.body),
      head: pairs.get(u.head),
      far: pairs.get(u.far),
      phase: index * 1.4,
      limbs: u.limbs.map((l) =>
        Object.fromEntries(
          Object.entries(l).map(([k, v]) => [k, k === "s" ? v : pairs.get(v)]),
        ),
      ),
    };
    pose(root, 0, 0, 0);
    return root;
  }
  const root = group(parent),
    body = group(root, 0, 0.923),
    head = group(body, 0, 0.606);
  const tunic = index % 3 === 1,
    backpack = role === "player" || (role === "walker" && index % 5 === 2),
    skin = skins[index % skins.length],
    shirt = shirts[index % shirts.length],
    pants = tunic ? "#e8d4b0" : index % 2 ? "#443c38" : "#253449";
  const hair = index % 7 === 6 ? "#645b55" : "#251c1b";
  const height = role === "walker" ? 0.93 + ((index * 13) % 11) * 0.011 : 1;
  root.scale.set(height * (0.95 + (index % 4) * 0.026), height, height);
  const seam = new T.Color(shirt).multiplyScalar(0.67),
    denim = new T.Color(pants).multiplyScalar(0.72);
  piece(body, (oval, slab, taper, cut) => {
    cut(skin, [
      [0.44, 0.088, 0.068],
      [0.53, 0.064, 0.062],
      [0.607, 0.059, 0.058, -0.008],
      [0.654, 0.071, 0.068, -0.012],
    ]);
    cut(pants, [
      [-0.09, 0.123, 0.1, 0.016],
      [-0.041, 0.183, 0.123, 0.012],
      [0.012, 0.18, 0.132, 0.008],
      [0.092, 0.153, 0.104],
    ]);
    cut(
      shirt,
      [
        [-0.038, 0.19, 0.138],
        [0.015, 0.19, 0.128],
        [0.053, 0.177, 0.127],
        [0.071, 0.188, 0.139],
        [0.085, 0.174, 0.122],
        [0.129, 0.161, 0.115],
        [0.222, 0.177, 0.112, -0.006],
        [0.314, 0.19, 0.132, -0.009],
        [0.388, 0.205, 0.125, -0.009],
        [0.438, 0.227, 0.101],
        [0.469, 0.202, 0.091],
        [0.498, 0.107, 0.079],
        [0.51, 0.079, 0.069],
      ],
      0.83,
    );
    cut(shirt, [
      [0.472, 0.103, 0.088, -0.001],
      [0.517, 0.092, 0.078],
      [0.541, 0.086, 0.073],
    ]);
    cut(seam, [
      [0.511, 0.095, 0.078],
      [0.515, 0.093, 0.079],
    ]);
    if (tunic) {
      taper(shirt, 0, -0.096, 0, 0.189, 0.227, 0.259, 0.66);
      taper(ivory, 0, -0.228, 0, 0.227, 0.229, 0.021, 0.66);
      slab("#e7aa3c", -0.113, 0.288, -0.124, 0.073, 0.423, 0.032, 0.08);
      slab("#e7aa3c", -0.101, 0.165, 0.132, 0.084, 0.66, 0.04, -0.09);
    } else {
      for (let i = 0; i < 4; i++)
        oval(
          ivory,
          0,
          0.17 + i * 0.091,
          -0.121 - i * 0.005,
          0.009,
          0.009,
          0.01,
        );
      slab(shirt, 0.09, 0.325, -0.133, 0.075, 0.084, 0.01);
      slab(seam, 0.09, 0.36, -0.137, 0.074, 0.005, 0.01);
      slab(seam, 0.002, 0.315, -0.142, 0.004, 0.155, 0.004);
      for (let s of [-1, 1])
        slab(seam, s * 0.049, 0.452, -0.116, 0.061, 0.034, 0.012, s * 0.51);
    }
    if (backpack) {
      for (let s of [-1, 1]) {
        slab("#392b29", s * 0.146, 0.29, -0.11, 0.043, 0.41, 0.032, s * -0.1);
        oval("#392b29", s * 0.145, 0.478, 0, 0.032, 0.037, 0.112);
      }
      cut(
        "#503426",
        [
          [0.038, 0.105, 0.041, 0.15],
          [0.053, 0.144, 0.068, 0.167],
          [0.091, 0.151, 0.081, 0.177],
          [0.316, 0.148, 0.085, 0.163],
          [0.391, 0.123, 0.077, 0.157],
          [0.427, 0.085, 0.044, 0.141],
        ],
        0.58,
      );
      cut(
        "#a06138",
        [
          [0.059, 0.121, 0.032, 0.218],
          [0.087, 0.139, 0.041, 0.231],
          [0.174, 0.144, 0.051, 0.229],
          [0.198, 0.13, 0.041, 0.229],
        ],
        0.51,
      );
      cut(
        "#955533",
        [
          [0.211, 0.124, 0.033, 0.212],
          [0.235, 0.14, 0.041, 0.212],
          [0.385, 0.122, 0.037, 0.198],
          [0.409, 0.092, 0.041, 0.172],
        ],
        0.53,
      );
      for (const side of [-1, 1]) {
        slab(
          "#362623",
          side * 0.087,
          0.281,
          0.256,
          0.022,
          0.132,
          0.012,
          side * -0.054,
        );
        slab("#cc9854", side * 0.087, 0.274, 0.266, 0.026, 0.022, 0.009);
        slab("#392a24", side * 0.087, 0.274, 0.273, 0.016, 0.014, 0.003);
        slab(
          "#4c3425",
          side * 0.12,
          0.178,
          0.266,
          0.009,
          0.04,
          0.01,
          side * -0.2,
        );
      }
      slab("#e9c080", 0, 0.349, 0.246, 0.062, 0.024, 0.005);
      slab("#33221e", 0, 0.348, 0.25, 0.045, 0.008, 0.004);
    }
  });
  piece(head, (oval, slab, taper, cut) => {
    const lip = "#75392e";
    cut(
      skin,
      [
        [-0.024, 0.028, 0.031, -0.066],
        [-0.011, 0.054, 0.047, -0.055],
        [0.017, 0.073, 0.068, -0.038],
        [0.044, 0.078, 0.081, -0.023],
        [0.071, 0.087, 0.094, -0.011],
        [0.09, 0.088, 0.095, -0.004],
        [0.112, 0.09, 0.102, -0.007],
        [0.154, 0.087, 0.102, -0.004],
        [0.192, 0.083, 0.089, 0.004],
        [0.219, 0.054, 0.061, 0.012],
        [0.229, 0.023, 0.035, 0.014],
      ],
      0.87,
    );
    cut(skin, [
      [0.04, 0.009, 0.009, -0.102],
      [0.049, 0.018, 0.015, -0.109],
      [0.059, 0.014, 0.02, -0.108],
      [0.101, 0.008, 0.008, -0.106],
    ]);
    oval(lip, 0, 0.022, -0.107, 0.023, 0.004, 0.004);
    oval("#a95e49", 0, 0.016, -0.106, 0.017, 0.003, 0.003);
    cut(hair, [
      [0.027, 0.048, 0.039, 0.066],
      [0.067, 0.084, 0.074, 0.041],
      [0.124, 0.097, 0.096, 0.023],
      [0.153, 0.101, 0.116, 0.009],
      [0.193, 0.097, 0.11, 0.005],
      [0.225, 0.076, 0.084, 0.014],
      [0.243, 0.038, 0.049, 0.004],
    ]);
    for (let k = -2; k <= 2; k++)
      oval(
        hair,
        k * 0.026,
        0.196 + 0.008 * Math.cos(k),
        -0.069,
        0.045,
        0.033,
        0.054,
        0.31,
      );
    for (const side of [-1, 1]) {
      const x = side * 0.037;
      oval(skin, side * 0.09, 0.066, 0.0, 0.014, 0.028, 0.016);
      oval(hair, side * 0.087, 0.121, -0.021, 0.01, 0.049, 0.049);
      oval("#4b2f26", x, 0.085, -0.098, 0.017, 0.006, 0.004);
      oval("#c6a58a", x, 0.085, -0.101, 0.014, 0.004, 0.003);
      oval(ink, x, 0.085, -0.103, 0.005, 0.005, 0.003);
      oval(hair, x, 0.105, -0.105, 0.022, 0.004, 0.004, -side * 0.08);
      if (tunic) oval("#dda54a", side * 0.092, 0.032, 0, 0.007, 0.014, 0.007);
      else if (index % 2 === 0)
        oval(
          hair,
          side * 0.015,
          0.033,
          -0.107,
          0.018,
          0.006,
          0.005,
          -side * 0.12,
        );
    }
    if (tunic) {
      oval(hair, 0, 0.118, 0.115, 0.073, 0.07, 0.057);
      cut(hair, [
        [-0.135, 0.017, 0.022, 0.124],
        [-0.081, 0.038, 0.043, 0.116],
        [0.028, 0.052, 0.045, 0.118],
        [0.119, 0.036, 0.038, 0.108],
      ]);
      oval("#a63626", 0, 0.117, -0.112, 0.004, 0.006, 0.004);
    } else if (index % 4 === 0) {
      cut(hair, [
        [-0.028, 0.036, 0.029, -0.071],
        [-0.015, 0.051, 0.042, -0.062],
        [0.008, 0.079, 0.062, -0.041],
        [0.014, 0.076, 0.057, -0.039],
      ]);
    } else if (index % 5 === 3) {
      oval("#833524", 0, 0.195, 0.014, 0.114, 0.071, 0.117);
      oval("#873729", 0, 0.167, -0.107, 0.096, 0.009, 0.078);
    }
  });
  const limbs = [];
  for (let s of [-1, 1]) {
    const thigh = group(body, s * 0.092),
      shin = group(thigh, 0, -0.426),
      foot = group(shin, 0, -0.412);
    piece(thigh, (oval, slab, taper, cut) => {
      cut(pants, [
        [-0.464, 0.048, 0.045, -0.004],
        [-0.43, 0.067, 0.076, -0.004],
        [-0.378, 0.067, 0.068],
        [-0.357, 0.071, 0.076, 0.007],
        [-0.323, 0.067, 0.076],
        [-0.233, 0.074, 0.09],
        [-0.13, 0.086, 0.103],
        [-0.062, 0.09, 0.111, 0.01],
        [0.006, 0.082, 0.105, 0.012],
        [0.038, 0.071, 0.066],
      ]);
      slab(denim, s * 0.077, -0.21, 0.012, 0.004, 0.216, 0.008, s * -0.061);
    });
    piece(shin, (oval, slab, taper, cut) => {
      cut(pants, [
        [-0.412, 0.058, 0.064],
        [-0.397, 0.062, 0.067],
        [-0.38, 0.063, 0.069],
        [-0.351, 0.055, 0.062],
        [-0.32, 0.061, 0.064],
        [-0.275, 0.055, 0.061, 0.008],
        [-0.161, 0.068, 0.076, 0.011],
        [-0.112, 0.071, 0.079, 0.013],
        [-0.044, 0.064, 0.068, 0.008],
        [0.021, 0.061, 0.064],
      ]);
      taper(denim, 0, -0.397, 0, 0.063, 0.061, 0.011, 1.12);
    });
    piece(foot, (oval, slab) => {
      oval("#252329", 0, -0.017, -0.042, 0.068, 0.057, 0.133);
      oval("#ded0b0", 0, -0.061, -0.047, 0.069, 0.024, 0.138);
      for (let i = 0; i < 3; i++)
        slab(
          ivory,
          0,
          0.027 - i * 0.004,
          -0.057 - 0.019 * i,
          0.064,
          0.005,
          0.009,
        );
    });
    const arm = group(body, s * 0.201, 0.421),
      elbow = group(arm, 0, -0.295);
    arm.rotation.z = 0.091 * s;
    piece(arm, (oval, slab, taper, cut) => {
      cut(shirt, [
        [-0.208, 0.065, 0.073],
        [-0.17, 0.069, 0.072],
        [-0.136, 0.061, 0.068],
        [-0.093, 0.071, 0.077],
        [-0.034, 0.076, 0.076],
        [0.01, 0.07, 0.07],
        [0.049, 0.049, 0.053],
        [0.064, 0.019, 0.029],
      ]);
      cut(tunic ? shirt : skin, [
        [-0.31, 0.039, 0.046],
        [-0.272, 0.044, 0.051],
        [-0.194, 0.053, 0.059],
        [-0.164, 0.05, 0.057],
      ]);
      taper(tunic ? ivory : seam, 0, -0.196, 0, 0.067, 0.066, 0.023, 1.12);
      oval(skin, 0, -0.291, 0, 0.045, 0.047, 0.042);
    });
    piece(elbow, (oval, slab, taper, cut) => {
      cut(skin, [
        [-0.269, 0.025, 0.029],
        [-0.217, 0.028, 0.031],
        [-0.156, 0.034, 0.04],
        [-0.073, 0.047, 0.051],
        [-0.037, 0.048, 0.051],
        [0.01, 0.039, 0.043],
      ]);
      oval(skin, 0, -0.272, -0.004, 0.026, 0.048, 0.041);
      for (let j = -1; j <= 2; j++)
        oval(
          skin,
          -s * 0.004,
          -0.314,
          -0.014 + j * 0.015,
          0.013,
          0.032 - 0.003 * Math.abs(j),
          0.011,
        );
      oval(skin, -s * 0.021, -0.279, -0.034, 0.012, 0.034, 0.014);
      if (s === -1)
        taper(tunic ? "#d19a42" : ink, 0, -0.208, 0, 0.04, 0.038, 0.034, 1.11);
    });
    limbs.push({ s, thigh, shin, foot, arm, elbow });
  }
  root.userData = { body, head, limbs, index, role, phase: index * 1.4 };
  if (role === "walker") {
    // Distant silhouettes keep their clothing and scale in one draw call.
    root.userData.far = piece(root, (oval, slab, taper) => {
      for (const side of [-1, 1]) {
        slab(pants, side * 0.09, 0.46, 0, 0.142, 0.86, 0.14);
        slab(ink, side * 0.09, 0.056, -0.04, 0.145, 0.106, 0.23);
        slab(shirt, side * 0.21, 1.21, 0, 0.095, 0.4, 0.13, side * 0.08);
        slab(skin, side * 0.23, 0.9, 0, 0.088, 0.22, 0.096);
      }
      taper(shirt, 0, 1.13, 0, 0.21, 0.181, 0.57, 0.67);
      if (tunic) taper(shirt, 0, 0.8, 0, 0.194, 0.224, 0.24, 0.66);
      oval(skin, 0, 1.54, 0, 0.116, 0.163, 0.129);
      oval(hair, 0, 1.627, 0.014, 0.127, 0.091, 0.14);
    });
    root.userData.far.visible = false;
  }
  if (key) {
    const members = new Set();
    root.traverse((o) => members.add(o));
    templates.set(key, { root, members });
  }
  pose(root, 0, 0, 0);
  return root;
}
export function pose(o, time, speed, dt, mode = "", seat = 0) {
  const u = o.userData,
    { body, limbs, head, index } = u;
  const sit = mode === "sit" || mode === "drive",
    run = Math.abs(speed) > 3;
  const stride = Math.min(1, Math.abs(speed) / 1.4);
  u.phase += speed * dt * (run ? 3.1 : 4.45);
  const breathe = Math.sin(time * 2.57 + index);
  body.position.y = sit
    ? 0.923
    : 0.923 +
      stride * (0.026 * Math.cos(2 * u.phase) - 0.033) +
      breathe * 0.005;
  body.rotation.y = Math.cos(u.phase) * stride * 0.087;
  body.rotation.x = run ? -0.2 : -0.02;
  head.rotation.y =
    0.16 * Math.sin(time * 0.86 + index) * (0.95 - stride * 0.56);
  head.rotation.x = 0.025 * breathe - 0.027 * stride;
  body.rotation.z = sit
    ? 0
    : 0.026 * Math.cos(u.phase) * stride + 0.008 * Math.sin(index + time);
  if (!sit && stride === 0)
    body.rotation.y = 0.045 * Math.sin(index + time * 0.82);
  head.rotation.z = 0.023 * Math.sin(0.9 * time + index);

  for (const { s, thigh, shin, foot, arm, elbow } of limbs) {
    arm.rotation.z = 0.091 * s;
    const wave = Math.sin(u.phase) * s,
      swing = Math.max(0, Math.cos(u.phase) * s * Math.sign(speed));
    thigh.rotation.x = sit
      ? 1.52
      : stride * ((run ? 0.81 : 0.46) * wave + 0.25 * swing);
    shin.rotation.x = sit
      ? -1.56
      : -stride * ((run ? 1.33 : 0.69) * swing + 0.055);
    foot.rotation.x = -(thigh.rotation.x + shin.rotation.x) * 0.78;
    arm.rotation.x = sit
      ? mode === "drive"
        ? 1.19
        : 0.46
      : -0.47 * wave * stride + 0.065 + breathe * 0.02;
    elbow.rotation.x = sit ? 0.61 : run ? 1.21 : 0.14 + stride * 0.27;
    if (seat) {
      const bend = Math.sin(Math.PI * seat);
      thigh.rotation.x = 1.52 * seat + 0.7 * bend;
      shin.rotation.x = -1.56 * seat - 0.86 * bend;
      foot.rotation.x = -(thigh.rotation.x + shin.rotation.x) * 0.67;
      body.rotation.x = -0.02 - 0.45 * bend;
      body.position.y = 0.923 - 0.13 * bend;
      arm.rotation.x = 0.46 * seat + 0.37 * bend;
      elbow.rotation.x = 0.61 * seat;
    }
    if (mode === "carry") {
      arm.rotation.x = 0.42;
      elbow.rotation.x = 1.24;
      arm.rotation.z = 0.018 * s;
    }
    if (mode === "hail" && s === 1) {
      arm.rotation.x = 2.32;
      elbow.rotation.x = 0.37 + breathe * 0.25;
    }
    if (mode === "serve") {
      arm.rotation.x = 0.31;
      elbow.rotation.x = 1.09 + 0.13 * breathe;
    }
  }
}
