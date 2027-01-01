import { Evening as Walking } from "../../v7/src/game.mjs";
import { STEP, assist, clearStep } from "../../v6/src/motion.mjs";
import {
  angle,
  damp,
  distance,
  square,
  citizens,
} from "../../v6/src/world.mjs";
import { specs, setup, resetDynamics } from "./chassis.mjs";
import { drive } from "./drive.mjs";
export const SAVE = "amdavad.diaries.v8.evening.1";
export class Evening extends Walking {
  constructor(world) {
    super(world);
    this.rides.forEach((p) => setup(p));
  }
  get service() {
    if (this.onFoot) return null;
    const p = this.player,
      m = specs[p.kind];
    const cost = Math.ceil((m.tank - p.fuel) * 5 + p.damage * 0.4);
    const reserve = cost > this.money && p.fuel < 0.3;
    return { cost: reserve ? 0 : cost, reserve };
  }
  action(key) {
    if (this.dialog || this.transition) return;
    const p = this.player;
    if (!this.onFoot) {
      if (["leftLamp", "rightLamp", "hazards"].includes(key)) {
        const value = { leftLamp: -1, rightLamp: 1, hazards: 2 }[key];
        p.signal = p.signal === value ? 0 : value;
        p.blink = 0;
        return;
      }
      if (key === "service") {
        if (Math.abs(p.v) > 0.25)
          return this.say("Stop to call roadside service");
        const { cost, reserve } = this.service;
        if (reserve) {
          p.fuel += 1;
          this.dirty = true;
          return this.say("Roadside assistance • 1 L reserve");
        }
        if (cost > this.money)
          return this.say("Need ₹" + cost + " for full service");
        this.money -= cost;
        p.fuel = specs[p.kind].tank;
        p.damage = 0;
        this.dirty = true;
        this.say("Serviced and refuelled    −₹" + cost);
        return;
      }
    }
    super.action(key);
  }
  transfer() {
    const out = !this.onFoot;
    super.transfer();
    const t = this.transition;
    if (!t) return;
    const p = this.rides[t.index];
    if (p.kind === "car") {
      // The right-hand front door opens along the positive local x axis.
      const x = p.x + Math.cos(p.a) * 1.69 + Math.sin(p.a) * 0.14;
      const z = p.z + Math.sin(p.a) * 1.69 - Math.cos(p.a) * 0.14;
      if (!out && distance(this.walk, { x, z }) > 1.44) {
        this.transition = null;
        return this.say("Move to the right front door");
      }
      const blocked = [0.73, 0.87, 1].some((scale) => {
        const dx = p.x + (x - p.x) * scale,
          dz = p.z + (z - p.z) * scale;
        return (
          !clearStep(this, dx, dz) ||
          this.world.peds.some((q) => distance(q, { x: dx, z: dz }) < 0.5)
        );
      });
      if (blocked) {
        this.transition = null;
        this.say("Driver’s door blocked • leave space on the right");
        return;
      }
      if (out) t.to = { x, z, a: p.a };
      t.duration = out ? 1.38 : 1.62;
    }
    if (out) resetDynamics(p);
  }
  recover() {
    super.recover();
    if (!this.onFoot && this.toast === "Back on the road")
      resetDynamics(this.player);
  }
  step(input = {}, dt = STEP) {
    if (this.dialog) return;
    if (this.onFoot || this.transition) {
      super.step(input, dt);
      return;
    }
    const p = this.player;
    this.ticks++;
    this.time += dt;
    this.previous = { ...p };
    input = { turn: 0, move: 0, ...input };
    if (Math.abs(input.turn) > 0.1 || input.move < 0 || input.handbrake)
      this.guided = false;
    if (!p.fuel) {
      if (!this.outOfFuel)
        this.say("Out of fuel • Pause for roadside service", 6);
      this.guided = false;
    }
    this.outOfFuel = !p.fuel;
    const before = p.damage;
    drive(this, this.guided ? assist(this) : input, dt);
    this.gait.impact =
      p.damage > before ? 1 : this.gait.impact * Math.exp(-8 * dt);
    if (
      this.guided &&
      distance(p, this.path.points.at(-1)) < 2 &&
      Math.abs(p.v) < 0.3
    ) {
      this.guided = false;
      this.say("Arrived • Parked");
    }
    if (!(this.freeUntil > this.time)) {
      const reverse = p.v < -0.6 && this.view !== 1;
      this.yaw +=
        angle(p.a + (reverse ? Math.PI : 0) - this.yaw) *
        (1 - Math.exp(-dt * (reverse ? 4 : this.view === 1 ? 24 : 7)));
      this.pitch = damp(this.pitch, 0, 3, dt);
    }
    if (!this.arrived && distance(p, square) < 16) {
      this.arrived = this.night = this.dirty = true;
      this.say("Manek Chowk • Night market", 5);
    }
    if (this.ticks % 2 === 0) citizens(this, dt * 2);
  }
  sample(alpha) {
    const p = super.sample(alpha);
    if (!this.onFoot && this.previous.kind === p.kind) {
      for (const key of ["pitch", "roll", "steer", "spin", "heave"])
        p[key] = this.previous[key] + (p[key] - this.previous[key]) * alpha;
    }
    return p;
  }
  save() {
    const data = JSON.parse(super.save());
    data.version = 3;
    data.rides.forEach((r, i) => {
      const { metres, fuel, paint } = this.rides[i];
      Object.assign(r, { metres, fuel, paint });
    });
    return JSON.stringify(data);
  }
  restore(raw) {
    try {
      const data = JSON.parse(raw),
        upgrade = data.version === 3;
      if (upgrade) {
        if (!Array.isArray(data.rides) || data.rides.length !== 3) return false;
        for (const [i, r] of data.rides.entries()) {
          const m = specs[this.rides[i].kind];
          if (
            !Number.isInteger(r.paint) ||
            !m.colors[r.paint] ||
            !Number.isFinite(r.metres) ||
            r.metres < 0 ||
            r.metres > 1e9 ||
            !Number.isFinite(r.fuel) ||
            r.fuel < 0 ||
            r.fuel > m.tank
          )
            return false;
        }
        data.version = 2;
      }
      if (!super.restore(JSON.stringify(data))) return false;
      this.rides.forEach((p, i) =>
        setup(p, upgrade ? data.rides[i] : undefined),
      );
      this.outOfFuel = false;
      return true;
    } catch {
      return false;
    }
  }
}
