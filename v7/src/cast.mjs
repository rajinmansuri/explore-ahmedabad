import * as T from "../../dist/vendor/three.module.min.js";
import { bridgeHeight } from "../../dist/sim.mjs";
import { angle, bearing, distance, merchants } from "../../v6/src/world.mjs";
import { body, human } from "./human.mjs";
import { animate } from "./animation.mjs";
import { mix, smooth, stride } from "./curves.mjs";
import { accessories } from "./props.mjs";
import { V } from "./rig.mjs";

const { sin, cos, PI } = Math;
const height = (map, p) => bridgeHeight(map, p.x, p.z);
export function playerPose(g, p, alpha) {
  const transfer = g.transition;
  const mounting = transfer?.kind === "mount" || transfer?.kind === "exit";
  const vehicle = mounting ? transfer.index : g.current;
  const m = g.gait;
  const t = transfer ? transfer.t / transfer.duration : 0;
  const f = smooth(t);
  const ride = mounting
    ? transfer.kind === "mount"
      ? f
      : 1 - f
    : g.onFoot
      ? 0
      : 1;
  const sit = smooth(g.seated);
  let { x, z, a } = p,
    farSide = 1;
  if (mounting) {
    const { from, to } = transfer;
    x = mix(from.x, to.x, f);
    z = mix(from.z, to.z, f);
    a = from.a + angle(to.a - from.a) * f;
    const v = g.rides[vehicle];
    farSide =
      Math.sign((v.x - g.walk.x) * cos(v.a) + (v.z - g.walk.z) * sin(v.a)) || 1;
  } else if (g.seat) {
    x = mix(x, g.seat.x, sit);
    z = mix(z, g.seat.z, sit);
    a += angle(g.seat.a - a) * sit;
  }
  const base = height(g.world.map, { x, z });
  const ground = (u, v) =>
    bridgeHeight(
      g.world.map,
      x + u * cos(a) - v * sin(a),
      z + u * sin(a) + v * cos(a),
    ) - base;
  const swing = mounting ? sin(PI * f) : 0;
  const y = mix(0.049 + base + p.y, 0.041, ride) + 0.084 * swing;
  const lift = smooth(Math.min(t, 1 - t) * 3.22);
  const action = transfer?.kind;
  const phase = (mix(m.prev, m.phase, alpha) + 1) % 1;
  return {
    x,
    y,
    z,
    a,
    ground,
    vehicle,
    ride,
    sit,
    farSide,
    swing,
    phase,
    speed: m.speed,
    turn: m.turn,
    impact: m.impact,
    land: m.land,
    air: smooth(p.y / 0.46),
    steer: vehicle === 1 ? p.steer || 0 : 0,
    roll: vehicle === 1 ? mix(0.09, -(p.roll || 0), ride) * ride : 0,
    pitch: vehicle === 1 ? p.pitch || 0 : 0,
    sip: action === "sip" ? lift : 0,
    eat: action === "eat" ? lift : 0,
    carry: g.onFoot && !mounting ? smooth(m.parcel) : 0,
  };
}

