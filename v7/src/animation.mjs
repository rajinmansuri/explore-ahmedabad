import * as T from "../../dist/vendor/three.module.min.js";
import { V, reach } from "./rig.mjs";
import { smooth, mix, TAU, stride } from "./curves.mjs";

const rotation = (x = 0, y = 0, z = 0) =>
  new T.Quaternion().setFromEuler(new T.Euler(x, y, z, "YXZ"));
const forward = V(0, 1, 0);
const { sin, cos, PI } = Math;

function space(...bones) {
  const m = new T.Matrix4();
  for (const b of bones) {
    b.updateMatrix();
    m.multiply(b.matrix);
  }
  const inv = m.clone().invert(),
    q = new T.Quaternion().setFromRotationMatrix(inv);
  return {
    point: (v) => v.applyMatrix4(inv),
    axis: (v) => v.applyQuaternion(q),
    orient: (r) => r.premultiply(q),
  };
}

// A contact interval moves an ankle back by exactly the distance travelled.
// Swing has a smooth return arc. The second foot trails by half a cycle.
export function stepTarget(phase, speed) {
  const run = smooth((speed - 2.15) / 3.4),
    stance = mix(0.48, 0.245, run);
  const length = stride(speed) * stance;
  if (phase < stance)
    return { z: length * (phase / stance - 0.5), y: 0, flex: 0 };
  const t = (phase - stance) / (1 - stance),
    lift = sin(PI * t);
  return {
    z: length * (0.5 - smooth(t)) + 0.16 * run * lift * (1 - t),
    y: lift * (0.125 + run * 0.31 * (1 - t)),
    flex: -lift * (0.48 + 0.6 * run) * (1 - t),
  };
}

