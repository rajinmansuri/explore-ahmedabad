import { TAU, sat } from "./curves.mjs";
import { tint, blend } from "./surface.mjs";

const features = [
  [1.516, 0.009, 0.018, -0.06, 0, 0.64],
  [1.524, 0.034, 0.041, -0.049, 0, 0.78],
  [1.539, 0.054, 0.068, -0.026, 0, 0.85],
  [1.565, 0.068, 0.085, -0.012, 0, 0.95],
  [1.59, 0.076, 0.094, -0.004, 0, 0.99],
  [1.614, 0.082, 0.099, -0.002, 0, 1.06],
  [1.632, 0.081, 0.098, -0.001],
  [1.643, 0.08, 0.096, -0.001, 0, 0.9],
  [1.659, 0.081, 0.102, 0, 0, 0.98],
  [1.68, 0.082, 0.101, 0],
  [1.701, 0.08, 0.098, 0.002],
  [1.728, 0.071, 0.088, 0.006],
  [1.748, 0.053, 0.064, 0.006],
  [1.763, 0.024, 0.031, 0.008],
  [1.765, 0, 0, 0.008],
];
const tapered = (r) => (v) => r * (0.18 + 0.82 * Math.sin(Math.PI * v) ** 0.6);
export function face(s, profile) {
  const { skin, hair, beard, glasses, braid } = profile;
  const lip = tint(skin, 0.6);
  lip.b *= 1.55;
  lip.g *= 0.7;
  const jaw = (_, y, z) =>
    blend("head", "jaw", ((1.575 - y) / 0.025) * sat(-z * 13));
  const shape = (p, x, front, j) => {
    if (j < 4 && braid) p[0] *= 0.92;
    if (front > 0 && j >= 4 && j <= 7) {
      const cheek = Math.exp(-((Math.abs(x) - 0.62) ** 2) * 15);
      p[2] -= cheek * (j === 5 ? 0.004 : 0.001);
    }
  };
  s.loft(features, skin, jaw, { power: 0.84, n: 36, shape });
  for (const side of [-1, 1]) {
    s.oval(
      "head",
      skin,
      side * 0.081,
      1.607,
      0,
      0.014,
      0.033,
      0.018,
      -side * 0.109,
    );
    if (s.detail) {
      s.oval(
        "head",
        tint(skin, 0.43),
        side * 0.087,
        1.609,
        -0.012,
        0.006,
        0.019,
        0.007,
      );
      s.oval(
        "head",
        tint(skin, 1.13),
        side * 0.083,
        1.59,
        -0.01,
        0.009,
        0.011,
        0.008,
      );
    }
    if (braid) {
      s.oval(
        "head",
        "#ebc071",
        side * 0.085,
        1.58,
        -0.011,
        0.005,
        0.007,
        0.005,
      );
      s.oval(
        "head",
        "#dd9940",
        side * 0.085,
        1.568,
        -0.011,
        0.009,
        0.008,
        0.009,
      );
    }
  }
  s.loft(
    [
      [1.583, 0.006, 0.006, -0.1, 0, 0.58],
      [1.589, 0.016, 0.012, -0.103, 0, 0.74],
      [1.596, 0.015, 0.017, -0.107],
      [1.603, 0.011, 0.017, -0.105],
      [1.629, 0.008, 0.011, -0.099],
      [1.652, 0.009, 0.006, -0.096],
    ],
    skin,
    "head",
    { n: 14 },
  );
  for (const side of [-1, 1]) {
    s.oval("head", skin, side * 0.013, 1.593, -0.106, 0.008, 0.006, 0.01);
    if (s.detail)
      s.oval(
        "head",
        "#51281c",
        side * 0.011,
        1.589,
        -0.112,
        0.004,
        0.002,
        0.004,
      );
    // The sclera follows a curved, almond-shaped lid. Both eyes blink together.
    const x = 0.033 * side;
    const rim = (t, top) => [
      x + side * t * 0.017,
      1.64 + 0.0018 * t + (top ? 0.006 : -0.0046) * (1 - t * t),
      -0.098 + 0.0064 * t + 0.002 * t * t,
    ];
    if (s.detail) {
      s.grid(12, 3, (u, v) => {
        const t = 2 * u - 1;
        const p = rim(t, true);
        p[1] = rim(t, false)[1] + v * (p[1] - rim(t, false)[1]);
        s.vertex(p, "#f0dccc", "eyes");
      });
      s.oval("eyes", "#432116", x, 1.64, -0.099, 0.0056, 0.0059, 0.0048, 0, 16);
      s.oval("eyes", "#150e0b", x, 1.64, -0.102, 0.0038, 0.004, 0.003);
      s.oval(
        "eyes",
        "#fff5d9",
        x + 0.0018,
        1.6425,
        -0.105,
        0.0014,
        0.0014,
        0.0013,
      );
      for (const top of [true, false]) {
        const path = [-1, -0.5, 0, 0.5, 1].map((t) => rim(t, top));
        s.stroke(
          "eyes",
          top ? hair : tint(skin, 0.74),
          tapered(top ? 0.0017 : 0.0013),
          path,
        );
      }
    } else s.oval("eyes", hair, x, 1.64, -0.097, 0.01, 0.004, 0.004);
    s.stroke("head", hair, tapered(0.0047), [
      [side * 0.012, 1.657, -0.102],
      [side * 0.033, 1.661, -0.098],
      [side * 0.046, 1.662, -0.093],
      [side * 0.061, 1.655, -0.08],
    ]);
    if (glasses && s.detail) {
      const frame = [];
      for (let i = 0; i <= 16; i++) {
        const a = (TAU * i) / 16;
        frame.push([
          x + 0.0255 * Math.cos(a),
          1.639 + 0.0195 * Math.sin(a),
          -0.115 + 0.004 * side * Math.cos(a),
        ]);
      }
      s.stroke("head", "#42372d", 0.0019, frame, 5);
      s.stroke("head", "#937247", 0.002, [
        [x + side * 0.025, 1.64, -0.112],
        [side * 0.079, 1.643, -0.056],
        [side * 0.085, 1.63, 0.006],
      ]);
    }
  }
  if (glasses && s.detail)
    s.stroke("head", "#513629", 0.002, [
      [-0.009, 1.64, -0.116],
      [0, 1.646, -0.116],
      [0.009, 1.64, -0.116],
    ]);
  // The opening stays inside the lips as the lower jaw turns.
  s.oval("head", "#37191b", 0, 1.561, -0.096, 0.024, 0.006, 0.0026);
  s.stroke("head", lip, tapered(0.0043), [
    [-0.026, 1.563, -0.091],
    [-0.009, 1.567, -0.099],
    [0, 1.565, -0.1],
    [0.009, 1.567, -0.099],
    [0.026, 1.563, -0.091],
  ]);
  s.stroke("jaw", tint(lip, 1.22), tapered(0.005), [
    [-0.026, 1.563, -0.091],
    [0, 1.558, -0.1],
    [0.026, 1.563, -0.091],
  ]);
  if (beard) {
    const c = tint(hair, 1.12);
    if (beard === "full") {
      s.loft(
        features
          .slice(0, 6)
          .map(([y, w, d, z]) => [y - 0.004, w + 0.003, d + 0.003, z]),
        c,
        jaw,
        {
          power: 0.83,
          n: 32,
          shape: (p, x, f, j) => {
            if (f > 0 && j === 5) p[1] -= 0.04 * f ** 3;
            if (f > 0 && j === 4) p[1] -= 0.038 * f ** 3;
            if (f > 0 && j === 3) p[1] -= 0.021 * f ** 3;
          },
        },
      );
      for (const k of [-1, 1])
        s.stroke("head", c, tapered(0.009), [
          [k * 0.079, 1.655, -0.032],
          [k * 0.078, 1.61, -0.034],
          [k * 0.067, 1.578, -0.051],
          [k * 0.05, 1.548, -0.075],
        ]);
    }
    for (const k of [-1, 1])
      s.stroke("head", c, tapered(beard === "full" ? 0.0068 : 0.008), [
        [0, 1.577, -0.101],
        [k * 0.012, 1.576, -0.101],
        [k * 0.026, 1.571, -0.096],
        [k * 0.035, 1.558, -0.089],
      ]);
  }
  // Scalp line rises over the forehead and falls down to the nape.
  s.grid(s.detail ? 36 : 14, 10, (u, v) => {
    const a = (u - 0.5) * TAU;
    const front = Math.cos(a),
      taper = sat((front - 0.18) * 1.62);
    const edge = 1.568 + 0.094 * taper + 0.028 * Math.max(0, front);
    const elevation = (edge - 1.652) / 0.13;
    const b = Math.asin(elevation),
      t = b + (Math.PI / 2 - b) * v;
    const h = 1.652 + 0.131 * Math.sin(t);
    const w = Math.cos(t);
    s.vertex(
      [0.094 * w * Math.sin(a), h, 0.009 - 0.128 * w * front],
      hair,
      "head",
      0,
      0.125,
      0.82 + v * 0.36,
    );
  });
  if (braid) {
    s.oval("head", hair, 0, 1.628, 0.094, 0.07, 0.071, 0.065);
    s.oval("head", "#9f452c", 0, 1.574, 0.101, 0.037, 0.015, 0.041);
    for (let j = 0; j < 9; j++) {
      const f = 1 - j * 0.047;
      s.oval(
        j < 4 ? "head" : "chest",
        tint(hair, 1 + (j % 2) * 0.15),
        j % 2 ? 0.009 : -0.009,
        1.561 - 0.03 * j,
        0.105 + 0.018 * Math.sin(j * 0.48),
        0.034 * f,
        0.036,
        0.034 * f,
        j % 2 ? 0.51 : -0.51,
      );
    }
  } else {
    s.oval("head", hair, -0.014, 1.731, -0.041, 0.079, 0.056, 0.075, 0.19, 20);
    s.oval("head", hair, 0.046, 1.717, -0.02, 0.043, 0.049, 0.081, -0.17, 16);
  }
  if (s.detail)
    for (let j = 0; j < 16; j++) {
      const u = (j - 7.5) / 7.5;
      const x = 0.075 * u;
      s.stroke("head", tint(hair, 1.23 + (j % 4) * 0.28), tapered(0.005), [
        [x, 1.696 - 0.029 * u * u, -0.094 + 0.047 * u * u],
        [x * 0.87 - 0.008, 1.757 - 0.027 * u * u, -0.095 + 0.046 * u * u],
        [x * 0.74 - 0.018, 1.785 - 0.037 * u * u, -0.033],
        [x * 0.75 - 0.003, 1.769 - 0.034 * u * u, 0.054],
        [x * 0.8, 1.724 - 0.039 * u * u, 0.108 - 0.036 * u * u],
      ]);
    }
}
