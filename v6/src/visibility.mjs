import * as T from "../../dist/vendor/three.module.min.js";

// A cell owns all static instances with the same centre and range. Three can
// reject the whole subtree, and a shadow pass sees exactly the same selection.
export function groupDistrict(renderer) {
  const { world, blocks } = renderer;
  const cells = new Map();
  const cellFor = (x, z) => {
    const key = Math.floor(x / 128) + "," + Math.floor(z / 128);
    if (!cells.has(key)) {
      const group = new T.Group();
      world.add(group);
      cells.set(key, {
        x: Math.floor(x / 128) * 128 + 64,
        z: Math.floor(z / 128) * 128 + 64,
        group,
        bands: new Map(),
        range: 0,
      });
    }
    return cells.get(key);
  };
  // The static merge has left a number of empty authoring groups.
  for (const object of [...world.children])
    if (object.isGroup) world.remove(object);
  for (const { mesh, x, z, range } of blocks.clusters) {
    const cell = cellFor(x, z),
      key = [x, z, range].join(",");
    cell.range = Math.max(range, cell.range);
    if (!cell.bands.has(key)) {
      const group = new T.Group();
      cell.group.add(group);
      cell.bands.set(key, { group, x, z, range });
    }
    cell.bands.get(key).group.add(mesh);
  }
  // The scenery never moves. Keep the camera, weather, vehicles and actors
  // in the scene's dynamic branch and propagate these matrices only once.
  world.updateMatrixWorld(true);
  world.traverse((o) => {
    o.matrixAutoUpdate = false;
    o.matrixWorldAutoUpdate = false;
  });
  blocks.update = (x, z, ratio) => {
    for (const cell of cells.values()) {
      cell.group.visible =
        (cell.x - x) ** 2 + (cell.z - z) ** 2 < (cell.range * ratio + 92) ** 2;
      if (!cell.group.visible) continue;
      for (const band of cell.bands.values()) {
        band.group.visible =
          (band.x - x) ** 2 + (band.z - z) ** 2 <
          (band.range * ratio + 46) ** 2;
      }
    }
  };
}
