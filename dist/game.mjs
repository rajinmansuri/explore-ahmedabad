import { openDistrict } from "./open.mjs";
import { createCampaign } from "./campaign.mjs";
import { attachView } from "./camera.mjs";
import { cityWalkers, pedestrianStep } from "./actors.mjs";
import {
  laneAssist,
  beginTransfer,
  advanceTransfer,
  sampleTransfer,
} from "./journey.mjs";
import { yieldTraffic } from "./sim.mjs";
import { prepareDistrict } from "./plots.mjs";
import { stop, atStop, stopped, stall } from "./stops.mjs";
import { Renderer } from "./render.mjs";
import {
  drivable,
  roadWidths,
  inside,
  bridgeHeight,
  canDrive,
  canWalk,
  closestOnRoad,
  stepVehicle,
  stepWalk,
  makeTraffic,
  trafficStep,
} from "./sim.mjs";
const $ = (id) => document.getElementById(id);
const map = await fetch("./map.json")
  .then((r) => {
    if (!r.ok) throw Error("Map fetch failed");
    return r.json();
  })
  .catch((e) => {
    $("loadText").textContent =
      "Map failed to load. Refresh the page to retry.";
    throw e;
  });
map.skyline = await fetch("./skyline.json")
  .then((r) => (r.ok ? r.json() : null))
  .catch(() => null);
prepareDistrict(map);
if (document.fonts)
  await document.fonts.load('bold 30px "District Gujarati"').catch(() => {});
let guide = false,
  transfer = null,
  after = null,
  tripEnded = false;
const view = attachView($("world"), () => started && !!renderer && !transfer);
const settings = {
  view,
  quality: innerWidth < 760 ? "Low" : "Medium",
  time: "sunset",
  weather: "clear",
  first: false,
  sound: false,
};
const keys = {
  up: false,
  down: false,
  left: false,
  right: false,
  shift: false,
  brake: false,
};
const start = stop(map, 125);
const auto = { x: start.x, z: start.z, a: start.a, v: 0 },
  walk = { x: start.x, z: start.z, a: start.a, v: 0 },
  bridgeWest = map.bridge.path[0],
  bridgeEast = map.bridge.path[1];
let walking = false,
  started = false,
  mode = "free",
  stage = 0,
  cash = 0,
  paintShop = { car: 0, coat: 0, color: 0, unlocked: [0] },
  trips = 0,
  found = new Set(),
  noticeUntil = 0,
  notice = "",
  last = performance.now(),
  totalTime = 0,
  renderer = null,
  renderType = "map",
  audioCtx = null,
  osc = null,
  gain = null;
try {
  let s = JSON.parse(localStorage.getItem("amdavadDiariesSave") || "{}");
  cash = Math.max(0, Number(s.cash) || 0);
  if (s.paintShop && Array.isArray(s.paintShop.unlocked)) {
    const { unlocked, coat, color } = s.paintShop;
    paintShop.unlocked = [
      ...new Set([
        0,
        ...unlocked.filter((n) => Number.isInteger(n) && n >= 0 && n <= 4),
      ]),
    ];
    if (paintShop.unlocked.includes(color)) paintShop.color = color;
    if (Number.isInteger(coat) && coat >= 0 && coat <= 4) paintShop.coat = coat;
  }
  trips = Number(s.trips) || 0;
  found = new Set(Array.isArray(s.found) ? s.found : []);
} catch {}
const traffic = makeTraffic(map);
traffic.forEach((t) => trafficStep(t, 0));
const peds = [];
for (let r of map.roads
  .filter((r) => r.type === "cycleway" && r.path.length > 4)
  .slice(0, 2)) {
  let lengths = [],
    total = 0;
  for (let i = 1; i < r.path.length; i++) {
    let a = r.path[i - 1],
      b = r.path[i],
      d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    lengths.push(d);
    total += d;
  }
  for (let i = 0; i < 10; i++)
    peds.push({
      path: r.path,
      lengths,
      total,
      t: ((i + 0.35) * total) / 10,
      speed: 1.0 + (i % 3) * 0.17,
      oneway: true,
      direction: i % 2 ? 1 : -1,
      x: 0,
      z: 0,
      a: 0,
    });
}
peds.forEach((p) => {
  p.side = 0;
  p.pause = 0;
});
peds.push(...cityWalkers(map));
peds.forEach((p) => pedestrianStep(p, 0));
const pick = stop(map, 55),
  drop = stop(map, -235),
  farePick = stop(map, 110),
  fareDrop = stop(map, -145);
