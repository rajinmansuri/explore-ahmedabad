import * as T from "../../dist/vendor/three.module.min.js";
import { V, ids, reach } from "../../v7/src/rig.mjs";
import { body } from "../../v7/src/human.mjs";
import { animate } from "../../v7/src/animation.mjs";
import { playerPose } from "../../v7/src/cast.mjs";
import { angle } from "../../v6/src/world.mjs";
import { mix, smooth } from "../../v7/src/curves.mjs";
import { entry } from "./vehicle.mjs";

const sleeves = new WeakMap();
export function arms(full) {
  if (sleeves.has(full)) return sleeves.get(full);
  const index = full.index.array,
    skin = full.attributes.skinIndex,
    faces = [];
  const arm = (i) =>
    (i >= ids.armL && i <= ids.gripL) || (i >= ids.armR && i <= ids.gripR);
  for (let i = 0; i < index.length; i += 3) {
    if (
      arm(skin.getX(index[i])) &&
      arm(skin.getX(index[i + 1])) &&
      arm(skin.getX(index[i + 2]))
    )
      faces.push(index[i], index[i + 1], index[i + 2]);
  }
  const geo = new T.BufferGeometry();
  for (const [name, attr] of Object.entries(full.attributes))
    geo.setAttribute(name, attr);
  geo.setIndex(faces);
  sleeves.set(full, geo);
  return geo;
}

// Retarget both palms from the actual handlebar or steering wheel pivot.
export function grips(actor, vehicle) {
  const { mesh, bones: b } = actor;
  const pivot = vehicle.fork || vehicle.steering;
  const car = vehicle.spec.kind === "car";
  const inverse = b.chest.matrixWorld.clone().invert();
  const rot = b.chest.getWorldQuaternion(new T.Quaternion()).invert();
  const q = pivot
    .getWorldQuaternion(new T.Quaternion())
    .multiply(new T.Quaternion().setFromAxisAngle(V(1), car ? 1.68 : 1.35));
  for (const s of [-1, 1]) {
    const side = s < 0 ? "L" : "R";
    const palm = car ? V(s * 0.168, 0, 0) : V(s * 0.25, 1.19, 0.254);
    const wrist = pivot
      .localToWorld(palm)
      .sub(b["grip" + side].position.clone().applyQuaternion(q));
    reach(
      b["arm" + side],
      b["elbow" + side],
      b["hand" + side],
      wrist.applyMatrix4(inverse),
      V(0.43 * s, -1, 0.85),
      rot.clone().multiply(q),
    );
  }
  mesh.updateMatrixWorld(true);
}

// During car entry, approach the sill, sit down, then close the door.
// The same curve plays in reverse when dismounting.
export function doorway(g, state) {
  const { sit } = entry(g.transition),
    v = g.rides[2];
  const t = g.transition;
  const u = t.kind === "mount" ? t.t / t.duration : 1 - t.t / t.duration;
  const foot = t.kind === "mount" ? t.from : t.to;
  const approach = smooth(u / 0.31),
    reachSide = 1.35 * (1 - sit);
  state.x = mix(foot.x, v.x + Math.cos(v.a) * reachSide, approach);
  state.z = mix(foot.z, v.z + Math.sin(v.a) * reachSide, approach);
  state.y = 0.043;
  state.a = foot.a + angle(v.a - foot.a) * approach;
  state.ride = sit;
  state.swing = Math.sin(sit * Math.PI);
  state.speed = (1 - approach) * 1.2;
  state.phase = u * 2;
}

export function placeDriver(view, g, p, alpha, clock, vehicle) {
  const hero = view.cast.hero,
    { mesh } = hero;
  const state = playerPose(g, p, alpha);
  const first = g.view === 1 && !g.transition;
  const active = !g.transition;
  mesh.visible = true;
  mesh.geometry = body(g.character, g.outfit);
  state.time = clock;
  if (active) {
    state.y += p.heave;
    state.roll = -p.roll;
    state.pitch = p.pitch;
  } else if (g.transition.index === 2) doorway(g, state);
  mesh.position.set(state.x, state.y, state.z);
  mesh.rotation.set(state.pitch, -state.a, state.roll, "YXZ");
  hero.shadow.visible = state.ride < 0.18;
  animate(hero, state);
  view.cast.equip(state);
  if (active && p.kind !== "bike") grips(hero, vehicle);
  if (first) {
    mesh.geometry = arms(mesh.geometry);
    // Hide the helmet and loose props when the camera is inside the head.
    for (const bone of [hero.bones.head, mesh])
      for (const child of bone.children)
        if (child.isMesh) child.visible = false;
  }
}
