import {
  missions,
  chapters,
  tasks,
  places,
  choices,
  choicesResult,
} from "./story.mjs";
import {
  createRide,
  drive,
  poseAt,
  block,
  loadSlot,
  fresh,
  purchase,
  fleet,
  paints,
  coats,
  shops,
  settle,
  advise,
  eventText,
  red,
  length,
  parTime,
} from "./trip.mjs";
import { activity, play, counter, wind } from "./activities.mjs";
import { beginTransfer, advanceTransfer } from "./journey.mjs";
import { boulevardTraffic } from "./circuit.mjs";
import { cityMap, cityPlan, itinerary } from "./atlas.mjs";
const $ = (id) => document.getElementById(id);
const button = (key, label, cls = "", disabled = false) =>
  '<button data-nav="' +
  key +
  '" class="' +
  cls +
  '" ' +
  (disabled ? "disabled" : "") +
  ">" +
  label +
  "</button>";
const buttonRow = (...buttons) =>
  '<div class="wrap">' + buttons.join("") + "</div>";
const strong = (key, label) => button(key, label, "primary");
const pad = (n) => String(n).padStart(2, "0");
const clock = (t) => Math.floor(t / 60) + "m " + pad(Math.floor(t % 60)) + "s";
const stars = (n) => "★".repeat(n) + "☆".repeat(3 - n);
const meter = (value, max) =>
  '<div class="thread"><div style="width:' +
  (100 * value) / max +
  '%"></div></div>';
const prefix = "amdavad.kite.v1.";
const stat = (n, label) =>
  "<div><strong>" + n + "</strong><span>" + label + "</span></div>";