const landmarks = [
  {
    x: bridgeWest[0] - 2,
    z: bridgeWest[1],
    name: "Atal Bridge • West Plaza",
    id: "west",
    walk: true,
  },
  { x: 0, z: 0, name: "Atal Pedestrian Bridge", id: "bridge", walk: true },
  {
    x: bridgeEast[0] + 3,
    z: bridgeEast[1],
    name: "East Riverfront",
    id: "east",
    walk: true,
  },
  { x: -155, z: -100, name: "Flower Park", id: "flower", walk: true },
];
const chai = {
  x: stall.x,
  z: stall.z + 1.8,
  name: "Chai Kitli",
  id: "chai",
  walk: true,
};
const jobs = {
  courier: [
    { ...pick, name: "Parcel pickup", action: "Collect parcel" },
    { ...drop, name: "Riverfront Road handoff", action: "Deliver parcel" },
  ],
  auto: [
    { ...farePick, name: "Pick up passenger", action: "Pick up passenger" },
    {
      ...fareDrop,
      name: "Passenger destination",
      action: "Drop off passenger",
    },
  ],
  explorer: landmarks,
  life: [chai, landmarks[0]],
};
function show(msg) {
  notice = msg;
  noticeUntil = performance.now() + 3800;
}
function save() {
  try {
    localStorage.setItem(
      "amdavadDiariesSave",
      JSON.stringify({ cash, trips, paintShop, found: [...found] }),
    );
  } catch {}
}
function reset() {
  tripEnded = false;
  guide = false;
  transfer = after = null;
  view.home();
  for (const k of Object.keys(keys)) keys[k] = false;
  auto.x = start.x;
  auto.z = start.z;
  auto.a = start.a;
  auto.v = 0;
  walk.x = start.x;
  walk.z = start.z;
  walk.a = start.a;
  walking = false;
  stage = 0;
  show("Back at Riverfront Road");
  if (renderer) renderer.initial = true;
}
function begin(m) {
  mode = m;
  stage = 0;
  started = true;
  reset();
  if (m === "city") {
    city.enter();
    walking = false;
  } else if (m === "explorer" || m === "life") {
    walking = true;
    walk.x = bridgeWest[0] - 7;
    walk.z = bridgeWest[1] + (m === "life" ? 15 : 0);
    walk.a = Math.PI / 2;
    if (m === "life") {
      walk.x = -165.6;
      walk.z = 35;
      walk.a = -0.26;
    }
    walk.v = 0;
    auto.x = start.x;
    auto.z = start.z;
    show(
      touchControls.matches
        ? "Use the arrows to walk"
        : "On foot • use arrow keys to explore",
    );
  } else
    show(
      m === "free"
        ? "Welcome to Ahmedabad"
        : "Follow the gold objective on your map",
    );
  document.body.classList.add("playing");
  $("menu").classList.add("hidden");
  document.activeElement?.blur();
}
function target() {
  if (mode === "city") return city.objective();
  return mode === "free" ? null : jobs[mode]?.[stage] || null;
}
function active() {
  if (mode === "city") return city.active();
  return walking ? walk : auto;
}
function toggleGuide() {
  if (!started || walking || transfer || !target()?.curb) return;
  if (tripEnded) {
    begin(mode);
    return;
  }
  if (!guide && !laneAssist(auto, target())) {
    show("Return to the northbound lane or reset the trip.");
    return;
  }
  guide = !guide;
  show(
    guide
      ? "Following Riverfront Road. Steer or brake to take over."
      : "Manual driving",
  );
}
function completeStop() {
  const end = sampleTransfer(transfer, auto);
  transfer = null;
  if (stage === 0) {
    stage = 1;
    show(
      mode === "auto"
        ? "Passenger aboard. Head north."
        : "Parcel loaded. Head north.",
    );
  } else {
    const reward = mode === "auto" ? 150 : 120;
    cash += reward;
    trips++;
    stage = 0;
    tripEnded = true;
    after = { end, t: 0 };
    save();
    show("Trip complete  •  +₹" + reward);
  }
}
function interaction() {
  if (transfer || !started) return;
  if (after && after.t < 0.7) return;
  guide = false;
  let s = active(),
    t = target();
  if (atStop(s, t)) {
    if (t.walk && !walking) {
      show("Exit your auto and walk to the marker.");
      return;
    }
    if (!t.walk && walking) {
      if (Math.hypot(walk.x - auto.x, walk.z - auto.z) < 4.5) {
        walking = false;
        show("Back in your auto");
      } else show("Return to your auto to complete this trip.");
      return;
    }
    if (mode === "courier" || mode === "auto") {
      if (!stopped(s)) {
        show("Slow down and stop beside the marker.");
        return;
      }
      s.v = 0;
      tripEnded = false;
      transfer = beginTransfer(mode, stage, auto, t);
      after = null;
      noticeUntil = 0;
      return;
    }
    if (mode === "explorer" || mode === "life") {
      found.add(t.id);
      stage++;
      save();
      show("Journal stamped: " + t.name);
      if (stage >= jobs[mode].length) {
        mode = "free";
        stage = 0;
        show("Chapter activity complete! Explore freely.");
      }
      return;
    }
  }
  if (!walking) {
    if (!stopped(auto)) {
      show("Brake before getting out.");
      return;
    }
    let xx = auto.x - Math.cos(auto.a) * 2.2,
      zz = auto.z - Math.sin(auto.a) * 2.2;
    if (!canWalk(map, xx, zz)) {
      xx = auto.x + Math.cos(auto.a) * 2.2;
      zz = auto.z + Math.sin(auto.a) * 2.2;
    }
    if (!canWalk(map, xx, zz)) {
      show("Find a safe place to exit.");
      return;
    }
    walk.x = xx;
    walk.z = zz;
    walk.a = auto.a;
    walk.v = 0;
    auto.v = 0;
    walking = true;
    show(
      touchControls.matches
        ? "Use the arrows to walk"
        : "On foot • hold Shift to run",
    );
  } else if (Math.hypot(walk.x - auto.x, walk.z - auto.z) < 4.5) {
    walking = false;
    show("Back in your auto");
  } else {
    let l = [chai, ...landmarks].find(
      (t) => Math.hypot(t.x - walk.x, t.z - walk.z) < 7,
    );
    if (l) {
      found.add(l.id);
      save();
      show("Discovered: " + l.name);
    } else show("Move closer to your auto or an activity.");
  }
}
const nmap = $("map"),
  mc = nmap.getContext("2d"),
  fallback = $("fallback"),
  fc = fallback.getContext("2d"),
  world = $("world");
