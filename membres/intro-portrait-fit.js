import {MathUtils, Vector3} from 'three';

const smooth = MathUtils.smoothstep;
const band = (value, low, high, fade) =>
 smooth(value, low - fade, low) * (1 - smooth(value, high, high + fade));

export function fitAhmedNeck(root) {
 const neck = root.getObjectByName('nuque-13')?.geometry;
 if (neck) {
  const {position, skinIndex, skinWeight} = neck.attributes;
  for (let i = 0; i < position.count; i++) {
   const y = position.getY(i), z = position.getZ(i);
   // Match the collar's half chest influence, then follow the head fully
   // at the jaw. Use the same progression across each height of the neck.
   if (y < 1.385 || y > 1.419 || z < -.089) continue;
   const head = .5 + .5 * smooth(y, 1.385, 1.419);
   skinIndex.setXYZW(i, 1, 14, 0, 0);
   skinWeight.setXYZW(i, head, 1 - head, 0, 0);
  }
  skinIndex.needsUpdate = skinWeight.needsUpdate = true;
 }
 const visited = new Set();
 for (const name of ['corps-0', 'nuque-13', 'portrait-1', 'portrait-12']) {
  root.getObjectByName(name)?.traverse(mesh => {
   const position = mesh.geometry?.attributes.position;
   if (!position || visited.has(position)) return;
   visited.add(position);
   const normal = mesh.geometry.attributes.normal;
   // Use a straight sidewall between the neck and jaw. The outermost
   // section is corrected to the measured line, with room at the collar.
   const displacement = (x, y, z) => {
    const sidewall = .0565 + .035 * (y - 1.410);
    const inset = (sidewall - x) * smooth(x, sidewall - .004, sidewall + .004);
    return .75 * inset * band(y, 1.402, 1.450, .017)
     * band(z, -.063, -.011, .027);
   };
   const n = new Vector3(), h = .0001;
   for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
    const dx = displacement(x, y, z);
    // Fade the collar indentation smoothly into the front neck line.
    const dz = .003 * band(y, 1.383, 1.394, .012)
     * smooth(z, .004, .024) * (1 - smooth(Math.abs(x - .003), .013, .047));
    if (!dx && !dz) continue;
    const sx = 1 + (displacement(x + h, y, z) - displacement(x - h, y, z)) / (2 * h);
    const sy = (displacement(x, y + h, z) - displacement(x, y - h, z)) / (2 * h);
    const sz = (displacement(x, y, z + h) - displacement(x, y, z - h)) / (2 * h);
    n.fromBufferAttribute(normal, i);
    n.x /= sx;
    n.y -= sy * n.x;
    n.z -= sz * n.x;
    n.normalize();
    position.setXYZ(i, x + dx, y, z + dz);
    normal.setXYZ(i, n.x, n.y, n.z);
   }
   position.needsUpdate = normal.needsUpdate = true;
  });
 }
}

export function blendMarianneEar(root) {
 const skin = root.getObjectByName('portrait-17')?.geometry;
 if (!skin?.index) return;
 const {position, normal, color} = skin.attributes;
 const neighbors = Array.from({length: position.count}, () => new Set());
 const ids = skin.index.array;
 for (let i = 0; i < ids.length; i += 3) {
  const a = ids[i], b = ids[i + 1], c = ids[i + 2];
  neighbors[a].add(b).add(c);
  neighbors[b].add(a).add(c);
  neighbors[c].add(a).add(b);
 }
 const samples = [];
 for (let i = 0; i < position.count; i++) {
  const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
  // Marianne's anatomical right is the negative X side. Keep the concha and lobe.
  // Overlap the exposed edge between the temple skin and the front scan.
  const earJoinZ = .051 + .08 * (y - 1.493) + (x > 0 ? .004 : 0);
  const overlap = smooth(Math.abs(x), .042, .063) * band(y, 1.475, 1.506, .019)
   * (1 - smooth(Math.abs(z - earJoinZ), .002, .014));
  // Tuck the extended edge beneath the cheek so it covers the opening
  // through a head turn without leaving a lip over the cheek surface.
  position.setZ(i, z + .009 * overlap);
  const underLobe = band(y, 1.478, 1.485, .006) * band(z, .044, .055, .009)
   * smooth(Math.abs(x), .048, .061);
  position.setX(i, x - Math.sign(x) * (.002 * overlap + .004 * underLobe));
  const radius = Math.hypot((z - .036) / .027, (y - 1.505) / .033);
  const weight = .65 * (1 - smooth(x, -.042, -.026)) * band(radius, 1.03, 1.68, .21);
  if (weight && neighbors[i].size) samples.push({i, weight});
 }
 position.needsUpdate = true;
 const previous = new Vector3(), target = new Vector3(), sum = new Vector3();
 for (const attribute of [normal, color]) {
  for (let pass = 0; pass < 5; pass++) {
   const source = attribute.clone();
   for (const {i, weight} of samples) {
    sum.set(0, 0, 0);
    for (const j of neighbors[i]) sum.add(target.fromBufferAttribute(source, j));
    previous.fromBufferAttribute(source, i).lerp(sum.divideScalar(neighbors[i].size), weight);
    if (attribute === normal) previous.normalize();
    attribute.setXYZ(i, previous.x, previous.y, previous.z);
   }
  }
  attribute.needsUpdate = true;
 }
}

export function fitMarianneTempleHair(root) {
 root.getObjectByName('portrait-19')?.traverse(mesh => {
  if (mesh.material?.name !== 'Mèches fines devant l’oreille') return;
  const {position} = mesh.geometry.attributes;
  for (let i = 0; i < position.count; i++) {
   const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
   // Draw the lower edge of the temple cards back toward the head.
   const edge = smooth(Math.abs(x), .055, .081) * band(y, 1.507, 1.544, .019)
    * band(z, .018, .068, .022);
   position.setX(i, x - Math.sign(x) * .004 * edge);
   position.setZ(i, z - .003 * edge);
  }
  position.needsUpdate = true;
 });
}
