import * as T from "../../dist/vendor/three.module.min.js";
import { Renderer } from "../../dist/render.mjs";
import { person, pose } from "../../dist/people.mjs";
import { angle, lightAt, distance, merchants, clamp } from "./world.mjs";
import { buildMarket } from "./market.mjs";
import { motorcycle } from "./motorcycle.mjs";
import { groupDistrict } from "./visibility.mjs";
import { CameraRig } from "./camera.mjs";

export class StreetView extends Renderer {
  setupMap() {
    super.setupMap();
    this.market = buildMarket(this);
  }
  constructor(canvas, g) {
    super(canvas, g.world.map, g.world.traffic, g.world.peds);
    groupDistrict(this);
    this.rig = new CameraRig();
    this.scene.remove(this.scooter);
    this.scooter = motorcycle(this.scene, this.contact);

    this.lamp.removeFromParent();
    this.lamp.target.removeFromParent();
    this.scene.add(this.lamp, this.lamp.target);
    this.traders = merchants.slice(1).map(({ x, z }, i) => {
      const o = person(this.scene, [9, 5, 3][i], "vendor");
      o.position.set(x, 0, z - 0.46);
      o.rotation.y = Math.PI;
      return o;
    });
    this.cup = new T.Mesh(
      new T.CylinderGeometry(0.044, 0.028, 0.1, 18),
      new T.MeshStandardMaterial({ color: "#f1ddbc" }),
    );
    this.person.userData.limbs[1].elbow.add(this.cup);
    this.cup.position.set(-0.017, -0.323, -0.029);
    this.parcel.scale.set(0.85, 0.74, 0.98);
    this.zoom = 1;
    this.scene.onBeforeRender = () => this.compose();
  }
  draw(g, alpha, dt, quality) {
    const p = g.sample(alpha);
    this.frameData = { g, p, dt };
    const rides = g.rides.map((v, i) => (i === g.current ? p : v));
    this.market(lightAt(g.time), g.night, p);
    this.lamp.visible = !!p.lights && !g.onFoot;
    this.traders.forEach((o, i) => {
      o.visible = distance(p, merchants[i + 1]) < 65;
      if (o.visible)
        pose(o, g.time, 0, dt, g.dialog?.i === i + 1 ? "hail" : "serve");
    });
    const main = {
      ...p,
      walk: g.onFoot,
      garage: { current: g.current, rides },
      braking: p.braking,
      steer: (p.steer || 0) * 1.7,
    };
    const settings = {
      quality,
      first: g.view === 1 && !g.transition,
      time: g.night ? "night" : "sunset",
      weather: g.weather,
      view: { yaw: 0, pitch: 0, zoom: 1 },
    };
    // Retain V5's shared environment and actor updates. The V6 rig takes the
    // final pose in the scene hook before Three builds its visibility list.
    super.render(
      main,
      rides[0],
      g.world.traffic,
      g.world.peds,
      null,
      settings,
      g.time,
    );
  }
  compose() {
    const { g, p, dt } = this.frameData;
    const mount = g.transition,
      avatar = this.person,
      first = g.view === 1 && !mount;
    const bike = this.scooter,
      { rider, fork, brake, lamp } = bike.userData;
    const moving = g.current === 1;
    if (bike.visible) {
      bike.rotation.order = "YXZ";
      bike.rotation.z = moving ? -p.roll : 0.09;
      bike.rotation.x = moving ? p.pitch : 0;
      rider.visible = moving && !first && !mount;
      fork.rotation.y = moving ? -p.steer : 0;
      brake.emissiveIntensity = moving && p.braking ? 3 : 0.18;
      lamp.emissiveIntensity = moving && p.lights ? 2.5 : 0.02;
      bike.updateMatrixWorld(true);
    }
    this.driver.visible = g.current === 0 && !first && !mount;
    this.lamp.intensity = !g.onFoot && p.lights ? 146 : 0;
    if (this.lamp.intensity) {
      const nose = p.kind === "bike" ? 0.82 : p.kind === "auto" ? 1.49 : 2.1;
      this.lamp.position.set(
        p.x + nose * Math.sin(p.a),
        1.11,
        p.z - nose * Math.cos(p.a),
      );
      this.lamp.target.position.set(
        p.x + 10 * Math.sin(p.a),
        0.05,
        p.z - 10 * Math.cos(p.a),
      );
      this.lamp.updateMatrixWorld();
      this.lamp.target.updateMatrixWorld();
    }
    avatar.position.y += p.y;
    this.cup.visible = mount?.kind === "sip";
    if (this.cup.visible) {
      const lift = clamp(
        Math.sin((Math.PI * mount.t) / mount.duration) * 1.55,
        0,
        1,
      );
      const { arm, elbow } = avatar.userData.limbs[1];
      arm.rotation.x = 0.14 + lift * 0.63;
      arm.rotation.z = -0.19 * lift;
      elbow.rotation.x = 0.15 + lift * 2.19;
      this.cup.rotation.x = -arm.rotation.x - elbow.rotation.x + lift * 0.66;
      avatar.userData.head.rotation.x = 0.16 * lift;
    } else if (mount) {
      const u = mount.t / mount.duration,
        t = u * u * (3 - 2 * u),
        mix = mount.kind === "mount" ? t : 1 - t;
      const { from, to } = mount;
      avatar.position.set(
        from.x + (to.x - from.x) * t,
        0.047 + 0.095 * Math.sin(Math.PI * t),
        from.z + (to.z - from.z) * t,
      );
      avatar.rotation.y = -from.a - angle(to.a - from.a) * t;
      pose(avatar, g.time, 0.82, 0, "", mix);
      if (mount.index === 1)
        avatar.userData.limbs[1].thigh.rotation.z =
          0.83 * Math.sin(Math.PI * t);
    } else if (g.delivery === 1 && g.onFoot) {
      pose(avatar, g.time, p.v, 0, "carry");
      this.parcel.position.set(
        p.x + 0.42 * Math.sin(p.a),
        avatar.position.y + 1.044,
        p.z - 0.42 * Math.cos(p.a),
      );
      this.parcel.rotation.y = -p.a;
      this.parcel.visible = !first;
      this.parcel.updateMatrixWorld();
    }
    if (g.onFoot && p.y > 0.01) {
      avatar.userData.limbs[0].thigh.rotation.x += 0.44 * p.y;
      avatar.userData.limbs[1].shin.rotation.x -= 0.62 * p.y;
    }
    this.rig.update(this.camera, g, p, dt, this.zoom);
    avatar.visible = (g.onFoot || !!mount) && !first && this.rig.arm > 0.73;
    avatar.updateMatrixWorld(true);
  }
}
