import * as T from "../../dist/vendor/three.module.min.js";

// Metric bind pose, looking along -Z, hands at the sides. Every mesh and LOD
// has the same joint indices. A grip is a socket in the centre of the palm.
export const joints = [
  ["hips", null, 0, 0.955, 0],
  ["waist", "hips", 0, 1.085, 0],
  ["chest", "waist", 0, 1.275, 0],
  ["neck", "chest", 0, 1.474, 0],
  ["head", "neck", 0, 1.549, -0.015],
  ["jaw", "head", 0, 1.606, -0.012],
  ["eyes", "head", 0, 1.641, -0.078],
];
for (const [side, s] of [
  ["L", -1],
  ["R", 1],
]) {
  joints.push(
    ["arm" + side, "chest", 0.193 * s, 1.403, 0],
    ["elbow" + side, "arm" + side, 0.193 * s, 1.097, 0],
    ["hand" + side, "elbow" + side, 0.193 * s, 0.831, 0],
    ["grip" + side, "hand" + side, 0.193 * s, 0.757, -0.008],
    ["thigh" + side, "hips", 0.094 * s, 0.955, 0],
    ["knee" + side, "thigh" + side, 0.094 * s, 0.504, 0],
    ["foot" + side, "knee" + side, 0.094 * s, 0.082, 0],
    ["toe" + side, "foot" + side, 0.094 * s, 0.041, -0.127],
  );
}
export const ids = Object.fromEntries(joints.map(([id], i) => [id, i]));
export const bind = Object.fromEntries(
  joints.map(([id, parent, x, y, z]) => [id, new T.Vector3(x, y, z)]),
);
export const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
export function createRig(geometry, material) {
  const mesh = new T.SkinnedMesh(geometry, material);
  const bones = {};
  for (const [id, parent] of joints) {
    const b = new T.Bone();
    b.name = id;
    b.position.copy(bind[id]);
    if (parent) b.position.sub(bind[parent]);
    (parent ? bones[parent] : mesh).add(b);
    bones[id] = b;
  }
  mesh.updateMatrixWorld(true);
  mesh.bind(new T.Skeleton(joints.map(([id]) => bones[id])));
  mesh.frustumCulled = false; // Cast manager selects near actors before skinning.
  mesh.castShadow = mesh.receiveShadow = true;
  return { mesh, bones };
}

// Solve a two-link chain in the space of the first joint's parent.
// The pole vector selects the side of the plane on which the bend occurs.
const down = V(0, -1, 0);
export function reach(start, hinge, end, goal, pole, rotation) {
  const a = hinge.position.length(),
    b = end.position.length();
  const direction = goal.clone().sub(start.position);
  const d = T.MathUtils.clamp(
    direction.length(),
    Math.abs(a - b) + 0.0001,
    a + b - 0.0001,
  );
  if (direction.lengthSq() < 1e-10) direction.copy(down);
  direction.normalize();
  const projected = pole
    .clone()
    .addScaledVector(direction, -pole.dot(direction));
  if (projected.lengthSq() < 1e-9) {
    projected.crossVectors(
      direction,
      Math.abs(direction.y) > 0.9 ? V(1) : down,
    );
  }
  const along = (a * a - b * b + d * d) / (2 * d);
  const joint = projected
    .normalize()
    .multiplyScalar(Math.sqrt(Math.max(0, a * a - along * along)))
    .addScaledVector(direction, along);
  const lower = direction.multiplyScalar(d).sub(joint);
  start.quaternion.setFromUnitVectors(down, joint.normalize());
  const fore = new T.Quaternion().setFromUnitVectors(down, lower.normalize());
  hinge.quaternion.copy(start.quaternion).invert().multiply(fore);
  end.quaternion.copy(fore).invert().multiply(rotation);
}
