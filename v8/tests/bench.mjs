import { makeWorld } from "../../v6/src/world.mjs";
import { loadMap } from "../../v6/src/source.mjs";

// The script includes the same input, simulation and GPU fence in both runs.
// Browser presentation time, the HTML menus and the HUD are outside the sample.
export async function run(
  canvas,
  map,
  version = 8,
  yieldFrame = async () => {},
  cockpit = false,
) {
  const api =
    version === 7
      ? await Promise.all([
          import("../../v7/src/game.mjs"),
          import("../../v7/src/view.mjs"),
        ])
      : await Promise.all([
          import("../src/game.mjs"),
          import("../src/view.mjs"),
        ]);
  const [{ Evening }, { StreetView }] = api;
  const start = performance.now();
  const g = new Evening(makeWorld(map)),
    view = new StreetView(canvas, g);
  const setup = performance.now() - start;
  const gl = view.renderer.getContext();
  g.current = 1;
  g.view = cockpit ? 1 : 0;
  g.yaw = g.player.a;
  g.guided = true;
  g.previous = { ...g.player };
  const samples = [];
  for (let i = 0; i < 65; i++) {
    await yieldFrame();
    const t = performance.now();
    g.step();
    view.draw(g, 1, 1 / 60, "Low");
    gl.finish();
    samples.push(performance.now() - t);
  }
  const sorted = samples.slice(5).sort((a, b) => a - b);
  return {
    version,
    cockpit,
    setupMs: setup,
    firstFrameMs: samples[0],
    frames: sorted.length,
    width: gl.drawingBufferWidth,
    height: gl.drawingBufferHeight,
    p50Ms: sorted[29],
    p95Ms: sorted[56],
    fps: 60000 / sorted.reduce((a, b) => a + b),
    calls: view.renderer.info.render.calls,
    triangles: view.renderer.info.render.triangles,
    glError: gl.getError(),
  };
}
export async function browser(canvas, version) {
  const map = await loadMap();
  const cockpit =
    new URL(location.href).searchParams.get("camera") === "cockpit";
  return run(
    canvas,
    map,
    version,
    () => new Promise((resolve) => requestAnimationFrame(resolve)),
    cockpit,
  );
}
