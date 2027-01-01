import { Evening as Base } from "../../v6/src/game.mjs";
import { STEP } from "../../v6/src/motion.mjs";
import { angle, damp, distance } from "../../v6/src/world.mjs";
import { players, outfits } from "./wardrobe.mjs";
import { stride } from "./curves.mjs";

export const SAVE = "amdavad.diaries.v7.evening.1";
const stools = [-170.55, -165.55].map((x) => ({ x, z: 27.19, a: Math.PI }));
const inRange = (i, items) => Number.isInteger(i) && i >= 0 && i < items.length;
function gait() {
  return {
    phase: 0,
    prev: 0,
    speed: 0,
    turn: 0,
    land: 0,
    impact: 0,
    parcel: 0,
  };
}
export class Evening extends Base {
  constructor(world) {
    super(world);
    this.character = 0;
    this.outfit = 0;
    this.gait = gait();
    this.seat = null;
    this.seated = 0;
    this.rising = false;
  }
  get stool() {
    if (!this.onFoot || this.walk.y || this.transition) return null;
    return (
      this.seat ||
      stools.find((s) => this.walk.z >= s.z && distance(this.walk, s) < 1.08)
    );
  }
  get nearby() {
    return this.stool ? {} : super.nearby;
  }
  action(key) {
    if (!this.dialog && key === "use" && this.stool) {
      if (this.seat) this.rising = true;
      else {
        this.seat = this.stool;
        this.rising = false;
        this.walk.v = this.walk.vx = this.walk.vz = this.jumpBuffer = 0;
        this.yaw = 0;
      }
      return;
    }
    if (this.seat && key !== "camera") return;
    super.action(key);
  }
  answer(yes) {
    const shop = this.dialog?.i,
      old = this.money;
    super.answer(yes);
    if (shop === 3 && this.money < old) {
      this.transition = {
        kind: "eat",
        duration: 1.85,
        t: 0,
        from: { ...this.walk },
        to: { ...this.walk },
      };
    }
  }
  step(input = {}, dt = STEP) {
    if (this.dialog) return;
    const { walk: p, gait: m } = this;
    const { x, z, a, y } = p,
      walking = this.onFoot && !this.transition;
    if (this.seat) {
      if (input.move || input.turn) this.rising = true;
      this.seated = Math.max(
        0,
        Math.min(1, this.seated + dt * (this.rising ? -1.6 : 1.38)),
      );
      input = {};
      if (this.seated === 0) {
        this.seat = null;
        this.rising = false;
      }
    }
    const damage = this.player.damage;
    super.step(input, dt);
    m.impact = this.player.damage > damage ? 1 : m.impact * Math.exp(-8 * dt);
    m.parcel = Math.min(
      1,
      Math.max(0, m.parcel + (this.delivery === 1 ? 1 : -1) * dt * 3.4),
    );
    m.prev = m.phase;
    const speed = walking ? Math.hypot(p.x - x, p.z - z) / dt : 0;
    m.speed = damp(m.speed, speed, 22, dt);
    m.turn = damp(
      m.turn,
      Math.max(-1, Math.min(1, angle(p.a - a) / (4 * dt))),
      11,
      dt,
    );
    m.land = y && !p.y ? 1 : m.land * Math.exp(-12 * dt);
    if (walking && !p.y) m.phase += (speed * dt) / stride(m.speed);
    if (m.phase >= 1) {
      m.phase--;
      m.prev--;
    }
  }
  save() {
    return JSON.stringify({
      ...JSON.parse(super.save()),
      version: 2,
      character: this.character,
      outfit: this.outfit,
    });
  }
  restore(data) {
    try {
      const saved = JSON.parse(data);
      if (saved.version === 1) {
        saved.character = 0;
        saved.outfit = 0;
      } else if (saved.version !== 2) return false;
      if (!inRange(saved.character, players) || !inRange(saved.outfit, outfits))
        return false;
      saved.version = 1;
      if (!super.restore(JSON.stringify(saved))) return false;
      this.character = saved.character;
      this.outfit = saved.outfit;
      this.gait = gait();
      this.gait.parcel = Number(this.delivery === 1);
      this.seat = null;
      this.seated = 0;
      this.rising = false;
      return true;
    } catch {
      return false;
    }
  }
}
