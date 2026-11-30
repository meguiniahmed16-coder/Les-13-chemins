import {BufferAttribute, MathUtils, Vector3} from 'three';

const ease = MathUtils.smoothstep;

// The V-neck, hands and side openings stay exposed. Only the permanently
// enclosed upper arms and trunk are occluded when the original robe is worn.
function coverSleeves(body) {
 const geo = body.geometry, positions = geo.attributes.position;
 const covered = Array.from({length: positions.count}, (_, i) => {
  const x = Math.abs(positions.getX(i)), y = positions.getY(i), z = positions.getZ(i);
  const neckWidth = .066 + .018 * ease(z, -.065, .085);
  return y > 1.06 && y < 1.404 && x > neckWidth;
 });
 const indices = geo.index.array, visible = [];
 for (let i = 0; i < indices.length; i += 3) {
  const a = indices[i], b = indices[i+1], c = indices[i+2];
  if (!(covered[a] && covered[b] && covered[c])) visible.push(a, b, c);
 }
 geo.setIndex(visible);
}

export function fitKimono(body, robe, rig) {
 coverSleeves(body);
 const geo = robe.geometry, pos = geo.attributes.position;
 const shapes = [], regions = [];
 for (const side of [-1, 1]) {
  for (const sleeve of [true, false]) {
   const offsets = new Float32Array(3 * pos.count);
   for (let i = 0; i < pos.count; i++) {
    const x = side * pos.getX(i), y = pos.getY(i);
    const weight = sleeve ? ease(x, .177, .27) * ease(y, .77, .89) * (1 - ease(y, .95, 1.28)) :
     ease(x, -.035, .075) * (1 - ease(y, .16, .70)) * ease(y, .072, .13);
    offsets[3*i+2] = weight * (sleeve ? .006 : .008);
   }
   const bone = rig[sleeve ? (side < 0 ? 3 : 6) : (side < 0 ? 9 : 12)];
   const rest = new Vector3(side * (sleeve ? .26 : .10), sleeve ? .97 : .31, 0);
   regions.push({bone, rest, previous: null, lag: 0});
   const attr = new BufferAttribute(offsets, 3);
   attr.name = (sleeve ? 'Manche' : 'Pan') + (side < 0 ? 'D' : 'G');
   shapes.push(attr);
  }
 }
 geo.morphTargetsRelative = true;
 geo.morphAttributes.position = shapes;
 robe.updateMorphTargets();
 const here = new Vector3(), axis = new Vector3(), delta = new Vector3();
 return (dt, sit) => {
  regions.forEach((region, i) => {
   here.copy(region.rest).applyMatrix4(region.bone.matrixWorld);
   if (!region.previous) region.previous = here.clone();
   delta.subVectors(here, region.previous);
   axis.set(0, 0, 1).transformDirection(region.bone.matrixWorld);
   // The sleeve follows the forearm, the skirt follows the shin. Fixed cloth
   // at the collar and belt has zero influence. Restart on a scene cut.
   if (dt > 0 && delta.lengthSq() < .09) {
    region.lag = region.lag * Math.exp(-dt * 12) - delta.dot(axis) * .25;
    region.lag = MathUtils.clamp(region.lag, -.009, .009);
   } else region.lag = 0;
   region.previous.copy(here);
   const pinned = i % 2 ? 1 - .90 * sit : 1 - .55 * sit;
   robe.morphTargetInfluences[i] = pinned * region.lag / .009;
  });
 };
}