let fw = 0,
  fh = 0;
function resizeFallback() {
  let dp = Math.min(devicePixelRatio, 1.5);
  fw = fallback.clientWidth || innerWidth;
  fh = fallback.clientHeight || innerHeight;
  fallback.width = Math.round(fw * dp);
  fallback.height = Math.round(fh * dp);
  fc.setTransform(dp, 0, 0, dp, 0, 0);
}
addEventListener("resize", () => {
  resizeFallback();
  tick.menuPainted = false;
});
resizeFallback();
function initRenderer() {
  try {
    renderer = new Renderer(world, map, traffic, peds);
    renderType = "3d";
    $("graphicsBadge").classList.add("hidden");
    $("loadText").textContent =
      "3D district loaded • keyboard and touch controls.";
  } catch (e) {
    console.warn("Renderer failed:", e);
    world.hidden = true;
    fallback.hidden = false;
    resizeFallback();
    $("graphicsBadge").classList.remove("hidden");
    if (world.getContext("webgl2")) {
      $("graphicsBadge").textContent = "Map mode · Scene could not load";
      $("loadText").textContent = "3D scene unavailable. Map mode is playable.";
    } else
      $("loadText").textContent =
        "WebGL 2 is unavailable here. Map mode is playable in this browser.";
  }
}
let localMap = true;
function switchMap() {
  if (mode === "city" && !saga.active && started)
    return city.panel ? city.close() : city.atlas();
  localMap = !localMap;
  $("mapTitle").textContent = localMap ? "NEARBY" : "DISTRICT";
  $("mapToggle").setAttribute("aria-pressed", String(localMap));
  tick.nextMap = 0;
}
$("mapToggle").onclick = switchMap;
const mapLayers = new WeakMap();
function drawMap(c, w, h, center = null, zoom = null) {
  let [xmin, zmin, xmax, zmax] = map.bounds,
    scale = zoom || Math.min(w / (xmax - xmin), h / (zmax - zmin)) * 0.96;
  let cx = center ? center.x : (xmin + xmax) / 2,
    cz = center ? center.z : (zmin + zmax) / 2;
  let X = (x) => w / 2 + (x - cx) * scale,
    Z = (z) => h / 2 + (z - cz) * scale;
  const isBig = c === fc;
  const pad = center ? 105 : 1;
  let cached = mapLayers.get(c);
  const key = [w, h, scale, settings.time].join(",");
  if (
    !cached ||
    cached.key !== key ||
    Math.max(Math.abs(cx - cached.x), Math.abs(cz - cached.z)) * scale > pad - 1
  ) {
    // Draw the static road network into a padded tile. Only dynamic objects move every frame.
    const tile = cached?.tile || document.createElement("canvas");
    tile.width = w + pad * 2;
    tile.height = h + pad * 2;
    cached = { tile, x: cx, z: cz, key };
    mapLayers.set(c, cached);
    drawBase(tile.getContext("2d"));
  }
  c.drawImage(
    cached.tile,
    (cached.x - cx) * scale - pad,
    (cached.z - cz) * scale - pad,
  );
  function line(c, p, stroke, width) {
    c.beginPath();
    p.forEach(([x, z], i) => (i ? c.lineTo(X(x), Z(z)) : c.moveTo(X(x), Z(z))));
    c.strokeStyle = stroke;
    c.lineWidth = width;
    c.lineJoin = "round";
    c.lineCap = "round";
    c.stroke();
  }
  function drawBase(c) {
    c.translate(pad, pad);
    c.fillStyle = settings.time === "night" ? "#25393b" : "#c9bea2";
    c.fillRect(-pad, -pad, w + pad * 2, h + pad * 2);
    function polygon(p, fill) {
      if (p.length < 3) return;
      c.beginPath();
      p.forEach(([x, z], i) =>
        i ? c.lineTo(X(x), Z(z)) : c.moveTo(X(x), Z(z)),
      );
      c.closePath();
      c.fillStyle = fill;
      c.fill();
    }
    map.water.forEach((p) => polygon(p, "#42797e"));
    map.parks.forEach((p) => polygon(p.path, "#7e956a"));
    map.buildings.forEach((b) => polygon(b.path, "#a99a81"));
    for (let r of map.roads) {
      line(
        c,
        r.path,
        drivable(r) ? "#f0e3c9" : "#b6aa91",
        Math.max(0.6, (roadWidths[r.type] || 3) * scale + (isBig ? 1 : 0)),
      );
      if (drivable(r) && isBig)
        line(
          c,
          r.path,
          "#78827e",
          Math.max(0.5, (roadWidths[r.type] || 3) * scale - 0.3),
        );
    }
    line(c, map.bridge.path, "#e6a648", Math.max(2, 9 * scale));
    if (isBig) {
      c.font = "bold 14px Arial";
      c.textAlign = "center";
      c.fillStyle = "#1e3535";
      for (let [text, x, z] of [
        ["Flower Park", -163, -95],
        ["Atal Pedestrian Bridge", 0, 0],
        ["Sabarmati River", 0, -160],
        ["Riverfront Road", -255, 30],
        ["Chai Kitli", chai.x, chai.z],
      ])
        c.fillText(text, X(x), Z(z) - 9);
    }
  }
  if (isBig || center) {
    for (let t of traffic) {
      c.fillStyle = "#284b4b";
      c.beginPath();
      c.arc(X(t.x), Z(t.z), 3.3, 0, Math.PI * 2);
      c.fill();
    }
    for (let p of peds) {
      c.fillStyle = "#5b4539";
      c.beginPath();
      c.arc(X(p.x), Z(p.z), 2.1, 0, Math.PI * 2);
      c.fill();
    }
  }
  let t = target();
  if (mode === "city") {
    if (t && city.route.length > 1) {
      line(c, city.route, "#51411e", isBig ? 6 : 4);
      line(c, city.route, "#ffb831", isBig ? 4 : 2.7);
    }
    for (const p of city.rides) {
      if (p === active()) continue;
      c.fillStyle = "#ec6822";
      c.strokeStyle = "#fff";
      c.lineWidth = 1.5;
      c.beginPath();
      c.arc(X(p.x), Z(p.z), isBig ? 5 : 3.8, 0, Math.PI * 2);
      c.fill();
      c.stroke();
    }
  } else if (t?.curb && t.road && active().z > t.z) {
    const path = [
      [active().x, active().z],
      ...t.road.path
        .filter((p) => p[1] < active().z && p[1] > t.z)
        .map(([x, z]) => [x - 1.34, z]),
      [t.x, t.z],
    ];
    line(c, path, "#ffe087", isBig ? 3 : 2.5);
  }
  if (walking && mode !== "city") {
    c.fillStyle = "#dd7626";
    c.fillRect(X(auto.x) - 3, Z(auto.z) - 3, 6, 6);
  }
  if (transfer && isBig) {
    const { actor } = sampleTransfer(transfer, auto);
    c.fillStyle = "#9f3926";
    c.beginPath();
    c.arc(X(actor.x), Z(actor.z), 4, 0, Math.PI * 2);
    c.fill();
  }
  if (t?.curb && isBig && !transfer) {
    c.fillStyle = "#1f3533";
    c.beginPath();
    c.arc(X(t.curb.x), Z(t.curb.z), 4, 0, Math.PI * 2);
    c.fill();
  }
  if (t) {
    c.fillStyle = "#efb64f";
    c.beginPath();
    const dx = X(t.x) - w / 2,
      dz = Z(t.z) - h / 2;
    const fit = Math.max(
      1,
      Math.abs(dx) / (w / 2 - 13),
      Math.abs(dz) / (h / 2 - 13),
    );
    c.arc(
      w / 2 + dx / fit,
      h / 2 + dz / fit,
      isBig ? 9 : center ? 8 : 5,
      0,
      Math.PI * 2,
    );
    c.fill();
    c.strokeStyle = "#fff5d6";
    c.lineWidth = 2;
    c.stroke();
  }
  let a = active();
  c.save();
  c.translate(X(a.x), Z(a.z));
  c.rotate(a.a);
  c.fillStyle = "#fff";
  c.strokeStyle = "#103c3b";
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(0, isBig ? -13 : -6);
  c.lineTo(isBig ? 8 : 4, isBig ? 9 : 4);
  c.lineTo(0, isBig ? 5 : 2);
  c.lineTo(isBig ? -8 : -4, isBig ? 9 : 4);
  c.closePath();
  c.fill();
  c.stroke();
  c.restore();
}
const touchControls = matchMedia("(pointer:coarse), (max-width:760px)");
function updateUI(now) {
  let t = target(),
    s = active(),
    names = {
      free: "FREE EXPLORATION",
      courier: "CITY COURIER",
      auto: "AUTO-RICKSHAW DRIVER",
      explorer: "AHMEDABAD EXPLORER",
      life: "DAILY CITY LIFE",
    };
  $("guide").hidden = walking || !t?.curb || !!transfer;
  $("guide").textContent = guide ? "Take over" : "Follow road";
  $("guide").classList.toggle("on", guide);
  $("interact").disabled = !!transfer;
  $("progressBar").hidden = !transfer;
  if (transfer)
    $("progressFill").style.transform =
      "scaleX(" + transfer.elapsed / transfer.duration + ")";
  $("gameMode").textContent = names[mode];
  $("objective").textContent = t ? t.name : "Explore the riverfront";
  $("detail").textContent = t
    ? (t.walk ? "Walk to" : "Drive to") +
      (t.walk
        ? " the gold marker. Press E to "
        : " the curb and stop. Press E to ") +
      (t.action ? t.action.toLowerCase() : "interact") +
      "."
    : "Explore at your own pace. Visit the bridge on foot.";
  $("dist").textContent = t
    ? Math.round(Math.hypot(s.x - t.x, s.z - t.z)) + " m"
    : "No target";
  $("cash").textContent = "₹" + cash;
  $("progress").textContent =
    found.size + " discovered · " + trips + (trips === 1 ? " trip" : " trips");
  $("speed").textContent = Math.round(Math.abs(s.v) * 3.6);
  $("travelMode").textContent = walking ? "ON FOOT" : "AUTO-RICKSHAW";
  $("velocityLabel").textContent = "KM/H";
  $("interact").textContent = atStop(s, t)
    ? t.walk
      ? "E · Interact"
      : walking
        ? "E · Enter auto"
        : stopped(s)
          ? "E · " + t.action
          : "Slow down"
    : walking
      ? "E · Enter / interact"
      : "E · Exit auto";
  if (tripEnded && t?.curb && !walking && !atStop(s, t)) {
    $("objective").textContent =
      mode === "auto" ? "Fare complete · +₹150" : "Delivered · +₹120";
    $("detail").textContent = "Drive back to the pickup or start another trip.";
    $("guide").textContent = "New trip";
  } else if (transfer) {
    const phase =
      mode === "auto"
        ? stage
          ? "Passenger getting out"
          : "Passenger boarding"
        : stage
          ? "Delivering parcel"
          : "Loading parcel";
    $("objective").textContent = phase;
    $("detail").textContent = "Please wait at the curb.";
    $("interact").textContent = "In progress";
  } else if (guide) {
    $("detail").textContent =
      "Following the road. Brake or steer to take over.";
  } else if (t?.curb && atStop(s, t) && stopped(s) && !walking) {
    $("detail").textContent =
      "Stopped at the curb. " + t.action + " to continue.";
  }
  if (touchControls.matches) {
    const button = $("interact"),
      detail = $("detail");
    button.textContent = button.textContent.replace(/^E · /, "");
    if (!transfer && !guide && !tripEnded) {
      if (t?.walk)
        detail.textContent = "Walk to the gold marker, then tap Interact.";
      if (t?.curb && !atStop(s, t))
        detail.textContent =
          "Stop at the gold marker, then tap " + t.action + ".";
      if (walking && t?.curb)
        detail.textContent = "Return to the auto and tap Enter auto.";
    }
  }
  $("district").textContent =
    Math.abs(s.x) < 152
      ? "Atal Bridge"
      : Math.hypot(s.x - stall.x, s.z - stall.z) < 23
        ? "Chai Kitli"
        : s.x < -249
          ? "Riverfront Road"
          : s.x > 150
            ? "East Riverfront"
            : "West Riverfront";
  if (mode === "city" && started) city.hud();
  $("notice").textContent = notice;
  $("notice").classList.toggle("show", now < noticeUntil);
}
function audioToggle() {
  if (!settings.sound) {
    let Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    try {
      audioCtx = audioCtx || new Audio();
      audioCtx.resume();
      if (!osc) {
        osc = audioCtx.createOscillator();
        osc.type = "triangle";
        gain = audioCtx.createGain();
        gain.gain.value = 0;
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start();
      }
      settings.sound = true;
    } catch {}
  } else {
    settings.sound = false;
    if (gain) gain.gain.setValueAtTime(0, audioCtx.currentTime);
  }
  $("sound").textContent = "Sound: " + (settings.sound ? "on" : "off");
}
function update(dt) {
  if (saga.active) {
    if (saga.driving) {
      totalTime += dt;
      saga.step(dt);
      if (settings.sound && gain) {
        gain.gain.setTargetAtTime(
          saga.driving ? (saga.quiet ? 0.007 : 0.022) : 0,
          audioCtx.currentTime,
          0.055,
        );
        osc.frequency.setTargetAtTime(
          42 + saga.speed * 5,
          audioCtx.currentTime,
          0.11,
        );
      }
    }
    return;
  }
  totalTime += dt;
  if (!started) return;
  if (mode === "city") {
    city.step(dt);
    walking = city.foot;
    transfer = city.event;
    if (settings.sound && gain) {
      gain.gain.setTargetAtTime(
        walking || city.panel || document.body.classList.contains("photo")
          ? 0
          : 0.024,
        audioCtx.currentTime,
        0.07,
      );
      osc.frequency.setTargetAtTime(
        (city.current === 1 ? 65 : 41) + Math.abs(active().v) * 5,
        audioCtx.currentTime,
        0.09,
      );
    }
    return;
  }
  if (tripEnded && atStop(auto, target())) tripEnded = false;
  yieldTraffic(traffic, auto, dt);
  peds.forEach((p) => pedestrianStep(p, dt));
  if (after) {
    after.t += dt;
    if (after.t > 6) after = null;
  }
  if (transfer) {
    if (advanceTransfer(transfer, dt)) completeStop();
  } else if (walking) stepWalk(walk, keys, dt, map);
  else {
    if (keys.up || keys.left || keys.right || keys.down || keys.brake)
      guide = false;
    const assist = guide && laneAssist(auto, target());
    if (guide && !assist) {
      guide = false;
      show("Manual driving");
    }
    if (assist?.done) {
      guide = false;
      auto.v = 0;
      show("At the curb. " + target().action + ".");
    } else
      stepVehicle(auto, assist ? { guide: assist } : keys, dt, map, traffic);
  }
  view.tick(dt, Math.abs(active().v) > 0.4);
  if (settings.sound && gain) {
    gain.gain.setTargetAtTime(walking ? 0 : 0.028, audioCtx.currentTime, 0.1);
    osc.frequency.setTargetAtTime(
      42 + Math.abs(auto.v) * 5,
      audioCtx.currentTime,
      0.1,
    );
  }
}
function tick(now) {
  let dt = Math.min((now - last) / 1000, 0.12);
  last = now;
  while (dt > 0) {
    let d = Math.min(dt, 0.025);
    update(d);
    dt -= d;
  }
  if (saga.active) {
    try {
      saga.frame(renderer, now, totalTime, fc, fw, fh, mc, localMap);
    } catch (err) {
      if (!renderer) throw err;
      console.error(err);
      renderer = null;
      world.hidden = true;
      fallback.hidden = false;
      resizeFallback();
      $("graphicsBadge").classList.remove("hidden");
      $("graphicsBadge").textContent = "Map mode · 3D scene unavailable";
    }
    requestAnimationFrame(tick);
    return;
  }
  if (started && mode === "city" && city.panel) {
    requestAnimationFrame(tick);
    return;
  }
  // The menu is static. Redraw after changing mode or resizing.
  if (!started && tick.menuPainted) {
    requestAnimationFrame(tick);
    return;
  }
  tick.menuPainted = !started;
  if (mode === "city") {
    walking = city.foot;
    transfer = city.event;
  }
  let s = active(),
    st = target();
  if (renderer) {
    try {
      renderer.render(
        {
          ...s,
          walk: walking,
          mode: mode === "city" ? city.mode : mode,
          garage:
            mode === "city" && started
              ? { rides: city.rides, current: city.current }
              : null,
          steer: Number(keys.right) - Number(keys.left),
          stage: mode === "city" ? city.stage : stage,
          transfer,
          after,
          braking: keys.brake || keys.down || !!transfer,
          menu: !started,
        },
        auto,
        traffic,
        peds,
        st,
        settings,
        totalTime,
      );
    } catch (e) {
      console.error(e);
      renderer = null;
      world.hidden = true;
      fallback.hidden = false;
      resizeFallback();
      $("graphicsBadge").classList.remove("hidden");
      $("graphicsBadge").textContent = "Map mode · 3D render error";
    }
  }
  if (!renderer) {
    $("camera").hidden = $("weather").hidden = $("quality").hidden = true;
  }
  if (!renderer) drawMap(fc, fw, fh, s, Math.max(1.1, Math.min(fw, fh) / 135));
  if (started && (!tick.nextMap || now > tick.nextMap)) {
    drawMap(
      mc,
      nmap.width,
      nmap.height,
      localMap || mode === "city" ? s : null,
      mode === "city" ? (walking ? 3 : 1.39) : localMap ? 2.12 : null,
    );
    tick.nextMap = now + 90;
  }
  updateUI(now);
  requestAnimationFrame(tick);
}
const keymap = {
  ArrowUp: "up",
  w: "up",
  ArrowDown: "down",
  s: "down",
  ArrowLeft: "left",
  a: "left",
  ArrowRight: "right",
  d: "right",
  Shift: "shift",
  " ": "brake",
};
addEventListener("keydown", (e) => {
  if (saga.active) {
    const k = e.key.toLowerCase();
    if (
      ["f", "e", "escape"].includes(k) ||
      (saga.panel && k === " " && $("kiteNeedle"))
    ) {
      e.preventDefault();
      if (!e.repeat) saga.input(k);
      return;
    }
    if (saga.panel) return;
  }
  if (!saga.active && started && mode === "city") {
    const key = e.key.toLowerCase();
    if (["m", "f", "h", "escape", "e"].includes(key)) {
      e.preventDefault();
      if (e.repeat) return;
      if (document.body.classList.contains("photo")) return city.photo();
      if (city.panel) return city.close();
      if (key === "e") return city.interact();
      if (key === "h") return city.photo();
      if (key === "f") return city.vehicles();
      return city.atlas();
    }
    if (city.panel) return;
  }
  if (started && !e.repeat && e.key.toLowerCase() === "m") switchMap();
  if (started && !e.repeat && e.key.toLowerCase() === "f") toggleGuide();
  if (started && e.key.toLowerCase() === "r") view.home();
  let k = keymap[e.key] || keymap[e.key.toLowerCase()];
  if (started && k) {
    e.preventDefault();
    keys[k] = true;
  } else if (started && !e.repeat && e.key.toLowerCase() === "e") interaction();
  else if (started && !e.repeat && e.key.toLowerCase() === "c") camera();
});
addEventListener("keyup", (e) => {
  let k = keymap[e.key] || keymap[e.key.toLowerCase()];
  if (k) keys[k] = false;
});
addEventListener("blur", () =>
  Object.keys(keys).forEach((k) => (keys[k] = false)),
);
document.querySelectorAll("[data-key]").forEach((el) => {
  let k = el.dataset.key;
  el.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    el.setPointerCapture(e.pointerId);
    keys[k] = true;
    el.classList.add("active");
  });
  let release = () => {
    keys[k] = false;
    el.classList.remove("active");
  };
  ["pointerup", "pointercancel", "lostpointercapture"].forEach((t) =>
    el.addEventListener(t, release),
  );
});
document
  .querySelectorAll("[data-mode]")
  .forEach((b) => (b.onclick = () => begin(b.dataset.mode)));
