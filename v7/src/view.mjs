import { StreetView as District } from "../../v6/src/view.mjs";
import { merchants } from "../../v6/src/world.mjs";
import { Evening } from "./game.mjs";
import { Cast, playerPose } from "./cast.mjs";
import { smooth } from "./curves.mjs";
import { boomLimit } from "../../v6/src/camera.mjs";
import { V } from "./rig.mjs";

export class StreetView extends District {
  constructor(canvas, g) {
    super(canvas, { world: { ...g.world, peds: [] } });
    this.cast = new Cast(this);
    // Remove legacy foreground actors from both colour and shadow passes.
    for (const old of [
      this.person,
      this.driver,
      this.scooter.userData.rider,
      this.vendor,
      this.regular,
      ...this.traders,
      this.parcel,
      ...this.bystanders.map((b) => b.model),
    ])
      old.removeFromParent();
    this.bystanders = [];
    this.traders = [];
    this.previewSession = new Evening(g.world);
  }
  draw(g, alpha, dt, quality, options = {}) {
    const { mode = "", preview = null, clock = g.time } = options;
    this.overlay = { mode, preview, clock, alpha };
    if (preview) {
      g = this.previewSession;
      g.character = preview.character;
      g.outfit = preview.outfit;
    }
    super.draw(g, alpha, dt, quality);
  }
  compose() {
    super.compose();
    const { g, p } = this.frameData;
    const { mode, preview, clock, alpha } = this.overlay;
    const cam = this.camera,
      aspect = cam.aspect;
    // A soft key for the fitting view and bounced light under the awnings.
    // Reuse the inactive vehicle spotlight while on foot.
    if (preview || g.dialog) {
      const focus = preview ? p : merchants[g.dialog.i];
      this.lamp.visible = true;
      this.lamp.position.set(focus.x - 0.84, 2.38, focus.z + 1.09);
      this.lamp.target.position.set(
        focus.x,
        1.38,
        focus.z - (preview ? 0 : 0.46),
      );
      this.lamp.intensity = preview ? 3.1 : 3.8;
      this.lamp.updateMatrixWorld(true);
      this.lamp.target.updateMatrixWorld(true);
    }
    if (preview) {
      const portrait = aspect < 0.9;
      const target = preview.close ? 1.534 : 1;
      const back = preview.close ? 1.23 : 3.14;
      const x =
        p.x - (portrait ? 0 : (Math.min(0.85, aspect * 0.39) * back) / 2.86);
      const y = target - (portrait ? back * 0.224 : 0);
      cam.position.set(x, preview.close ? 1.63 : 1.46, p.z + back);
      cam.lookAt(x, y, p.z);
      cam.fov = portrait ? 64 : 39;
    } else if (g.dialog) {
      const merchant = merchants[g.dialog.i];
      cam.position.set(merchant.x + 0.18, 1.667, merchant.z + 0.83);
      cam.lookAt(merchant.x, 1.42, merchant.z - 0.51);
      cam.fov = aspect < 1 ? 57 : 39;
    } else if (mode === "phone" && g.onFoot && !g.transition && g.view !== 1) {
      const { x, y, z, a } = playerPose(g, p, alpha);
      const s = Math.sin(a),
        c = Math.cos(a);
      const anchor = V(x, y + 1.52, z);
      const end = V(x + 0.69 * c - 0.46 * s, y + 1.77, z + 0.69 * s + 0.46 * c);
      const clearance = boomLimit(g, anchor, end);
      if (clearance > 0.62) {
        cam.position.copy(anchor).lerp(end, clearance / anchor.distanceTo(end));
        cam.lookAt(x - 0.12 * c + 0.35 * s, y + 1.322, z - 0.12 * s - 0.35 * c);
        cam.fov = aspect < 1 ? 61 : 43;
      }
    } else if (["sip", "eat"].includes(g.transition?.kind)) {
      const t = g.transition.t / g.transition.duration;
      const cut = smooth(Math.min(t, 1 - t) * 7);
      const x = p.x + Math.cos(p.a) * 1.19 + Math.sin(p.a) * 0.81;
      const z = p.z + Math.sin(p.a) * 1.19 - Math.cos(p.a) * 0.81;
      cam.position.lerp({ x, y: 1.632, z }, cut);
      const target = this.rig.target
        .clone()
        .lerp({ x: p.x, y: 1.476, z: p.z }, cut);
      cam.lookAt(target);
      cam.fov += (41 - cam.fov) * cut;
    }
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld(true);
    this.cast.update(g, p, alpha, clock, mode, preview);
  }
}