export function animate(actor, state) {
  const { bones: b, mesh } = actor;
  const {
    time = 0,
    speed = 0,
    phase = 0,
    air = 0,
    land = 0,
    impact = 0,
    look = 0,
    talk = 0,
    serve = 0,
    ride = 0,
    sit = 0,
    vehicle = -1,
    steer = 0,
    swing = 0,
    farSide = 1,
    sip = 0,
    eat = 0,
    phone = 0,
    carry = 0,
    ground,
    turn = 0,
  } = state;
  const bike = vehicle === 1,
    car = vehicle === 2;
  const active = smooth(speed / 1.1) * (1 - ride);
  const run = smooth((speed - 1.9) / 3.7) * active;
  const cycle = phase * TAU,
    sway = sin(cycle) * active;
  const bob = cos(2 * cycle);
  const breath = sin(time * 2.3);
  const drink = Math.max(sip, eat);
  const bend =
    0.11 * land +
    0.046 * air +
    0.047 * active +
    (0.038 * run + 0.022 * active) * bob;
  const hipY = mix(
    mix(0.94 + 0.003 * breath - bend, 0.696, sit),
    bike ? 0.96 : car ? 0.68 : 0.91,
    ride,
  );
  b.hips.position.set(
    mix(0.018 * sway + 0.009 * sin(time * 1.4), car ? 0.32 : 0, ride),
    hipY,
    ride * (bike ? 0.215 : car ? 0.12 : -0.245),
  );
  b.hips.rotation.set(0, -0.097 * sway, 0.029 * sway);
  b.waist.rotation.set(
    -0.1 * sit -
      0.075 * active -
      0.125 * run -
      0.12 * land -
      0.18 * impact -
      ride * (bike ? 0.34 + 0.35 * Math.abs(steer) : 0.04),
    0.12 * sway - 0.47 * steer,
    -0.036 * sway - 0.085 * turn + 0.22 * steer,
  );
  b.chest.rotation.set(
    0.01 * breath -
      0.035 * active -
      ride * (bike ? 0.14 : 0.055) -
      0.049 * serve,
    0.11 * sway - 0.42 * steer + 0.082 * serve - 0.065 * drink,
    0.009 * sin(time * 1.3),
  );
  b.neck.rotation.set(
    0.067 * active + 0.23 * ride,
    look * 0.42 + 0.51 * steer,
    0,
  );
  b.head.rotation.set(
    0.018 * breath +
      0.05 * run -
      0.23 * impact +
      0.16 * sip -
      0.45 * phone +
      0.1 * ride +
      0.045 * talk * sin(time * 5),
    look * 0.58 + 0.065 * sin(time * 0.91) - 0.12 * steer - 0.12 * sway,
    0.025 * sin(time * 0.84),
  );
  b.jaw.rotation.x =
    -0.145 * talk * Math.abs(sin(time * 11) * cos(time * 2.9)) -
    0.077 * eat * Math.abs(sin(time * 8));
  b.eyes.scale.y =
    1 -
    0.955 *
      Math.max(
        smooth(impact),
        smooth(1 - Math.abs((time % 4.09) - 2.87) / 0.098),
      );

  const pelvis = space(b.hips),
    chest = space(b.hips, b.waist, b.chest);
  for (const sign of [-1, 1]) {
    const id = sign === 1 ? "R" : "L";
    const { z, y, flex } = stepTarget(
      (phase + (sign > 0 ? 0 : 0.5)) % 1,
      speed,
    );
    const ankle = V(
      sign * mix(0.127, 0.095, active),
      0.082 + y * active,
      z * active,
    );
    if (ground) ankle.y += ground(ankle.x, ankle.z);
    ankle.y += air * (sign > 0 ? 0.26 : 0.14);
    ankle.z += air * (sign > 0 ? 0.24 : -0.18);
    const peg = bike
      ? V(sign * 0.227, 0.385, 0.159)
      : car
        ? V(0.32 + sign * 0.121, 0.374, -0.473)
        : V(sign * 0.16, 0.513, -0.737);
    ankle.lerp(V(sign * 0.156, 0.082, -0.354), sit);
    ankle.lerp(peg, ride);
    if (sign === farSide) {
      ankle.y += swing * (bike ? 0.734 : 0.176);
      ankle.x += sign * swing * (bike ? 0.355 : 0.09);
      ankle.z += swing * (bike ? 0.363 : 0);
    }
    const toeLift = flex * active - 0.49 * air - 0.21 * swing;
    const footRot = rotation(toeLift, -sign * 0.065, 0);
    reach(
      b["thigh" + id],
      b["knee" + id],
      b["foot" + id],
      pelvis.point(ankle),
      pelvis.axis(V(sign * (0.082 + (bike ? 0.37 : 0.095) * ride), -0.1, -1)),
      pelvis.orient(footRot),
    );
    b["toe" + id].rotation.x = -toeLift * 0.4;

    const gait = sign * cos(cycle + 0.16) * active;
    const palm = V(
      sign * (0.272 + 0.014 * cos(time * 2 + sign) + 0.031 * run),
      0.78 + gait * gait * 0.127 + run * (0.17 + 0.128 * gait) + 0.011 * breath,
      -0.058 - 0.277 * gait - 0.154 * run,
    );
    const palmRot = rotation(0.163 + 0.4 * gait + 0.79 * run, 0, sign * 0.05);
    function target(v, r, weight) {
      if (!weight) return;
      palm.lerp(v, weight);
      palmRot.slerp(r, weight);
    }
    target(V(sign * 0.163, 0.799, -0.297), rotation(0.834), sit);
    target(
      V(sign * 0.403, sign === 1 ? 1.213 : 0.945, -0.242),
      rotation(1),
      air,
    );
    target(
      V(sign * 0.23, 1.117 + 0.032 * sin(time * 3 + sign), -0.369),
      rotation(1.44),
      serve,
    );
    target(V(sign * 0.16, 1.067, -0.345), rotation(1.5), carry);
    if (sign === 1) {
      target(
        V(0.24 + 0.05 * sin(time * 4), 1.31 + 0.12 * sin(time * 4.5), -0.34),
        rotation(1.82, 0, -0.22),
        talk * 0.9,
      );
      if (drink) {
        b.neck.updateMatrix();
        b.head.updateMatrix();
        const lip = V(0, 0.014, -0.089);
        for (const joint of [b.head, b.neck, b.chest, b.waist, b.hips])
          lip.applyMatrix4(joint.matrix);
        const gripOffset = sip
          ? V(0.055, -0.018, -0.051)
          : V(0.04, -0.022, -0.062);
        target(lip.add(gripOffset), rotation(2.73, 0, -0.53), drink);
        palm.z -= 0.26 * sin(PI * drink);
        palm.x += 0.054 * sin(PI * drink);
      }
      target(V(0.116, 1.262, -0.39), rotation(1.96), phone);
    }
    if (bike) {
      const grip = V(sign * 0.285, 1.05, 0.302).applyAxisAngle(forward, -steer);
      grip.z -= 0.67;
      target(grip, rotation(1.39, -steer), ride);
    } else if (car)
      target(V(0.32 + sign * 0.168, 1.02, -0.383), rotation(1.351), ride);
    else target(V(sign * 0.25, 1.19, -0.726), rotation(1.348), ride);
    const lift = sign === 1 ? drink : 0;
    const wrist = palm.sub(
      b["grip" + id].position.clone().applyQuaternion(palmRot),
    );
    reach(
      b["arm" + id],
      b["elbow" + id],
      b["hand" + id],
      chest.point(wrist),
      chest.axis(V(sign * 0.38, -0.79 - 0.56 * lift, 0.982 - 1.84 * lift)),
      chest.orient(palmRot),
    );
  }
  mesh.updateMatrixWorld(true);
}
