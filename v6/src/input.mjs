import { clamp } from "./world.mjs";
export const defaults = {
  up: "KeyW",
  left: "KeyA",
  down: "KeyS",
  right: "KeyD",
  sprint: "ShiftLeft",
  jump: "Space",
  ride: "KeyF",
  use: "KeyE",
  camera: "KeyC",
  horn: "KeyH",
  lights: "KeyL",
  recover: "KeyR",
  map: "KeyM",
  phone: "KeyP",
  inventory: "KeyI",
  guide: "KeyG",
  pause: "Escape",
};
const aliases = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
  ShiftRight: "sprint",
};
const labels = (code) =>
  code
    .replace(/^Key/, "")
    .replace("ShiftLeft", "Shift")
    .replace("Escape", "Esc");
export class Input {
  constructor(root, settings, dispatch, look, zoom) {
    this.settings = settings;
    this.dispatch = dispatch;
    this.look = look;
    this.held = new Set();
    this.padHeld = new Set();
    this.pointers = new Map();
    this.reset();
    this.touch =
      matchMedia("(pointer:coarse)").matches || navigator.maxTouchPoints > 0;
    root.body.classList.toggle("touch", this.touch);
    const canvas = root.querySelector("#world");
    const start = (e) => {
      const button = e.target.closest("[data-control]")?.dataset.control;
      if (!button && e.target !== canvas) return;
      e.preventDefault();
      if (e.pointerType === "touch" && !this.touch) {
        this.touch = true;
        root.body.classList.add("touch");
      }
      e.target.setPointerCapture?.(e.pointerId);
      const { left, top, width, height } = e.target.getBoundingClientRect();
      this.pointers.set(e.pointerId, {
        type: button || "orbit",
        x: e.clientX,
        y: e.clientY,
        cx: left + width / 2,
        cy: top + height / 2,
        r: width * 0.36,
      });
      if (button === "stick") drag(e);
      else if (button) {
        this.held.add(button);
        this.dispatch(button);
        if (this.settings.haptics && e.pointerType === "touch")
          navigator.vibrate?.(10);
      }
    };
    const drag = (e) => {
      const p = this.pointers.get(e.pointerId);
      if (!p) return;
      if (p.type === "stick") {
        const u = e.clientX - p.cx,
          v = e.clientY - p.cy,
          k = Math.max(p.r, Math.hypot(u, v), 1);
        this.stick = { x: u / k, y: -v / k };
        const knob = root.querySelector("#knob");
        knob.style.transform =
          "translate(" + (u / k) * p.r + "px," + (v / k) * p.r + "px)";
      } else if (p.type === "orbit") {
        const gain = this.settings.sensitivity * 0.0051;
        this.look((e.clientX - p.x) * gain, (e.clientY - p.y) * gain);
        p.x = e.clientX;
        p.y = e.clientY;
      }
    };
    const release = (e) => {
      const p = this.pointers.get(e.pointerId);
      if (!p) return;
      this.pointers.delete(e.pointerId);
      this.held.delete(p.type);
      if (p.type === "stick") {
        this.stick = { x: 0, y: 0 };
        root.querySelector("#knob").style.transform = "";
      }
    };
    root.addEventListener("pointerdown", start);
    root.addEventListener("pointermove", drag);
    for (const k of ["pointerup", "pointercancel", "lostpointercapture"])
      root.addEventListener(k, release);
    canvas.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        zoom(Math.exp(e.deltaY * 0.001));
      },
      { passive: false },
    );
    window.addEventListener("keydown", (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (this.capture) {
        e.preventDefault();
        if (
          e.code !== "Escape" &&
          /^(Key[A-Z]|Digit[0-9]|Space|ShiftLeft|ControlLeft)$/.test(e.code)
        ) {
          const old = this.resolve(e.code),
            key = this.capture;
          if (old) this.settings.bindings[old] = this.settings.bindings[key];
          this.settings.bindings[key] = e.code;
        }
        this.capture = null;
        dispatch("bindings");
        return;
      }
      const k = this.resolve(e.code);
      if (e.target.matches?.("input,select") && k !== "pause") return;
      if (!k) return;
      e.preventDefault();
      if (e.repeat) return;
      this.held.add(k);
      dispatch(k);
    });
    window.addEventListener("keyup", (e) =>
      this.held.delete(this.resolve(e.code)),
    );
    window.addEventListener("blur", () => this.reset());
    window.addEventListener("deviceorientation", (e) => {
      this.tilt =
        clamp(
          (Math.abs(screen.orientation?.angle) === 90 ? e.beta : e.gamma) / 28,
          -1,
          1,
        ) || 0;
    });
  }
  resolve(code) {
    return (
      Object.keys(this.settings.bindings).find(
        (k) => this.settings.bindings[k] === code,
      ) || aliases[code]
    );
  }
  get names() {
    return Object.fromEntries(
      Object.entries(this.settings.bindings).map(([k, v]) => [k, labels(v)]),
    );
  }
  reset() {
    this.held.clear();
    this.pointers.clear();
    this.stick = { x: 0, y: 0 };
    this.tilt = 0;
  }
  poll(dt, driving) {
    const a = this.held;
    let gamepad;
    try {
      gamepad = navigator.getGamepads?.()?.[0];
    } catch {
      /* The host may disable the Gamepad API. */
    }
    const dead = (n) =>
      Math.abs(n) > 0.15 ? (Math.sign(n) * (Math.abs(n) - 0.15)) / 0.85 : 0;
    const button = (i) => gamepad?.buttons[i]?.value || 0;
    const axis = (i) => dead(gamepad?.axes[i] || 0);
    const actions = [
      "jump",
      "ride",
      "use",
      "camera",
      "horn",
      "lights",
      null,
      null,
      "map",
      "pause",
      "sprint",
      "guide",
    ];
    for (const [i, key] of actions.entries())
      if (key) {
        if (button(i) > 0.45) {
          if (!this.padHeld.has(key)) {
            this.padHeld.add(key);
            this.dispatch(key);
          }
        } else this.padHeld.delete(key);
      }
    if (axis(2) || axis(3))
      this.look(
        axis(2) * dt * 2.4 * this.settings.sensitivity,
        axis(3) * dt * 1.9 * this.settings.sensitivity,
      );
    let move =
      Number(a.has("up")) - Number(a.has("down")) + button(7) - button(6);
    if (!driving) move += this.stick.y - axis(1);
    const keyboard = Number(a.has("right")) - Number(a.has("left"));
    const analog =
      this.stick.x + axis(0) + (this.settings.gyro && driving ? this.tilt : 0);
    const turn = keyboard + analog * (driving ? this.settings.steering : 1);
    return {
      move: clamp(move, -1, 1),
      turn: clamp(turn, -1, 1),
      sprint:
        a.has("sprint") ||
        this.padHeld.has("sprint") ||
        (!driving && Math.hypot(this.stick.x, this.stick.y) > 0.92),
      handbrake: driving && (a.has("jump") || this.padHeld.has("jump")),
    };
  }
}
