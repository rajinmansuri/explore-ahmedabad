// Free play runs on the same district and save wallet as the Riverfront activities.
import { streets, distance } from "./streets.mjs";
import {
  canWalk,
  canDrive,
  closestOnRoad,
  stepWalk,
  stepVehicle,
  yieldTraffic,
} from "./sim.mjs";
import { atStop, stopped } from "./stops.mjs";
import { beginTransfer, advanceTransfer, localPoint } from "./journey.mjs";
import { pedestrianStep } from "./actors.mjs";
const $ = (id) => document.getElementById(id);
const btn = (code, label, primary = false) =>
  '<button data-city="' +
  code +
  '" class="' +
  (primary ? "sun" : "") +
  '">' +
  label +
  "</button>";
const names = ["Auto", "Scooter", "Hatchback"];
export function openDistrict({
  map,
  settings,
  keys,
  auto,
  walk,
  traffic,
  peds,
  found,
  show,
  earn,
  wallet,
  save,
  draw,
  refresh,
  paintShop,
  spend,
}) {
  let book,
    current = 0,
    foot = false,
    panel = false,
    job = null,
    stage = 0,
    event = null,
    pin = null,
    route = [],
    last = null,
    near = "",
    narrator = null,
    clock = 0;
  const rides = [auto, {}, {}],
    view = settings.view;
  let oldDriver;
  function clear() {
    for (const k in keys) keys[k] = false;
  }
  function enter() {
    book ??= streets(map);
    oldDriver = settings.driver;
    settings.driver = paintShop;
    document.body.classList.add("openCity");
    $("restart").textContent = "City map";
    $("interact").hidden = false;
    $("streetNote").textContent =
      "WASD move  ·  Space brake  ·  E interact  ·  F vehicles  ·  M city map  ·  H photo";
    $("camera").textContent = "Camera: third";
    settings.first = false;
    near = "";
    job = event = pin = null;
    stage = 0;
    clock = 0;
    route = [];
    last = null;
    narrator = null;
    arrive(0);
  }
  function exit() {
    settings.driver = oldDriver;
    close();
    document.body.classList.remove("openCity", "photo");
    $("restart").textContent = "Reset";
    $("streetNote").textContent =
      "WASD move · Space brake · Drag to look · C camera · M map";
    $("guide").classList.remove("on");
    $("interact").disabled = false;
    $("interact").hidden = false;
    $("sheet").setAttribute("aria-label", "The Last Kite");
    $("mapTitle").textContent = "NEARBY";
  }
  function spawn(i, base, d) {
    let t = localPoint(base, 0, d);
    if (!canDrive(map, t.x, t.z)) {
      const q = closestOnRoad(map, t.x, t.z);
      t = { x: q.x, z: q.z };
    }
    Object.assign(rides[i], { x: t.x, z: t.z, a: base.a, v: 0 });
  }
  function arrive(i) {
    const t = book.locations[i];
    pin = null;
    route = [];
    current = 0;
    foot = false;
    narrator = null;
    spawn(0, t, 0);
    spawn(1, t, 5.4);
    spawn(2, t, 11.2);
    if (i === 2) auto.a = -1.35;
    if (i === 5) auto.a = 2.15;
    if (i === 3) auto.a = 2.5;
    view.home();
    view.yaw = [-1.03, -0.37, -0.003, 0, -0.32, 0.73][i] ?? -0.33;
    view.zoom = i === 0 ? 0.77 : i === 5 ? 1.21 : i === 2 ? 1.15 : 1;
    view.pitch =
      i === 0 ? -0.105 : i === 2 ? -0.272 : i === 5 ? -0.269 : -0.061;
    near = t.name;
    clock = 0;
    refresh();
    mark(t);
    show(
      i === 0
        ? "Kitli Lane   /   Drive, walk or open the city map."
        : t.name + "   /   " + t.hint,
    );
  }
  function mark(t) {
    if (!found.has(t.id)) {
      found.add(t.id);
      save();
      return true;
    }
  }
  const active = () => (foot ? walk : rides[current]);
  const objective = () => (job ? (stage ? job.to : job.from) : pin);
  function targetRoute() {
    const a = active(),
      t = objective();
    if (!t) {
      route = [];
      return;
    }
    if (foot || distance(a, t) < 14) {
      route = [
        [a.x, a.z],
        [t.x, t.z],
      ];
      last = null;
    } else if (!last || distance(last, a) > 8 || last.t !== t) {
      route = book.route(a, t);
      last = { x: a.x, z: a.z, t };
    } else route[0] = [a.x, a.z];
  }
  function close() {
    panel = false;
    $("paper").hidden = true;
    document.body.classList.remove("reading");
    $("sheet").classList.remove("streetbook");
    clear();
    refresh(false);
  }
  function open(title, body) {
    if (event) return;
    panel = true;
    clear();
    document.body.classList.remove("photo");
    document.body.classList.add("reading");
    $("paper").hidden = false;
    const el = $("sheet");
    el.setAttribute("aria-label", title);
    el.classList.add("streetbook");
    el.innerHTML =
      "<header><b>AMD / OPEN CITY</b><em>₹" +
      wallet() +
      " &nbsp; · &nbsp; " +
      discovered() +
      " / 10 stops</em></header><h2>" +
      title +
      "</h2>" +
      body +
      '<div class="rowEnd">' +
      btn("back", "Back to street", true) +
      "</div>";
    el.scrollTop = 0;
    $("paper").scrollTop = 0;
  }
  function discover(i) {
    return found.has("city-" + i);
  }
  function discovered() {
    return book.locations.filter((t, i) => discover(i)).length;
  }
  function atlas() {
    const a = active(),
      t = objective();
    open(
      "Where to?",
      '<div class="cityTabs">' +
        btn("work", "Find work") +
        btn("rides", "Vehicles") +
        btn("shop", "Workshop") +
        btn("photo", "Photo mode") +
        btn("help", "Controls") +
        "</div>" +
        '<div class="atlasLayout"><div><canvas width="650" height="560" id="boardMap" aria-label="Street map, tap to mark a road"></canvas><p class="small">' +
        (job
          ? "Finish or cancel the job to change destinations."
          : "Tap any street to set a pin. Travel takes your vehicles along.") +
        "</p>" +
        (job
          ? btn("cancel", "Cancel job")
          : t
            ? btn("clear", "Clear pin")
            : "") +
        '</div><div class="places">' +
        book.locations
          .map(
            (p, i) =>
              "<div><b>" +
              (i + 1) +
              "</b><span>" +
              p.name +
              "<small>" +
              (discover(i) ? "Visited  ·  " : "") +
              Math.round(distance(p, a)) +
              " m</small></span>" +
              (!job ? btn("pin" + i, "Pin") + btn("go" + i, "Travel") : "") +
              "</div>",
          )
          .join("") +
        "</div></div>",
    );
    const canvas = $("boardMap"),
      ctx = canvas.getContext("2d");
    draw(ctx, 650, 560);
    const [x, z, u, v] = map.bounds,
      k = 0.96 * Math.min(650 / (u - x), 560 / (v - z));
    for (const [i, p] of book.locations.entries()) {
      const dx = 325 + (p.x - (x + u) / 2) * k,
        dz = 280 + (p.z - (z + v) / 2) * k;
      ctx.fillStyle = discover(i) ? "#087363" : "#193c43";
      ctx.beginPath();
      ctx.arc(dx, dz, 11, 0, 7);
      ctx.fill();
      ctx.font = "bold 12px Arial";
      ctx.fillStyle = "#fff6dd";
      ctx.textAlign = "center";
      ctx.fillText(i + 1, dx, dz + 4);
    }
    ctx.fillStyle = "#d84322";
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(
      325 + (a.x - (x + u) / 2) * k,
      280 + (a.z - (z + v) / 2) * k,
      5,
      0,
      7,
    );
    ctx.fill();
    ctx.stroke();
    canvas.onclick = (e) => {
      if (job) return;
      const r = canvas.getBoundingClientRect(),
        px = (x + u) / 2 + (((e.clientX - r.left) / r.width - 0.5) * 650) / k,
        pz = (z + v) / 2 + (((e.clientY - r.top) / r.height - 0.5) * 560) / k;
      const site = book.locations.find(
        (q) => distance(q, { x: px, z: pz }) < 11 / k,
      );
      const { curb, ...custom } = book.bay(px, pz, "Pinned street");
      pin = site || custom;
      last = null;
      close();
      show("Route set  ·  " + pin.name);
    };
  }
  function workshop(note = "") {
    const fabrics = ["Teal", "Rust", "Violet", "Cream", "Mustard"];
    const shades = [
      "River green",
      "Peacock blue",
      "Brick red",
      "Jamun violet",
      "Saffron gold",
    ];
    open(
      "Workshop",
      '<p class="small">Each new auto paint costs ₹120. Keep unlocked colours and change shirts for free. These changes apply to Open City.</p>' +
        (note ? '<p class="tip">' + note + "</p>" : "") +
        '<div class="places">' +
        shades
          .map(
            (shade, i) =>
              "<div><span>" +
              shade +
              "</span>" +
              btn(
                "colour" + i,
                paintShop.color === i
                  ? "On auto"
                  : paintShop.unlocked.includes(i)
                    ? "Paint auto"
                    : "Buy · ₹120",
                paintShop.color === i,
              ) +
              btn(
                "shirt" + i,
                paintShop.coat === i ? "Wearing" : fabrics[i] + " shirt",
                paintShop.coat === i,
              ) +
              "</div>",
          )
          .join("") +
        "</div>" +
        btn("work", "Find work"),
    );
  }
  function offers() {
    open(
      "Pick a shift",
      job
        ? "<p>" +
            job.client +
            " · " +
            job.dest +
            " · ₹" +
            job.fare +
            "</p>" +
            btn("cancel", "Cancel job")
        : '<p class="small">Use the auto. Stop beside the gold marker at both ends. Steering is yours.</p><div class="places">' +
            book.jobs
              .map(
                (j, i) =>
                  "<div><span>" +
                  j.client +
                  " → " +
                  j.dest +
                  "<small>" +
                  (j.type === "auto" ? "Passenger" : "Parcel") +
                  " · " +
                  Math.round(distance(active(), j.from)) +
                  " m to pickup</small></span>" +
                  btn("take" + i, "₹" + j.fare + " · Accept", true) +
                  "</div>",
              )
              .join("") +
            "</div>",
    );
  }
  function vehicles() {
    open(
      "Your vehicles",
      '<p class="small">Walk up to a vehicle to enter it. When stopped, you can also switch here. Your previous vehicle stays at that spot.</p><div class="places">' +
        rides
          .map(
            (r, i) =>
              "<div><span>" +
              names[i] +
              "<small>" +
              Math.round(distance(active(), r)) +
              " m away</small></span>" +
              (current === i && !foot
                ? "Driving"
                : job && i !== 0
                  ? "On a job"
                  : btn("use" + i, "Switch", true)) +
              "</div>",
          )
          .join("") +
        "</div>",
    );
  }
  function switchTo(i) {
    if (event || (job && i !== 0)) return;
    if (!foot && !stopped(active())) {
      close();
      return show("Brake to a stop before switching.");
    }
    // Keep other vehicles at their parked positions. Selecting a distant vehicle moves the player to it.
    if (!foot) active().v = 0;
    current = i;
    foot = false;
    active().v = 0;
    view.home();
    last = null;
    close();
    refresh();
    show(names[i] + "  ·  E to get out");
  }
  function photo() {
    if (panel) close();
    if (document.body.classList.contains("photo")) clear();
    document.body.classList.toggle("photo");
  }
  function choose(k) {
    if (!panel) return;
    if (k === "back") return close();
    if (k === "work") return offers();
    if (k === "shop") return workshop();
    if (/^colour[0-4]$/.test(k)) {
      const n = Number(k.at(-1));
      if (!paintShop.unlocked.includes(n)) {
        if (!spend(120))
          return workshop("You need ₹120. Pick up a fare or make a delivery.");
        paintShop.unlocked.push(n);
      }
      paintShop.color = n;
      save();
      return workshop("Auto repainted.");
    }
    if (/^shirt[0-4]$/.test(k)) {
      paintShop.coat = Number(k.at(-1));
      save();
      return workshop("Shirt changed.");
    }
    if (k === "rides") return vehicles();
    if (k === "photo") return photo();
    if (k === "help")
      return open(
        "Street controls",
        '<p>W / S accelerate and reverse. A / D steer. Space brakes. E enters, exits and interacts. Shift runs on foot. Drag to look and use the wheel or pinch to zoom.</p><p>F opens vehicles. M opens the city map. C changes view. H hides controls for a photo. Esc returns. On a phone, use the arrows, hold Brake while walking to run, and double tap the view to leave photo mode.</p><p class="tip">The gold line suggests a route. The streets use a simplified map. You control turns and parking. Orange dots mark your vehicles.</p>',
      );
    if (k === "cancel") {
      job = null;
      stage = 0;
      route = [];
      show("Job cancelled");
    }
    if (k === "clear") pin = null;
    if (k.startsWith("use")) return switchTo(+k.slice(3));
    if (k.startsWith("go") && !job) {
      close();
      return arrive(+k.slice(2));
    }
    if (k.startsWith("pin") && !job) {
      pin = book.locations[+k.slice(3)];
      show("Route set  ·  " + pin.name);
    }
    if (k.startsWith("take") && !job) {
      if (!foot && current !== 0) {
        close();
        return show("Switch to your auto to take a job.");
      }
      job = book.jobs[+k.slice(4)];
      pin = null;
      stage = 0;
      show(job.from.name + "  ·  ₹" + job.fare);
    }

    last = null;
    close();
  }
  $("sheet").addEventListener("click", (e) => {
    const b = e.target.closest("[data-city]");
    if (b) choose(b.dataset.city);
  });
  function nearbyVehicle() {
    let id = -1,
      best = 3.14;
    rides.forEach((r, i) => {
      let d = distance(r, walk);
      if (d < best && (!job || i === 0)) {
        id = i;
        best = d;
      }
    });
    return id;
  }
  function talk() {
    if (!narrator) return false;
    const i = narrator.id;
    const lines = [
      [
        "Meera · tea seller",
        "You can see two different bridges from here. Leave the auto on the road and walk over Atal Bridge.",
        "8",
      ],
      [
        "Farid · mechanic",
        "Take the road deck beside Old Ellis Bridge. Look left or right at the steel arches.",
        "1",
      ],
      [
        "Nisha · student",
        "Have you seen the folds on Tagore Hall? They catch the evening light.",
        "5",
      ],
      [
        "Irfan · trader",
        "I am heading back to Jamalpur. Look for the fruit stalls by the market.",
        "3",
      ],
      [
        "Dev · photographer",
        "Go to the square east of Bhadra Fort and look up at the clock.",
        "2",
      ],
    ];
    const [who, say, j] = lines[(i + lines.length) % lines.length];
    open(
      who,
      '<p class="lead">“' +
        say +
        '”</p><div class="cityTabs">' +
        (job ? "" : btn("pin" + j, "Mark " + book.locations[j].name)) +
        btn("work", "Ask about work") +
        "</div>",
    );
    return true;
  }
  function interact() {
    if (event || panel) return;
    if (foot) {
      const id = nearbyVehicle();
      if (id >= 0) return switchTo(id);
      if (talk()) return;
      if (!job) {
        pin = { ...rides[current], name: "Parked " + names[current] };
        last = null;
      }
      return show("Move closer to a person or vehicle.");
    }
    if (!stopped(active())) return show("Brake to a stop first.");
    active().v = 0;
    if (job && atStop(auto, objective())) {
      event = beginTransfer(job.type, stage, auto, objective());
      return;
    }
    const a = active();
    for (const d of [-1.91, 1.91, -2.65, 2.65]) {
      const p = localPoint(a, d, 0);
      if (!canWalk(map, p.x, p.z)) continue;
      Object.assign(walk, { ...p, v: 0, a: a.a });
      foot = true;
      view.home();
      refresh();
      return show("On foot  ·  Approach people to talk");
    }
    show("Move to a wider spot to get out.");
  }
  function step(dt) {
    if (panel || document.body.classList.contains("photo")) return;
    clock += dt;
    const a = active();
    if (event) {
      if (advanceTransfer(event, dt)) {
        event = null;
        if (stage) {
          last = null;
          route = [];
          earn(job.fare);
          show("Job complete   /   +₹" + job.fare);
          job = null;
          stage = 0;
        } else {
          stage = 1;
          last = null;
          show("Head to " + job.dest);
        }
      }
    } else if (foot) {
      const p = { ...walk };
      stepWalk(walk, keys.brake ? { ...keys, shift: true } : keys, dt, map);
      if (
        rides.some((r) => distance(r, walk) < 1.09) ||
        traffic.some((r) => distance(r, walk) < 1.24)
      ) {
        walk.x = p.x;
        walk.z = p.z;
        walk.v = 0;
      }
    } else {
      const prev = a.v;
      const before = { x: a.x, z: a.z };
      stepVehicle(
        a,
        keys,
        dt,
        map,
        [...traffic, ...rides.filter((r) => r !== a)],
        current,
      );
      if (
        peds.some(
          (p) => distance(a, p) < 1.18 && distance(before, p) > distance(a, p),
        )
      ) {
        a.x = before.x;
        a.z = before.z;
        a.v = 0;
      }
      if (Math.abs(prev) > 6 && Math.abs(a.v) < 2 && clock > 1) {
        show("Road blocked  ·  Reverse and steer away");
        clock = 0;
      }
    }
    view.tick(dt, Math.abs(a.v) > 0.26);
    if (!last && objective()) targetRoute();
    if (clock > 0.39) {
      clock = 0;
      near =
        closestOnRoad(map, a.x, a.z, (r) => !!r.name).road?.name || "Sabarmati";
      near = near.replace(/Sabarmati Riverfront road/i, "Riverfront Road");
      const place = book.locations.find((p) => distance(a, p) < 18);
      if (place) near = place.name;
      if (place && mark(place))
        show(
          "Discovered  ·  " + place.name + "   /   " + discovered() + " of 10",
        );
      if (pin && distance(a, pin) < 5) {
        show(pin.name + "  /  " + (pin.hint || "You have arrived"));
        pin = null;
      }
      targetRoute();
    }
    narrator = null;
    if (foot) {
      for (let i = 0; i < peds.length; i++)
        if (distance(walk, peds[i]) < 2.8) {
          narrator = { id: i, agent: peds[i] };
          break;
        }
      if (distance(walk, { x: -168, z: 26 }) < 4.3) narrator = { id: 0 };
      if (distance(walk, { x: -274, z: 103 }) < 2.6) narrator = { id: 1 };
    }
    for (const p of peds) {
      if (narrator?.agent === p) {
        p.pace = 0;
        p.a = Math.atan2(walk.x - p.x, p.z - walk.z);
        continue;
      }
      const { x, z, t } = p;
      pedestrianStep(p, dt);
      if (
        !canWalk(map, p.x, p.z) ||
        rides.some(
          (r) =>
            distance(p, r) < 1.37 && distance(p, r) < distance({ x, z }, r),
        )
      ) {
        p.x = x;
        p.z = z;
        p.t = t;
        p.direction *= -1;
        p.pause = 0.51;
        p.a += Math.PI;
        p.pace = 0;
      }
    }
    yieldTraffic(
      traffic,
      auto,
      dt,
      foot ? [walk, rides[1], rides[2]] : rides.slice(1),
    );
  }
  function hud() {
    const a = active(),
      t = objective(),
      close = t && job && atStop(auto, t);
    $("district").textContent = near;
    $("gameMode").textContent = job
      ? "ON THE JOB  /  ₹" + job.fare
      : "OPEN CITY";
    $("objective").textContent = t ? t.name : "Ahmedabad";
    $("detail").textContent = event
      ? "Please wait for the handoff."
      : t
        ? job
          ? foot
            ? "Return to your auto."
            : "Stop at the gold marker to " + t.action.toLowerCase() + "."
          : "Follow the gold line or explore."
        : "Open the city map for places and jobs.";
    $("dist").textContent = t
      ? Math.round(distance(t, a)) + " m"
      : discovered() + " / 10 stops";
    $("progress").textContent = "";
    if (t && !foot && route.length > 2) {
      let len = 0,
        aim = null;
      for (let i = 1; i < route.length; i++) {
        len += Math.hypot(
          route[i][0] - route[i - 1][0],
          route[i][1] - route[i - 1][1],
        );
        if (len > 15 && !aim) aim = route[i];
      }
      if (aim && distance(a, t) > 18) {
        const delta = Math.atan2(aim[0] - a.x, a.z - aim[1]) - a.a;
        const angle = Math.atan2(Math.sin(delta), Math.cos(delta));
        $("progress").textContent =
          Math.abs(angle) > 2.35
            ? "Turn back"
            : Math.abs(angle) < 0.31
              ? "↑ Ahead"
              : angle > 0
                ? "↗ Right"
                : "↖ Left";
        $("dist").textContent = Math.round(len) + " m";
      }
    }
    $("cash").textContent = "₹" + wallet();
    $("travelMode").textContent = foot ? "ON FOOT" : names[current];
    $("guide").hidden = false;
    $("guide").textContent = "Vehicles";
    $("interact").disabled = !!event;
    const id = foot ? nearbyVehicle() : -1;
    $("interact").textContent = event
      ? "Please wait"
      : foot
        ? id >= 0
          ? "Enter " + names[id]
          : narrator
            ? "Talk"
            : "Find ride"
        : close
          ? t.action
          : "Get out";
    $("mapTitle").textContent = "CITY MAP";
  }
  return {
    enter,
    exit,
    step,
    active,
    hud,
    atlas,
    interact,
    vehicles,
    photo,
    close,
    objective,
    get mode() {
      return job?.type || "city";
    },
    get event() {
      return event;
    },
    get foot() {
      return foot;
    },
    get panel() {
      return panel;
    },
    get rides() {
      return rides;
    },
    get current() {
      return current;
    },
    get stage() {
      return stage;
    },
    get route() {
      return route;
    },
  };
}
