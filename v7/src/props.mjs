import * as T from "../../dist/vendor/three.module.min.js";
import { smooth } from "./curves.mjs";
import { V } from "./rig.mjs";

function add(parent, geo, color, x = 0, y = 0, z = 0, light = false) {
  const Material = light ? T.MeshBasicMaterial : T.MeshStandardMaterial;
  const m = new T.Mesh(geo, new Material({ color }));
  parent.add(m);
  m.position.set(x, y, z);
  return m;
}
const box = (w, h, d) => new T.BoxGeometry(w, h, d);

export function accessories({ mesh, bones }) {
  const cup = add(
    mesh,
    new T.CylinderGeometry(0.043, 0.026, 0.102, 22),
    "#feebc6",
  );
  cup.name = "chai";
  add(cup, new T.CylinderGeometry(0.041, 0.04, 0.003, 22), "#ab5222", 0, 0.052);
  add(cup, new T.CylinderGeometry(0.04, 0.038, 0.01, 22), "#a53e28", 0, 0.024);
  const bread = add(mesh, new T.SphereGeometry(0.044, 16, 12), "#e7a957");
  bread.scale.set(1, 0.7, 1.24);
  add(
    bread,
    new T.CylinderGeometry(0.043, 0.043, 0.017, 16),
    "#982e10",
    0,
    -0.006,
  );
  const parcel = add(mesh, box(0.275, 0.118, 0.32), "#de904b");
  parcel.name = "kite-paper";
  add(parcel, box(0.281, 0.009, 0.326), "#b05c30", 0, 0.042);
  add(parcel, box(0.032, 0.126, 0.326), "#204855");
  add(parcel, box(0.28, 0.127, 0.026), "#1e5b55");
  add(parcel, box(0.085, 0.019, 0.065), "#fffbe9", 0.075, 0.059, -0.08);
  const phone = add(mesh, box(0.078, 0.147, 0.012), "#201a2b");
  phone.name = "phone";
  add(phone, box(0.07, 0.133, 0.006), "#82ccc6", 0, 0, 0.006, true);
  for (let i = 0; i < 3; i++)
    add(
      phone,
      box(0.049, 0.005, 0.002),
      "#f8f6de",
      0,
      0.044 - 0.016 * i,
      0.01,
      true,
    );
  const helmet = add(
    bones.head,
    new T.SphereGeometry(0.149, 24, 16, 0, Math.PI * 2, 0, 2.03),
    "#25242a",
    0,
    0.116,
    0.013,
  );
  helmet.scale.set(0.93, 1.09, 1.06);
  add(
    helmet,
    new T.SphereGeometry(0.152, 20, 14, 0, Math.PI * 2, 0, 2.04),
    "#e6a449",
  ).scale.x = 0.132;
  add(
    helmet,
    new T.SphereGeometry(0.126, 24, 16),
    "#23343a",
    0,
    -0.023,
    -0.083,
  ).scale.set(0.983, 0.55, 0.719);
  return function pose({
    sip = 0,
    eat = 0,
    ride = 0,
    vehicle,
    phone: call,
    carry = 0,
  }) {
    helmet.visible = vehicle === 1 && ride > 0.67;
    const palm = mesh.worldToLocal(bones.gripR.getWorldPosition(V()));
    cup.visible = sip > 0;
    bread.visible = eat > 0;
    if (cup.visible) {
      cup.position.copy(palm).add(V(-0.055, 0.005, -0.013));
      cup.rotation.x = 0.72 * sip;
      cup.scale.setScalar(smooth(5 * sip));
    }
    if (bread.visible) {
      bread.position.copy(palm).add(V(-0.04, 0.018, 0.016));
      bread.scale.set(0.96, 0.7, 1.08).multiplyScalar(smooth(6 * eat));
    }
    phone.visible = !!call;
    phone.position.copy(palm).add(V(-0.043, 0.034, 0));
    phone.rotation.x = -0.37;
    phone.rotation.y = -0.16;
    parcel.visible = !!carry;
    parcel.scale.setScalar(carry);
    if (carry) {
      const other = mesh.worldToLocal(bones.gripL.getWorldPosition(V()));
      parcel.position.copy(palm).lerp(other, 0.5);
      parcel.position.y += 0.014;
    }
    mesh.updateMatrixWorld(true);
  };
}
