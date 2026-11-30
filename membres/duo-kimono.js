import {BufferAttribute, MeshStandardMaterial, MathUtils, Vector3} from 'three';

const ease = MathUtils.smoothstep;

// Keep the V-neck and hands visible. Cover the legs with matching fabric
// beneath the robe, and omit skin triangles enclosed by the upper garment.
function fitUnderlayer(body) {
 const geo = body.geometry, positions = geo.attributes.position;
 const covered = Array.from({length: positions.count}, (_, i) => {
  const x = Math.abs(positions.getX(i)), y = positions.getY(i), z = positions.getZ(i);
  const neckWidth = .066 + .018 * ease(z, -.065, .085);
  return y > 1.06 && y < 1.404 && x > neckWidth;
 });
 const {skinIndex, skinWeight} = geo.attributes;
 const legs = Array.from({length: positions.count}, (_, i) => {
  const y = positions.getY(i);
  if (y < .095 || y >= 1.065) return false;
  let weight = 0;
  for (let j = 0; j < 4; j++) {
   const joint = skinIndex.getComponent(i, j);
   if (joint === 0 || (joint >= 8 && joint <= 13)) weight += skinWeight.getComponent(i, j);
  }
  return weight > .55;
 });
 const indices = geo.index.array, visible = [], trousers = [];
 for (let i = 0; i < indices.length; i += 3) {
  const a = indices[i], b = indices[i+1], c = indices[i+2];
  // Under the long robe, the gi trousers follow the pelvis and legs directly.
  // Use the watertight skinned surface so tight folds cannot expose bare skin.
  if (Number(legs[a]) + Number(legs[b]) + Number(legs[c]) >= 2) trousers.push(a, b, c);
  else if (!(covered[a] && covered[b] && covered[c])) visible.push(a, b, c);
 }
 geo.setIndex(visible.concat(trousers));
 if (trousers.length) {
  geo.clearGroups();
  geo.addGroup(0, visible.length, 0);
  geo.addGroup(visible.length, trousers.length, 1);
  body.material = [body.material, new MeshStandardMaterial({color: 0xe8e7e4, roughness: .94})];
 }
}

export function fitKimono(body, robe, rig, extraLapRoom = false) {
 fitUnderlayer(body);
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
 if (extraLapRoom) {
  const offsets = new Float32Array(3 * pos.count);
  for (let i = 0; i < pos.count; i++) {
   const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
   const lap = ease(y, .25, .52) * (1 - ease(y, .86, 1.05))
    * ease(z, .025, .115) * (1 - ease(Math.abs(x), .16, .28));
   offsets[3 * i + 2] = .040 * lap;
  }
  const lap = new BufferAttribute(offsets, 3);
  lap.name = 'Aisance des pans en position assise';
  shapes.push(lap);
 }
 if (!extraLapRoom) {
  const offsets = new Float32Array(3 * pos.count);
  const {skinIndex, skinWeight} = geo.attributes;
  for (let i = 0; i < pos.count; i++) {
   const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
   let forearm = 0;
   for (let j = 0; j < 4; j++) {
    const bone = skinIndex.getComponent(i, j);
    if (bone === 3 || bone === 6) forearm += skinWeight.getComponent(i, j);
   }
   // Ease in at the elbow and fade before the cuff to retain wrist clearance.
   const taper = .14 * forearm * ease(Math.abs(x), .185, .24)
    * ease(y, .85, .94) * (1 - ease(y, 1.02, 1.16));
   offsets[3*i] = (Math.sign(x) * .237 - x) * taper;
   offsets[3*i+2] = (-.046 - z) * taper;
  }
  const sleeveFit = new BufferAttribute(offsets, 3);
  sleeveFit.name = 'Ajustement des manches en position assise';
  shapes.push(sleeveFit);
 }
 geo.morphTargetsRelative = true;
 geo.morphAttributes.position = shapes;
 robe.updateMorphTargets();
 const here = new Vector3(), axis = new Vector3(), delta = new Vector3();
 return (dt, sit) => {
  robe.morphTargetInfluences[regions.length] = ease(sit, .06, .85);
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