export class Cast {
  constructor(view) {
    this.view = view;
    const { scene, contact } = view;
    const shadowMat = new T.MeshBasicMaterial({
      map: contact,
      transparent: true,
      depthWrite: false,
    });
    const shadow = new T.PlaneGeometry(0.94, 0.74);
    const actor = (index, full = true) => {
      const a = human(index, 0, full);
      scene.add(a.mesh);
      a.shadow = new T.Mesh(shadow, shadowMat);
      a.shadow.rotation.x = -PI / 2;
      a.shadow.position.y = 0.018;
      a.mesh.add(a.shadow);
      return a;
    };
    this.hero = actor(0);
    this.equip = accessories(this.hero);
    this.vendors = merchants.map((m, i) => actor(i + 3));
    this.locals = [...view.bystanders, { model: view.regular }].map(
      ({ model, activity }, i) => ({
        x: model.position.x,
        z: model.position.z,
        a: -model.rotation.y,
        serve: activity === "serve",
        id: i + 9,
      }),
    );
    this.pool = Array.from({ length: 36 }, (_, i) => actor(3 + (i % 8), false));
    this.frustum = new T.Frustum();
    this.volume = new T.Sphere(V(), 1.43);
  }
  update(g, p, alpha, clock, mode, preview) {
    const { camera, rig } = this.view;
    const hero = this.hero,
      { mesh } = hero;
    const state = playerPose(g, p, alpha);
    state.time = clock;
    mesh.visible = !(g.view === 1 && !g.transition) && rig.arm > 0.71;
    if (preview) {
      state.a = -PI + preview.turn;
      mesh.visible = true;
    } else if (mode === "phone" && g.onFoot && !g.transition) {
      state.phone = 1;
      state.carry = 0;
    }
    if (g.dialog) mesh.visible = false;
    if (mesh.visible) {
      mesh.geometry = body(g.character, g.outfit);
      mesh.position.set(state.x, state.y, state.z);
      mesh.rotation.set(state.pitch, -state.a, state.roll, "YXZ");
      hero.shadow.visible = state.ride < 0.25 && state.sit < 0.4;
      hero.shadow.position.y = 0.018 - p.y;
      animate(hero, state);
      this.equip(state);
    }
    for (const [i, actor] of this.vendors.entries()) {
      const m = merchants[i],
        o = actor.mesh;
      o.visible = distance(m, p) < 49;
      if (!o.visible) continue;
      o.position.set(m.x, 0.042, m.z - (i === 0 ? 0.56 : 0.46));
      o.rotation.y = PI;
      actor.shadow.visible = false;
      const talk = g.dialog?.i === i;
      const look =
        distance(m, p) < 5
          ? -angle(bearing(m, p) - PI)
          : 0.27 * sin(clock * 0.97 + i);
      animate(actor, {
        time: clock + i * 0.36,
        look: T.MathUtils.clamp(look, -0.61, 0.61),
        talk: talk ? 1 : 0,
        serve: talk ? 0.35 : 0.84 + 0.12 * sin(clock * 2.5 + i),
      });
    }
    // A fixed pool covers only pedestrians whose bounding spheres touch the view.
    // Distance along each route is the phase source even if the slot changes.
    const matrix = new T.Matrix4().multiplyMatrices(
      camera.projectionMatrix,
      camera.matrixWorldInverse,
    );
    this.frustum.setFromProjectionMatrix(matrix);
    const candidates = [];
    const inspect = (q, id) => {
      const d = distance(q, p);
      if (d > 88) return;
      const y = height(g.world.map, q);
      this.volume.center.set(q.x, y + 0.97, q.z);
      if (this.frustum.intersectsSphere(this.volume))
        candidates.push({ q, id, d, y });
    };
    for (const q of this.locals) inspect(q, q.id);
    g.world.peds.forEach((q, i) => inspect(q, i + 1));
    candidates.sort((a, b) => a.d - b.d);
    for (const [i, actor] of this.pool.entries()) {
      const item = candidates[i],
        o = actor.mesh;
      o.visible = !!item;
      if (!item) continue;
      const { q, id, d, y } = item;
      o.geometry = body(3 + (id % 8), 0, d < 6 && i < 5);
      o.position.set(q.x, y + 0.057, q.z);
      o.rotation.y = -q.a;
      o.scale.setScalar(0.923 + (id % 7) * 0.018);
      actor.shadow.visible = d < 22;
      o.castShadow = d < 18;
      const phase = ((q.t || 0) * (q.direction || 1)) / stride(q.speed || 0);
      animate(actor, {
        time: clock + 0.427 * id,
        phase: phase - Math.floor(phase),
        speed: q.pace || 0,
        serve: q.serve ? 1 : 0,
        look:
          d < 3
            ? -0.42 * angle(bearing(q, p) - q.a)
            : 0.15 * sin(0.75 * clock + id),
      });
    }
  }
}
