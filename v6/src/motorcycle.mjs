import * as T from "../../dist/vendor/three.module.min.js";
import { mergeGeometries } from "../../dist/vendor/BufferGeometryUtils.js";
import { person, pose } from "../../dist/people.mjs";
import { paint } from "../../dist/district.mjs";

export function motorcycle(scene, contact) {
  const bike = new T.Group(),
    fork = new T.Group(),
    wheels = [];
  scene.add(bike);
  bike.add(fork);
  const metal = (color, m = 0.12, r = 0.53) =>
    new T.MeshStandardMaterial({ color, roughness: r, metalness: m });
  const rubber = metal("#201d20", 0.01, 0.87),
    black = metal("#24282a", 0.42),
    chrome = metal("#c7c5b9", 0.73, 0.24),
    tank = metal("#9d2820", 0.43, 0.29),
    saddle = metal("#382724"),
    gold = metal("#eca74b", 0.52);
  const lamp = metal("#f3e3b5"),
    brake = metal("#a82c16");
  lamp.emissive.set("#ffedb8");
  brake.emissive.set("#ff1804");
  const pi = Math.PI;
  function put(g, mat, x, y, z, parent = bike) {
    const o = new T.Mesh(g, mat);
    o.position.set(x, y, z);
    o.castShadow = o.receiveShadow = true;
    parent.add(o);
    return o;
  }
  function oval(x, y, z, w, h, d, m, p) {
    const o = put(new T.SphereGeometry(1, 24, 16), m, x, y, z, p);
    o.scale.set(w, h, d);
    return o;
  }
  function tube(m, r, a, b, p) {
    const v = new T.Vector3(...a),
      w = new T.Vector3(...b),
      mid = v.clone().lerp(w, 0.5);
    const o = put(
      new T.CylinderGeometry(r, r, v.distanceTo(w), 12),
      m,
      ...mid.toArray(),
      p,
    );
    o.quaternion.setFromUnitVectors(
      new T.Vector3(0, 1, 0),
      w.sub(v).normalize(),
    );
    return o;
  }
  function batch(parent) {
    const groups = new Map();
    for (const o of [...parent.children]) {
      if (!o.isMesh) continue;
      o.updateMatrix();
      const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry;
      geo.applyMatrix4(o.matrix);
      if (!groups.has(o.material)) groups.set(o.material, []);
      groups.get(o.material).push(geo);
      parent.remove(o);
    }
    for (const [mat, geos] of groups)
      put(mergeGeometries(geos), mat, 0, 0, 0, parent);
  }
  fork.position.z = -0.67;
  for (const rear of [true, false]) {
    const w = new T.Group();
    (rear ? bike : fork).add(w);
    w.position.set(0, 0.316, rear ? 0.67 : 0);
    wheels.push(w);
    for (const [r, t, m] of [
      [0.259, 0.057, rubber],
      [0.209, 0.021, chrome],
      [0.115, 0.018, chrome],
    ]) {
      put(new T.TorusGeometry(r, t, 12, 44), m, 0, 0, 0, w).rotation.y = pi / 2;
    }
    tube(black, 0.065, [-0.096, 0, 0], [0.096, 0, 0], w);
    for (let j = 0; j < 14; j++) {
      const a = (2 * pi * j) / 14;
      tube(
        chrome,
        0.009,
        [j % 2 ? 0.034 : -0.034, 0, 0],
        [0, 0.208 * Math.sin(a), 0.208 * Math.cos(a)],
        w,
      );
    }
    batch(w);
  }
  for (const s of [-1, 1]) {
    const x = s * 0.102;
    tube(chrome, 0.027, [x, 0.316, 0], [x, 1.09, 0.207], fork);
    tube(black, 0.036, [x, 0.316, 0], [x, 0.62, 0.078], fork);
    tube(black, 0.031, [x, 0.32, 0.67], [x, 0.4, -0.17]);
    tube(black, 0.035, [x, 0.4, -0.17], [x, 0.86, -0.41]);
    tube(black, 0.03, [x, 0.86, -0.41], [x, 0.53, 0.17]);
    tube(chrome, 0.023, [x, 0.316, 0.67], [x, 0.733, 0.49]);
    for (let i = 0; i < 12; i++)
      tube(
        black,
        0.044,
        [x, 0.39 + i * 0.02, 0.638 - i * 0.009],
        [x, 0.401 + i * 0.02, 0.634 - i * 0.009],
      );
    tube(chrome, 0.015, [x, 1.02, 0.21], [s * 0.31, 1.27, 0.153], fork);
    oval(s * 0.315, 1.27, 0.15, 0.084, 0.055, 0.024, chrome, fork);
    tube(black, 0.025, [s * 0.21, 1.045, 0.295], [s * 0.36, 1.052, 0.31], fork);
    oval(s * 0.16, 0.726, 0.873, 0.039, 0.036, 0.06, gold);
    oval(s * 0.142, 0.472, 0, 0.067, 0.12, 0.13, chrome);
  }
  tube(chrome, 0.022, [-0.3, 1.05, 0.294], [0.3, 1.05, 0.294], fork);
  tube(chrome, 0.128, [0, 0.87, 0.036], [0, 0.87, -0.073], fork);
  oval(0, 0.87, -0.078, 0.107, 0.107, 0.029, lamp, fork);
  oval(0, 0.665, 0.04, 0.092, 0.043, 0.247, tank, fork);
  oval(0, 1.042, 0.14, 0.116, 0.056, 0.079, black, fork);
  oval(0, 0.865, -0.204, 0.205, 0.172, 0.322, tank);
  oval(0, 0.857, -0.203, 0.208, 0.033, 0.318, gold);
  oval(0, 0.63, 0.175, 0.152, 0.137, 0.248, tank);
  oval(0, 0.786, 0.327, 0.182, 0.089, 0.459, saddle);
  oval(0, 0.732, 0.672, 0.153, 0.084, 0.234, black);
  oval(0, 0.739, 0.89, 0.116, 0.054, 0.03, brake);
  for (let i = 0; i < 7; i++)
    put(
      new T.BoxGeometry(0.27, 0.014, 0.225),
      i % 2 ? black : chrome,
      0,
      0.504 + i * 0.028,
      -0.115,
    );
  tube(chrome, 0.069, [0.19, 0.281, 0.805], [0.19, 0.27, 0.15]);
  tube(black, 0.049, [0.19, 0.281, 0.81], [0.19, 0.281, 0.827]);
  tube(chrome, 0.028, [0.19, 0.27, 0.17], [0.115, 0.398, -0.181]);
  tube(black, 0.028, [-0.238, 0.365, 0.084], [0.238, 0.365, 0.084]);
  const plate = paint(256, 88, (c) => {
    c.fillStyle = "#fff4ce";
    c.fillRect(0, 0, 256, 88);
    c.fillStyle = "#18212a";
    c.font = "bold 32px Arial";
    c.fillText("GJ 00   AD", 46, 35);
    c.fillText("2 8 1 4", 71, 72);
  });
  put(
    new T.PlaneGeometry(0.261, 0.105),
    new T.MeshBasicMaterial({ map: plate }),
    0,
    0.595,
    0.945,
  );
  batch(fork);
  batch(bike);
  const shade = put(
    new T.PlaneGeometry(1.26, 2.61),
    new T.MeshBasicMaterial({
      map: contact,
      transparent: true,
      depthWrite: false,
    }),
    0,
    0.033,
    0,
  );
  shade.rotation.x = -pi / 2;
  shade.castShadow = false;
  const rider = person(bike, 0, "driver");
  rider.position.set(0, -0.021, 0.235);
  pose(rider, 0, 0, 0, "drive");
  const { head, body, limbs } = rider.userData;
  body.rotation.x = -0.19;
  for (const { thigh, shin, arm, elbow, s } of limbs) {
    thigh.rotation.z = s * 0.39;
    thigh.rotation.x = 1.12;
    shin.rotation.x = -1.69;
    arm.rotation.x = 0.79;
    elbow.rotation.x = 0.8;
  }
  const helmet = put(
    new T.SphereGeometry(0.16, 24, 18, 0, pi * 2, 0, 2.16),
    black,
    0,
    0.128,
    -0.007,
    head,
  );
  helmet.scale.set(1.02, 1.11, 1.13);
  oval(0, 0.134, 0.002, 0.035, 0.183, 0.182, gold, head);
  oval(0, 0.118, -0.118, 0.147, 0.073, 0.103, black, head);
  bike.userData = { wheels, rider, fork, brake, lamp };
  return bike;
}
