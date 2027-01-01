import { heritage } from "./heritage.mjs";
import { sections, rickshaw } from "./bodywork.mjs";
import { Circuit, tuneCar } from "./circuit.mjs";
import { createActors, updateActors } from "./actors.mjs";
import { placeCamera } from "./camera.mjs";
import {
  Blocks,
  buildCity,
  landscape,
  makeSky,
  board,
  paint,
} from "./district.mjs";
import { person, pose } from "./people.mjs";
import { stall as kitli } from "./stops.mjs";
import * as T from "./vendor/three.module.min.js";
import { mergeGeometries } from "./vendor/BufferGeometryUtils.js";
import {
  roadWidths,
  drivable,
  inside,
  bridgeHeight,
  nearRoad,
} from "./sim.mjs";
const PI = Math.PI;
const v3 = (x, y, z) => new T.Vector3(x, y, z);
let seed = 1753;
const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
function texture(kind) {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  let x = c.getContext("2d"),
    base =
      kind === "asphalt"
        ? [66, 69, 68]
        : kind === "concrete"
          ? [175, 169, 153]
          : kind === "wall"
            ? [205, 194, 174]
            : [74, 110, 72];
  let im = x.createImageData(256, 256);
  for (let i = 0; i < im.data.length; i += 4) {
    let d = (rnd() - 0.5) * (kind === "asphalt" ? 30 : 21);
    for (let j = 0; j < 3; j++)
      im.data[i + j] = Math.max(0, Math.min(255, base[j] + d));
    im.data[i + 3] = 255;
  }
  x.putImageData(im, 0, 0);
  if (kind === "concrete") {
    x.strokeStyle = "#8c8b8275";
    x.lineWidth = 2;
    for (let j = 0; j < 256; j += 64) {
      x.beginPath();
      x.moveTo(0, j);
      x.lineTo(256, j);
      x.stroke();
    }
    for (let j = 0; j < 256; j += 64) {
      x.beginPath();
      x.moveTo(j, 0);
      x.lineTo(j, 256);
      x.stroke();
    }
  }
  if (kind === "asphalt") {
    for (let j = 0; j < 140; j++) {
      const px = rnd() * 256,
        pz = rnd() * 256,
        radius = 5 + rnd() * 29;
      let fill = x.createRadialGradient(px, pz, 1, px, pz, radius);
      fill.addColorStop(
        0,
        j % 3 ? "rgba(44,30,16,.12)" : "rgba(212,196,165,.09)",
      );
      fill.addColorStop(1, "transparent");
      x.fillStyle = fill;
      x.fillRect(px - radius, pz - radius, 2 * radius, 2 * radius);
    }
    x.strokeStyle = "#26292a26";
    for (let i = 0; i < 35; i++) {
      x.beginPath();
      let a = rnd() * 256,
        b = rnd() * 256;
      x.moveTo(a, b);
      x.lineTo(a + rnd() * 22, b + rnd() * 22);
      x.stroke();
    }
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}
function skyEnv() {
  let faces = [];
  for (let j = 0; j < 6; j++) {
    let c = document.createElement("canvas");
    c.width = c.height = 128;
    let ct = c.getContext("2d"),
      g = ct.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, j === 3 ? "#7a756c" : "#8cb1cb");
    g.addColorStop(0.55, "#d3d0be");
    g.addColorStop(1, "#bba587");
    ct.fillStyle = g;
    ct.fillRect(0, 0, 128, 128);
    if (j === 0 || j === 4) {
      ct.fillStyle = "#fff1cb";
      ct.beginPath();
      ct.arc(91, 34, 9, 0, PI * 2);
      ct.fill();
    }
    faces.push(c);
  }
  let cube = new T.CubeTexture(faces);
  cube.colorSpace = T.SRGBColorSpace;
  cube.needsUpdate = true;
  return cube;
}
function waterNormal() {
  let c = document.createElement("canvas");
  c.width = c.height = 128;
  let ct = c.getContext("2d"),
    im = ct.createImageData(128, 128);
  for (let i = 0; i < im.data.length; i += 4) {
    let a = i / 4,
      x = a % 128,
      y = Math.floor(a / 128);
    im.data[i] =
      128 + 28 * Math.sin(x * 0.45 + y * 0.13) + 12 * Math.sin(y * 0.7);
    im.data[i + 1] = 128 + 28 * Math.cos(y * 0.4 + x * 0.15);
    im.data[i + 2] = 244;
    im.data[i + 3] = 255;
  }
  ct.putImageData(im, 0, 0);
  let t = new T.CanvasTexture(c);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.repeat.set(7, 7);
  return t;
}
function mat(col, rough = 0.8, metal = 0) {
  return new T.MeshStandardMaterial({
    color: col,
    roughness: rough,
    metalness: metal,
  });
}
function mesh(g, m, parent, x = 0, y = 0, z = 0, shadow = true) {
  let o = new T.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = shadow;
  o.receiveShadow = true;
  parent.add(o);
  return o;
}
function box(parent, w, h, d, x, y, z, m, shadow = true) {
  return mesh(new T.BoxGeometry(w, h, d), m, parent, x, y, z, shadow);
}
function cylinder(parent, r1, r2, h, x, y, z, m, n = 12) {
  return mesh(new T.CylinderGeometry(r1, r2, h, n), m, parent, x, y, z);
}
function rod(parent, a, b, r, m, n = 8) {
  let d = b.clone().sub(a);
  let o = mesh(new T.CylinderGeometry(r, r, d.length(), n), m, parent, 0, 0, 0);
  o.position.copy(a).addScaledVector(d, 0.5);
  o.quaternion.setFromUnitVectors(v3(0, 1, 0), d.normalize());
  return o;
}
function shapeGeo(p) {
  let s = new T.Shape();
  for (let i = 0; i < p.length; i++)
    i ? s.lineTo(p[i][0], -p[i][1]) : s.moveTo(p[i][0], -p[i][1]);
  s.closePath();
  return s;
}
function groundPoly(parent, p, y, m) {
  let g = new T.ShapeGeometry(shapeGeo(p));
  g.rotateX(-PI / 2);
  let uv = g.attributes.uv,
    pos = g.attributes.position;
  for (let i = 0; i < uv.count; i++)
    uv.setXY(i, pos.getX(i) / 5, pos.getZ(i) / 5);
  return mesh(g, m, parent, 0, y, 0, false);
}
function strip(parent, path, width, y, m) {
  if (path.length < 2) return;
  let pos = [],
    uv = [],
    idx = [],
    cum = 0;
  for (let i = 0; i < path.length; i++) {
    let a = path[Math.max(0, i - 1)],
      b = path[Math.min(path.length - 1, i + 1)],
      dx = b[0] - a[0],
      dz = b[1] - a[1],
      n = Math.hypot(dx, dz) || 1;
    if (i)
      cum += Math.hypot(
        path[i][0] - path[i - 1][0],
        path[i][1] - path[i - 1][1],
      );
    let ox = ((-dz / n) * width) / 2,
      oz = ((dx / n) * width) / 2;
    pos.push(
      path[i][0] + ox,
      y,
      path[i][1] + oz,
      path[i][0] - ox,
      y,
      path[i][1] - oz,
    );
    uv.push(0, cum / 4, width / 4, cum / 4);
    if (i) {
      let k = 2 * i;
      idx.push(k - 2, k, k - 1, k - 1, k, k + 1);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return mesh(g, m, parent, 0, 0, 0, false);
}
function sign(parent, text, x, z, angle, sub = "") {
  let c = document.createElement("canvas");
  c.width = 512;
  c.height = 128;
  let a = c.getContext("2d");
  a.fillStyle = "#215d58";
  a.fillRect(0, 0, 512, 128);
  a.strokeStyle = "#e3dabc";
  a.lineWidth = 6;
  a.strokeRect(5, 5, 502, 118);
  a.fillStyle = "#fff7df";
  a.textAlign = "center";
  a.font = "bold 35px Arial";
  a.fillText(text, 256, sub ? 51 : 75, 470);
  if (sub) {
    a.font = 'bold 24px Arial, "District Gujarati", "Noto Sans Gujarati"';
    a.fillText(sub, 256, 91, 470);
  }
  let tx = new T.CanvasTexture(c);
  tx.colorSpace = T.SRGBColorSpace;
  let grp = new T.Group();
  parent.add(grp);
  grp.position.set(x, 0, z);
  grp.rotation.y = angle;
  let pole = mat("#57615f", 0.45, 0.5);
  cylinder(grp, 0.055, 0.055, 2.6, -0.8, 1.3, 0, pole);
  cylinder(grp, 0.055, 0.055, 2.6, 0.8, 1.3, 0, pole);
  mesh(
    new T.PlaneGeometry(2.9, 0.73),
    new T.MeshBasicMaterial({ map: tx, side: T.DoubleSide }),
    grp,
    0,
    2.35,
    0,
    false,
  );
}
function vehicle(parent, color = "#1c8768", kind = "auto", hero = false) {
  if (kind === "auto") {
    const r = rickshaw(parent, color, hero);
    if (!hero) {
      const driver = person(r, 8, "driver");
      driver.position.set(0, -0.004, -0.245);
      pose(driver, 0, 0, 0, "drive");
    }
    return r;
  }
  let o = new T.Group();
  parent.add(o);
  let green = mat(color, 0.5, 0.15),
    dark = mat("#202a2d", 0.47, 0.1),
    rubber = mat("#202122", 0.94),
    metal = mat("#a4aaac", 0.37, 0.76),
    gold = mat("#e7b34c", 0.54),
    glass = new T.MeshPhysicalMaterial({
      color: "#9dc7cc",
      metalness: 0.1,
      roughness: 0.12,
      transparent: true,
      opacity: hero ? 0.123 : 0.4,
      side: T.DoubleSide,
    }),
    white = mat("#fff0bd", 0.3),
    red = mat("#9e2928", 0.42);
  const wheels = [];
  function wheel(x, y, z, r) {
    let g = new T.Group();
    o.add(g);
    g.position.set(x, y, z);
    let tire = mesh(new T.TorusGeometry(r - 0.055, 0.065, 10, 24), rubber, g);
    tire.rotation.y = PI / 2;
    let rim = cylinder(g, r * 0.62, r * 0.62, 0.16, 0, 0, 0, metal, 18);
    rim.rotation.z = PI / 2;
    wheels.push(g);
  }
  if (kind === "scooter") {
    for (const z of [-0.628, 0.58]) {
      wheel(0, 0.258, z, 0.252);
      for (let i = 0; i < 3; i++)
        box(wheels.at(-1), 0.174, 0.027, 0.27, 0, 0, 0, dark).rotation.x =
          (i * PI) / 3;
    }
    box(o, 0.35, 0.095, 1.19, 0, 0.277, 0.033, rubber);
    const leg = mesh(
      new T.SphereGeometry(1, 18, 12),
      green,
      o,
      0,
      0.615,
      -0.485,
    );
    leg.scale.set(0.245, 0.38, 0.128);
    leg.rotation.x = 0.28;
    const fairing = mesh(
      new T.SphereGeometry(1, 16, 12),
      green,
      o,
      0,
      0.54,
      0.398,
    );
    fairing.scale.set(0.282, 0.263, 0.509);
    const seat = mesh(
      new T.SphereGeometry(1, 16, 10),
      dark,
      o,
      0,
      0.783,
      0.267,
    );
    seat.scale.set(0.249, 0.094, 0.492);
    rod(o, v3(0, 0.25, -0.65), v3(0, 1.09, -0.391), 0.054, metal);
    rod(o, v3(-0.38, 1.09, -0.391), v3(0.38, 1.09, -0.391), 0.031, dark);
    box(o, 0.32, 0.18, 0.18, 0, 1.07, -0.455, green);
    box(o, 0.236, 0.117, 0.044, 0, 1.071, -0.567, white);
    box(o, 0.28, 0.066, 0.055, 0, 0.66, 0.833, red);
    box(o, 0.27, 0.1, 0.036, 0, 0.51, 0.903, white);
    for (const side of [-1, 1]) {
      rod(
        o,
        v3(0.235 * side, 1.05, -0.412),
        v3(0.315 * side, 1.303, -0.485),
        0.011,
        metal,
      );
      box(o, 0.148, 0.082, 0.042, side * 0.32, 1.31, -0.493, dark);
      box(o, 0.046, 0.026, 0.4, side * 0.271, 0.526, 0.423, metal);
      rod(
        o,
        v3(0.13 * side, 0.79, 0.599),
        v3(0.13 * side, 0.85, 0.805),
        0.023,
        metal,
      );
    }
    if (hero) {
      const rider = person(o, 11, "rider");
      o.userData.rider = rider;
      rider.position.set(0, -0.025, 0.139);
      pose(rider, 0, 0, 0, "drive");
      const helmet = mesh(
        new T.SphereGeometry(0.153, 18, 14, 0, 2 * PI, 0, 1.83),
        dark,
        rider.userData.head,
        0,
        0.126,
        -0.012,
      );
      helmet.scale.set(1.01, 1.07, 1.1);
      for (const { thigh, arm } of rider.userData.limbs) {
        thigh.rotation.z = 0.17 * Math.sign(thigh.position.x);
        arm.rotation.x = 1.02;
      }
    } else {
      rod(o, v3(0, 0.336, 0.25), v3(-0.28, 0.023, 0.27), 0.018, metal);
      o.rotation.z = 0.108;
    }
  } else {
    // Form the bonnet, belt line, steep tailgate and glasshouse with separate lofts.
    const paint = new T.MeshStandardMaterial({
        color,
        metalness: 0.36,
        roughness: 0.28,
      }),
      tinted = mat("#253741", 0.19, 0.32);
    const shape = (material, rows, n = 0.4) =>
      mesh(sections(rows, n, 28), material, o);
    shape(dark, [
      [0.261, 0.669, 1.703, 0.033],
      [0.331, 0.795, 1.844, 0.032],
      [0.461, 0.821, 1.86, 0.033],
    ]);
    shape(paint, [
      [0.34, 0.792, 1.783, 0.034],
      [0.433, 0.85, 1.886, 0.022],
      [0.69, 0.859, 1.884, 0],
      [0.816, 0.853, 1.832, 0.01],
      [0.908, 0.839, 1.726, 0.062],
      [0.979, 0.829, 1.479, 0.277],
    ]);
    shape(tinted, [
      [0.94, 0.824, 1.468, 0.254],
      [1.001, 0.811, 1.412, 0.286],
      [1.38, 0.718, 0.983, 0.368],
      [1.489, 0.695, 0.883, 0.391],
    ]);
    shape(paint, [
      [1.398, 0.72, 0.995, 0.391],
      [1.473, 0.704, 0.931, 0.369],
      [1.528, 0.542, 0.78, 0.36],
      [1.537, 0.328, 0.66, 0.362],
    ]);
    for (const side of [-1, 1]) {
      const x = 0.815 * side;
      for (const [a, b] of [
        [-1.124, -0.501],
        [0.216, 0.248],
        [1.591, 1.21],
      ])
        rod(
          o,
          v3(x, 0.947, a),
          v3(side * 0.683, 1.448, b),
          a > 1 ? 0.088 : 0.043,
          a > 1 ? paint : dark,
        );
      const mirror = mesh(
        new T.SphereGeometry(1, 12, 7),
        paint,
        o,
        0.898 * side,
        1.029,
        -0.762,
      );
      mirror.scale.set(0.129, 0.084, 0.101);
      for (let z of [0.096, 1.019])
        box(o, 0.048, 0.028, 0.163, 0.841 * side, 0.851, z, metal);
      for (let z of [-1.192, 1.206]) {
        wheel(0.798 * side, 0.318, z, 0.315);
        mesh(
          new T.TorusGeometry(0.33, 0.037, 8, 18, PI),
          dark,
          o,
          0.822 * side,
          0.316,
          z,
        ).rotation.y = PI / 2;
      }
      for (let [y, z, c] of [
        [0.687, -1.846, white],
        [0.775, 1.878, red],
        [0.717, 1.875, white],
      ]) {
        const l = mesh(new T.SphereGeometry(1, 14, 8), c, o, side * 0.56, y, z);
        l.scale.set(0.204, 0.068, 0.065);
        l.rotation.y = Math.sign(z) * side * 0.22;
      }
      box(o, 0.041, 0.048, 1.72, 0.843 * side, 0.425, 0, metal);
    }
    box(o, 1.42, 0.046, 0.28, 0, 1.404, 1.369, paint);
    box(o, 0.69, 0.129, 0.037, 0, 0.611, 1.901, dark);
    box(o, 0.473, 0.109, 0.012, 0, 0.612, 1.921, white);
    box(o, 1.219, 0.074, 0.038, 0, 0.414, 1.891, dark);
    box(o, 0.713, 0.148, 0.063, 0, 0.622, -1.872, dark);
    box(o, 0.64, 0.098, 0.027, 0, 0.624, -1.913, white);
    for (let i = 0; i < 3; i++)
      box(o, 0.964, 0.019, 0.037, 0, 0.384 + 0.035 * i, -1.869, metal);
  }
  o.userData.wheels = wheels;
  return o;
}
export class Renderer {
  constructor(canvas, map, traffic, peds) {
    this.map = map;
    this.canvas = canvas;
    this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: "high-performance",
    });
    this.renderer.setPixelRatio(
      Math.min(devicePixelRatio, window.innerWidth < 800 ? 1.35 : 1.6),
    );
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = T.PCFShadowMap;
    this.renderer.toneMapping = T.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.01;
    this.scene = new T.Scene();
    this.scene.background = new T.Color("#f2d0a4");
    this.scene.fog = new T.FogExp2("#e4c6a3", 0.0027);
    this.scene.environment = skyEnv();
    this.scene.environmentIntensity = 0.46;
    this.camera = new T.PerspectiveCamera(63, 1, 0.15, 1400);
    this.hemi = new T.HemisphereLight("#d0e3f0", "#bb9879", 2.15);
    this.scene.add(this.hemi);
    this.sun = new T.DirectionalLight("#ffe4bc", 3.15);
    this.sun.position.set(-60, 80, -90);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    Object.assign(this.sun.shadow.camera, {
      left: -33,
      right: 33,
      top: 33,
      bottom: -33,
      near: 1,
      far: 220,
    });
    this.sun.shadow.camera.updateProjectionMatrix();
    this.sun.shadow.bias = -0.00027;
    this.sun.shadow.normalBias = 0.016;
    this.scene.add(this.sun, this.sun.target);
    this.world = new T.Group();
    this.scene.add(this.world);
    this.textures = {
      asphalt: texture("asphalt"),
      wall: texture("wall"),
      concrete: texture("concrete"),
      grass: texture("grass"),
    };
    this.setupMap();
    this.batchStatic();
    this.blocks.build();
    this.contact = paint(64, 64, (c) => {
      const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, "rgba(14,9,3,.86)");
      g.addColorStop(0.52, "rgba(26,19,13,.54)");
      g.addColorStop(1, "rgba(37,26,16,0)");
      c.fillStyle = g;
      c.fillRect(0, 0, 64, 64);
    });
    this.sky = makeSky();
    this.scene.add(this.sky);
    this.auto = vehicle(this.scene, "#00844c", "auto", true);
    this.person = person(this.scene, 0, "player");
    this.driver = person(this.auto, 0, "driver");
    this.driver.position.set(0, -0.004, -0.245);
    pose(this.driver, 0, 0, 0, "drive");
    this.rider = person(this.scene, 4, "passenger");
    this.parcel = makeParcel(this.scene);
    this.vendor = person(this.scene, 3, "vendor");
    this.vendor.position.set(kitli.x, 0.04, kitli.z - 0.56);
    this.vendor.rotation.y = PI;
    this.regular = person(this.scene, 5);
    this.regular.position.set(kitli.x - 1.33, 0.03, kitli.z + 1.43);
    this.regular.rotation.y = -0.68;
    createActors(this);
    this.lamp = new T.SpotLight("#ffda91", 0, 38, 0.56, 0.66, 1.5);
    this.auto.add(this.lamp, this.lamp.target);
    this.lamp.position.set(0, 1.05, -1.49);
    this.lamp.target.position.set(0, 0, -9);
    this.lastFrame = 0;
    const ao = new T.MeshBasicMaterial({
      map: this.contact,
      transparent: true,
      depthWrite: false,
    });
    for (const [parent, w, d] of [
      [this.auto, 2.55, 4.1],
      [this.person, 0.96, 0.82],
      [this.regular, 0.77, 0.6],
      [this.rider, 0.86, 0.72],
      [this.recipient, 0.85, 0.72],
      [this.sender, 0.85, 0.72],
      [this.former, 0.85, 0.72],
      ...this.bystanders.map(({ model }) => [model, 0.8, 0.73]),
    ]) {
      const shade = mesh(
        new T.PlaneGeometry(w, d),
        ao,
        parent,
        0,
        parent === this.auto ? 0.06 : 0.022,
        0,
        false,
      );
      shade.rotation.x = -PI / 2;
    }

    this.scooter = vehicle(this.scene, "#b64c33", "scooter", true);
    this.hatch = vehicle(this.scene, "#32617a", "car");
    this.dash = new T.Group();
    this.scene.add(this.dash);
    const dashMat = mat("#1b242a"),
      rim = mat("#3c403d", 0.36, 0.58);
    box(this.dash, 1.65, 0.26, 0.43, 0, 1.006, -0.811, dashMat);
    box(this.dash, 1.66, 0.105, 0.25, 0, 1.855, -0.484, dashMat);
    for (const s of [-1, 1])
      rod(
        this.dash,
        v3(s * 0.748, 1.037, -0.927),
        v3(s * 0.614, 1.88, -0.451),
        0.055,
        dashMat,
      );
    mesh(
      new T.TorusGeometry(0.216, 0.024, 8, 32),
      rim,
      this.dash,
      0,
      1.148,
      -0.571,
    ).rotation.x = -0.36;
    box(this.dash, 0.411, 0.043, 0.046, 0, 1.142, -0.579, rim);
    box(this.dash, 0.148, 0.108, 0.079, 0, 1.132, -0.573, dashMat);
    box(this.dash, 0.249, 0.073, 0.048, 0, 1.737, -0.661, rim);
    box(this.dash, 0.31, 0.148, 0.041, -0.356, 1.097, -0.594, mat("#598a8a"));
    for (const [o, w, h] of [
      [this.hatch, 2.75, 5.55],
      [this.scooter, 1.39, 2.68],
    ])
      mesh(new T.PlaneGeometry(w, h), ao, o, 0, 0.07, 0, false).rotation.x =
        -PI / 2;
    this.cars = traffic.map((t) =>
      vehicle(
        this.scene,
        ["#4f819b", "#c8c6b8", "#a84d39", "#747f8b", "#de9d43"][t.colour],
        t.kind,
        t.kind === "scooter",
      ),
    );
    this.peds = peds.map((_, i) => person(this.scene, i + 1));
    for (const p of this.peds)
      mesh(
        new T.PlaneGeometry(0.83, 0.69),
        ao,
        p,
        0,
        0.031,
        0,
        false,
      ).rotation.x = -PI / 2;
    for (const [i, car] of this.cars.entries()) {
      const small = traffic[i].kind === "scooter";
      const shade = mesh(
        new T.PlaneGeometry(small ? 1.09 : 2.63, small ? 2.63 : 4.5),
        ao,
        car,
        0,
        0.079,
        0,
        false,
      );
      shade.rotation.x = -PI / 2;
    }
    this.marker = new T.Group();
    this.scene.add(this.marker);
    const gold = new T.MeshStandardMaterial({
      color: "#ffc764",
      emissive: "#e59b18",
      emissiveIntensity: 0.6,
      roughness: 0.3,
    });
    let mark = mesh(
      new T.TorusGeometry(1.28, 0.048, 8, 48),
      gold,
      this.marker,
      0,
      0.13,
      0,
    );
    mark.rotation.x = -PI / 2;
    mesh(new T.OctahedronGeometry(0.32), gold, this.marker, 0, 3, 0);
    this.look = new T.Vector3();
    this.camPos = new T.Vector3();
    this.initial = true;
    this.rain = new T.Group();
    this.scene.add(this.rain);
    const rainGeom = new T.BufferGeometry();
    let arr = new Float32Array(1000 * 6);
    for (let i = 0; i < 1000; i++) {
      let x = (rnd() - 0.5) * 85,
        y = rnd() * 38,
        z = (rnd() - 0.5) * 85;
      arr.set([x, y, z, x - 0.13, y - 0.7, z + 0.08], i * 6);
    }
    rainGeom.setAttribute("position", new T.BufferAttribute(arr, 3));
    this.rain.add(
      new T.LineSegments(
        rainGeom,
        new T.LineBasicMaterial({
          color: "#c9d4db",
          transparent: true,
          opacity: 0.28,
        }),
      ),
    );
    this.rain.visible = false;
    this.resize();
    window.addEventListener("resize", () => this.resize());
  }
  batchStatic() {
    this.world.updateMatrixWorld(true);
    let groups = new Map(),
      originals = [];
    this.world.traverse((o) => {
      if (!o.isMesh || Array.isArray(o.material)) return;
      let geom = o.geometry.clone();
      if (geom.index) {
        let non = geom.toNonIndexed();
        geom.dispose();
        geom = non;
      }
      geom.applyMatrix4(o.matrixWorld);
      geom.computeBoundingBox();
      const t = geom.boundingBox.getCenter(new T.Vector3());
      let key =
        o.material.uuid +
        "|" +
        o.castShadow +
        "|" +
        Math.floor(t.x / 128) +
        "|" +
        Math.floor(t.z / 128);
      if (!groups.has(key))
        groups.set(key, {
          material: o.material,
          shadow: o.castShadow,
          geoms: [],
        });
      groups.get(key).geoms.push(geom);
      originals.push(o);
    });
    for (const o of originals) {
      o.removeFromParent();
      o.geometry.dispose();
    }
    for (const g of groups.values()) {
      let merged = mergeGeometries(g.geoms, false);
      if (!merged) continue;
      let m = new T.Mesh(merged, g.material);
      m.castShadow = g.shadow;
      m.receiveShadow = true;
      this.world.add(m);
      merged.computeBoundingSphere();
      this.baked ??= [];
      this.baked.push({ m, sphere: merged.boundingSphere });
      m.matrixAutoUpdate = false;
      for (const a of g.geoms) a.dispose();
    }
  }
  resize() {
    let w = this.canvas.clientWidth,
      h = this.canvas.clientHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
  setupMap() {
    const m = this.map,
      [xmin, zmin, xmax, zmax] = m.skyline?.bounds || m.bounds;
    let terrain = new T.MeshStandardMaterial({
        map: this.textures.concrete,
        color: "#c9bba6",
        roughness: 0.97,
      }),
      grass = new T.MeshStandardMaterial({
        map: this.textures.grass,
        color: "#98b087",
        roughness: 0.95,
      }),
      paving = new T.MeshStandardMaterial({
        map: this.textures.concrete,
        color: "#d7cfbc",
        roughness: 0.96,
      }),
      asphalt = new T.MeshStandardMaterial({
        map: this.textures.asphalt,
        roughness: 0.95,
        side: T.DoubleSide,
      }),
      line = mat("#e6dfc9", 0.92),
      edge = mat("#c4bba6", 0.95);
    this.asphalt = asphalt;
    this.paving = paving;
    const lot = shapeGeo([
      [xmin - 500, zmin - 500],
      [xmax + 500, zmin - 500],
      [xmax + 500, zmax + 500],
      [xmin - 500, zmax + 500],
    ]);
    for (const p of m.water) lot.holes.push(shapeGeo(p));
    const ground = new T.ShapeGeometry(lot).rotateX(-PI / 2);
    const uv = ground.attributes.uv;
    for (let i = 0; i < uv.count; i++)
      uv.setXY(i, uv.getX(i) / 5, uv.getY(i) / 5);
    mesh(ground, terrain, this.world, 0, -0.12, 0, false);
    heritage(this.world, m, { mat, box, rod, cylinder, mesh, sign });
    for (const p of m.parks) groundPoly(this.world, p.path, -0.03, grass);
    this.waterTex = waterNormal();
    this.waterMat = new T.MeshPhysicalMaterial({
      color: "#417980",
      normalMap: this.waterTex,
      normalScale: new T.Vector2(0.48, 0.48),
      roughness: 0.26,
      metalness: 0.18,
      clearcoat: 0.4,
      side: T.DoubleSide,
    });
    for (const p of m.skyline?.water?.length ? m.skyline.water : m.water)
      groundPoly(this.world, p, -2.68, this.waterMat);
    for (const r of m.roads) {
      let width = roadWidths[r.type] || 4;
      strip(
        this.world,
        r.path,
        width + 0.9,
        drivable(r) ? 0.025 : 0.044,
        paving,
      );
      strip(
        this.world,
        r.path,
        width,
        drivable(r) ? 0.041 : 0.056,
        drivable(r) ? asphalt : paving,
      );
      if (drivable(r) && width >= 6) {
        for (let i = 1; i < r.path.length; i++) {
          let a = r.path[i - 1],
            b = r.path[i],
            dx = b[0] - a[0],
            dz = b[1] - a[1],
            d = Math.hypot(dx, dz);
          if (d < 5) continue;
          for (let s = 2; s < d - 1; s += 10) {
            let end = Math.min(s + 3.6, d);
            strip(
              this.world,
              [
                [a[0] + (dx * s) / d, a[1] + (dz * s) / d],
                [a[0] + (dx * end) / d, a[1] + (dz * end) / d],
              ],
              0.12,
              0.054,
              line,
            );
          }
        }
      }
    }
    this.blocks = new Blocks(this.world);
    this.cityLight = buildCity(this.world, m, this.blocks);
    this.lampLight = landscape(m, this.blocks);
    this.makeBridge();
    this.decorate();
  }
  makeBridge() {
    let [a, b] = this.map.bridge.path,
      dx = b[0] - a[0],
      dz = b[1] - a[1],
      len = Math.hypot(dx, dz),
      g = new T.Group();
    this.world.add(g);
    g.position.set(a[0], 0, a[1]);
    g.rotation.y = -Math.atan2(dz, dx);
    const deckMat = new T.MeshStandardMaterial({
        map: this.textures.concrete,
        color: "#e6dbc4",
        roughness: 0.76,
      }),
      steel = (c) => mat(c, 0.42, 0.48),
      rails = steel("#6b7779"),
      palette = ["#c56d39", "#e3b34a", "#79a181", "#c76837"],
      dy = (x) => Math.min(4.8, x * 0.14, (len - x) * 0.14);
    let points = [];
    for (let x = 0; x < len; x += 4) points.push([x, 0]);
    points.push([len, 0]);
    for (let i = 1; i < points.length; i++) {
      let x0 = points[i - 1][0],
        x1 = points[i][0],
        y0 = dy(x0),
        y1 = dy(x1),
        mid = (x0 + x1) / 2;
      let p = new T.BufferGeometry();
      p.setAttribute(
        "position",
        new T.Float32BufferAttribute(
          [x0, y0, -5, x1, y1, -5, x1, y1, 5, x0, y0, 5],
          3,
        ),
      );
      p.setAttribute(
        "uv",
        new T.Float32BufferAttribute(
          [0, 0, (x1 - x0) / 3, 0, (x1 - x0) / 3, 3.33, 0, 3.33],
          2,
        ),
      );
      p.setIndex([0, 2, 1, 0, 3, 2]);
      p.computeVertexNormals();
      mesh(p, deckMat, g, 0, 0, 0);
      for (let side of [-1, 1]) {
        rod(
          g,
          v3(x0, y0 + 1, side * 4.85),
          v3(x1, y1 + 1, side * 4.85),
          0.065,
          rails,
        );
        rod(
          g,
          v3(x0, y0, side * 4.85),
          v3(x0, y0 + 1, side * 4.85),
          0.045,
          rails,
        );
      }
    }
    const white = steel("#e2ded1"),
      gold = steel("#d88531");
    const luminous = new T.MeshStandardMaterial({
      color: "#fff0be",
      emissive: "#ffc574",
      emissiveIntensity: 1.2,
    });
    for (let x = 0; x < len - 0.9; x += 2) {
      const end = Math.min(len, x + 2);
      for (const s of [-1, 1]) {
        for (const y of [0.26, 0.58])
          rod(
            g,
            v3(x, dy(x) + y, s * 4.85),
            v3(end, dy(end) + y, s * 4.85),
            0.034,
            rails,
          );
        if (x % 6 === 0)
          box(g, 0.38, 0.065, 0.084, x, dy(x) + 0.85, s * 4.8, luminous);
      }
    }
    const bays = 16,
      span = len / bays;
    for (let i = 0; i < bays; i++) {
      const a = i * span,
        c = a + span,
        mid = (a + c) * 0.5;
      for (let s of [-1, 1]) {
        let lo = v3(a, dy(a) + 0.05, 4.88 * s),
          hi = v3(c, dy(c) + 0.05, 4.88 * s),
          peak = v3(mid, dy(mid) + 6.8, 5.75 * s);
        rod(g, lo, peak, 0.185, white);
        rod(g, peak, hi, 0.185, white);
        if (i < bays - 1)
          rod(
            g,
            peak,
            v3(c + span * 0.5, dy(c + span * 0.5) + 6.8, 5.75 * s),
            0.092,
            white,
          );
        rod(g, peak, v3(mid, dy(mid) + 6.2, 0), 0.103, white);
        rod(g, peak, v3(mid, dy(mid) + 0.08, s * 4.9), 0.052, white);
        rod(
          g,
          v3(a, dy(a) + 1.4, s * 4.98),
          v3(c, dy(c) + 1.4, s * 4.98),
          0.098,
          white,
        );
        rod(g, peak, v3(a, dy(a) + 4, 0), 0.062, gold);
      }
    }
    for (let i = 1; i < bays - 1; i++) {
      let x0 = span * i,
        x1 = span * (i + 1),
        m = (x0 + x1) / 2,
        h = 7 + 2 * Math.sin(i * 0.38),
        m0 = steel(palette[i % 4]);
      for (let side of [-1, 1]) {
        let foot0 = v3(x0, dy(x0) + 0.1, side * 5),
          foot1 = v3(x1, dy(x1) + 0.1, side * 5),
          top = v3(m, dy(m) + h, side * 4.7);
        rod(g, foot0, top, 0.19, m0);
        rod(g, top, foot1, 0.19, m0);
        rod(g, foot0, foot1, 0.14, rails);
        rod(g, top, v3(m, dy(m) + h, -side * 4.7), 0.17, m0);
      }
      let top0 = v3(m, dy(m) + h, -4.7),
        top1 = v3(m, dy(m) + h, 4.7),
        edge0 = v3(x1, dy(x1) + 3.7, 0);
      let geom = new T.BufferGeometry();
      geom.setAttribute(
        "position",
        new T.Float32BufferAttribute([...top0, ...top1, ...edge0], 3),
      );
      geom.computeVertexNormals();
      let canopy = new T.MeshStandardMaterial({
        color: palette[(i + 1) % 4],
        roughness: 0.8,
        side: T.DoubleSide,
      });
      mesh(geom, canopy, g);
    }
    for (let x = span * 3; x < len - 15; x += span * 4) {
      cylinder(g, 0.62, 0.82, 8.2, x, dy(x) - 4.04, -3.7, mat("#b0aba0"));
      cylinder(g, 0.62, 0.82, 8.2, x, dy(x) - 4.04, 3.7, mat("#b0aba0"));
    }
    sign(
      this.world,
      "ATAL PEDESTRIAN BRIDGE",
      a[0] - 12,
      a[1] + 6,
      PI / 2,
      "અટલ બ્રિજ",
    );
    sign(
      this.world,
      "ATAL BRIDGE",
      b[0] + 7,
      b[1] + 5,
      -PI / 2,
      "Pedestrians only",
    );
  }
  decorate() {
    let steel = mat("#4c5854", 0.5, 0.4),
      wood = mat("#996447");
    for (const r of this.map.roads) {
      if (!r.name.includes("Promenade")) continue;
      const side = r.path[0][0] < 0 ? 1 : -1;
      const railPath = r.path.map(([x, z]) => [x + side * 1.9, z]);
      for (let i = 1; i < railPath.length; i++) {
        let a = railPath[i - 1],
          b = railPath[i],
          d = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (d < 0.4) continue;
        rod(this.world, v3(a[0], 0.9, a[1]), v3(b[0], 0.9, b[1]), 0.035, steel);
        for (let k = 0; k < d; k += 3.8) {
          let x = a[0] + ((b[0] - a[0]) * k) / d,
            z = a[1] + ((b[1] - a[1]) * k) / d;
          cylinder(this.world, 0.035, 0.045, 0.9, x, 0.45, z, steel, 8);
        }
      }
      let counter = 0;
      for (let i = 1; i < r.path.length; i++) {
        let a = r.path[i - 1],
          b = r.path[i],
          d = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (d < 12) continue;
        for (let ss = 6; ss < d - 4; ss += 28) {
          let x = a[0] + ((b[0] - a[0]) * ss) / d,
            z = a[1] + ((b[1] - a[1]) * ss) / d;
          let side = x < 0 ? -1 : 1;
          cylinder(
            this.world,
            0.035,
            0.065,
            4.2,
            x + side * 2.5,
            2.1,
            z,
            steel,
          );
          box(this.world, 0.3, 0.14, 0.7, x + side * 2.5, 4.23, z, steel);
          if (counter++ % 3 === 0) {
            box(this.world, 1.55, 0.14, 0.5, x + side * 3.4, 0.5, z, wood);
            box(
              this.world,
              1.48,
              0.5,
              0.08,
              x + side * 3.4,
              0.83,
              z + 0.25,
              wood,
            );
            for (let t of [-0.55, 0.55])
              box(
                this.world,
                0.1,
                0.48,
                0.43,
                x + side * 3.4 + t,
                0.25,
                z,
                steel,
              );
          }
        }
      }
    }
    sign(this.world, "ATAL BRIDGE", -273.97, 92, 0.16, "અટલ બ્રિજ   •   100 m");
    sign(this.world, "FLOWER PARK", -165, -80, 0, "ફ્લાવર પાર્ક");
    sign(
      this.world,
      "SABARMATI RIVERFRONT",
      -247,
      -135,
      0,
      "સાબરમતી રિવરફ્રન્ટ",
    );
    teaHouse(this.world);
    for (const [i, x, z] of [
      [0, -276.7, 119],
      [1, -276.5, 117.7],
      [2, -275, 93.6],
      [3, -274.85, 92.4],
      [4, -274.8, 91.2],
      [5, -172.7, 26.7],
      [6, -173, 28.3],
    ]) {
      const scooter = vehicle(
        this.world,
        ["#344f61", "#b54434", "#f0e3cc", "#6c8882"][i % 4],
        "scooter",
      );
      scooter.position.set(x, 0.024, z);
      scooter.rotation.y = i < 5 ? -1.23 + 0.08 * (i % 3) : 2.67;
    }
    marketCart(this.world);
    const paving = new T.MeshStandardMaterial({
      map: this.textures.concrete,
      color: "#e8d6c5",
      roughness: 0.92,
    });
    for (const [x, z] of this.map.bridge.path) {
      const d = Math.sign(x);
      groundPoly(
        this.world,
        [
          [x, z - 5.98],
          [x + 17 * d, z - 5.98],
          [x + 17 * d, z + 5.98],
          [x, z + 5.98],
        ],
        0.061,
        paving,
      );
    }
  }
  render(state, autoState, traffic, peds, target, settings, time) {
    let a = state.a,
      walking = state.walk,
      car = autoState;
    const dt = Math.min(0.12, time - this.lastFrame);
    this.lastFrame = time;
    if (this.quality !== settings.quality) {
      this.quality = settings.quality;
      const [res, shadows, dist] = {
        Low: [1, false, 0.53],
        Medium: [1.3, true, 0.78],
        High: [1.58, true, 1],
        Ultra: [2, true, 1.22],
      }[settings.quality];
      this.renderer.setPixelRatio(Math.min(res, devicePixelRatio));
      this.renderer.shadowMap.enabled = shadows;
      this.range = dist;
      this.resize();
    }
    this.world.visible = !state.ride;
    if (state.ride && !this.tour)
      this.tour = new Circuit(this.scene, this.asphalt, this.paving);
    if (this.tour) this.tour.root.visible = !!state.ride;
    tuneCar(this, settings.driver);
    if (state.ride) this.tour.update(state.ride, car, settings, time);
    else
      this.blocks.update(
        state.menu ? -164 : state.x,
        state.menu ? 18 : state.z,
        this.range,
      );
    if (!state.ride) {
      const range =
        this.quality === "Low" ? 315 : this.quality === "Medium" ? 560 : 815;
      const pos = state.menu ? { x: -161, z: 19 } : state;
      for (const {
        m,
        sphere: { center, radius },
      } of this.baked)
        m.visible =
          (center.x - pos.x) ** 2 + (center.z - pos.z) ** 2 <
          (range + radius) ** 2;
    }
    this.auto.position.set(car.x, 0.038, car.z);
    this.auto.rotation.y = -car.a;
    const { pivot, g } = this.auto.userData;
    pivot.rotation.y +=
      (-(state.steer || 0) * 0.44 - pivot.rotation.y) * Math.min(1, dt * 9);
    g.rotation.z =
      Math.sin(time * 16) * Math.min(0.004, Math.abs(car.v) * 0.00042) +
      pivot.rotation.y * car.v * 0.004;
    g.rotation.x = state.braking && car.v > 1 ? -0.012 : 0;
    for (const wheel of this.auto.userData.wheels)
      wheel.rotation.x -= (car.v * dt) / 0.3;
    this.person.visible = walking && !settings.first;
    const which = state.garage?.current || 0;
    this.auto.needle.rotation.z =
      -Math.min(1, (Math.abs(car.v) * 3.6) / 80) * PI;
    this.dash.visible = which === 2 && settings.first && !walking;
    if (this.dash.visible) {
      this.dash.position.set(state.x, 0, state.z);
      this.dash.rotation.y = -state.a;
    }
    this.driver.visible =
      which === 0 && !walking && (!settings.first || !!state.transfer);
    for (const [i, o] of [
      [1, this.scooter],
      [2, this.hatch],
    ]) {
      const r = state.garage?.rides[i],
        occupied = which === i && !walking;
      o.visible =
        !!r &&
        Math.hypot(state.x - r.x, state.z - r.z) < 175 &&
        !(occupied && settings.first && which === 2);
      if (!o.visible) continue;
      o.position.set(r.x, 0.041, r.z);
      o.rotation.y = -r.a;
      if (i === 1) {
        o.rotation.z = occupied
          ? state.steer * Math.min(0.23, Math.abs(r.v) * 0.033)
          : 0.11;
        o.userData.rider.visible = occupied && !settings.first;
      }
      for (const w of o.userData.wheels) w.rotation.x -= (r.v * dt) / 0.3;
    }
    this.person.position.set(
      state.x,
      0.049 + bridgeHeight(this.map, state.x, state.z),
      state.z,
    );
    this.person.rotation.y = -a;
    pose(this.person, time, walking ? state.v : 0, dt);
    updateActors(this, state, car, target, dt, time);
    this.auto.userData.brakeLamp.emissiveIntensity = state.braking ? 4 : 0.55;
    this.lamp.intensity =
      which === 0 &&
      !walking &&
      (settings.time === "night" || settings.weather === "rain")
        ? 85
        : 0;
    this.vendor.visible = this.regular.visible =
      Math.hypot(state.x - kitli.x, state.z - kitli.z) < 100;
    if (this.vendor.visible) {
      pose(this.vendor, time, 0, dt, "serve");
      pose(this.regular, time, 0, dt);
    }
    for (let i = 0; i < this.cars.length; i++) {
      let t = traffic[i],
        c = this.cars[i];
      if (!t) {
        c.visible = false;
        continue;
      }
      c.position.set(t.x, 0.033, t.z);
      c.rotation.y = -t.a;
      c.visible = Math.hypot(t.x - state.x, t.z - state.z) < 145;
      if (c.visible)
        for (const w of c.userData.wheels)
          w.rotation.x -= ((t.pace ?? t.speed) * dt) / 0.3;
    }
    for (let i = 0; i < this.peds.length; i++) {
      let p = peds[i],
        o = this.peds[i];
      if (!p) {
        o.visible = false;
        continue;
      }
      o.position.set(p.x, bridgeHeight(this.map, p.x, p.z), p.z);
      o.rotation.y = -p.a;
      const dist = Math.hypot(p.x - state.x, p.z - state.z);
      o.visible = dist < 105 * this.range;
      if (o.visible) {
        o.position.y += 0.06;
        const near = dist < 40 * this.range;
        o.userData.body.visible = near;
        o.userData.far.visible = !near;
        if (near) pose(o, time, p.pace ?? p.speed, dt);
        else
          o.userData.far.position.y =
            Math.sin(time * 7 + i) * 0.024 * (p.pace ?? p.speed);
      }
    }
    this.marker.visible =
      !!target && !state.transfer && !document.body.classList.contains("photo");
    if (target) {
      this.marker.position.set(
        target.x,
        bridgeHeight(this.map, target.x, target.z),
        target.z,
      );
      this.marker.children[1].position.y = 2.35 + Math.sin(time * 2) * 0.25;
      this.marker.children[1].visible = target.id !== "chai";
      this.marker.children[1].rotation.y = time * 0.7;
    }
    if (state.menu) {
      this.camera.position.set(-151.5, 4.15, 27.8);
      this.camera.lookAt(-117, 2.35, -6.8);
      this.initial = true;
    } else placeCamera(this, state, settings, dt);
    let light = settings.time;
    if (light !== this.lastTime || this.weather !== settings.weather) {
      this.weather = settings.weather;
      this.lastTime = light;
      const p = {
        morning: ["#adccdd", "#e9cda7", 2.8, 1.8],
        afternoon: ["#a6c9d8", "#fff0d5", 3.8, 2.4],
        sunset: ["#e4b391", "#ffd1a2", 3.0, 1.65],
        night: ["#142a45", "#87a8d4", 0.7, 0.85],
      }[light];
      this.sky.setTime(light);
      this.cityLight(light === "night");
      this.lampLight(light === "night");
      this.scene.background.set(p[0]);
      this.scene.fog.color.set(p[0]);
      this.sun.color.set(p[1]);
      this.sun.intensity = p[2];
      this.hemi.intensity = p[3];
      this.scene.fog.density = light === "night" ? 0.004 : 0.00285;
      this.scene.environmentIntensity = light === "night" ? 0.065 : 0.38;
      const rain = settings.weather === "rain";
      this.asphalt.roughness = rain ? 0.28 : 0.88;
      this.asphalt.color.set(rain ? "#8d9bae" : "#ffffff");
      this.paving.roughness = rain ? 0.41 : 0.96;
      this.paving.color.set(rain ? "#8e9394" : "#d7cfbc");
      if (rain) {
        const u = this.sky.material.uniforms;
        u.sun.value.multiplyScalar(0.08);
        u.zenith.value.set(light === "night" ? "#07111e" : "#526775");
        u.horizon.value.set(light === "night" ? "#202a3a" : "#93a0ab");
        this.scene.fog.color.copy(u.horizon.value);
        this.scene.fog.density = 0.006;
        this.sun.intensity *= 0.36;
        this.hemi.intensity *= 1.05;
      }
    }
    if (state.ride) {
      this.hemi.intensity =
        light === "night" ? 1.38 : light === "sunset" ? 1.91 : 2.16;
      this.scene.fog.density =
        settings.weather === "rain"
          ? 0.007
          : settings.quality === "Low"
            ? 0.008
            : 0.0055;
    }
    this.sky.position.copy(this.camera.position);
    if (state.menu) {
      state.x = -164;
      state.z = 20;
    }
    this.sun.position.set(
      state.x + 47,
      light === "sunset" ? 51 : 74,
      state.z - 72,
    );
    this.sun.target.position.set(state.x, 0, state.z);
    this.sun.target.updateMatrixWorld();
    this.waterTex.offset.set(time * 0.012, time * 0.008);
    this.rain.visible = settings.weather === "rain";
    this.rain.position.set(state.x, 0, state.z);
    if (this.rain.visible)
      this.rain.children[0].position.y = -((time * 12) % 20);
    this.renderer.render(this.scene, this.camera);
  }
}
function makeParcel(scene) {
  const g = new T.Group();
  scene.add(g);
  const tape = mat("#e8c08a");
  box(g, 0.61, 0.39, 0.42, 0, 0.2, 0, mat("#b5793d"));
  for (let s of [-1, 1]) box(g, 0.046, 0.394, 0.425, s * 0.16, 0.2, 0, tape);
  box(g, 0.61, 0.395, 0.058, 0, 0.2, 0, tape);
  box(g, 0.123, 0.013, 0.115, 0.05, 0.4, -0.05, mat("#fff3d6"));
  return g;
}
function label(
  parent,
  text,
  width,
  height,
  x,
  y,
  z,
  bg = "#ffe781",
  ink = "#151f22",
) {
  const tex = paint(384, 80, (c) => {
    c.fillStyle = bg;
    c.fillRect(0, 0, 384, 80);
    c.lineWidth = 4;
    c.strokeStyle = ink;
    c.strokeRect(4, 4, 376, 72);
    c.fillStyle = ink;
    c.font = 'bold 54px Arial, "District Gujarati"';
    c.textAlign = "center";
    c.fillText(text, 192, 59, 348);
  });
  return mesh(
    new T.PlaneGeometry(width, height),
    new T.MeshStandardMaterial({ map: tex }),
    parent,
    x,
    y,
    z,
    false,
  );
}
function teaHouse(world) {
  const g = new T.Group();
  world.add(g);
  g.position.set(kitli.x, 0.02, kitli.z);
  const metal = mat("#c7c4ac", 0.3, 0.68),
    iron = mat("#334344"),
    enamel = mat("#14655b"),
    red = mat("#a8331d"),
    cream = mat("#ffe3a8"),
    brass = mat("#c0884b", 0.34, 0.32),
    tea = mat("#7c4527"),
    snacks = mat("#f4b138");
  box(g, 8, 0.04, 6, 0, 0.009, 0.7, mat("#a49783"));
  box(g, 3.93, 0.93, 0.85, 0, 0.488, 0.13, enamel);
  box(g, 4, 0.07, 1.023, 0, 0.978, 0.148, metal);
  for (let s of [-1, 1]) {
    for (let z of [-0.91, 0.75])
      cylinder(g, 0.044, 0.052, 2.56, s * 1.92, 1.285, z, iron);
    box(g, 0.069, 0.95, 0.892, s * 1.9, 0.49, 0.13, red);
    for (let t = 0; t < 3; t++)
      box(g, 0.48, 0.027, 0.035, s * 1.562, 0.43 + 0.075 * t, 0.566, cream);
  }
  box(g, 4.22, 0.15, 2.48, 0, 2.52, -0.03, red);
  box(g, 3.95, 0.07, 0.47, 0, 1.06, -1.047, enamel);
  for (let i = 0; i < 16; i++) {
    const x = (i - 7.5) * 0.26,
      c = i % 2 ? cream : red;
    box(g, 0.26, 0.06, 1.03, x, 2.416, 1.01, c).rotation.x = 0.22;
    box(g, 0.26, 0.142, 0.054, x, 2.247, 1.511, c);
    let tab = cylinder(g, 0.13, 0.13, 0.05, x, 2.18, 1.514, c, 18);
    tab.rotation.x = PI / 2;
  }
  mesh(
    new T.PlaneGeometry(3.52, 0.83),
    board(
      "સાબરમતી ચાની કીટલી",
      "RIVERFRONT   •   MASALA CHAI     ₹15",
      "#742113",
    ),
    g,
    0,
    2.964,
    0.65,
  );
  box(g, 3.63, 0.91, 0.12, 0, 2.96, 0.58, cream);
  mesh(
    new T.PlaneGeometry(2.4, 0.58),
    board("ગરમ ફાફડા જલેબી", "FRESH FROM THE KADHAI", "#0f4543"),
    g,
    0,
    0.557,
    0.574,
  );
  for (let x of [-1.24, 0.87]) {
    cylinder(g, 0.26, 0.255, 0.13, x, 1.081, 0.28, iron);
    cylinder(g, 0.255, 0.21, 0.236, x, 1.25, 0.28, metal, 20);
    cylinder(g, 0.256, 0.266, 0.045, x, 1.385, 0.28, brass);
    cylinder(g, 0.045, 0.047, 0.052, x, 1.432, 0.28, iron);
    rod(g, v3(x + 0.19, 1.24, 0.33), v3(x + 0.39, 1.46, 0.37), 0.04, metal);
    const handle = mesh(
      new T.TorusGeometry(0.166, 0.024, 8, 20, PI),
      iron,
      g,
      x,
      1.38,
      0.28,
    );
    handle.rotation.y = -0.33;
  }
  for (let j = 0; j < 5; j++) {
    const x = -0.53 + j * 0.19;
    cylinder(g, 0.074, 0.047, 0.136, x, 1.09, 0.47, cream);
    cylinder(g, 0.062, 0.061, 0.009, x, 1.16, 0.47, tea);
  }
  for (let i = 0; i < 6; i++) {
    cylinder(g, 0.136, 0.13, 0.28, -1.45 + 0.31 * i, 1.234, -1, brass);
    cylinder(g, 0.141, 0.14, 0.06, -1.45 + 0.31 * i, 1.399, -1, red);
  }
  box(g, 0.75, 0.045, 0.51, 1.49, 1.047, 0.313, metal);
  for (let i = 0; i < 10; i++)
    box(
      g,
      0.45,
      0.042,
      0.068,
      1.49,
      1.076 + (i % 3) * 0.033,
      0.185 + i * 0.029,
      snacks,
    ).rotation.y = (i % 4) * 0.19;
  for (let x of [-1.4, 1.4])
    box(
      g,
      0.75,
      0.043,
      0.13,
      x,
      2.245,
      0.13,
      new T.MeshStandardMaterial({ color: "#fff4c8", emissive: "#ffecc1" }),
    );
  for (let x of [-2.55, 2.45]) {
    box(g, 0.62, 0.12, 0.61, x, 0.56, 1.19, red);
    for (let s of [-1, 1])
      for (let z of [0.99, 1.4])
        cylinder(g, 0.035, 0.043, 0.53, x + s * 0.236, 0.28, z, iron);
  }
}
function marketCart(world) {
  const cart = new T.Group();
  world.add(cart);
  cart.position.set(-274.5, 0.045, 102.6);
  cart.rotation.y = 0.93;
  const red = mat("#a43620"),
    rim = mat("#373a32"),
    wood = mat("#98542d"),
    orange = mat("#e48017"),
    lime = mat("#97ab3e");
  box(cart, 2.44, 0.19, 1, 0, 0.78, 0, red);
  for (let side of [-1, 1]) {
    for (let x of [-0.83, 0.83]) {
      const wheel = mesh(
        new T.TorusGeometry(0.329, 0.033, 8, 24),
        rim,
        cart,
        x,
        0.364,
        side * 0.46,
      );
      for (let i = 0; i < 6; i++)
        box(cart, 0.016, 0.63, 0.017, x, 0.364, side * 0.46, rim).rotation.z =
          (i * PI) / 6;
    }
    box(cart, 2.45, 0.078, 0.046, 0, 0.936, 0.5 * side, wood);
  }
  for (let i = 0; i < 11; i++)
    for (let j = 0; j < 4; j++)
      mesh(
        new T.SphereGeometry(0.113, 8, 7),
        i < 6 ? orange : lime,
        cart,
        (i - 5) * 0.21,
        0.969,
        (j - 1.5) * 0.221,
      );
  cylinder(cart, 0.036, 0.036, 2.49, 0, 1.28, -0.2, wood);
  for (let i = 0; i < 10; i++) {
    mesh(
      new T.ConeGeometry(1.59, 0.68, 5, 1, true, (i * PI) / 5, PI / 5),
      i % 2 ? red : mat("#f6b544"),
      cart,
      0,
      2.36,
      -0.2,
    );
  }
}
