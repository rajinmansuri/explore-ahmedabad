import { Surface, fabric, blend, tint } from "./surface.mjs";
import { face } from "./face.mjs";
import { createRig } from "./rig.mjs";

import { players, outfits } from "./wardrobe.mjs";
const residents = [
  { skin: "#995035", hair: "#332722", beard: "moustache", shirt: "#e5ae58" },
  { ...players[1], glasses: true, shirt: "#145f66", long: true },
  { ...players[2], beard: "full", hair: "#534843", shirt: "#eee3c7" },
  { ...players[1], skin: "#974c37", shirt: "#913c56", long: true },
  { ...players[0], shirt: "#738d65" },
  { ...players[2], shirt: "#77618a" },
  { ...players[1], shirt: "#df6333", long: true },
  { ...players[0], beard: null, shirt: "#577d95" },
];

const torso = (_, y) =>
  y < 1.16
    ? blend("hips", "waist", (y - 0.975) / 0.185)
    : blend("waist", "chest", (y - 1.16) / 0.14);
function top(s, p) {
  const { skin, shirt, trim, braid, long, sport } = p;
  const neck = (_, y) => blend("neck", "head", (y - 1.485) / 0.077);
  s.loft(
    [
      [1.414, 0.083, 0.068, 0.005],
      [1.489, 0.055, 0.053, 0.001],
      [1.556, 0.051, 0.061, -0.004],
      [1.6, 0.053, 0.06, -0.009],
    ],
    skin,
    neck,
  );
  const w = braid ? 0.139 : 0.157;
  const hem = long ? 0.857 : 0.934;
  // Let the two front panels of the kurta rise with each advancing thigh.
  function garment(x, y, z) {
    if (!long || y >= 0.975 || z >= 0) return torso(x, y);
    const influence = Math.min(1, Math.abs(x) * 16) * Math.min(1, -z * 10);
    return blend(
      "hips",
      x < 0 ? "thighL" : "thighR",
      influence * (0.975 - y) * 6.2,
    );
  }
  s.loft(
    [
      [hem, 0.197, 0.145, 0, 0, 0.83],
      [hem + 0.013, 0.198, 0.146],
      [0.986, 0.196, 0.145],
      [1.039, 0.164, 0.121, 0.002, 0, 0.89],
      [1.064, 0.169, 0.122, 0, 0, 0.97],
      [1.121, w, 0.113],
      [1.229, w + 0.008, 0.117, -0.004],
      [1.318, 0.185, 0.128, -0.006],
      [1.38, 0.198, 0.11],
      [1.423, 0.204, 0.092, 0.004],
      [1.455, 0.127, 0.077, 0, 0, 0.92],
      [1.478, 0.064, 0.065],
    ],
    shirt,
    garment,
    { n: 28, power: 0.66, pattern: long ? 2 : 1 },
  );
  const edge = tint(shirt, 0.66);
  s.loft(
    [
      [hem - 0.003, 0.198, 0.146],
      [hem + (long ? 0.04 : 0.014), 0.199, 0.147],
    ],
    long || sport ? trim : edge,
    garment,
    { n: 28, power: 0.65, pattern: long ? 3 : 0 },
  );
  s.loft(
    [
      [1.451, 0.08, 0.078],
      [1.465, 0.073, 0.073],
      [1.493, 0.068, 0.066],
      [1.494, 0.055, 0.058],
    ],
    sport ? trim : edge,
    "chest",
    { n: 20, pattern: long ? 3 : 0 },
  );
  if (!s.detail) return;
  s.stroke(torso, edge, 0.005, [
    [0, 1.248, -0.126],
    [0, 1.31, -0.134],
    [0, 1.37, -0.116],
    [0, 1.424, -0.08],
    [0, 1.458, -0.076],
  ]);
  for (const [y, z] of [
    [1.423, -0.087],
    [1.374, -0.118],
    [1.317, -0.137],
    [1.265, -0.132],
  ])
    s.oval(torso(0, y), trim, 0, y, z, 0.005, 0.005, 0.003, 0, 8);
  for (const sign of [-1, 1]) {
    if (!sport && !long)
      s.stroke("chest", shirt, (t) => 0.012 + 0.013 * Math.sin(t * 3.14), [
        [0, 1.443, -0.078],
        [0.063 * sign, 1.406, -0.091],
        [sign * 0.083, 1.46, -0.039],
        [sign * 0.05, 1.482, 0.034],
      ]);
  }
  if (braid) {
    for (let i = 0; i < 3; i++)
      s.stroke(torso, i === 1 ? trim : "#d3753c", 0.022, [
        [0.102 + i * 0.018, 1.06, -0.102],
        [0.107 + i * 0.014, 1.275, -0.111],
        [0.102 + i * 0.014, 1.395, -0.088],
        [0.106 + i * 0.016, 1.462, 0.006],
        [0.11 + i * 0.018, 1.358, 0.104],
        [0.103 + i * 0.021, 1.164, 0.089],
        [0.12 + i * 0.016, 0.932, 0.115],
      ]);
  } else if (!sport) {
    s.stroke("chest", edge, 0.004, [
      [0.045, 1.354, -0.121],
      [0.089, 1.354, -0.112],
      [0.132, 1.354, -0.094],
    ]);
    s.stroke("chest", trim, 0.003, [
      [0.077, 1.36, -0.116],
      [0.095, 1.36, -0.111],
      [0.117, 1.36, -0.104],
    ]);
  } else {
    for (const k of [-1, 1])
      s.stroke("chest", trim, 0.014, [
        [k * 0.054, 1.463, -0.048],
        [k * 0.133, 1.46, 0],
        [k * 0.191, 1.44, 0.009],
      ]);
  }
}

