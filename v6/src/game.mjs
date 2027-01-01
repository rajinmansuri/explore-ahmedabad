import {
  angle,
  bearing,
  damp,
  distance,
  citizens,
  fort,
  merchants,
  startAuto,
  startBike,
  gate,
  square,
  roadClear,
  footClear,
} from "./world.mjs";
import {
  ride,
  walk,
  drive,
  clearStep,
  assist,
  models,
  STEP,
} from "./motion.mjs";
import { closestOnRoad } from "../../dist/sim.mjs";

export const SAVE = "amdavad.diaries.v6.evening.1";
const pos = ({ x, z, a }) => ({ x, z, a });
const foot = (p) => ({ ...pos(p), v: 0, vx: 0, vz: 0, y: 0, vy: 0 });
const goal = (point, title) => ({ ...point, title });
export class Evening {
  constructor(world) {
    this.world = world;
    this.time = 0;
    this.ticks = 0;
    this.rides = [
      ride("auto", startAuto),
      ride("bike", startBike),
      ride("car", { x: -268.9, z: 114, a: 0.08 }),
    ];
    this.walk = foot({ x: -168, z: 31.9, a: 0 });
    this.current = -1;
    this.stamina = 100;
    this.windDown = false;
    this.money = 80;
    this.visits = [0, 0, 0, 0];
    this.tea = 0;
    this.delivery = 0;
    this.arrived = false;
    this.night = false;
    this.weather = "clear";
    this.yaw = 0;
    this.pitch = 0;
    this.view = 0;
    this.jumpBuffer = 0;
    this.guided = false;
    this.toast = "";
    this.until = 0;
    this.dirty = false;
    this.transition = null;
    this.dialog = null;
    this.previous = pos(this.player);
  }
  get onFoot() {
    return this.current === -1;
  }
  get player() {
    return this.onFoot ? this.walk : this.rides[this.current];
  }
  get path() {
    return this.world.paths[
      this.player.x > 880 && this.player.z < -740 ? 1 : 0
    ];
  }
  get nearby() {
    if (!this.onFoot || this.walk.y) return {};
    let vehicle = this.rides.findIndex((r) => distance(r, this.walk) < 2.55);
    let vendor = merchants.findIndex(
      (m) => distance(m, this.walk) < 3.05 && this.walk.z > m.z + 0.94,
    );
    return { vehicle, vendor };
  }
  get location() {
    const p = this.player;
    if (distance(p, square) < 70) return "Manek Chowk";
    if (distance(p, gate) < 58) return "Teen Darwaja";
    if (p.x > 960 && p.z < -745)
      return p.x > this.world.edge ? "Market approach" : "Gandhi Road";
    if (distance(p, fort) < 125) return "Bhadra Fort";
    if (p.x > 692 && p.z < -840) return "Bhadra Bazaar";
    if (p.x > -255 && p.x < 200 && p.z < -635 && p.z > -714)
      return "Ellis Bridge";
    if (p.x < -305 && p.z < -560) return "Ashram Road";
    if (p.x > 265 && p.z < -560) return "Lal Darwaja";
    return "Sabarmati Riverfront";
  }
  get target() {
    const p = this.player;
    if (this.delivery === 1)
      return goal(merchants[2], "Take the kite paper to Iqbal");
    if (
      this.delivery === 2 ||
      distance(p, gate) < 130 ||
      distance(p, square) < 200
    ) {
      if (this.arrived)
        return distance(p, square) < 70 && !this.visits[3]
          ? goal(merchants[3], "Meet Nisha at the food stalls")
          : null;
      if (this.onFoot && p.x < 954 && distance(p, this.rides[0]) < 100)
        return goal(this.rides[0], "Find the auto beyond the arches");
      return goal(square, "Explore Manek Chowk");
    }
    if (distance(p, fort) < 30 || (this.onFoot && p.x > 600 && p.z < -795))
      return this.onFoot
        ? goal(merchants[1], "Find Reva’s kite stall")
        : goal(fort, "Park by the fort and get out");
    if (!this.onFoot)
      return goal(
        fort,
        p.x < 180 ? "Cross Ellis Bridge to Bhadra" : "Park at Bhadra Fort",
      );
    if (!this.tea && distance(p, merchants[0]) < 14)
      return goal(merchants[0], "Walk up to Jitu for chai");
    return goal(this.rides[1], "Find the motorcycle on Riverfront Road");
  }
  get route() {
    const target = this.target;
    if (!target) return [];
    if (!this.onFoot) {
      const path = this.path,
        { s, d } = path.nearest(this.player);
      if (d < 10 && distance(path.at(path.length), target) < 5)
        return [this.player, ...path.points.filter((_, i) => path.s[i] > s)];
    }
    return [this.player, target];
  }
  say(text, seconds = 3.2) {
    this.toast = text;
    this.until = this.time + seconds;
  }
  look(dx, dy) {
    this.yaw = angle(this.yaw + dx);
    this.pitch = Math.max(-0.44, Math.min(0.84, this.pitch + dy));
    this.freeUntil = this.time + 1.45;
  }
  action(key) {
    if (this.dialog || this.transition) return;
    const p = this.player;
    if (key === "camera") {
      this.view = (this.view + 1) % 3;
      this.pitch = 0;
      this.yaw = p.a;
      this.say(["Follow", "First person", "Wide view"][this.view], 1.4);
    }
    if (key === "guide" && !this.onFoot) {
      this.guided = !this.guided;
      this.say(
        this.guided
          ? "Route assist • steer or brake to take over"
          : "Manual drive",
      );
    }
    if (key === "jump" && this.onFoot) this.jumpBuffer = 0.17;
    if (key === "lights" && !this.onFoot) {
      p.lights = !p.lights;
      this.say(p.lights ? "Headlamp on" : "Headlamp off");
    }
    if (key === "recover") this.recover();
    if (key === "use" && this.onFoot) {
      const { vendor } = this.nearby;
      if (vendor >= 0) {
        this.walk.a = bearing(p, merchants[vendor]);
        this.dialog = this.conversation(vendor);
      } else this.say("Stand at the front of a marked counter");
    }
    if (key === "ride") this.transfer();
  }
  conversation(i) {
    const again = this.visits[i] > 0;
    const done = this.delivery === 2;
    const [line, translation, choice] = [
      [
        again ? "Pachha aavya! Biji ek?" : "Kem chho? Aadu vadhare nakhu?",
        again
          ? "Back again! Another cup?"
          : "How are you? Extra ginger? Reva’s setting up near Bhadra Fort.",
        "Drink masala chai   −₹15",
      ],
      [
        done
          ? "Kaam thai gayu!"
          : this.delivery
            ? "Iqbal raah jue chhe."
            : "Aa kagad Teen Darwaje aapsho?",
        done
          ? "Iqbal called. He’s already folding the first kite."
          : this.delivery
            ? "Iqbal is waiting by the three arches."
            : "Can you carry this kite paper to Iqbal? He’ll pay ₹145 at the gate.",
        this.delivery ? null : "Take the delivery",
      ],
      [
        done
          ? "Patang taiyar chhe!"
          : this.delivery
            ? "Reva e moklya?"
            : "Reva ne malya?",
        done
          ? "The first kite is ready. Try the bhaji pav at Manek Chowk."
          : this.delivery
            ? "From Reva? I’ve saved you the auto just beyond the gate."
            : "Reva needs a hand with a delivery at Bhadra.",
        this.delivery === 1 ? "Hand over paper   +₹145" : null,
      ],
      [
        again ? "Fari malishu!" : "Garam bhaji pav lesho?",
        again
          ? "Good to see you again. Hungry?"
          : "Hot bhaji pav? The jewellers pack up and we take over the square.",
        "Buy supper   −₹35",
      ],
    ][i];
    return { i, line, translation, choice };
  }
  answer(accept) {
    if (!this.dialog) return;
    const { i, choice } = this.dialog;
    this.dialog = null;
    this.visits[i]++;
    this.dirty = true;
    if (!accept || !choice) return;
    if (i === 0 || i === 3) {
      const cost = i === 0 ? 15 : 35;
      if (this.money < cost) return this.say("You need ₹" + cost);
      this.money -= cost;
      this.stamina = 100;
      if (i === 0) {
        this.tea++;
        this.transition = { kind: "sip", t: 0, duration: 2.05 };
        this.say("Masala chai    −₹15");
      } else this.say("Bhaji pav    −₹35");
    } else if (i === 1 && this.delivery === 0) {
      this.delivery = 1;
      this.say("Follow the market east to the three arches");
    } else if (i === 2 && this.delivery === 1) {
      this.delivery = 2;
      this.money += 145;
      this.night = true;
      this.rides[0].lights = true;
      this.say("Delivery complete     +₹145   •   The night market is open", 5);
    }
  }
  transfer() {
    if (this.onFoot) {
      const { vehicle } = this.nearby;
      if (!(vehicle >= 0)) return this.say("Move closer to a parked vehicle");
      this.transition = {
        kind: "mount",
        index: vehicle,
        from: pos(this.walk),
        to: pos(this.rides[vehicle]),
        duration: 0.82,
        t: 0,
      };
    } else {
      if (Math.abs(this.player.v) > 0.45)
        return this.say("Stop before getting out");
      const r = this.player;
      for (const side of [-1, 1, -1.45, 1.45]) {
        const d = side * (models[r.kind].r + 0.72),
          x = r.x + d * Math.cos(r.a),
          z = r.z + d * Math.sin(r.a);
        if (!clearStep(this, x, z)) continue;
        Object.assign(r, {
          v: 0,
          throttle: 0,
          slip: 0,
          roll: 0,
          steer: 0,
          pitch: 0,
        });
        this.transition = {
          kind: "exit",
          index: this.current,
          from: pos(r),
          to: { x, z, a: r.a },
          duration: 0.72,
          t: 0,
        };
        this.guided = false;
        return;
      }
      this.say("No room here • try a wider spot");
    }
  }
  recover() {
    const p = this.player;
    if (this.onFoot) {
      this.yaw = p.a;
      this.pitch = 0;
      return;
    }
    const { map } = this.world;
    const road = closestOnRoad(map, p.x, p.z);
    const facing =
      road.a +
      (road.road.oneway === "-1" ||
      (road.road.oneway !== "yes" &&
        Math.abs(angle(road.a - p.a)) > Math.PI / 2)
        ? Math.PI
        : 0);
    for (const d of [0, -3, 3, -7, 7, -10, 10]) {
      const x = road.x + Math.sin(facing) * d,
        z = road.z - Math.cos(facing) * d;
      if (
        !roadClear(this.world, x, z, models[p.kind].r) ||
        [...this.world.traffic, ...this.rides].some(
          (o) => o !== p && distance(o, { x, z }) < 3,
        )
      )
        continue;
      Object.assign(p, {
        x,
        z,
        a: facing,
        v: 0,
        slip: 0,
        steer: 0,
        pitch: 0,
        roll: 0,
        throttle: 0,
      });
      this.yaw = facing;
      this.previous = pos(p);
      this.guided = false;
      this.say("Back on the road");
      return;
    }
    this.say("Road occupied • wait for a gap");
  }
  step(input = {}, dt = STEP) {
    if (this.dialog) return;
    this.ticks++;
    this.time += dt;
    this.previous = { ...pos(this.player), y: this.walk.y };
    if (this.transition) {
      const t = this.transition;
      t.t += dt;
      if (t.t >= t.duration) {
        if (t.kind === "mount") {
          this.current = t.index;
          this.yaw = this.player.a;
          this.say(models[this.player.kind].name + " started");
        }
        if (t.kind === "exit") {
          this.walk = foot(t.to);
          this.current = -1;
          this.until = 0;
          this.yaw = t.to.a;
          this.pitch = 0;
        }
        this.previous = pos(this.player);
        this.transition = null;
        this.dirty = true;
      }
    } else {
      input = { move: 0, turn: 0, ...input };
      if (this.onFoot) walk(this, input, dt);
      else {
        if (Math.abs(input.turn) > 0.1 || input.move < 0 || input.handbrake)
          this.guided = false;
        if (this.guided) input = assist(this);
        drive(this, input, dt);
        if (
          this.guided &&
          distance(this.player, this.path.points.at(-1)) < 2 &&
          Math.abs(this.player.v) < 0.3
        ) {
          this.guided = false;
          this.say("Arrived • Parked");
        }
        if (!(this.freeUntil > this.time)) {
          const reverse = this.player.v < -0.6 && this.view !== 1;
          this.yaw +=
            angle(this.player.a + (reverse ? Math.PI : 0) - this.yaw) *
            (1 - Math.exp(-dt * (reverse ? 4 : 7)));
          this.pitch = damp(this.pitch, 0, 3, dt);
        }
      }
    }
    if (!this.arrived && distance(this.player, square) < 16) {
      this.arrived = true;
      this.night = true;
      this.dirty = true;
      this.say("Manek Chowk • Night market", 5);
    }
    if (this.ticks % 2 === 0) citizens(this, dt * 2);
  }
  sample(alpha) {
    const p = this.player,
      b = this.previous;
    return {
      ...p,
      x: b.x + (p.x - b.x) * alpha,
      z: b.z + (p.z - b.z) * alpha,
      a: b.a + angle(p.a - b.a) * alpha,
      y: (b.y || 0) + ((p.y || 0) - (b.y || 0)) * alpha,
    };
  }
  save() {
    const {
      money,
      current,
      stamina,
      time,
      visits,
      tea,
      delivery,
      night,
      arrived,
      weather,
      yaw,
      view,
    } = this;
    return JSON.stringify({
      version: 1,
      money,
      current,
      stamina,
      time,
      visits,
      tea,
      delivery,
      night,
      arrived,
      weather,
      yaw,
      view,
      walk: pos(this.walk),
      rides: this.rides.map((r) => ({
        ...pos(r),
        lights: r.lights,
        damage: r.damage,
      })),
    });
  }
  restore(data) {
    try {
      const s = JSON.parse(data);
      const uint = (x, max = 1e7) => Number.isInteger(x) && x >= 0 && x <= max;
      if (
        s.version !== 1 ||
        !Number.isInteger(s.current) ||
        !uint(s.current + 1, 3) ||
        !uint(s.money) ||
        !uint(s.tea) ||
        !uint(s.delivery, 2) ||
        !uint(s.view, 2) ||
        !Number.isFinite(s.time) ||
        s.time < 0 ||
        !Number.isFinite(s.yaw) ||
        !Number.isFinite(s.stamina) ||
        s.stamina < 0 ||
        s.stamina > 100 ||
        !["clear", "rain"].includes(s.weather) ||
        typeof s.arrived !== "boolean" ||
        typeof s.night !== "boolean" ||
        !Array.isArray(s.visits) ||
        s.visits.length !== 4 ||
        !s.visits.every((n) => uint(n)) ||
        !Array.isArray(s.rides) ||
        s.rides.length !== 3
      )
        return false;
      const valid = (p) => [p.x, p.z, p.a].every(Number.isFinite);
      if (
        !valid(s.walk) ||
        !footClear(this.world, s.walk.x, s.walk.z) ||
        s.rides.some(
          (p) =>
            !valid(p) ||
            !uint(p.damage, 100) ||
            typeof p.lights !== "boolean" ||
            !roadClear(this.world, p.x, p.z),
        )
      )
        return false;
      const fresh = new Evening(this.world);
      for (const key of [
        "money",
        "current",
        "stamina",
        "time",
        "visits",
        "tea",
        "delivery",
        "night",
        "arrived",
        "weather",
        "yaw",
        "view",
      ])
        fresh[key] = s[key];
      fresh.walk = foot(s.walk);
      fresh.rides.forEach((r, i) =>
        Object.assign(r, pos(s.rides[i]), {
          lights: s.rides[i].lights,
          damage: s.rides[i].damage,
        }),
      );
      fresh.previous = pos(fresh.player);
      Object.assign(this, fresh);
      return true;
    } catch {
      return false;
    }
  }
}
