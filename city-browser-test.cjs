const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  { pathToFileURL } = require("node:url"),
  path = require("node:path");
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.BROWSER || undefined,
    args: ["--no-sandbox", "--disable-webgl", "--no-proxy-server"],
  });
  try {
    const p = await b.newPage({
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        isMobile: true,
      }),
      errors = [];
    p.on("console", (m) => {
      if (m.type() === "log") console.log(m.text());
    });
    p.on("pageerror", (e) => {
      console.log(e);
      errors.push(e);
    });
    p.on("request", (r) => {
      if (r.url().startsWith("http")) errors.push(r.url());
    });
    await p.addInitScript(() => {
      let raf,
        clock = 0;
      window.requestAnimationFrame = (f) => {
        raf = f;
      };
      window.frames5 = (n = 1, dt = 100) => {
        clock = Math.max(clock, performance.now());
        for (let j = 0; j < n; j++) raf((clock += dt));
      };
    });
    const advance = (n) => p.evaluate((n) => frames5(n), n);
    const click = async (sel) => {
      await p.evaluate((s) => {
        const e = document.querySelector(s);
        if (!e || e.disabled || !e.offsetWidth)
          throw Error("Not clickable " + s);
        e.click();
      }, sel);
      await advance();
    };
    const action = (k) => click('[data-city="' + k + '"]');
    const expect = async (id, v) =>
      assert.equal(await p.locator("#" + id).textContent(), v);
    const start = async () => {
      await p.goto(
        pathToFileURL(path.join(__dirname, "Amdavad-Diaries-V5.html")).href,
      );
      await p.waitForFunction(
        () =>
          document.querySelector("#loadText").textContent.includes("playable"),
        {},
        { polling: 40, timeout: 30000 },
      );
      await advance();
      await click("[data-mode=city]");
    };
    await start();
    await expect("travelMode", "Auto");
    await click("#restart");
    await action("shop");
    await action("colour1");
    assert((await p.locator("#sheet").textContent()).includes("need ₹120"));
    await action("shirt2");
    await action("back");
    await click("#restart");
    await action("work");
    await action("take0");
    await expect("interact", "Pick up");
    await click("#interact");
    await advance(37);
    await expect("objective", "Flower Park");
    await p.keyboard.down("w");
    await advance(14);
    await p.keyboard.up("w");
    assert(Number(await p.locator("#speed").textContent()) > 0);
    await p.keyboard.down("Space");
    await advance(11);
    await p.keyboard.up("Space");
    await expect("speed", "0");
    await click("#restart");
    await action("cancel");
    await expect("cash", "₹0");
    await click("#restart");
    await action("go0");
    await click("#restart");
    await action("work");
    await action("take0");
    await click("#interact");
    await advance(41);
    // Follow the northbound carriageway by sending real key presses to the standalone build.
    await p.evaluate(() => {
      const control = (down, key) =>
        window.dispatchEvent(
          new KeyboardEvent(down ? "keydown" : "keyup", { key }),
        );
      const dist = () =>
        parseInt(document.getElementById("dist").textContent, 10);
      const speed = () => +document.getElementById("speed").textContent / 3.6;
      let angle = 0.080397,
        x = -268.14,
        z = 109.79;
      const lane = [
        [110, -268.1],
        [88, -266.28],
        [53, -264.75],
        [35, -264.69],
        [-75, -267.04],
        [-145, -269.23],
      ];
      for (let i = 0; i < 700; i++) {
        const v = speed();
        if (dist() <= 4 && v === 0) break;
        let bz = z - 7,
          j = 1;
        while (j < lane.length - 1 && bz < lane[j][0]) j++;
        const aimX =
          lane[j - 1][1] +
          ((lane[j][1] - lane[j - 1][1]) * (bz - lane[j - 1][0])) /
            (lane[j][0] - lane[j - 1][0]);
        const delta = Math.atan2(aimX - x, 7) - angle;
        const steer = Math.abs(delta) < 0.021 || v < 2 ? 0 : Math.sign(delta);
        const key = steer > 0 ? "d" : "a";
        const k = dist() > (v * v) / 22 + 2.5 ? "w" : " ";
        control(true, k);
        if (steer && k === "w") control(true, key);
        window.frames5(1, 25);
        control(false, key);
        if (k === "w") angle += 0.025 * 1.65 * steer;
        const vv = speed();
        x += Math.sin(angle) * vv * 0.025;
        z -= Math.cos(angle) * vv * 0.025;
        window.frames5(1, 75);
        const a = (vv + speed()) / 2;
        x += Math.sin(angle) * a * 0.075;
        z -= Math.cos(angle) * a * 0.075;
        control(false, k);
      }
      console.log(
        "driver",
        dist(),
        speed(),
        x,
        z,
        angle,
        document.getElementById("interact").textContent,
      );
    });
    await expect("interact", "Drop off");
    await click("#interact");
    await advance(70);
    await expect("cash", "₹145");
    await click("#restart");
    await action("shop");
    await action("colour1");
    await action("colour1");
    await action("back");
    await expect("cash", "₹25");
    const style = await p.evaluate(
      () => JSON.parse(localStorage.amdavadDiariesSave).paintShop,
    );
    assert.equal(style.coat, 2);
    assert.equal(style.color, 1);
    await click("#guide");
    await action("use1");
    await expect("travelMode", "Scooter");
    await click("#interact");
    await expect("travelMode", "ON FOOT");
    await click("#interact");
    await expect("travelMode", "Scooter");
    await click("#guide");
    await action("use2");
    await expect("travelMode", "Hatchback");
    await click("#restart");
    await action("pin1");
    await expect("objective", "Ellis Bridge");
    for (let j = 1; j < 10; j++) {
      await click("#mapToggle");
      await action("go" + j);
      await expect("travelMode", "Auto");
    }
    await expect("dist", "10 / 10 stops");
    await click("#restart");
    await action("photo");
    assert(await p.locator(".hud").isHidden());
    await p.keyboard.press("Escape");
    await advance();
    await click("#menuBtn");
    await click("[data-mode=life]");
    await expect("travelMode", "ON FOOT");
    await start();
    await expect("dist", "10 / 10 stops");
    await expect("cash", "₹25");
    assert.deepEqual(
      await p.evaluate(
        () => JSON.parse(localStorage.amdavadDiariesSave).paintShop,
      ),
      style,
    );
    assert.deepEqual(errors, []);
    console.log(
      "City browser checks passed. Pickup, driving, brake, cancel, switch, exit and re-enter, pin, travel, photo, menu and reload.",
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
