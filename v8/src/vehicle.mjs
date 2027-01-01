import * as T from "../../dist/vendor/three.module.min.js";
import {
  palette,
  group,
  part,
  batch,
  block,
  wheel,
  material,
} from "./coachwork.mjs";
import { hatch } from "./hatch.mjs";
import { bike } from "./bike.mjs";
import { auto } from "./auto.mjs";
import { bumps, roadY } from "./chassis.mjs";
import { smooth } from "../../v7/src/curves.mjs";

export function entry(transfer) {
  if (transfer?.index !== 2) return { door: 0, sit: 0 };
  const t = transfer.t / transfer.duration;
  const u = transfer.kind === "mount" ? t : 1 - t;
  return {
    door: smooth((u - 0.08) / 0.22) * smooth((1 - u) / 0.22),
    sit: smooth((u - 0.3) / 0.46),
  };
}
export function buildVehicle(parent, contact, spec) {
  const root = group(parent),
    body = group(root),
    p = palette(spec);
  const v = { root, body, p, spec, wipers: [] };
  const build = { car: hatch, auto, bike }[spec.kind];
  build(v);
  batch(body);
  const wheels = spec.contacts.map(([x]) => wheel(root, p, spec, Math.sign(x)));
  const shade = part(
    root,
    new T.MeshBasicMaterial({
      map: contact,
      transparent: true,
      depthWrite: false,
    }),
    new T.PlaneGeometry(spec.r * 3.4, spec.wheelbase + 1.86),
    0,
    0.028,
    0,
  );
  shade.rotation.x = -Math.PI / 2;
  const paint = new T.Color(),
    scuff = material("#836f5f", 0.09, 0.91);
  const scars = group(body);
  for (let i = 0; i < 9; i++) {
    const x = spec.kind === "bike" ? 0.135 : spec.kind === "car" ? 0.8 : 0.614;
    const z = spec.kind === "bike" ? 0.2 : spec.kind === "car" ? -0.15 : 1.19;
    block(
      scars,
      scuff,
      (x + 0.043) * (i % 2 ? 1 : -1),
      spec.kind === "bike" ? 0.6 + 0.011 * i : 0.514 + 0.013 * i,
      z + Math.sin(i) * 0.085,
      0.01,
      0.006,
      0.05 + 0.017 * i,
    ).rotation.x = 0.2 + Math.cos(i) * 0.26;
  }
  batch(scars);
  function update(state, active, rain, clock, door = 0) {
    const s = state,
      lean = spec.kind === "bike" && !active ? 0.09 : -s.roll;
    root.position.set(s.x, 0.041, s.z);
    root.rotation.y = -s.a;
    body.position.y = s.heave;
    body.rotation.set(s.pitch, 0, lean, "YXZ");
    const lit = s.blink < 0.42;
    p.beam.emissiveIntensity = s.lights ? 3 : 0.04;
    p.stop.emissiveIntensity = s.braking ? 3 : s.lights ? 0.59 : 0.12;
    p.reverse.emissiveIntensity = s.gear < 0 ? 2 : 0.02;
    for (let i = 0; i < 2; i++)
      p.indicators[i].emissiveIntensity =
        lit && (s.signal === 2 || s.signal === 2 * i - 1) ? 3.4 : 0.06;
    p.enamel.color
      .copy(paint.set(spec.colors[s.paint]))
      .lerp(scuff.color, Math.min(0.34, s.metres / 70000 + s.damage * 0.0016));
    p.enamel.roughness = (rain ? 0.17 : 0.26) + s.damage * 0.002;
    scars.visible = s.damage > 4;
    if (v.door) v.door.rotation.y = 1.29 * door;
    if (v.fork) v.fork.rotation.y = -s.steer;
    if (v.steering) v.steering.rotation.z = -1.95 * s.steer;
    v.screen(s, lit);
    for (const pivot of v.wipers)
      pivot.rotation.z = rain ? 1.13 * Math.cos(clock * 5.4) : 1.21;
    for (const [i, { pivot, hub }] of wheels.entries()) {
      const [x, z] = spec.contacts[i];
      const steering =
        z < 0
          ? x
            ? Math.atan2(
                Math.tan(s.steer) * spec.wheelbase,
                spec.wheelbase - x * Math.tan(s.steer),
              )
            : s.steer
          : 0;
      const leanWheel = spec.kind === "bike" ? lean : 0;
      pivot.position.set(
        x - spec.radius * Math.sin(leanWheel),
        s.travel[i] + spec.radius * Math.cos(leanWheel),
        z,
      );
      pivot.rotation.set(0, -steering, leanWheel, "YXZ");
      hub.rotation.x = s.spin;
    }
    root.updateMatrixWorld(true);
  }
  return { ...v, wheels, update };
}

export function roadDetails(parent) {
  const patches = group(parent),
    rubber = material("#302e2e"),
    ochre = material("#ca9636"),
    tarmac = material("#433d3b");
  for (const b of bumps) {
    const rows = 20,
      cols = 16;
    for (let i = 0; i < cols; i++) {
      const points = [],
        faces = [];
      for (let j = 0; j <= rows; j++)
        for (let k = 0; k < 2; k++) {
          const x = b.x + (((i + k) * 2) / cols - 1) * b.width,
            z = b.z + ((j * 2) / rows - 1) * b.length;
          const raw = roadY(x, z);
          points.push(x, 0.067 + Math.max(0, raw), z);
          if (j && k) {
            const end = j * 2 + 1;
            faces.push(end - 3, end - 1, end, end - 3, end, end - 2);
          }
        }
      const geo = new T.BufferGeometry();
      geo.setAttribute("position", new T.Float32BufferAttribute(points, 3));
      geo.setIndex(faces);
      geo.computeVertexNormals();
      part(patches, b.rise < 0 ? tarmac : i % 2 ? rubber : ochre, geo);
    }
  }
  batch(patches);
  return patches;
}
