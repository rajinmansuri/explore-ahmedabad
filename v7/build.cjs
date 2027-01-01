const fs = require("node:fs"),
  path = require("node:path"),
  esbuild = require("esbuild");
const read = (name) => fs.readFileSync(path.join(__dirname, name), "utf8");
const embed = (file, mime) =>
  "data:" +
  mime +
  ";base64," +
  fs.readFileSync(path.join(__dirname, file)).toString("base64");
async function build() {
  const bundled = await esbuild.build({
    entryPoints: [path.join(__dirname, "src/main.mjs")],
    bundle: true,
    format: "iife",
    target: "es2022",
    minify: true,
    write: false,
    plugins: [
      {
        name: "offline-map",
        setup(build) {
          build.onLoad({ filter: /[/\\]src[/\\]source\.mjs$/ }, () => ({
            contents:
              "export function loadMap(){return Object.assign(" +
              read("../dist/map.json") +
              ",{skyline:" +
              read("../dist/skyline.json") +
              "})}",
          }));
        },
      },
    ],
  });
  const script = bundled.outputFiles[0].text.replace(
    /<\/script/gi,
    "<\\/script",
  );
  const css = read("style.css").replace(
    "../dist/vendor/NotoSansGujarati-Bold.ttf",
    embed("../dist/vendor/NotoSansGujarati-Bold.ttf", "font/ttf"),
  );
  const license = [
    "MAP-LICENSE.txt",
    "vendor/THREE-LICENSE.txt",
    "vendor/NOTO-LICENSE.txt",
  ]
    .map((n) => read("../dist/" + n))
    .join("\n")
    .replaceAll("--", "- -");
  const html = read("index.html")
    .replace(
      /<link rel="stylesheet" href="\.\/style\.css"\s*\/?\s*>/,
      () => "<style>" + css + "</style>",
    )
    .replace(
      '<script type="module" src="./src/main.mjs"></script>',
      () => "<script>" + script + "</script>",
    )
    .replace(
      'href="../dist/MAP-LICENSE.txt" target="_blank"',
      'href="' +
        embed("../dist/MAP-LICENSE.txt", "text/plain") +
        '" download="MAP-LICENSE.txt"',
    )
    .replace(
      "</body>",
      () =>
        '<a hidden href="' +
        embed("../dist/map-source.osm", "application/xml") +
        '" download="map-source.osm" id="osmSource">OSM source</a>\n<!--' +
        license +
        "-->\n</body>",
    );
  if (
    html.includes("../dist/") ||
    html.includes('src="./src/') ||
    html.includes('href="./style.css"') ||
    !html.includes("<style>")
  )
    throw Error("Unbundled resource");
  fs.writeFileSync(path.join(__dirname, "../Amdavad-Diaries-V7.html"), html);
  console.log("Offline V7 built, " + Buffer.byteLength(html) + " bytes");
}
build().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
