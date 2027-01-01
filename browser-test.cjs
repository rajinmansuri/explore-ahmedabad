// Run in the project folder with Playwright and a local Chromium installation.
// This test speeds up the frame clock. During the long map run it skips canvas paints.
const { chromium: pw } = require("playwright"),
  assert = require("node:assert/strict"),
  path = require("node:path"),
  { pathToFileURL } = require("node:url");
(async () => {
  const browser = await pw.launch({
    executablePath: process.env.BROWSER || undefined,
    args: ["--disable-webgl", "--no-proxy-server", "--no-sandbox"],
    headless: true,
  });
  try {
    const page = await browser.newPage({
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        isMobile: true,
      }),
      errs = [];
    page.on("pageerror", (e) => {
      console.log("ERROR", e);
      errs.push(e);
    });
    page.on("console", (m) => {
      if (m.type() === "log") console.log(m.text());
    });
    await page.addInitScript(() => {
      let raf, stamp;
      window.requestAnimationFrame = (f) => {
        raf = f;
      };
      window.advance = (n = 1) => {
        if (!stamp) stamp = performance.now();
        for (let i = 0; i < n; i++) raf((stamp += 119));
      };
      window.pick = (sel) => {
        const b = document.querySelector(sel);
        if (!b || b.disabled || b.hidden)
          throw Error(
            "Cannot use " +
              sel +
              " " +
              document.querySelector("#sheet")?.innerText,
          );
        b.click();
      };
      window.act = (k) => pick('[data-nav="' + k + '"]');
      window.move = (k) => pick('[data-move="' + k + '"]');
      window.blank = () => {
        for (const n of ["fallback", "map"]) {
          const c = document.getElementById(n).getContext("2d");
          for (const k of [
            "fillRect",
            "beginPath",
            "moveTo",
            "lineTo",
            "stroke",
            "arc",
            "fill",
            "fillText",
            "save",
            "translate",
            "rotate",
            "closePath",
            "restore",
          ])
            c[k] = () => {};
        }
      };
    });
    const check = () =>
      page.waitForFunction(
        () =>
          document.querySelector("#loadText").textContent.includes("playable"),
        {},
        { polling: 50, timeout: 30000 },
      );
    await page.goto(
      pathToFileURL(path.resolve("Amdavad-Diaries-V5.html")).href,
    );
    await check();
    await page.evaluate(() => {
      advance();
      pick("#startStory");
      act("drive");
      pick("#guide");
      advance(28);
      pick("#menuBtn");
      act("resume");
      advance(255);
      pick("#interact");
      advance(50);
      if (!document.querySelector("#sheet").innerText.includes("STOP 1"))
        throw Error(document.querySelector("#sheet").innerText);
    });
    await page.reload();
    await check();
    const result = await page.evaluate(async () => {
      const get = () => JSON.parse(localStorage.getItem("amdavad.kite.v1.0"));
      if (get()?.leg !== 1) throw Error("Checkpoint missing");
      blank();
      advance();
      pick("#startStory");
      const has = (sel) => document.querySelector(sel);
      const waitFrame = async () =>
        new Promise((resolve) => setTimeout(resolve, 1));
      const text = () => has("#sheet").innerText;
      const header = () => has("#sheet header b").innerText.toLowerCase();
      const vals = () =>
        [...document.querySelectorAll("[data-move]")]
          .filter((b) => !b.disabled)
          .map((b) => b.dataset.move);
      let count = 1;
      for (let leg = 1; leg < 102; leg++) {
        const s = get();
        if (!s.leg) {
          act("board");
          if (s.id === 6) {
            act("garage");
            act("buy-auto1");
            act("paint2");
            act("coat3");
            act("board");
          }
          if (s.id === 14) {
            act("garage");
            act("buy-tea");
            act("buy-brakes");
            act("board");
          }
        }
        act("drive");
        pick("#guide");
        advance(1);
        for (let i = 0; has("#interact").hidden && i < 160; i++) advance(15);
        if (has("#interact").hidden) throw Error("stop unreachable " + leg);
        pick("#interact");
        advance(60);
        if (has("#paper").hidden) throw Error("missing panel " + leg);
        const before = get();
        if (!!has("[data-move]")) {
          const tag = header();
          let cycles = 0;
          while (has("[data-move]") && cycles++ < 160) {
            let options = vals();
            if (has("#kiteNeedle")) {
              const zone = has(".wind span").style;
              const min = parseFloat(zone.left),
                max = min + parseFloat(zone.width);
              let n = 0;
              do {
                await new Promise((r) => setTimeout(r, 32));
                advance(1);
                n++;
              } while (
                (parseFloat(has("#kiteNeedle").style.left) < min + 1 ||
                  parseFloat(has("#kiteNeedle").style.left) > max - 1) &&
                n < 100
              );
              move("pull");
            } else if (has(".recipe")) {
              const next = has(".recipe b:not(.served)").innerText;
              [...document.querySelectorAll("[data-move]")]
                .find((b) => b.innerText === next)
                .click();
            } else if (has(".choice")) move(0);
            else if (has(".switches")) {
              move("hint");
              const order = has(".feedback").textContent.match(/\d+/g);
              for (const n of order) move(Number(n) - 1);
            } else if (has(".reel")) move(Math.min(...options.map(Number)));
            else if (has("h3") && options.includes("reset")) {
              const [a, b] = text()
                .match(/₹\d+/g)
                .map((k) => Number(k.slice(1)));
              let change = a - b;
              for (const n of options.filter(Number).map(Number))
                while (change >= n) {
                  change -= n;
                  move(n);
                }
            } else {
              // Flip known pairs by matching visible card faces.
              const known = {};
              for (let i = 0; i < options.length; i += 2) {
                const left = options[i],
                  right = options[i + 1];
                move(left);
                let a = has('[data-move="' + left + '"]').textContent;
                move(right);
                if (!has("[data-move]")) break;
                let b = has('[data-move="' + right + '"]').textContent;
                if (a !== b)
                  for (const [face, id] of [
                    [a, left],
                    [b, right],
                  ])
                    (known[face] ??= []).push(id);
              }
              for (const pair of Object.values(known)) {
                if (pair.length !== 2) throw Error("unmatched");
                move(pair[0]);
                move(pair[1]);
              }
            }
          }
          if (cycles >= 160) throw Error(tag + " stuck");
        }
        const after = get();
        if (s.id === after.id && s.leg === after.leg)
          throw Error("no progress " + leg + " " + text());
        if (after.leg === 0)
          console.log(
            "Mission " + after.id + " complete, balance ₹" + after.cash,
          );
        count++;
        await waitFrame();
      }
      act("board");
      if (!text().includes("Cinema on wheels"))
        throw Error("Missing credits " + text());
      const orig = get();
      act("book");
      act("again0");
      for (let i = 0; i < 2; i++) {
        if (i === 1) act("drive");
        pick("#guide");
        advance(380);
        pick("#interact");
        advance(62);
      }
      if (!header().includes("replay complete")) throw Error("Replay missing");
      const post = get();
      if (
        post.id !== 36 ||
        post.cash !== orig.cash ||
        post.energy !== orig.energy ||
        JSON.stringify(post.choices) !== JSON.stringify(orig.choices)
      )
        throw Error("Replay changed save");
      act("book");
      act("slots");
      act("slot1");
      act("slots");
      act("slot0");
      if (!text().includes("Cinema on wheels")) throw Error("Lost first slot");
      return { count, save: get() };
    });
    assert.equal(result.count, 102);
    assert.equal(result.save.id, 36);
    assert.equal(result.save.visited.length, 25);
    assert.deepEqual(errs, []);
    console.log(
      "All 36 missions PASS · 102 stops · credits, checkpoint, upgrades, slot switching",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
