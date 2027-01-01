import assert from "node:assert/strict";
import { attachView, traceCamera } from "./dist/camera.mjs";
import { Vector3 } from "./dist/vendor/three.module.min.js";
const callbacks = {};
const canvas = {
  setPointerCapture() {},
  addEventListener(event, fn) {
    callbacks[event] = fn;
  },
};
let on = true;
const view = attachView(canvas, () => on);
const point = (pointerId, clientX, clientY) => ({
  pointerId,
  clientX,
  clientY,
  button: 0,
});
callbacks.pointerdown(point(0, 50, 100));
callbacks.pointermove(point(0, 98, 118));
assert(view.yaw < 0 && view.pitch > 0 && view.down);
callbacks.pointerdown(point(1, 198, 118));
callbacks.pointermove(point(1, 298, 118));
assert.equal(view.zoom, 0.56);
callbacks.pointercancel(point(1));
callbacks.lostpointercapture(point(0));
assert(!view.down);
view.tick(3, true);
assert(Math.abs(view.yaw) < 0.001);
callbacks.dblclick();
assert.equal(view.zoom, 1);
callbacks.wheel({ deltaY: 1500, preventDefault() {} });
assert.equal(view.zoom, 1.8);
on = false;
callbacks.pointerdown(point(2, 20, 40));
assert(!view.down);
const destination = new Vector3(10, 3, 0);
assert(
  traceCamera({ blocked: (x) => x > 4 }, new Vector3(0, 1, 0), destination),
);
assert(destination.x < 4 && destination.x > 3);
assert(!traceCamera({}, new Vector3(0, 1, 0), destination));
assert(traceCamera({}, new Vector3(-168, 1.6, 20), new Vector3(-168, 2, 30)));
console.log("Camera gestures, reset and obstruction tests passed.");
