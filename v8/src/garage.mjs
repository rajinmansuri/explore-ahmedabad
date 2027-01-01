import { fleet, specs } from "./chassis.mjs";

export function garageState(base, back) {
  const index = base.onFoot ? 1 : base.current;
  return {
    index,
    paint: base.rides[index].paint,
    paints: base.rides.map((r) => r.paint),
    angle: 2.66,
    door: false,
    lights: false,
    inside: false,
    rain: false,
    back,
  };
}
export function workshop(action, s) {
  const [key, id] = action.split("-");
  if (key === "model") {
    s.index = Number(id);
    s.paint = s.paints[s.index];
    s.door = false;
  } else if (key === "paint") {
    s.paint = Number(id);
    s.paints[s.index] = s.paint;
  } else if (key === "orbit")
    s.angle += ((id === "right" ? 1 : -1) * Math.PI) / 4;
  else if (["lights", "inside", "rain", "door"].includes(key)) s[key] = !s[key];
}
export function garageMenu(s, button, actions, view) {
  const m = specs[fleet[s.index]];
  const tile = (id, title, on) =>
    '<button data-action="' +
    id +
    '" aria-pressed="' +
    on +
    '">' +
    title +
    "</button>";
  const models = fleet.map((kind, i) =>
    tile("model-" + i, ["Auto", "Bike", "Car"][i], i === s.index),
  );
  const paints = m.colors.map((color, i) =>
    tile(
      "paint-" + i,
      '<i style="background:' + color + '"></i><span>0' + (i + 1) + "</span>",
      i === s.paint,
    ),
  );
  return [
    "<small>Riverfront Garage　/　08</small>",
    '<div class="swatches">' + models.join("") + "</div>",
    "<h2>" + m.title + "</h2>",
    "<p>" +
      m.mass +
      " kg　 ·　 " +
      m.ratios.length +
      " gears　 ·　 " +
      m.tank +
      " L</p>",
    '<div class="swatches finishes">' + paints.join("") + "</div>",
    view
      ? actions(
          button("orbit-left", "↶"),
          button("inside", s.inside ? "Exterior" : "Cockpit"),
          button("orbit-right", "↷"),
        )
      : "",
    view
      ? actions(
          tile("lights", "Night", s.lights),
          tile("rain", "Rain", s.rain),
          s.index === 2 ? tile("door", "Door", s.door) : "",
        )
      : "",
    s.back === "title"
      ? actions(button("trial", "Test drive", true)) +
        "<p>Test drives use a temporary session.</p>"
      : "",
    actions(button("apply", "Apply paint", true), button("discard", "Back")),
  ].join("");
}