function limbs(s, p, side, sign) {
  const { skin, shirt, trim, pants, shoe, braid, sport } = p;
  const x = sign * 0.193,
    l = sign * 0.094;
  const arm = "arm" + side,
    elbow = "elbow" + side,
    hand = "hand" + side,
    thigh = "thigh" + side,
    knee = "knee" + side,
    foot = "foot" + side;
  const armSkin = (_, y) =>
    y > 1.32
      ? blend(arm, "chest", (y - 1.33) / 0.18)
      : y > 0.95
        ? blend(elbow, arm, (y - 1.016) / 0.162)
        : blend(hand, elbow, (y - 0.8) / 0.079);
  const legSkin = (_, y) =>
    y > 0.73
      ? blend(thigh, "hips", (y - 0.855) / 0.164)
      : y > 0.26
        ? blend(knee, thigh, (y - 0.407) / 0.19)
        : blend(foot, knee, (y - 0.092) / 0.083);
  const tube = (j, c, sections, n = 14, pattern = 0) =>
    s.loft(
      sections.map(([y, w, d = w, z = 0, br = 1]) => [y, w, d, z, x, br]),
      c,
      j,
      { n, pattern },
    );
  tube(armSkin, skin, [
    [0.8, 0.022, 0.029],
    [0.837, 0.026, 0.032],
    [0.907, 0.032, 0.041],
    [1.018, 0.045, 0.05],
    [1.062, 0.043, 0.046],
    [1.097, 0.039, 0.042, 0.004, 0.91],
    [1.144, 0.042, 0.045],
    [1.247, 0.049, 0.055],
    [1.35, 0.05],
  ]);
  const cuff = sport ? 1.2 : 1.154;
  tube(
    armSkin,
    shirt,
    [
      [cuff, 0.054, 0.059],
      [cuff + 0.033, 0.058, 0.064, 0, 0.84],
      [1.239, 0.059, 0.066],
      [1.319, 0.065, 0.074],
      [1.384, 0.071, 0.081],
      [1.42, 0.063, 0.071],
      [1.443, 0.04, 0.051],
      [1.452, 0, 0],
    ],
    16,
    1,
  );
  tube(
    armSkin,
    sport ? trim : tint(shirt, 1.29),
    [
      [cuff - 0.002, 0.055, 0.062],
      [cuff + 0.006, 0.058, 0.064],
      [cuff + 0.044, 0.061, 0.068],
    ],
    16,
    1,
  );
  s.oval(hand, skin, x, 0.777, -0.007, 0.027, 0.067, 0.043);
  s.oval(
    hand,
    skin,
    x - 0.019 * sign,
    0.768,
    -0.04,
    0.017,
    0.039,
    0.017,
    0.14 * sign,
  );
  if (s.detail) {
    for (let i = 0; i < 4; i++) {
      const z = 0.022 - i * 0.019;
      const base = 0.693 - (i === 1 || i === 2 ? 0.016 : 0);
      s.stroke(hand, skin, (t) => 0.0105 * (1 - 0.25 * t), [
        [x, 0.757, z],
        [x, 0.716, z],
        [x - sign * 0.008, base, z],
        [x - sign * 0.019, base + 0.003, z],
      ]);
    }
    tube(elbow, sign === 1 ? trim : "#2e2323", [
      [0.851, 0.03, 0.037],
      [0.87, 0.031, 0.039],
    ]);
    if (sign < 0) {
      s.oval(elbow, "#b89764", x - 0.03, 0.861, 0, 0.008, 0.023, 0.023);
      s.oval(elbow, "#1f2d38", x - 0.035, 0.861, 0, 0.005, 0.02, 0.02);
    }
  }
  const rows = [
    [0.117, 0.063, 0.068],
    [0.148, 0.066, 0.069],
    [0.165, 0.063, 0.073, 0.003, 0.88],
    [0.34, 0.077, 0.089, 0.009],
    [0.429, 0.065, 0.078],
    [0.498, 0.071, 0.084, -0.008, 0.96],
    [0.561, 0.074, 0.09],
    [0.765, 0.092, 0.111],
    [0.898, 0.089, 0.106],
    [0.972, 0.078, 0.095],
  ];
  s.loft(
    rows.map(([y, w, d, z, b]) => [y, w, d, z, l, b]),
    pants,
    legSkin,
    { n: 18, pattern: 1 },
  );
  s.loft(
    [
      [0.095, 0.044, 0.056, 0, l],
      [0.156, 0.048, 0.052, 0, l],
    ],
    "#d3bc99",
    knee,
  );
  const shoeSkin = (_, y, z) => blend(foot, "toe" + side, (-z - 0.103) / 0.082);
  s.loft(
    [
      [0.003, 0, 0, -0.07, l],
      [0.003, 0.051, 0.136, -0.07, l],
      [0.009, 0.058, 0.144, -0.07, l],
      [0.034, 0.059, 0.145, -0.07, l],
    ],
    sport ? "#dfd7cc" : "#2c2422",
    shoeSkin,
    { power: 0.66, n: 18 },
  );
  s.loft(
    [
      [0.032, 0.058, 0.144, -0.07, l],
      [0.066, 0.057, 0.141, -0.07, l],
      [0.086, 0.054, 0.128, -0.062, l],
      [0.117, 0.05, 0.077, -0.016, l],
      [0.136, 0.049, 0.063, 0.004, l],
      [0.137, 0.036, 0.046, 0.004, l],
    ],
    shoe,
    shoeSkin,
    { power: 0.74, n: 18 },
  );
  if (s.detail) {
    for (let i = 0; i < 4; i++) {
      const y = 0.088 + i * 0.007,
        z = -0.147 + i * 0.016;
      s.stroke(foot, sport ? "#fffcf0" : tint(shoe, 1.67), 0.003, [
        [l - 0.037, y - 0.006, z],
        [l, y, z - 0.001],
        [l + 0.037, y - 0.006, z],
      ]);
    }
  }
}
const cache = new Map();
export function body(index, outfit = 0, detail = true) {
  const key = [index, outfit, detail].join("/");
  if (!cache.has(key)) {
    const s = new Surface(detail);
    const p =
      index < players.length
        ? { ...players[index], ...outfits[outfit] }
        : {
            ...outfits[0],
            pants: "#403946",
            ...residents[(index - players.length) % residents.length],
          };
    face(s, p);
    top(s, p);
    s.oval("hips", p.pants, 0, 0.938, 0.002, 0.167, 0.105, 0.113);
    limbs(s, p, "L", -1);
    limbs(s, p, "R", 1);
    cache.set(key, s.finish());
  }
  return cache.get(key);
}
export const human = (...args) => createRig(body(...args), fabric);
