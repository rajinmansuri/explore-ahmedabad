// Offline DOM test. No actual browser, WebGL or hardware sensors required.
const { JSDOM, VirtualConsole } = require("jsdom");
const assert = require("node:assert/strict");
const fs = require("node:fs"),
  path = require("node:path");
const { createCanvas } = require("@napi-rs/canvas");
const html = fs
  .readFileSync(path.join(__dirname, "../../Amdavad-Diaries-V8.html"), "utf8")
  .replace(/data:application\/xml;base64,[^"]+"/, 'data:application/xml,"')
  .replace(/<style>[\s\S]*?<\/style>/, ""); // Skip embedded font and map download in jsdom
assert.ok(!html.includes('src="./src/'));
const errors = [],
  vc = new VirtualConsole();
vc.on("jsdomError", (err) => errors.push(err.message));
vc.on("error", (err) => errors.push(String(err)));
async function exercise(mobile, fixture, legacy = false) {
  const slot = "amdavad.diaries.v8.evening.1";
  const prior = "amdavad.diaries.v7.evening.1";
  let now = 0,
    raf;
  const dom = new JSDOM(html, {
    runScripts: "dangerously",
    virtualConsole: vc,
    url: "https://example.invalid/",
    beforeParse(w) {
      if (fixture)
        w.localStorage.setItem(legacy ? prior : slot, JSON.stringify(fixture));
      w.structuredClone = structuredClone;
      w.requestAnimationFrame = (f) => {
        raf = f;
      };
      w.matchMedia = () => ({ matches: mobile });
      w.innerWidth = mobile ? 844 : 1280;
      w.innerHeight = mobile ? 390 : 720;
      const proto = w.HTMLCanvasElement.prototype;
      const backing = (el) => {
        if (
          !el.native ||
          el.native.width !== el.width ||
          el.native.height !== el.height
        )
          el.native = createCanvas(el.width, el.height);
        return el.native;
      };
      proto.getContext = function (type) {
        if (type !== "2d") return null;
        const context = backing(this).getContext("2d");
        if (!context.wrapped) {
          // The renderer has separate captures. Avoid copying the 22 MB atlas each tick.
          context.drawImage = () => {};
          context.wrapped = true;
        }
        return context;
      };
    },
  });
  const w = dom.window,
    d = w.document;
  async function tick(count = 1) {
    for (let i = 0; i < count; i++) {
      await new Promise((resolve) => setImmediate(resolve));
      assert.deepEqual(errors, []);
      assert.ok(raf, "No frame requested");
      const cb = raf;
      raf = null;
      cb((now += 50));
    }
  }
  const key = (name, down = true) =>
    w.dispatchEvent(
      new w.KeyboardEvent(down ? "keydown" : "keyup", {
        code: name,
        bubbles: true,
      }),
    );
  const tap = (name) => {
    key(name);
    key(name, false);
  };
  const button = (name) => {
    const el = d.querySelector('[data-action="' + name + '"]');
    assert.ok(el, "Missing " + name);
    el.click();
  };
  const touch = (name, type, id = 5, x = 1, y = 1) => {
    const el = d.querySelector('[data-control="' + name + '"]');
    el.getBoundingClientRect = () => ({
      left: 0,
      top: 0,
      width: 120,
      height: 120,
    });
    const ev = new w.MouseEvent("pointer" + type, {
      bubbles: true,
      clientX: x,
      clientY: y,
    });
    Object.assign(ev, { pointerId: id, pointerType: "touch" });
    el.dispatchEvent(ev);
  };
  await tick(4);
  assert.ok(d.body.classList.contains("title"));
  if (legacy) {
    button("import");
    await tick();
    const upgraded = JSON.parse(w.localStorage.getItem(slot));
    assert.equal(upgraded.version, 3);
    assert.equal(upgraded.money, fixture.money);
    assert.equal(upgraded.character, 0);
    assert.equal(w.localStorage.getItem(prior), JSON.stringify(fixture));
    assert.deepEqual(errors, []);
    w.close();
    console.log(
      "V7 browser save copied into V8 without changing the original.",
    );
    return;
  }
  if (fixture) {
    const original = w.localStorage.getItem(slot);
    button("garage");
    button("model-2");
    button("paint-1");
    button("trial");
    await tick(2);
    tap("KeyQ");
    await tick(2);
    tap("Escape");
    assert.ok(!d.querySelector('[data-action="save"]'));
    button("finish");
    button("discard");
    assert.equal(w.localStorage.getItem(slot), original);
    button("load");
    await tick();
    touch("ride", "down");
    touch("ride", "up");
    await tick(20);
    assert.ok(d.body.classList.contains("drive"));
    touch("up", "down", 4);
    touch("stick", "down", 3, 68, 60);
    await tick(12);
    touch("stick", "up", 3);
    touch("up", "up", 4);
    touch("jump", "down");
    await tick(14);
    touch("jump", "up");
    tap("Escape");
    button("save");
    await tick();
    const mounted = JSON.parse(w.localStorage.getItem(slot));
    assert.equal(mounted.current, 1);
    assert.ok(mounted.rides[1].z < fixture.rides[1].z - 0.5);
    assert.notEqual(mounted.rides[1].a, fixture.rides[1].a);
    const pad = {
      buttons: Array.from({ length: 12 }, () => ({ value: 0 })),
      axes: [0, 0, 0.5, 0],
    };
    w.navigator.getGamepads = () => [pad];
    pad.buttons[3].value = 1;
    pad.buttons[7].value = 0.85;
    await tick(16);
    pad.buttons[3].value = 0;
    pad.buttons[7].value = 0;
    await tick();
    tap("Escape");
    button("save");
    await tick();
    const after = JSON.parse(w.localStorage.getItem(slot));
    assert.equal(after.view, 1);
    assert.notEqual(after.yaw, mounted.yaw);
    assert.ok(after.rides[1].z < mounted.rides[1].z);
    assert.deepEqual(errors, []);
    w.close();
    console.log(
      "Touch mount, simultaneous steering and throttle, brake and simulated gamepad passed.",
    );
    return;
  }
  button("garage");
  button("model-1");
  button("paint-3");
  button("apply");
  button("wardrobe");
  button("character-1");
  button("outfit-2");
  button("wear");
  button("wardrobe");
  button("character-0");
  tap("Escape");
  assert.ok(d.body.classList.contains("title"));
  button("new");
  assert.equal(JSON.parse(w.localStorage.getItem(slot)).rides[1].paint, 3);
  const appearance = () => {
    const { character, outfit } = JSON.parse(w.localStorage.getItem(slot));
    return [character, outfit];
  };
  assert.deepEqual(appearance(), [1, 2]);
  await tick();
  if (mobile) {
    assert.ok(!d.querySelector("#touch").hidden);
    touch("stick", "down", 2, 60, 31);
    await tick(48);
    touch("stick", "cancel", 2);
    touch("use", "down");
    touch("use", "up");
  } else {
    key("KeyW");
    await tick(33);
    key("KeyW", false);
    tap("KeyE");
  }
  assert.match(d.querySelector("#sheet").textContent, /Jitu/);
  button("accept");
  await tick(45);
  if (mobile) {
    touch("map", "down");
    touch("map", "up");
  } else tap("KeyM");
  await tick();
  assert.ok(d.body.classList.contains("map"));
  button("resume");
  tap("KeyI");
  assert.match(d.querySelector("#sheet").textContent, /₹65/);
  button("resume");
  tap("KeyP");
  assert.match(d.querySelector("#sheet").textContent, /Reva/);
  button("resume");
  tap("Escape");
  button("wardrobe");
  button("character-2");
  button("outfit-1");
  button("wear");
  assert.deepEqual(appearance(), [2, 1]);
  button("settings");
  button("keys");
  button("bind-up");
  tap("KeyZ");
  assert.match(d.querySelector("#sheet").textContent, /up\s+\/\s+Z/);
  button("settings");
  button("back");
  button("home");
  const original = w.localStorage.getItem(slot);
  button("garage");
  button("model-0");
  button("trial");
  await tick(12);
  w.dispatchEvent(new w.Event("blur"));
  assert.ok(d.body.classList.contains("pause"));
  button("finish");
  button("discard");
  assert.equal(w.localStorage.getItem(slot), original);
  button("load");
  await tick(2);
  assert.deepEqual(appearance(), [2, 1]);
  tap("KeyI");
  assert.match(d.querySelector("#sheet").textContent, /₹65/);
  button("resume");
  key("KeyZ");
  await tick(4);
  w.dispatchEvent(new w.Event("blur"));
  assert.ok(d.body.classList.contains("pause"));
  button("resume");
  await tick();
  assert.deepEqual(errors, []);
  const result = JSON.parse(w.localStorage.getItem(slot));
  w.close();
  console.log(
    mobile
      ? "Landscape pointer controls passed"
      : "Desktop keyboard controls passed",
  );
  return result;
}
(async () => {
  await exercise(false);
  const fixture = await exercise(true);
  const legacy = { ...fixture, version: 2, character: 0 };
  await exercise(false, legacy, true);
  fixture.walk = { x: -264.1, z: 28.8, a: 0 };
  await exercise(true, fixture);
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
