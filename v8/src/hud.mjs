import { Hud as Base } from "../../v6/src/hud.mjs";
import { specs } from "./chassis.mjs";

export class Hud extends Base {
  draw(g, camera, options) {
    super.draw(g, camera, options);
    if (g.onFoot || options.map || options.photo) return;
    const { width: w, height: h, touch } = options;
    const p = g.player,
      spec = specs[p.kind],
      c = this.canvas.getContext("2d");
    const compact = h < 550 || w < 710;
    const x = touch ? w / 2 : w - (compact ? 13 : 26) - 59,
      y = touch ? h - 41 : h - 75;
    const fuel = p.fuel / spec.tank;
    const lit = p.blink < 0.42;
    c.save();
    c.fillStyle = "rgba(10,27,32,.9)";
    c.beginPath();
    c.roundRect(x - 59, y - 76, 118, 27, 8);
    c.fill();
    c.textAlign = "left";
    c.textBaseline = "middle";
    c.font = "bold 10px Arial";
    c.fillStyle = fuel < 0.12 ? "#ff9374" : "#fce6bc";
    c.fillText(p.fuel.toFixed(1) + " L", x - 37, y - 64);
    c.fillStyle = "#9ceac7";
    c.fillText((p.rpm / 1000).toFixed(1) + "k", x + 11, y - 64);
    for (const s of [-1, 1]) {
      c.fillStyle =
        (p.signal === s || p.signal === 2) && lit ? "#ffbb5c" : "#6b7471";
      c.fillText(s < 0 ? "◀" : "▶", x + s * 48 - 5, y - 64);
    }
    c.fillStyle = "#4d6365";
    c.fillRect(x - 37, y - 56, 74, 2);
    c.fillStyle = fuel < 0.12 ? "#f8734d" : "#8de8c7";
    c.fillRect(x - 37, y - 56, 74 * fuel, 2);
    c.restore();
  }
}
