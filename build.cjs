// Optional self-contained offline build. Run from the project root with esbuild installed.
const fs = require("node:fs"),
  esbuild = require("esbuild"),
  path = require("node:path");
const read = (f) => fs.readFileSync(path.join(__dirname, "dist", f), "utf8");
const data = (p, t) =>
  "data:" +
  t +
  ";base64," +
  fs.readFileSync(path.join(__dirname, "dist", p)).toString("base64");
const src = read("game.mjs").replace(
  /const map\s*=\s*await fetch[\s\S]*?prepareDistrict\(map\)/,
  () =>
    "const map=" +
    read("map.json") +
    ";map.skyline=" +
    read("skyline.json") +
    ";prepareDistrict(map)",
);
if (src.includes("await fetch(")) throw Error("Map was not embedded");
const res = esbuild.buildSync({
  stdin: { contents: src, resolveDir: path.join(__dirname, "dist") },
  bundle: true,
  format: "esm",
  minify: true,
  write: false,
  target: ["es2022"],
});
const html = read("index.html")
  .replace(
    "./vendor/NotoSansGujarati-Bold.ttf",
    data("vendor/NotoSansGujarati-Bold.ttf", "font/ttf"),
  )
  .replace("./MAP-LICENSE.txt", data("MAP-LICENSE.txt", "text/plain"))
  .replace("./map-source.osm", data("map-source.osm", "application/xml"))
  .replace("download style", 'download="map-source.osm" style')
  .replace(
    '<script type="module" src="./game.mjs"></script>',
    () =>
      '<script type="module">' +
      res.outputFiles[0].text.replace(/<\/script/gi, "<\\/script") +
      "</script>\n<!--" +
      ["MAP-LICENSE.txt", "vendor/THREE-LICENSE.txt", "vendor/NOTO-LICENSE.txt"]
        .map(read)
        .join("\n")
        .replace(/--/g, "- -") +
      "-->",
  );
if (html.includes('src="./game.mjs"') || html.includes('url("./vendor'))
  throw Error("A resource is still external");
fs.writeFileSync(path.join(__dirname, "Amdavad-Diaries-V5.html"), html);