$("interact").onclick = () =>
  saga.active
    ? saga.interact()
    : mode === "city"
      ? city.interact()
      : interaction();
$("restart").onclick = () =>
  saga.active ? saga.help() : mode === "city" ? city.atlas() : begin(mode);
$("guide").onclick = () =>
  saga.active
    ? saga.cruise()
    : mode === "city"
      ? city.vehicles()
      : toggleGuide();
$("quality").textContent = "Graphics · " + settings.quality;
$("quality").onclick = () => {
  const options = ["Low", "Medium", "High", "Ultra"];
  settings.quality =
    options[(options.indexOf(settings.quality) + 1) % options.length];
  $("quality").textContent = "Graphics · " + settings.quality;
};

$("menuBtn").onclick = () => {
  if (saga.active) return saga.pause();
  if (mode === "city") {
    city.exit();
    mode = "free";
    walking = false;
  }
  started = false;
  tick.menuPainted = false;
  guide = false;
  transfer = after = null;
  if (gain) gain.gain.setTargetAtTime(0, audioCtx.currentTime, 0.04);
  auto.v = 0;
  Object.keys(keys).forEach((k) => (keys[k] = false));
  document.body.classList.remove("playing");
  $("menu").classList.remove("hidden");
};
function camera() {
  view.home();
  settings.first = !settings.first;
  $("camera").textContent = "Camera: " + (settings.first ? "first" : "third");
  if (renderer) renderer.initial = true;
  else show("3D camera requires a WebGL 2 browser.");
}
$("camera").onclick = camera;
$("time").onclick = () => {
  const options = ["morning", "afternoon", "sunset", "night"];
  settings.time = options[(options.indexOf(settings.time) + 1) % 4];
  $("time").textContent = "Time: " + settings.time;
};
$("weather").onclick = () => {
  settings.weather = settings.weather === "clear" ? "rain" : "clear";
  $("weather").textContent = "Weather: " + settings.weather;
};
$("sound").onclick = audioToggle;
const city = openDistrict({
  map,
  settings,
  keys,
  auto,
  walk,
  traffic,
  peds,
  found,
  show,
  save,
  draw: drawMap,
  paintShop,
  spend: (price) => {
    if (cash < price) return false;
    cash -= price;
    return true;
  },
  wallet: () => cash,
  earn: (fare) => {
    cash += fare;
    trips++;
    save();
  },
  refresh: (snap = true) => {
    last = performance.now();
    tick.nextMap = 0;
    if (snap && renderer) renderer.initial = true;
  },
});
let previousTap = -1000;
for (const surface of [world, fallback])
  surface.addEventListener("pointerup", () => {
    const t = performance.now();
    if (t - previousTap < 330 && document.body.classList.contains("photo"))
      city.photo();
    previousTap = t;
  });
const saga = createCampaign({
  settings,
  keys,
  start() {
    started = true;
    view.home();
    if (renderer) {
      renderer.initial = true;
      renderer.lastTime = "";
    }
  },
  refresh() {
    last = performance.now();
  },
  mute() {
    if (gain) gain.gain.setTargetAtTime(0, audioCtx.currentTime, 0.045);
  },
  leave() {
    started = false;
    tick.menuPainted = false;
    view.home();
    $("interact").hidden = false;
    $("detail").classList.remove("redlight");
    if (renderer) {
      renderer.initial = true;
      renderer.lastTime = "";
    }
  },
});
initRenderer();
if (!renderer)
  $("camera").hidden = $("weather").hidden = $("quality").hidden = true;
requestAnimationFrame(tick);
