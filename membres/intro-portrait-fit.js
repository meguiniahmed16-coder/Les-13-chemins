import {MathUtils, Vector3} from 'three';

const smooth = MathUtils.smoothstep;
const band = (value, low, high, fade) =>
 smooth(value, low - fade, low) * (1 - smooth(value, high, high + fade));

const neckSections = {
 m: {centerX: .0045, width: .053, back: -.087, front: .031, slope: .51},
 f: {centerX: .008, width: .0465, back: -.046, front: .049, slope: .20}
};

export function fitPortraitNeck(root, id) {
 const {centerX, width, back, front, slope} = neckSections[id];
 const seen = new Set();
 const right = new Vector3(), up = new Vector3(), forward = new Vector3();
 const p = new Vector3(), a = new Vector3(), b = new Vector3(), c = new Vector3();
 const h = .0001;
 function section(x, y, z, result) {
  const amount = .62 * smooth(y, 1.370, 1.397) * (1 - smooth(y, 1.408, 1.425))
   * (1 - smooth(Math.abs(x - centerX), width + .018, width + .034))
   * (1 - smooth(z, front + .010, front + .018));
  const centerZ = (back + front) / 2 + slope * (y - 1.405);
  const depth = (front - back) / 2;
  const dx = x - centerX, dz = z - centerZ;
  const radius = Math.hypot(dx / width, dz / depth);
  const fit = radius > .001 ? (1 / radius - 1) * amount : 0;
  const offsetX = dx * fit, offsetZ = dz * fit;
  const side = Math.abs(dx);
  // Blend across the full join, including the rear side visible in three-quarter views.
  const junction = id === 'm'
   ? .009 * smooth(y, 1.393, 1.418) * (1 - smooth(y, 1.425, 1.449))
    * smooth(side, width * .35, width * .94)
    * band(z, back + .013, back + .043, .028)
   : .002 * band(y, 1.416, 1.426, .013)
    * smooth(side, width * .49, width * .97)
    * band(z, back + .017, back + .039, .023);
  return result.set(x + offsetX / (1 + Math.abs(offsetX) / .014) - Math.sign(dx) * junction, y,
   z + offsetZ / (1 + Math.abs(offsetZ) / .014) + .55 * junction);
 }
 for (const name of ['corps-0', 'nuque-13', 'portrait-1', id === 'm' ? 'portrait-12' : 'portrait-17']) {
  root.getObjectByName(name)?.traverse(mesh => {
   const {position, normal, skinIndex, skinWeight} = mesh.geometry?.attributes ?? {};
   if (!position || seen.has(position)) return;
   seen.add(position);
   for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
    if (y > 1.370 && y < (id === 'm' ? 1.449 : 1.439) && Math.abs(x - centerX) < width + .034 && z < front + .018) {
     section(x, y, z, p);
     section(x + h, y, z, right).sub(section(x - h, y, z, a));
     section(x, y + h, z, up).sub(section(x, y - h, z, b));
     section(x, y, z + h, forward).sub(section(x, y, z - h, c));
     // Transform normals with the same deformation as the position.
     a.crossVectors(up, forward).multiplyScalar(normal.getX(i));
     b.crossVectors(forward, right).multiplyScalar(normal.getY(i));
     c.crossVectors(right, up).multiplyScalar(normal.getZ(i));
     a.add(b).add(c).normalize();
     position.setXYZ(i, p.x, p.y, p.z);
     normal.setXYZ(i, a.x, a.y, a.z);
    }
    if (!skinWeight || (name !== 'corps-0' && name !== 'nuque-13') ||
        y < 1.372 || y > 1.419 || Math.abs(x - centerX) > width + .019) continue;
    const blend = band(y, 1.384, 1.414, .006)
     * (1 - smooth(Math.abs(x - centerX), width + .006, width + .019));
    if (!blend) continue;
    let authoredHead = 0;
    for (let j = 0; j < 4; j++) {
     const joint = skinIndex.getComponent(i, j);
     if (joint === 1 || joint >= 15) authoredHead += skinWeight.getComponent(i, j);
    }
    const head = MathUtils.lerp(authoredHead, smooth(y, 1.366, 1.425), blend);
    skinIndex.setXYZW(i, 1, 14, 0, 0);
    skinWeight.setXYZW(i, head, 1 - head, 0, 0);
   }
   position.needsUpdate = normal.needsUpdate = true;
   if (skinWeight) skinIndex.needsUpdate = skinWeight.needsUpdate = true;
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
