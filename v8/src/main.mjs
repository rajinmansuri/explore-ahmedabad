import { makeWorld, merchants, distance, clamp } from "../../v6/src/world.mjs";
import { Evening, SAVE } from "./game.mjs";
import { SAVE as OLD_SAVE } from "../../v7/src/game.mjs";
import { players, outfits } from "../../v7/src/wardrobe.mjs";
import { StreetView } from "./view.mjs";
import { Hud } from "./hud.mjs";
import { Input, defaults as keys } from "../../v6/src/input.mjs";
import { Clock, models } from "../../v6/src/motion.mjs";
import { Sound } from "./sound.mjs";
import { loadMap } from "../../v6/src/source.mjs";
import { garageState, garageMenu, workshop } from "./garage.mjs";
import { specs } from "./chassis.mjs";
const defaults = {
  ...keys,
  leftLamp: "KeyQ",
  rightLamp: "KeyX",
  hazards: "KeyB",
};

const $ = (id) => document.getElementById(id);
const OPTIONS = SAVE + ".options";
const read = (key) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const write = (key, value) => {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
};
function preferences() {
  const s = {
    quality: innerWidth < 900 ? "Low" : "Medium",
    sensitivity: 1,
    steering: 1,
    gyro: false,
    haptics: true,
    sound: true,
    bindings: { ...defaults },
  };
  try {
    const data = JSON.parse(read(OPTIONS));
    if (["Low", "Medium", "High"].includes(data.quality))
      s.quality = data.quality;
    for (const k of ["sensitivity", "steering"])
      if (Number.isFinite(data[k])) s[k] = clamp(data[k], 0.25, 2);
    for (const k of ["gyro", "haptics", "sound"])
      if (typeof data[k] === "boolean") s[k] = data[k];
    const keys = Object.keys(defaults);
    if (
      keys.every(
        (k) =>
          typeof data.bindings[k] === "string" &&
          /^[A-Za-z0-9]+$/.test(data.bindings[k]),
      ) &&
      new Set(keys.map((k) => data.bindings[k])).size === keys.length
    )
      s.bindings = Object.fromEntries(keys.map((k) => [k, data.bindings[k]]));
  } catch {}
  return s;
}
const button = (action, title, main = false) =>
  '<button data-action="' +
  action +
  '" class="' +
  (main ? "primary" : "") +
  '">' +
  title +
  "</button>";
const actions = (...buttons) =>
  '<div class="actions">' + buttons.join("") + "</div>";
const row = (label, value) =>
  '<div class="row"><span>' +
  label +
  "</span><strong>" +
  value +
  "</strong></div>";
const heading = (type, title) =>
  "<small>" + type + "</small><h2>" + title + "</h2>";

