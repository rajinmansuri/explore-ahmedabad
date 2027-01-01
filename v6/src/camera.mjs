import * as T from "../../dist/vendor/three.module.min.js";
import { bridgeHeight } from "../../dist/sim.mjs";
import { clamp, damp, distance, propHit } from "./world.mjs";
import { hits } from "./motion.mjs";

export function boomLimit(g, anchor, end) {
  const max = anchor.distanceTo(end),
    steps = Math.ceil(max / 0.14);
  const obstacles = [...g.rides, ...g.world.traffic].filter(
    (o) =>
      o !== g.player &&
      o !== g.rides[g.transition?.index] &&
      distance(o, g.player) < max + 3,
  );
  const people = g.world.peds.filter((o) => distance(o, g.player) < max + 1);
  const v = new T.Vector3(),
    map = g.world.map;
  for (let i = 1; i <= steps; i++) {
    v.lerpVectors(anchor, end, i / steps);
    const { x, y, z } = v;
    if (
      propHit(x, z, y, 0.18) ||
      map.blocked(x, z) ||
      map.blocked(x - 0.2, z) ||
      map.blocked(x + 0.2, z) ||
      map.blocked(x, z - 0.2) ||
      map.blocked(x, z + 0.2) ||
      (y < 2.18 && obstacles.some((o) => hits(o, x, z, 0.21))) ||
      (y < 1.9 && people.some((p) => distance(v, p) < 0.44))
    )
      return Math.max(0.09, (max * i) / steps - 0.25);
  }
  return max;
}
export class CameraRig {
  constructor() {
    this.arm = 0;
    this.speed = 0;
    this.focus = new T.Vector3();
    this.target = new T.Vector3();
  }
  update(camera, g, p, dt, zoom = 1) {
    const yaw = g.yaw,
      first = g.view === 1 && !g.transition,
      wide = g.view === 2;
    const forward = new T.Vector3(Math.sin(yaw), 0, -Math.cos(yaw)),
      right = new T.Vector3(Math.cos(yaw), 0, Math.sin(yaw));
    const v = Math.abs(p.v),
      walk = g.onFoot,
      base = walk ? bridgeHeight(g.world.map, p.x, p.z) : 0;
    const anchor = new T.Vector3(
      p.x,
      base + (walk ? 1.39 + p.y * 0.72 : 1.17),
      p.z,
    );
    const snap =
      !this.ready || this.first !== first || anchor.distanceTo(this.focus) > 14;
    this.speed = damp(this.speed, v, 5, dt);
    const aspect = camera.aspect;
    const fov =
      (aspect < 0.92 ? 72 : 55) +
      (first ? 9 : wide ? 5 : 0) +
      clamp(this.speed * 0.58, 0, 12);
    camera.near = 0.055;
    camera.fov = fov;
    camera.updateProjectionMatrix();
    if (first) {
      const eye = walk ? 1.64 + p.y : p.kind === "bike" ? 1.53 : 1.475;
      camera.position.set(p.x, base + eye, p.z);
      if (!walk)
        camera.position.addScaledVector(
          new T.Vector3(Math.sin(p.a), 0, -Math.cos(p.a)),
          0.14,
        );
      this.target.copy(camera.position).addScaledVector(forward, 10);
      this.target.y -= 10 * Math.tan(g.pitch + (walk ? 0.04 : 0.097));
    } else {
      const back =
        (walk ? 3.64 : p.kind === "bike" ? 5.15 : 6.48) *
          (wide ? 1.68 : 1) *
          zoom +
        Math.min(1.7, this.speed * 0.08);
      const pitch = clamp(
        (walk ? 0.178 : 0.254) +
          g.pitch +
          (p.pitch || 0) * 0.63 +
          (wide ? 0.1 : 0),
        -0.096,
        1.19,
      );
      const side = walk && !wide ? 0.55 : (p.roll || 0) * 0.92;
      const desired = anchor
        .clone()
        .addScaledVector(forward, -back * Math.cos(pitch))
        .addScaledVector(right, side);
      desired.y += back * Math.sin(pitch);
      desired.y = Math.max(base + 0.52, desired.y);
      const target = anchor
        .clone()
        .addScaledVector(forward, walk ? 1.68 : 2.77 + v * 0.1)
        .addScaledVector(right, side);
      target.y -= g.pitch * 1.58;
      if (snap) {
        this.focus.copy(desired);
        this.target.copy(target);
      } else {
        this.focus.lerp(desired, 1 - Math.exp(-dt * (walk ? 18 : 11)));
        this.target.lerp(target, 1 - Math.exp(-dt * 18));
      }
      const limit = boomLimit(g, anchor, this.focus);
      this.arm = snap ? limit : Math.min(limit, damp(this.arm, limit, 5.8, dt));
      camera.position.lerpVectors(
        anchor,
        this.focus,
        Math.min(1, this.arm / Math.max(0.001, anchor.distanceTo(this.focus))),
      );
    }
    this.ready = true;
    this.first = first;
    camera.lookAt(this.target);
    camera.updateMatrixWorld(true);
  }
}