export function createCampaign(host) {
  const { settings, keys } = host;
  const overlay = $("paper"),
    sheet = $("sheet");
  let slot = 0,
    state,
    job,
    leg,
    dst,
    r,
    car,
    transfer,
    drop,
    challenge,
    current = "",
    back = "",
    saved = true,
    oldSettings = null,
    pausedFrom = "",
    mainSave = null;
  const ram = [null, null, null],
    bad = new Set();
  for (let i = 0; i < 3; i++) {
    try {
      const raw = localStorage.getItem(prefix + i);
      if (raw) ram[i] = loadSlot(raw);
    } catch {
      bad.add(i);
    }
  }
  try {
    slot =
      Math.max(
        0,
        Math.min(2, Number(localStorage.getItem(prefix + "slot")) || 0),
      ) | 0;
  } catch {
    saved = false;
  }
  state = ram[slot] || fresh();
  function stats() {
    return (
      '<div class="totals">' +
      stat(state.id + "/36", "Missions") +
      stat("₹" + state.cash, "Wallet") +
      stat(Math.ceil(state.energy) + "%", "Fuel") +
      stat(state.stars.reduce((a, b) => a + b, 0) + "/108", "Stars") +
      "</div>"
    );
  }
  function header() {
    $("resumeText").textContent =
      state.id === 36
        ? "View the ending"
        : state.id || state.leg
          ? "Continue The Last Kite"
          : "Start The Last Kite";
    $("saveStatus").textContent =
      "Story · " + state.id + " of 36 missions · Slot " + (slot + 1);
  }
  function save() {
    if (mainSave) return;
    const text = JSON.stringify(state);
    ram[slot] = loadSlot(text);
    try {
      if (!bad.has(slot)) {
        localStorage.setItem(prefix + slot, text);
        localStorage.setItem(prefix + "slot", String(slot));
        saved = true;
      } else saved = false;
    } catch {
      saved = false;
    }
    header();
  }
  function clear() {
    for (const k of Object.keys(keys)) keys[k] = false;
    document
      .querySelectorAll(".touch .active")
      .forEach((el) => el.classList.remove("active"));
    document.activeElement?.blur();
  }
  function show(title, kicker, body, page) {
    clear();
    host.mute();
    current = page;
    overlay.hidden = false;
    document.body.classList.add("reading");
    sheet.innerHTML =
      '<header><span class="stampicon">◆</span><b>' +
      kicker +
      "</b><em>AD / " +
      pad(slot + 1) +
      "</em></header>" +
      (title ? "<h1>" + title + "</h1>" : "") +
      body +
      (saved
        ? ""
        : '<p class="warning">Storage unavailable. Export your save from Slots before closing.</p>');
    overlay.scrollTop = 0;
    sheet.scrollTop = 0;
  }
  function hide() {
    clear();
    current = "";
    document.body.classList.remove("reading");
    overlay.hidden = true;
    host.refresh();
  }
  function open() {
    oldSettings = {
      time: settings.time,
      weather: settings.weather,
      first: settings.first,
    };
    settings.driver = state;
    document.body.classList.add("story");
    $("menu").classList.add("hidden");
    if (bad.has(slot)) saved = false;
    board();
  }
  function home() {
    if (oldSettings) {
      Object.assign(settings, oldSettings);
      oldSettings = null;
    }
    mainSave = null;
    $("streetNote").textContent =
      "WASD move · Space brake · Drag to look · C camera · M map";
    current = "";
    r = null;
    transfer = null;
    challenge = null;
    document.body.classList.remove("story", "reading", "playing");
    overlay.hidden = true;
    $("menu").classList.remove("hidden");
    $("restart").textContent = "Reset";
    $("menuBtn").textContent = "Modes";
    $("time").textContent = "Time: " + settings.time;
    $("weather").textContent = "Weather: " + settings.weather;
    $("camera").textContent = "Camera: " + (settings.first ? "first" : "third");
    settings.driver = state;
    host.leave();
    header();
  }
  function board() {
    if (state.id === 36) return ending();
    job = missions[state.id];
    leg = state.leg;
    dst = job.stops[leg];
    const [chapter, opening] = chapters[job.chapter];
    const player = state.id === 0 && leg === 0;
    show(
      job.name,
      "Chapter " + pad(job.chapter + 1) + " · " + chapter,
      '<div class="subline">MISSION ' +
        pad(job.id + 1) +
        " / 36 &nbsp; · &nbsp; ₹" +
        job.pay +
        " BASE FARE</div>" +
        meter(state.id, 36) +
        (job.id % 6 === 0 && !leg
          ? '<p class="lead">' + opening + "</p>"
          : "") +
        "<blockquote><b>" +
        job.speaker +
        "</b>" +
        job.intro +
        "</blockquote>" +
        itinerary(job, leg) +
        '<p class="small">' +
        (length(job) / 1000).toFixed(1) +
        " km · " +
        job.time +
        " · " +
        job.weather +
        " · Time star under " +
        clock(parTime(job)) +
        "</p>" +
        (player
          ? '<p class="tip">Hold ↑ to drive or tap Cruise. The auto follows the route. Switch lanes for gold tickets and brake at red lights. The auto parks itself at your stop.</p>'
          : "") +
        buttonRow(
          strong(
            "drive",
            (leg ? "Continue" : "Drive") + " to " + places[dst.to] + " →",
          ),
          button("garage", "Garage"),
        ) +
        stats() +
        buttonRow(
          button("book", "Diary"),
          button("rules", "Controls"),
          button("slots", "Slots"),
          button("home", "Home"),
        ),
      "board",
    );
  }
  function startLeg() {
    job = missions[state.id];
    leg = state.leg;
    dst = job.stops[leg];
    settings.driver = state;
    settings.time = job.time;
    settings.weather = job.weather;
    settings.view.home();
    $("time").textContent = "Time: " + settings.time;
    $("weather").textContent = "Weather: " + settings.weather;
    r = createRide(job, leg);
    car = poseAt(r, r.d, r.offset);
    transfer = null;
    challenge = null;
    drop = poseAt(r, r.len - 18, -1);
    drop.curb = {
      x: drop.x - 3.5 * Math.cos(drop.a),
      z: drop.z - 3.5 * Math.sin(drop.a),
    };

    document.body.classList.add("playing");
    host.start();
    hide();
    hud();
  }
  function replay(n) {
    if (mainSave || !Number.isInteger(n) || n < 0 || n >= state.id) return;
    mainSave = state;
    state = loadSlot(JSON.stringify(mainSave));
    state.id = n;
    state.leg = 0;
    state.run = fresh().run;
    state.energy = 100;
    startLeg();
  }
  function finish(choice) {
    const result = settle(state, job, leg, choice);
    if (!result) return;
    transfer = null;
    challenge = null;
    r = null;
    if (mainSave) {
      if (result.next) {
        const next = job.stops[state.leg];
        show(
          places[dst.to],
          "Replay · Stop complete",
          itinerary(job, state.leg) +
            buttonRow(
              strong("drive", "Drive to " + places[next.to] + " →"),
              button("cancelReplay", "End replay"),
            ),
          "replay",
        );
        return;
      }
      state = mainSave;
      mainSave = null;
      settings.driver = state;
      state.stars[job.id] = Math.max(state.stars[job.id], result.stars);
      state.best[job.id] = Math.min(state.best[job.id], result.stats.time);
      save();
      show(
        job.name,
        "Replay complete",
        '<div class="won">' +
          stars(result.stars) +
          "</div><p>Time · " +
          clock(result.stats.time) +
          " &nbsp; Best · " +
          clock(state.best[job.id]) +
          '</p><p class="tip">Your best results are saved. Your story, wallet and fuel are unchanged.</p>' +
          buttonRow(
            strong("book", "Back to diary"),
            button("board", "Continue story"),
          ),
        "replayResult",
      );
      return;
    }
    save();
    if (result.next) {
      const next = job.stops[state.leg];
      const msg = {
        t: "The crew is ready for the next shift.",
        f: "The matching frames go into the film can.",
        k: "Your kite clears the rooftops.",
        l: "Every lamp is glowing.",
        r: "The new reel is ready to play.",
        c: "The passenger pockets the exact change.",
        p: "Your passenger steps onto the pavement.",
        b: "The parcel reaches its owner.",
        d: "Your decision is in the diary.",
      };
      show(
        places[dst.to],
        "Stop " +
          (leg + 1) +
          " complete · " +
          (saved ? "Saved" : "Session only"),
        '<p class="lead">' +
          msg[dst.type] +
          "</p>" +
          itinerary(job, state.leg) +
          "<p>Up next · " +
          tasks[next.type] +
          " at " +
          places[next.to] +
          "</p>" +
          buttonRow(
            strong("drive", "Drive to " + places[next.to] + " →"),
            button("board", "Mission brief"),
            button("garage", "Garage"),
          ),
        "break",
      );
      return;
    }

    show(
      job.name,
      "Mission " + pad(state.id) + " complete",
      '<div class="won">' +
        stars(result.stars) +
        '</div><p class="lead">' +
        job.outro +
        "</p>" +
        '<div class="totals">' +
        stat("₹" + result.total, "Earned") +
        stat(clock(result.stats.time), "Driving") +
        stat(result.stats.stamps, "Tickets") +
        stat(result.stats.mistakes, "Faults") +
        "</div>" +
        '<p class="small">₹' +
        job.pay +
        " fare + ₹" +
        result.bonus +
        " stars + ₹" +
        result.ticket +
        " tickets + ₹" +
        result.income +
        " stalls − ₹" +
        result.stats.fees +
        " fines</p>" +
        meter(state.id, 36) +
        buttonRow(
          strong(
            "board",
            state.id === 36
              ? "Roll the film →"
              : state.id % 6 === 0
                ? "Next chapter →"
                : "Next mission →",
          ),
          button("garage", "Garage"),
          button("home", "Home"),
        ),
      "receipt",
    );
  }
  function ending() {
    const [title, story] = choicesResult(state.choices);
    show(
      title,
      "The Last Kite · End credits",
      '<div class="cinema"><i></i><span>◆</span><strong>THE END</strong></div><p class="lead">' +
        story +
        "</p><p>For the people who kept the projector running.</p>" +
        stats() +
        '<p class="small">' +
        (state.meters / 1000).toFixed(1) +
        " km · " +
        clock(state.seconds) +
        " behind the wheel · " +
        state.stamps +
        " tickets · " +
        state.visited.length +
        " districts visited</p>" +
        buttonRow(
          strong("book", "Read your diary"),
          button("slots", "Another story"),
          button("garage", "Garage"),
          button("home", "Free play menu"),
        ),
      "ending",
    );
  }
  function garage(note = "") {
    const top = sheet.scrollTop;
    const list = (a, b, c) =>
      '<div class="item"><div><b>' +
      a +
      "</b><p>" +
      b +
      "</p></div>" +
      c +
      "</div>";
    const swatches = (palette, k, active) =>
      '<div class="swatches">' +
      palette
        .map(
          (col, i) =>
            '<button data-nav="' +
            k +
            i +
            '" aria-label="' +
            k +
            " " +
            (i + 1) +
            '" title="' +
            k +
            " " +
            (i + 1) +
            '" class="' +
            (i === active ? "selected" : "") +
            '" style="--hue:' +
            col +
            '"></button>',
        )
        .join("") +
      "</div>";
    const price = Math.ceil((100 - state.energy) * 0.8);
    const refill =
      state.energy <= 20 && state.cash < price ? "Assistance" : "₹" + price;
    const same = current === "garage";
    show(
      "Paldi Garage",
      "Auto works · ₹" + state.cash + " available",
      buttonRow(strong("board", "Back to story"), button("home", "Home")) +
        '<p class="feedback" role="status">' +
        note +
        "</p>" +
        list(
          "Fuel · " + Math.ceil(state.energy) + "%",
          "Low fuel? Emergency help is always available.",
          button(
            "buy-refill",
            refill,
            "",
            price === 0 || (state.energy > 20 && price > state.cash),
          ),
        ) +
        "<h3>Fleet</h3>" +
        fleet
          .map((car, i) =>
            list(
              car.name,
              Math.round(car.speed * 3.6) + " km/h · " + car.description,
              button(
                "buy-auto" + i,
                state.car === i
                  ? "Driving"
                  : state.owned.includes(i)
                    ? "Select"
                    : "₹" + car.price,
                "",
                state.car === i ||
                  (!state.owned.includes(i) && state.cash < car.price),
              ),
            ),
          )
          .join("") +
        "<h3>Body colour</h3>" +
        swatches(paints, "paint", state.color) +
        "<h3>Driver’s shirt</h3>" +
        swatches(coats, "coat", state.coat) +
        "<h3>Equipment &amp; street businesses</h3>" +
        shops
          .map(([key, title, cost, text]) =>
            list(
              title,
              text,
              button(
                "buy-" + key,
                state.gear.includes(key) ? "Owned" : "₹" + cost,
                "",
                state.gear.includes(key) || state.cash < cost,
              ),
            ),
          )
          .join("") +
        buttonRow(strong("board", "Back to story")),
      "garage",
    );
    if (same) sheet.scrollTop = top;
  }
  function book() {
    const read = chapters
      .map(([title], k) => {
        if (k > Math.floor(state.id / 6))
          return '<p class="small">Chapter ' + (k + 1) + " · Locked</p>";
        const entry = state.choices[k];
        return (
          "<details " +
          (k === Math.min(5, Math.floor(state.id / 6)) ? "open" : "") +
          "><summary>" +
          pad(k + 1) +
          " &nbsp; " +
          title +
          "</summary>" +
          (entry !== undefined
            ? '<p class="tip">' + choices[k][1 + entry] + "</p>"
            : "") +
          missions
            .slice(k * 6, k * 6 + 6)
            .map(
              (m) =>
                '<div class="record">' +
                (m.id < state.id
                  ? "<b>" +
                    stars(state.stars[m.id]) +
                    "</b> " +
                    m.name +
                    " · " +
                    clock(state.best[m.id]) +
                    "<p>" +
                    m.outro +
                    "</p>" +
                    button("again" + m.id, "Replay for stars")
                  : m.id === state.id
                    ? "◆ " + m.name
                    : "— Unplayed") +
                "</div>",
            )
            .join("") +
          "</details>"
        );
      })
      .join("");
    show(
      "Your diary",
      "City circuit · " + state.visited.length + " / 25 stops discovered",
      buttonRow(
        strong("board", "Back to story"),
        button("slots", "Save slots"),
      ) +
        stats() +
        cityPlan(state) +
        '<p class="small">A fictional city layout. Riverfront free play uses the mapped district.</p>' +
        read +
        buttonRow(button("board", "Back")),
      "book",
    );
  }
  function slots(note = "") {
    show(
      "Save slots",
      "Local to this browser",
      "<p>Progress saves after each completed stop and purchase. Export a copy to take your story to another browser. Import uses an empty slot.</p>" +
        ram
          .map(
            (x, i) =>
              '<div class="item"><div><b>Slot ' +
              (i + 1) +
              (i === slot ? " · Active" : "") +
              "</b><p>" +
              (x
                ? x.id + "/36 complete · ₹" + x.cash
                : bad.has(i)
                  ? "Unreadable save · protected"
                  : "New story") +
              "</p></div>" +
              button("slot" + i, x ? "Open" : "Start", "", bad.has(i)) +
              "</div>",
          )
          .join("") +
        '<p class="feedback" role="status">' +
        note +
        "</p>" +
        buttonRow(
          strong("board", "Back"),
          button("export", "Export JSON"),
          button("import", "Import JSON"),
          button("home", "Home"),
        ),
      "slots",
    );
  }
  const file = $("bringSave");
  file.onchange = async () => {
    const f = file.files?.[0];
    file.value = "";
    if (!f) return;
    try {
      if (f.size > 48000) throw Error();
      const loaded = loadSlot(await f.text());
      const free = ram.findIndex((x, i) => !x && !bad.has(i));
      if (free < 0)
        return slots("No empty slots. Your current saves have been kept.");
      state = loaded;
      slot = free;
      save();
      settings.driver = state;
      slots("Save loaded.");
    } catch {
      slots("That file could not be read as an Amdavad Diaries save.");
    }
  };
  function rules() {
    show(
      "On the road",
      "How to play",
      "<p>Hold W or ↑ to accelerate. Use A and D or the left and right arrows to change lanes. The route handles turns and parks at your stop. F toggles cruise. S, ↓ or Space brakes and cancels cruise. On phones, use the arrow buttons.</p>" +
        "<p>Gold diamonds pay ₹5 each. Green cans refill energy. Change lanes before cones and broken roads or slow below 16 km/h. Stop at red signals or lose ₹25 from this fare.</p>" +
        "<p>At a stop press E or tap the highlighted action. Win a star for finishing, one for beating the driving time and one for a fault-free drive. Stops and puzzles do not count against the driving time.</p>" +
        "<p>Tap the minimap or press M for the street grid. Drag to look around. Pinch or scroll to zoom. C switches the camera, R recentres it and Escape pauses. Choose Free Exploration on the home screen for free steering and walks.</p>" +
        buttonRow(strong("return", "Got it")),
      "rules",
    );
  }
  function interact() {
    if (current || !r?.arrived || transfer) return;
    clear();
    if (dst.type === "b" || dst.type === "p") {
      const t = drop;
      transfer = beginTransfer(
        dst.type === "p" ? "auto" : "courier",
        1,
        car,
        t,
      );
    } else {
      challenge = activity(dst.type, job, leg);
      challenge.start = performance.now();
      challengeUI();
    }
  }
  function challengeUI() {
    show(
      "",
      places[dst.to] + " · " + tasks[dst.type],
      counter(challenge) + buttonRow(button("pause", "Pause")),
      "challenge",
    );
  }
  function pause() {
    if (current === "pause") return resume();
    if ((current && current !== "challenge") || !r) return;
    pausedFrom = current;
    show(
      "On a break",
      job.name,
      "<p>" +
        places[r.ns[0]] +
        " → " +
        places[dst.to] +
        "</p>" +
        '<p class="small">Returning home keeps every completed stop. Incomplete legs restart from the last stop.</p>' +
        buttonRow(
          strong("resume", "Resume"),
          button("rules", "Controls"),
          button("home", "Save & exit"),
        ),
      "pause",
    );
  }
  function resume() {
    if (pausedFrom === "challenge") challengeUI();
    else hide();
  }
  function cruise() {
    if (r && !current && !r.arrived) r.cruise = !r.cruise;
  }
  function input(key) {
    if (key === "escape") {
      if (current === "rules") return back === "pause" ? pauseSheet() : board();
      if (current === "garage" || current === "slots" || current === "book")
        return board();
      if (current === "board" || current === "ending") return home();
      return pause();
    }
    if (current) {
      if (current === "challenge" && challenge.type === "k" && key === " ")
        move("pull");
      return;
    }
    if (key === "e") interact();
    if (key === "f") cruise();
  }
  function pauseSheet() {
    current = pausedFrom;
    pause();
  }
  function move(val) {
    if (current !== "challenge" || !challenge || challenge.done) return;
    if (play(challenge, val, performance.now())) finish(challenge.choice);
    else challengeUI();
  }
  sheet.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b || b.disabled) return;
    if (b.dataset.move !== undefined) return move(b.dataset.move);
    const k = b.dataset.nav;
    if (!k) return;
    if (/^again[0-9]+$/.test(k)) return replay(Number(k.slice(5)));
    if (k === "cancelReplay") {
      state = mainSave;
      mainSave = null;
      settings.driver = state;
      book();
      return;
    }
    if (k.startsWith("buy-")) {
      const ok = purchase(state, k.slice(4));
      if (ok) save();
      return garage(ok ? "Garage updated." : "Insufficient cash.");
    }
    if (k.startsWith("paint") || k.startsWith("coat")) {
      state[k.startsWith("coat") ? "coat" : "color"] = Number(k.slice(-1));
      save();
      return garage("Colour saved.");
    }
    if (/^slot[012]$/.test(k)) {
      slot = Number(k.at(-1));
      state = ram[slot] ? loadSlot(JSON.stringify(ram[slot])) : fresh();
      settings.driver = state;
      save();
      return board();
    }
    switch (k) {
      case "drive":
        return startLeg();
      case "board":
        return board();
      case "garage":
        return garage();
      case "book":
        return book();
      case "slots":
        return slots();
      case "pause":
        return pause();
      case "resume":
        return resume();
      case "rules":
        back = current;
        return rules();
      case "return":
        return back === "pause" ? pauseSheet() : board();
      case "home":
        if (mainSave) {
          state = mainSave;
          mainSave = null;
        } else if (r) {
          state = ram[slot] ? loadSlot(JSON.stringify(ram[slot])) : fresh();
        }
        return home();
      case "export": {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(
          new Blob([JSON.stringify(state)], { type: "application/json" }),
        );
        a.download = "Amdavad-Slot-" + (slot + 1) + ".json";
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 3000);
        break;
      }
      case "import":
        file.click();
        break;
    }
  });
  function step(dt) {
    if (current || !r) return;
    if (transfer) {
      if (advanceTransfer(transfer, dt)) finish(null);
      return;
    }
    if (!r.arrived) {
      if (keys.left || keys.right) r.lane = keys.left ? -1 : 1;
      drive(r, state, keys, dt);
      car = poseAt(r, r.d, r.offset);
      if (r.arrived) {
        drop = {
          ...car,
          curb: {
            x: car.x - (3.39 + 1.49 * (1 + r.offset)) * Math.cos(car.a),
            z: car.z - (3.39 + 1.49 * (1 + r.offset)) * Math.sin(car.a),
          },
        };
      }
    }
    settings.view.tick(dt, car.v > 0.4);
  }
  function hud() {
    const ev = advise(r),
      done = r.arrived;
    $("district").textContent = places[r.ns[Math.floor(r.d / block)]];
    $("gameMode").textContent =
      (mainSave ? "REPLAY " : "JOB ") +
      pad(job.id + 1) +
      " · STOP " +
      (leg + 1) +
      " / " +
      job.stops.length;
    $("objective").textContent = places[dst.to];
    $("progressBar").hidden = false;
    $("progressFill").style.transform = "scaleX(" + r.d / r.len + ")";
    $("progress").textContent = Math.ceil(state.energy) + "% fuel";
    $("dist").textContent = Math.ceil(r.len - 18 - r.d) + " m";
    $("cash").textContent = "₹" + state.cash;
    $("detail").textContent = transfer
      ? "Completing the handoff…"
      : done
        ? "Parked · " + tasks[dst.type]
        : r.d < 31 && r.speed < 0.1
          ? "Hold ↑ or tap Cruise to drive."
          : eventText(ev, r);
    $("detail").classList.toggle(
      "redlight",
      !!(ev?.kind === "light" && red(ev, r)),
    );
    $("guide").hidden = done;
    $("guide").textContent = r.cruise ? "Cruise on" : "Cruise";
    $("guide").classList.toggle("on", r.cruise);
    $("restart").textContent = "Help";
    $("menuBtn").textContent = "Pause";
    $("interact").hidden = !done;
    $("interact").disabled = !!transfer;
    $("interact").textContent = transfer ? "Please wait" : tasks[dst.type];
    $("speed").textContent = Math.round(r.speed * 3.6);
    $("travelMode").textContent = fleet[state.car].name;
    $("velocityLabel").textContent = "KM/H";
    const par = parTime(job);
    $("runTimer").textContent =
      clock(state.run.time) +
      " / " +
      clock(par) +
      "   ·   " +
      state.run.stamps +
      " tickets";
    $("runTimer").classList.toggle("over", state.run.time > par);
    $("notice").textContent = r.warning;
    $("notice").classList.toggle("show", r.warn > 0 && !done);
    $("streetNote").textContent = done
      ? "E · " + tasks[dst.type]
      : "A / D lanes · ↑ accelerate · Space brake · F cruise";
  }
  function frame(renderer, now, totalTime, fc, fw, fh, mc, near) {
    if (current) {
      const needle = $("kiteNeedle");
      if (needle && challenge)
        needle.style.left = wind(challenge, performance.now()) * 100 + "%";
      return;
    }
    if (!r) return;
    hud();
    if (renderer) {
      const { t, walkers } = boulevardTraffic(r, state, car, totalTime);
      const mode =
        dst.type === "p" ? "auto" : dst.type === "b" ? "courier" : "free";
      renderer.render(
        {
          ...car,
          mode,
          stage: 1,
          ride: r,
          transfer,
          walk: false,
          braking: keys.brake || keys.down || r.arrived,
        },
        car,
        t,
        walkers,
        drop,
        settings,
        totalTime,
      );
    } else cityMap(fc, fw, fh, r, car, true, true, settings.time === "night");
    cityMap(mc, 220, 220, r, car, near, false, settings.time === "night");
  }
  $("startStory").onclick = open;
  $("startSlots").onclick = () => {
    open();
    slots();
  };
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && r && !current) pause();
  });
  header();
  settings.driver = state;
  return {
    get active() {
      return !!oldSettings;
    },
    get panel() {
      return !!current;
    },
    get driving() {
      return !!r && !current;
    },
    get speed() {
      return car?.v || 0;
    },
    get quiet() {
      return state.car === 1;
    },
    input,
    cruise,
    frame,
    step,
    interact,
    pause,
    help() {
      if (!r || current) return;
      pausedFrom = "";
      back = "pause";
      rules();
    },
  };
}
