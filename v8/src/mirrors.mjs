import * as T from "../../dist/vendor/three.module.min.js";
import { V } from "../../v7/src/rig.mjs";

// One wide, horizontally flipped rear feed. Mirror faces sample separate
// regions of the panorama. Render only in a cockpit and cap the refresh rate.
export class RearView {
  constructor() {
    this.camera = new T.PerspectiveCamera(53, 3, 0.12, 270);
    this.target = new T.WebGLRenderTarget(504, 168, { depthBuffer: true });
    this.target.texture.colorSpace = T.SRGBColorSpace;
    this.last = -1;
  }
  bind(vehicle) {
    vehicle.body.traverse((o) => {
      if (o.material !== vehicle.p.mirror) return;
      const { x } = o.position;
      const side = Math.abs(x) < 0.01 ? 0 : Math.sign(x);
      const uv = o.geometry.attributes.uv;
      for (let i = 0; i < uv.count; i++)
        uv.setXY(
          i,
          0.5 + side * 0.294 + (0.5 - uv.getX(i)) * (side ? 0.406 : 0.59),
          uv.getY(i),
        );
      o.userData.reflection = new T.MeshBasicMaterial({
        map: this.target.texture,
      });
    });
  }
  update(view, vehicle, p, t) {
    if (this.active === vehicle && t >= this.last && t - this.last < 0.095)
      return;
    this.last = t;
    this.active = vehicle;
    const cam = this.camera,
      root = vehicle.root;
    cam.position.copy(
      root.localToWorld(V(0, p.kind === "car" ? 1.26 : 1.38, 0.41)),
    );
    cam.rotation.set(-0.105, Math.PI - p.a, 0, "YXZ");
    cam.updateMatrixWorld(true);
    const { renderer, scene } = view,
      hero = view.cast.hero.mesh;
    const prior = scene.onBeforeRender,
      target = renderer.getRenderTarget(),
      shadows = renderer.shadowMap.autoUpdate,
      visible = hero.visible;
    try {
      root.visible = hero.visible = false;
      scene.onBeforeRender = () => {};
      renderer.shadowMap.autoUpdate = false;
      renderer.setRenderTarget(this.target);
      renderer.render(scene, cam);
    } finally {
      scene.onBeforeRender = prior;
      renderer.setRenderTarget(target);
      renderer.shadowMap.autoUpdate = shadows;
      root.visible = true;
      hero.visible = visible;
    }
  }
}
export function reflect(vehicle, live) {
  if (vehicle.live === live) return;
  vehicle.live = live;
  vehicle.body.traverse((o) => {
    if (o.userData.reflection)
      o.material = live ? o.userData.reflection : vehicle.p.mirror;
  });
}