async function start() {
  const settings = preferences(),
    sound = new Sound(),
    clock = new Clock();
  const [source] = await Promise.all([
    loadMap(),
    document.fonts?.load('bold 32px "District Gujarati"'),
  ]);
  $("progress").textContent = "Setting out the tea glasses…";
  await new Promise((r) =>
    requestAnimationFrame(() => requestAnimationFrame(r)),
  );
  const world = makeWorld(source);
  let g = new Evening(world),
    view = null;
  const hud = new Hud($("hud"), world);
  if (
    $("world").getContext("webgl2", {
      antialias: true,
      powerPreference: "high-performance",
    })
  )
    view = new StreetView($("world"), g);
  let mode = "title",
    last = 0,
    lastSave = 0,
    redraw = true,
    wardrobe = null,
    garage = null,
    trialReturn = null,
    wardrobeBack = "title",
    lastPortrait = 0,
    actorClock = 0,
    returnMode = "pause",
    saved = read(SAVE);
  const supported = saved && new Evening(world).restore(saved);
  if (!supported) saved = null;
  const legacy = read(OLD_SAVE);
  const canImport = legacy && new Evening(world).restore(legacy);
  const controls = new Input(
    document,
    settings,
    dispatch,
    (dx, dy) => {
      if (!mode || mode === "photo") {
        g.look(dx, dy);
        redraw = true;
      }
    },
    (scale) => {
      if (view) {
        view.zoom = clamp(view.zoom * scale, 0.62, 1.85);
        redraw = true;
      }
    },
  );
  const resize = () => {
    redraw = true;
  };
  window.addEventListener("resize", resize);
  const persist = () => {
    if (trialReturn) {
      g.dirty = false;
      lastSave = g.time;
      return true;
    }
    const data = g.save();
    const ok = write(SAVE, data);
    if (ok) saved = data;
    g.dirty = false;
    lastSave = g.time;
    return ok;
  };
  function show(next) {
    mode = next;
    controls.reset();
    clock.remainder = 0;
    redraw = true;
    $("knob").style.transform = "";
    document.body.classList.remove(
      "garage",
      "wardrobe",
      "title",
      "talk",
      "map",
      "photo",
      "confirm",
      "pause",
      "settings",
      "inventory",
      "phone",
      "keys",
    );
    if (next) document.body.classList.add(next);
    $("panel").hidden = !mode;
    $("touch").hidden = !!mode;
    $("seatHint").hidden = true;
    $("credit").hidden = mode === "photo";
    const k = controls.names;
    const back = button("resume", "Back to the street", true);
    let html = "";
    if (mode === "title") {
      html =
        '<small class="gu">અમદાવાદ &nbsp; / &nbsp; CHAPTER 08</small><h1>Amdavad <i>Diaries</i></h1><p>One cup of chai. A ride across Ellis Bridge. And a favour for a kite maker.</p>';
      if (!view)
        html += "<p>WebGL 2 is unavailable. The top-down map is playable.</p>";
      html += actions(
        saved
          ? button("load", "Continue evening", true)
          : button("new", "Start at the kitli", true),
        saved ? button("confirm", "New evening") : "",
        !saved && canImport ? button("import", "Bring in V7 save") : "",
        button("garage", "Garage & test drive"),
        button("wardrobe", "Character & clothing"),
        button("settings", "Settings"),
      );
    }
    if (mode === "garage") html = garageMenu(garage, button, actions, view);
    if (mode === "wardrobe") {
      const choices = (field, items) =>
        '<div class="swatches">' +
        items
          .map(
            (item, i) =>
              '<button data-action="' +
              field +
              "-" +
              i +
              '" aria-pressed="' +
              (wardrobe[field] === i) +
              '">' +
              (item.shirt
                ? '<i style="background:' + item.shirt + '"></i>'
                : "") +
              (item.name || item.label) +
              "</button>",
          )
          .join("") +
        "</div>";
      html =
        heading("Your evening   /   08", "Character") +
        choices("character", players) +
        choices("outfit", outfits) +
        (view
          ? actions(
              button("turn-left", "↶ Turn"),
              button("portrait", wardrobe.close ? "Full length" : "Portrait"),
              button("turn-right", "Turn ↷"),
            )
          : "<p>Character previews require WebGL 2.</p>") +
        actions(button("wear", "Apply", true), button("leave", "Cancel"));
    }
    if (mode === "confirm")
      html =
        heading("New evening", "Start over?") +
        "<p>This replaces your V8 evening. Earlier versions keep their saves.</p>" +
        actions(button("new", "Start over", true), button("title", "Cancel"));
    if (mode === "pause")
      html =
        heading(
          trialReturn
            ? "Test drive   /   Temporary"
            : "Amdavad Diaries   /   V8",
          g.location,
        ) +
        (!g.onFoot
          ? row(
              specs[g.player.kind].title,
              (g.player.metres / 1000).toFixed(2) +
                " km · " +
                g.player.fuel.toFixed(2) +
                " L",
            )
          : "") +
        "<p>" +
        (g.target?.title || "Explore at your own pace.") +
        "</p>" +
        actions(
          back,
          button("map", "Map"),
          button("phone", "Phone"),
          button("inventory", "Inventory"),
          trialReturn ? "" : button("wardrobe", "Character & clothing"),
          trialReturn ? "" : button("garage", "Garage"),
          trialReturn ? "" : button("save", "Save"),
          saved && !trialReturn ? button("load", "Load save") : "",
          button("settings", "Controls & settings"),
          view ? button("photo", "Photo mode") : "",
          button("time", g.night ? "Sunset" : "Night"),
          button("weather", g.weather === "rain" ? "Clear skies" : "Rain"),
          !g.onFoot
            ? button("lights", "Headlamp") +
                button("recover", "Recover") +
                button(
                  "service",
                  g.service.reserve
                    ? "Emergency 1 L • Free"
                    : "Repair & refuel • ₹" + g.service.cost,
                )
            : "",
          trialReturn
            ? button("finish", "End test drive")
            : button("home", "Save & title"),
        );
    if (mode === "phone")
      html =
        heading("Diary   /   Phone", g.night ? "Night shift" : "Golden hour") +
        row("Wallet", "₹" + g.money) +
        row(
          "Job",
          g.delivery === 0
            ? "Find Reva"
            : g.delivery === 1
              ? "Kite paper • ₹145"
              : "Delivered • +₹145",
        ) +
        "<p>" +
        (g.delivery === 2
          ? "Iqbal • The auto is just east of the arches. Stop at Nisha’s for bhaji pav."
          : g.delivery === 1
            ? "Reva • My stall is west of the gate. Take the paper along the line of carts to Iqbal."
            : "Jitu • The bike is parked on the northbound road, west of the stall. Follow the gold line to Bhadra.") +
        "</p>" +
        g.rides
          .map((r) =>
            row(
              models[r.kind].name,
              Math.round(distance(g.player, r)) +
                " m • " +
                (100 - r.damage) +
                "%",
            ),
          )
          .join("") +
        actions(
          button("map", "Map"),
          button("inventory", "Inventory"),
          button("settings", "Settings"),
          back,
        );
    if (mode === "inventory")
      html =
        heading("Belongings", "Inventory") +
        row("Cash", "₹" + g.money) +
        row("Parcel", g.delivery === 1 ? "Kite paper" : "None") +
        row("Cups of tea", g.tea) +
        row("People met", g.visits.filter(Boolean).length + " / 4") +
        row("Night market", g.arrived ? "Visited" : "Undiscovered") +
        actions(back);
    if (mode === "talk") {
      const d = g.dialog,
        m = merchants[d.i];
      html =
        "<small>" +
        m.name +
        "   /   " +
        m.shop +
        '</small><p class="quote">“' +
        d.line +
        "”</p><p>" +
        d.translation +
        "</p>" +
        actions(
          d.choice ? button("accept", d.choice, true) : "",
          button("bye", "Aavjo • Bye"),
        );
    }
    if (mode === "settings") {
      html =
        heading("Preferences", "Controls & settings") +
        '<label>Graphics<select data-setting="quality">' +
        ["Low", "Medium", "High"]
          .map(
            (q) =>
              "<option " +
              (settings.quality === q ? "selected" : "") +
              ">" +
              q +
              "</option>",
          )
          .join("") +
        "</select></label>" +
        ["sensitivity", "steering"]
          .map(
            (id, i) =>
              "<label>" +
              (i ? "Touch & stick steering" : "Camera sensitivity") +
              '<input type="range" min=".25" max="2" step=".05" value="' +
              settings[id] +
              '" data-setting="' +
              id +
              '"></label>',
          )
          .join("") +
        ["sound", "haptics", "gyro"]
          .map(
            (id, i) =>
              "<label>" +
              ["Engine & horn", "Touch vibration", "Tilt steering"][i] +
              '<input type="checkbox" data-setting="' +
              id +
              '" ' +
              (settings[id] ? "checked" : "") +
              "></label>",
          )
          .join("") +
        "<p>Use the left and right indicator bindings or hazards to toggle your signals. Wipers run in rain. Drag to look. Go full tilt on the walking stick to run. In a vehicle, brake to take over from route assist. Hold brake to reverse.</p>" +
        actions(
          button("keys", "Keyboard bindings"),
          button("back", "Done", true),
        );
    }
    if (mode === "keys")
      html =
        heading("Keyboard", "Key bindings") +
        '<p>Select an action, then press a letter, number, Shift or Space. Esc cancels.</p><div class="binds">' +
        Object.keys(k)
          .filter((key) => key !== "pause")
          .map((key) =>
            button(
              "bind-" + key,
              key + "   /   " + (controls.capture === key ? "…" : k[key]),
            ),
          )
          .join("") +
        "</div>" +
        actions(
          button("reset", "Reset defaults"),
          button("settings", "Done", true),
        );
    if (mode === "map" || mode === "photo")
      html = button("resume", mode === "map" ? "Close map" : "Exit photo");
    $("sheet").innerHTML = html;
    if (mode) sound.update(g, false);
  }
  function dispatch(key) {
    if (key === "bindings") {
      write(OPTIONS, JSON.stringify(settings));
      show("keys");
      return;
    }
    if (mode === "talk") {
      if (["use", "jump"].includes(key)) choose("accept");
      else if (key === "pause" || key === "ride") choose("bye");
      return;
    }
    if (key === "pause") {
      if (mode === "garage") return choose("discard");
      if (mode === "wardrobe") return choose("leave");
      if (mode === "title") return;
      if (mode === "keys") return show("settings");
      if (mode === "settings") return show(returnMode);
      if (mode === "confirm") return show("title");
      show(mode ? "" : "pause");
      return;
    }
    if (["map", "phone", "inventory"].includes(key) && (!mode || mode === key))
      return show(mode ? "" : key);
    if (mode) {
      if (mode === "title" && key === "jump") choose(saved ? "load" : "new");
      return;
    }
    if (key === "horn" && settings.sound && !g.onFoot) sound.horn();
    else g.action(key);
    if (g.dialog) show("talk");
  }
  function choose(action) {
    if (settings.sound) sound.start();
    if (mode === "garage") {
      if (!["apply", "discard", "trial"].includes(action)) {
        workshop(action, garage);
        show("garage");
        return;
      }
      const { index, paints, lights, rain, inside, back } = garage;
      garage = null;
      if (view) {
        view.rig.ready = false;
        view.zoom = 1;
      }
      if (action === "discard") return show(back);
      if (action === "trial") {
        trialReturn = g;
        g = new Evening(world);
        const source = saved ? JSON.parse(saved) : trialReturn;
        g.character = source.character;
        g.outfit = source.outfit;
        g.current = index;
        g.view = inside ? 1 : 0;
        g.rides.forEach((r, i) => (r.paint = paints[i]));
        g.yaw = g.player.a;
        g.night = g.player.lights = lights;
        g.weather = rain ? "rain" : "clear";
        g.previous = { ...g.player };
        g.say("Test drive • Pause to return to the garage", 5);
        return show("");
      }
      g.rides.forEach((r, i) => (r.paint = paints[i]));
      if (back === "pause") persist();
      else if (saved) {
        const data = JSON.parse(saved);
        data.rides.forEach((r, i) => (r.paint = paints[i]));
        saved = JSON.stringify(data);
        write(SAVE, saved);
      }
      show(back);
      return;
    }
    if (mode === "wardrobe") {
      if (action === "wear" || action === "leave") {
        if (action === "wear") {
          const { character, outfit } = wardrobe;
          Object.assign(g, { character, outfit });
          if (wardrobeBack === "pause") {
            if (!persist()) g.say("Storage unavailable • session only", 6);
          } else if (saved) {
            const data = JSON.stringify({
              ...JSON.parse(saved),
              character,
              outfit,
            });
            saved = data;
            if (!write(SAVE, data))
              g.say("Storage unavailable • session only", 6);
          }
        }
        wardrobe = null;
        if (view) view.rig.ready = false;
        show(wardrobeBack);
        return;
      }
      if (action.startsWith("turn-"))
        wardrobe.turn += ((action === "turn-right" ? 1 : -1) * Math.PI) / 4;
      else if (action === "portrait") wardrobe.close = !wardrobe.close;
      else {
        const [field, id] = action.split("-");
        if (field === "character" || field === "outfit")
          wardrobe[field] = Number(id);
      }
      show("wardrobe");
      return;
    }
    if (action.startsWith("bind-")) {
      controls.capture = action.slice(5);
      show("keys");
      return;
    }
    switch (action) {
      case "finish": {
        const index = g.current;
        g = trialReturn;
        trialReturn = null;
        lastSave = g.time;
        garage = garageState(g, "title");
        if (saved) garage.paints = JSON.parse(saved).rides.map((r) => r.paint);
        workshop("model-" + (index < 0 ? 1 : index), garage);
        show("garage");
        break;
      }
      case "garage": {
        garage = garageState(g, mode);
        if (mode === "title" && saved) {
          garage.paints = JSON.parse(saved).rides.map((r) => r.paint);
          garage.paint = garage.paints[garage.index];
        }
        show(action);
        break;
      }
      case "wardrobe": {
        wardrobeBack = mode;
        const { character, outfit } =
          mode === "title" && saved ? JSON.parse(saved) : g;
        wardrobe = { character, outfit, turn: 0.16, close: false };
        show(action);
        break;
      }
      case "reset":
        settings.bindings = { ...defaults };
        write(OPTIONS, JSON.stringify(settings));
        show("keys");
        break;
      case "back":
        show(returnMode);
        break;
      case "new":
      case "import":
      case "load": {
        const next = new Evening(world);
        if (action === "import" && !next.restore(legacy)) return;
        if (action === "new") {
          next.character = g.character;
          next.outfit = g.outfit;
          next.rides.forEach((r, i) => (r.paint = g.rides[i].paint));
        }
        if (action === "load" && !next.restore(saved)) return;
        g = next;
        lastSave = g.time;
        if (view) {
          view.rig.ready = false;
          view.zoom = 1;
        }
        show("");
        if (action !== "load" && !persist())
          g.say("Storage unavailable • session only", 6);
        break;
      }
      case "settings":
        if (mode !== "keys") returnMode = mode === "title" ? "title" : "pause";
        show(action);
        break;
      case "resume":
        show("");
        break;
      case "accept":
      case "bye":
        g.answer(action === "accept");
        show("");
        break;
      case "home":
      case "save": {
        const ok = persist();
        show(ok && action === "home" ? "title" : "");
        g.say(ok ? "Evening saved" : "Storage unavailable • save failed");
        break;
      }
      case "weather":
      case "time":
        if (action === "time") g.night = !g.night;
        else g.weather = g.weather === "rain" ? "clear" : "rain";
        g.dirty = true;
        show("");
        break;
      case "recover":
      case "service":
      case "lights":
        g.action(action);
        show("");
        break;
      default:
        show(action);
    }
  }
  $("sheet").addEventListener("click", (e) => {
    const action = e.target.closest("[data-action]")?.dataset.action;
    if (action) choose(action);
  });
  $("sheet").addEventListener("change", async (e) => {
    const id = e.target.dataset.setting;
    if (!id) return;
    settings[id] =
      e.target.type === "checkbox"
        ? e.target.checked
        : id === "quality"
          ? e.target.value
          : Number(e.target.value);
    if (
      id === "gyro" &&
      settings.gyro &&
      window.DeviceOrientationEvent?.requestPermission
    ) {
      try {
        settings.gyro =
          (await DeviceOrientationEvent.requestPermission()) === "granted";
      } catch {
        settings.gyro = false;
      }
      e.target.checked = settings.gyro;
    }
    write(OPTIONS, JSON.stringify(settings));
    redraw = true;
  });
  function pause() {
    if (!mode) {
      persist();
      show("pause");
    }
  }
  window.addEventListener("blur", pause);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) pause();
  });
  window.addEventListener("pagehide", () => {
    if (!mode || mode === "pause") persist();
  });
  document.addEventListener("pointerdown", (e) => {
    if (mode || !controls.touch || e.target !== $("world")) return;
    if (e.clientX > innerWidth - 110 && e.clientY > 52 && e.clientY < 154)
      show("map");
  });
  function frame(now) {
    const dt = clamp((now - (last || now - 16)) / 1000, 0.001, 0.25);
    last = now;
    const axes = controls.poll(dt, !g.onFoot);
    const portrait = ["wardrobe", "talk", "phone", "garage"].includes(mode);
    if (!mode || portrait) actorClock += dt;
    if (!mode || redraw || (portrait && now - lastPortrait > 33)) {
      lastPortrait = now;
      const alpha = mode ? 1 : clock.advance(dt, (step) => g.step(axes, step));
      if (!mode && (g.dirty || g.time - lastSave >= 10)) persist();
      const map = mode === "map";
      if (view && !map) {
        const yaw = g.yaw;
        if (mode === "title") g.yaw = -0.27;
        view.draw(g, alpha, mode ? 0.15 : dt, settings.quality, {
          mode,
          preview: wardrobe,
          garage,
          character: g.character,
          outfit: g.outfit,
          clock: actorClock,
        });
        g.yaw = yaw;
      }
      if (!view && !map) hud.fallback(g, innerWidth, innerHeight);
      const showHud = !mode || map;
      hud.canvas.hidden = !showHud;
      if (showHud)
        hud.draw(g, view?.camera, {
          map,
          touch: controls.touch,
          keys: controls.names,
          width: innerWidth,
          height: innerHeight,
        });
      document.body.classList.toggle("drive", !g.onFoot);
      $("ride").textContent = g.onFoot ? "Ride" : "Exit";
      const seatAction = g.seat ? "Stand up" : "Sit";
      $("use").textContent = g.stool ? seatAction : "Talk";
      $("seatHint").hidden = !!mode || !g.stool || controls.touch;
      $("seatHint").textContent = controls.names.use + "   •   " + seatAction;
      $("jump").textContent = g.onFoot ? "Jump" : "Skid";
      sound.update(g, settings.sound && !mode);
      redraw = false;
    }
    requestAnimationFrame(frame);
  }
  show("title");
  $("loader").hidden = true;
  requestAnimationFrame(frame);
}
start().catch((error) => {
  console.error(error);
  $("loader").hidden = false;
  $("progress").textContent =
    "Could not load the game. Open the V8 standalone file or serve the project over HTTP.";
});
