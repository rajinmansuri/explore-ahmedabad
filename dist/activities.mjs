import { randomStream } from "./plots.mjs";
import { choices } from "./story.mjs";
export function switches(state, i) {
  for (let k = 0; k < 9; k++)
    if (
      Math.abs((k % 3) - (i % 3)) +
        Math.abs(Math.floor(k / 3) - Math.floor(i / 3)) <=
      1
    )
      state[k] = !state[k];
}
export function activity(type, job, leg) {
  const rnd = randomStream(job.id + "_" + leg);
  const take = (n) => Math.floor(rnd() * n);
  const mix = (a) => {
    for (let i = a.length - 1; i > 0; i--) {
      let j = take(i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const stage = job.chapter;
  const s = { type, done: false, hint: "", round: 0, errors: 0, choice: null };
  if (type === "p" || type === "b") {
    s.done = true;
  }
  if (type === "d") s.options = choices[stage];
  if (type === "k") {
    s.goal = 3 + Number(stage > 3);
    s.zone = 0.23 + take(54) / 100;
    s.radius = 0.165 - stage * 0.009;
    s.start = 0;
  }
  if (type === "f") {
    const faces = ["Kite", "Auto", "Teapot", "Spool", "Frame", "Flower"].slice(
      0,
      stage < 2 ? 3 : stage < 4 ? 4 : 6,
    );
    s.cards = mix([...faces, ...faces]);
    s.open = [];
    s.fixed = [];
  }
  if (type === "l") {
    s.cells = Array(9).fill(true);
    s.solution = mix([0, 1, 2, 3, 4, 5, 6, 7, 8]).slice(
      0,
      2 + Math.floor(stage * 0.7),
    );
    s.solution.forEach((i) => switches(s.cells, i));
    s.initial = s.cells.slice();
  }
  if (type === "c") {
    s.bill = 60 + take(124);
    s.tender = 200;
    s.coins = [100, 50, 20, 10, 5, 2, 1];
    s.total = 0;
  }
  if (type === "r") {
    s.order = Array.from({ length: 5 + stage }, (_, i) => 11 + take(7) + i * 8);
    s.pile = mix([...s.order]);
  }
  if (type === "t") {
    s.items = ["Milk", "Tea", "Ginger", "Mint", "Sugar", "Cardamom"];
    s.orders = Array.from({ length: 2 + Math.floor(stage / 2) }, () => [
      "Tea",
      ...mix([2, 3, 4, 5])
        .slice(0, 1 + take(3))
        .map((k) => s.items[k]),
      "Milk",
    ]);
    s.index = 0;
  }
  return s;
}
export function wind(s, time) {
  return 0.5 + 0.48 * Math.sin((time - s.start) * (0.0024 + s.round * 0.00036));
}
export function play(s, v, time = 0) {
  if (s.done) return false;
  s.hint = "";
  const fail = (text) => {
    s.errors++;
    s.hint = text;
  };
  const i = Number(v);
  switch (s.type) {
    case "d":
      if (i === 0 || i === 1) {
        s.choice = i;
        s.done = true;
      }
      break;
    case "k":
      if (Math.abs(wind(s, time) - s.zone) <= s.radius) {
        ++s.round;
        s.done = s.round === s.goal;
        s.zone = s.zone > 0.5 ? 0.28 : 0.72;
        s.hint = "Good pull!";
      } else fail("Wait for the kite to enter the yellow zone.");
      break;
    case "f":
      if (s.open.length === 2) s.open = [];
      if (!s.cards[i] || s.fixed.includes(i) || s.open.includes(i)) break;
      s.open.push(i);
      if (s.open.length === 2) {
        if (s.cards[s.open[0]] === s.cards[i]) {
          s.fixed.push(...s.open);
          s.open = [];
          s.done = s.fixed.length === s.cards.length;
        } else fail("Different pictures. Pick another frame.");
      }
      break;
    case "l":
      if (v === "reset") {
        s.cells = s.initial.slice();
        s.round = 0;
        break;
      }
      if (v === "hint") {
        s.hint =
          "From the starting board, switch " +
          s.solution.map((k) => k + 1).join(", ") +
          ".";
        break;
      }
      if (i >= 0 && i < 9) {
        switches(s.cells, i);
        s.round++;
        s.done = s.cells.every(Boolean);
      }
      break;
    case "c":
      if (v === "reset") s.total = 0;
      else if (s.coins.includes(i)) {
        if (s.total + i > s.tender - s.bill)
          fail("Too much change. Try a smaller amount.");
        else s.total += i;
      }
      s.done = s.total === s.tender - s.bill;
      break;
    case "r":
      if (i === s.order[s.round]) {
        s.round++;
        s.done = s.round === s.order.length;
      } else fail("Use the lowest remaining number first.");
      break;
    case "t":
      if (s.items[i] === s.orders[s.round][s.index]) {
        s.index++;
        if (s.index === s.orders[s.round].length) {
          s.round++;
          s.index = 0;
          s.done = s.round === s.orders.length;
          s.hint = "Cup served.";
        }
      } else {
        fail("Start this cup again. Follow the recipe from the left.");
        s.index = 0;
      }
  }
  return s.done;
}
const btn = (id, label, cls = "", disabled = false) =>
  '<button data-move="' +
  id +
  '" class="' +
  cls +
  '" ' +
  (disabled ? "disabled" : "") +
  ">" +
  label +
  "</button>";
export function counter(s) {
  const choices = (title, instructions, html) =>
    "<h2>" +
    title +
    "</h2><p>" +
    instructions +
    "</p>" +
    html +
    '<p class="feedback" role="status">' +
    s.hint +
    "</p>";
  switch (s.type) {
    case "d":
      return choices(
        s.options[0],
        "Your decision will be recorded in the family diary.",
        s.options
          .slice(1)
          .map((a, i) => btn(i, a, "choice"))
          .join(""),
      );
    case "k":
      return choices(
        "Catch the wind",
        "Pull when the diamond is inside the yellow band. " +
          s.round +
          " / " +
          s.goal +
          " good pulls.",
        '<div class="wind"><span style="left:' +
          100 * (s.zone - s.radius) +
          "%;width:" +
          s.radius * 200 +
          '%"></span><b id="kiteNeedle">◆</b></div>' +
          btn("pull", "Pull the string", "primary"),
      );
    case "t":
      return choices(
        "Chai for the crew",
        "Cup " +
          (s.round + 1) +
          " of " +
          s.orders.length +
          " · Add the ingredients in the order shown.",
        '<div class="recipe">' +
          s.orders[s.round]
            .map(
              (a, i) =>
                '<b class="' +
                (i < s.index ? "served" : "") +
                '">' +
                a +
                "</b>",
            )
            .join(" <small>›</small> ") +
          '</div><div class="tiles">' +
          s.items.map((it, i) => btn(i, it)).join("") +
          "</div>",
      );
    case "c":
      return choices(
        "Settle the fare",
        "The passenger gave you ₹" +
          s.tender +
          " for a ₹" +
          s.bill +
          " fare. Give back exact change.",
        "<h3>On the counter · ₹" +
          s.total +
          '</h3><div class="wrap">' +
          s.coins.map((v) => btn(v, "₹" + v)).join("") +
          btn("reset", "Clear") +
          "</div>",
      );
    case "r":
      return choices(
        "Splice the reels",
        "Thread the reels from lowest to highest frame number.",
        '<div class="tiles">' +
          s.pile
            .map((n) => btn(n, "№ " + n, "reel", n < s.order[s.round]))
            .join("") +
          "</div>",
      );
    case "l":
      return choices(
        "Light the projector",
        "Light all nine switches. Each switch also flips its neighbours above, below, left and right.",
        '<div class="tiles switches">' +
          s.cells
            .map((on, i) =>
              btn(i, (on ? "● " : "○ ") + (i + 1), on ? "on" : ""),
            )
            .join("") +
          '</div><div class="wrap">' +
          btn("reset", "Reset board") +
          btn("hint", "Hint") +
          "</div>",
      );
    case "f":
      return choices(
        "Restore the negatives",
        "Find the matching pairs. " +
          s.fixed.length / 2 +
          " of " +
          s.cards.length / 2 +
          " found.",
        '<div class="tiles">' +
          s.cards
            .map((face, i) =>
              btn(
                i,
                s.fixed.includes(i) || s.open.includes(i) ? face : "✦",
                s.open.includes(i) ? "on" : "",
                s.fixed.includes(i),
              ),
            )
            .join("") +
          "</div>",
      );
  }
  return "";
}
