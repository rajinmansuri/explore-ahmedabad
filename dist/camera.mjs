import { bridgeHeight } from "./sim.mjs";
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
export function attachView(canvas, enabled) {
  const view = { yaw: 0, pitch: 0, zoom: 1, down: false, idle: 0 };
  const pointers = new Map();
  function span() {
    const [a, b] = pointers.values();
    return Math.hypot(a.x - b.x, a.y - b.y);
  }
  view.home = () => {
    view.yaw = view.pitch = view.idle = 0;
    view.zoom = 1;
  };
  view.tick = (dt, moving) => {
    view.idle += dt;
    if (!view.down && moving && view.idle > 1.1) {
      view.yaw *= Math.exp(-4.8 * dt);
      view.pitch *= Math.exp(-4.8 * dt);
    }
  };
  canvas.addEventListener("pointerdown", (e) => {
    if (!enabled() || e.button !== 0 || pointers.size > 1) return;
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    view.down = true;
    view.idle = 0;
  });
  canvas.addEventListener("pointermove", (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    const before = pointers.size > 1 ? span() : 0;
    const dx = e.clientX - p.x,
      dy = e.clientY - p.y;
    p.x = e.clientX;
    p.y = e.clientY;
    if (before)
      view.zoom = clamp((view.zoom * before) / Math.max(1, span()), 0.56, 1.8);
    else {
      const a = view.yaw - dx * 0.007;
      view.yaw = Math.atan2(Math.sin(a), Math.cos(a));
      view.pitch = clamp(view.pitch + dy * 0.004, -0.17, 0.7);
    }
    view.idle = 0;
  });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
    canvas.addEventListener(type, (e) => {
      pointers.delete(e.pointerId);
      view.down = pointers.size > 0;
    });
  canvas.addEventListener(
    "wheel",
    (e) => {
      if (!enabled()) return;
      e.preventDefault();
      view.zoom = clamp(view.zoom * Math.exp(e.deltaY * 0.001), 0.56, 1.8);
    },
    { passive: false },
  );
  canvas.addEventListener("dblclick", view.home);
  return view;
}
// Shorten the camera boom where it crosses a facade, awning or tea stall.
export function traceCamera(map, anchor, desired) {
  const dx = desired.x - anchor.x,
    dz = desired.z - anchor.z,
    dy = desired.y - anchor.y;
  const distance = Math.hypot(dx, dz);
  for (let d = 0.22; d <= distance + 0.17; d += 0.17) {
    const f = Math.min(1, d / distance),
      x = anchor.x + dx * f,
      z = anchor.z + dz * f;
    const stall =
      Math.abs(x + 168) < 2.3 &&
      Math.abs(z - 26) < 1.7 &&
      anchor.y + dy * f < 3.5;
    if (
      stall ||
      map.blocked?.(x, z) ||
      map.blocked?.(x + 0.21, z) ||
      map.blocked?.(x - 0.21, z) ||
      map.blocked?.(x, z - 0.21) ||
      map.blocked?.(x, z + 0.21)
    ) {
      const t = clamp((d - 0.44) / distance, 0.001, 1);
      desired.set(anchor.x + dx * t, anchor.y + dy * t, anchor.z + dz * t);
      return true;
    }
  }
  return false;
}
export function placeCamera(r, state, settings, dt) {
  const { view } = settings,
    walk = state.walk,
    trans = state.transfer;
  const base = walk ? bridgeHeight(r.map, state.x, state.z) : 0;
  const first = settings.first && !trans;
  let yaw = state.a + view.yaw;
  let back = (walk ? 4.65 : 6.6) * view.zoom;
  let pitch = (walk ? 0.257 : 0.303) + view.pitch;
  let focus = walk ? 1.12 : 1.04;
  let ahead =
    2.55 * Math.max(0, Math.cos(view.yaw)) ** 3 * Math.min(1, view.zoom);
  let cx = state.x,
    cz = state.z;
  if (trans) {
    const t = trans.elapsed / trans.duration;
    const blend = Math.min(1, t * 5, (1 - t) * 5);
    const mix = blend * blend * (3 - 2 * blend);
    yaw = state.a + (1 - mix) * view.yaw - mix * trans.side * 1.14;
    pitch = pitch * (1 - mix) + mix * 0.206;
    back = back * (1 - mix) + 5.8 * mix;
    cx += Math.cos(state.a) * trans.side * 0.65 * mix;
    cz += Math.sin(state.a) * trans.side * 0.65 * mix;
    ahead *= 1 - mix;
  }
  const camera = r.camera;
  const anchor = r.look.clone().set(cx, base + focus, cz);
  const desired = anchor.clone(),
    target = anchor.clone();
  if (first) {
    desired.set(
      cx + Math.sin(state.a) * 0.23,
      base + (walk ? 1.615 : 1.485),
      cz - Math.cos(state.a) * 0.23,
    );
    target.set(
      desired.x + Math.sin(yaw) * 13,
      desired.y - 13 * Math.tan((walk ? 0.035 : 0.093) + view.pitch),
      desired.z - Math.cos(yaw) * 13,
    );
  } else {
    desired.x -= Math.sin(yaw) * back * Math.cos(pitch);
    desired.z += Math.cos(yaw) * back * Math.cos(pitch);
    desired.y += Math.sin(pitch) * back;
    target.x += Math.sin(yaw) * ahead;
    target.z -= Math.cos(yaw) * ahead;
    desired.y = Math.max(
      bridgeHeight(r.map, desired.x, desired.z) + 0.55,
      desired.y,
    );
  }
  if (!first && state.garage && view.pitch < -0.21) target.y += 0.94;
  const snap = r.initial || first || r.wasFirst !== first;
  r.initial = false;
  r.wasFirst = first;
  if (snap) {
    r.camPos.copy(desired);
    r.look.copy(target);
  } else {
    const k = 1 - Math.exp(-(view.down ? 22 : 13) * dt);
    r.camPos.lerp(desired, k);
    r.look.lerp(target, k);
  }
  if (!first) {
    traceCamera(r.map, anchor, r.camPos);
    if (r.camPos.distanceTo(anchor) < 0.85 && walk) r.person.visible = false;
  }
  const fov = (camera.aspect < 0.85 ? 72 : 60) + (first ? 5 : 0);
  if (camera.fov !== fov) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
  camera.position.copy(r.camPos);
  camera.lookAt(r.look);
}
