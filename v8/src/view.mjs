import { RearView, reflect } from "./mirrors.mjs";
import { StreetView as District } from "../../v7/src/view.mjs";
import { V } from "../../v7/src/rig.mjs";
import { Evening } from "./game.mjs";
import { specs, fleet } from "./chassis.mjs";
import { entry, buildVehicle, roadDetails } from "./vehicle.mjs";
import { placeDriver } from "./occupant.mjs";
import { angle, clamp, distance } from "../../v6/src/world.mjs";

function cockpit(cam, p, vehicle, g) {
  const car = p.kind === "car",
    bike = p.kind === "bike";
  const eye = car
    ? V(0.32, 1.329, 0.127)
    : bike
      ? V(0, 1.498, 0.042)
      : V(0, 1.52, -0.22);
  const localYaw = clamp(angle(g.yaw - p.a), -1.44, 1.44);
  cam.position.copy(vehicle.body.localToWorld(eye));
  cam.rotation.set(
    -clamp(g.pitch + (bike ? 0.248 : 0.17) - p.pitch * 0.42, -0.58, 0.94),
    -p.a - localYaw,
    -0.36 * p.roll,
    "YXZ",
  );
  cam.fov =
    (cam.aspect < 1 ? 83 : bike ? 74 : 71) + Math.min(7, Math.abs(p.v) * 0.31);
  cam.near = 0.028;
}

export class StreetView extends District {
  constructor(canvas, g) {
    super(canvas, g);
    for (const unused of [this.auto, this.hatch, this.scooter, this.dash])
      unused.removeFromParent();
    this.fleet = fleet.map((kind) =>
      buildVehicle(this.scene, this.contact, specs[kind]),
    );
    this.mirrors = new RearView();
    this.fleet.forEach((v) => this.mirrors.bind(v));
    this.detail = roadDetails(this.scene);
    this.studio = new Evening(g.world);
    this.previewSession = new Evening(g.world);
  }
  draw(g, alpha, dt, quality, options = {}) {
    this.garage = options.garage;
    if (this.garage) {
      const { index, paint, lights, inside, rain } = this.garage;
      g = this.studio;
      Object.assign(g, {
        current: index,
        character: options.character ?? 0,
        outfit: options.outfit ?? 0,
        weather: rain ? "rain" : "clear",
        night: !!lights,
        view: inside ? 1 : 0,
        yaw: 0,
      });
      Object.assign(g.player, {
        x: -168,
        z: 32,
        a: 0,
        lights,
        paint,
        signal: 2,
        blink: (options.clock || 0) % 0.84,
      });
      g.previous = { ...g.player };
    }
    super.draw(g, alpha, dt, quality, options);
  }
  compose() {
    super.compose();
    const { g, p } = this.frameData,
      { alpha, clock } = this.overlay;
    const garage = this.garage;
    const cam = this.camera;
    const mounting = ["mount", "exit"].includes(g.transition?.kind);
    const transitioning = mounting ? g.transition.index : -1;
    for (const [i, model] of this.fleet.entries()) {
      const s = i === g.current ? p : g.rides[i];
      model.root.visible = garage ? i === g.current : distance(s, p) < 140;
      reflect(model, i === g.current && g.view === 1 && !mounting);
      if (model.root.visible)
        model.update(
          s,
          i === g.current || transitioning === i,
          g.weather === "rain",
          clock,
          garage?.door ? 1 : entry(g.transition).door,
        );
    }
    this.detail.visible = Math.abs(p.x + 268) < 90 && Math.abs(p.z) < 200;
    if (g.onFoot && !mounting) return;
    const vehicle = this.fleet[mounting ? transitioning : g.current];
    if (garage) {
      this.cast.hero.mesh.visible = false;
      if (garage.inside) cockpit(cam, p, vehicle, g);
      else {
        const a = garage.angle;
        const tall = cam.aspect < 0.9;
        const radius =
          (p.kind === "bike" ? 3.94 : p.kind === "auto" ? 5.58 : 6.92) *
          (tall ? 1.43 : Math.max(1, 1.61 / cam.aspect));
        const right = tall ? 0 : -radius * 0.124 * cam.aspect;
        const focus = V(
          p.x + Math.cos(a) * right,
          tall ? -0.14 : p.kind === "bike" ? 0.708 : 0.92,
          p.z - Math.sin(a) * right,
        );
        cam.position
          .copy(focus)
          .add(
            V(
              radius * Math.sin(a),
              radius * 0.246 + (tall ? 0.92 : 0),
              radius * Math.cos(a),
            ),
          );
        cam.lookAt(focus);
        cam.fov = tall ? 57 : 37;
        cam.near = 0.04;
      }
      for (const actor of [...this.cast.pool, ...this.cast.vendors])
        actor.mesh.visible = false;
    } else {
      placeDriver(this, g, p, alpha, clock, vehicle);
      if (g.view === 1 && !mounting) cockpit(cam, p, vehicle, g);
    }
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld(true);
    if (g.view === 1 && !mounting) this.mirrors.update(this, vehicle, p, clock);
  }
}
