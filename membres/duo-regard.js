// Direction is expressed relative to the actor's planted feet, in radians.
// The iris acquires a target before the heavier head and shoulder girdle.
// See Pejsa, Effective Directed Gaze for Character Animation (UW–Madison).
const clamp = (value, limit) => Math.max(-limit, Math.min(limit, value));

function spring() {
 let position = 0, velocity = 0;
 return (goal, rate, dt) => {
  const error = position - goal;
  const slope = velocity + rate * error;
  const decay = Math.exp(-rate * dt);
  position = goal + (error + slope * dt) * decay;
  velocity = (velocity - rate * slope * dt) * decay;
  return position;
 };
}

export function createGazeMotion(id) {
 const eye = spring(), elevation = spring(), skull = spring(), nod = spring(), chest = spring();
 const speed = id === 'm' ? 1 : 1.12;
 let clock = 0, blinkStart = id === 'm' ? 2.83 : 1.67, index = id === 'm' ? 0 : 3;
 const intervals = [4.32, 3.17, 5.64, 3.87, 4.91, 2.76, 5.17];
 return (yaw, pitch, seconds, seated = false) => {
  const dt = Math.max(0, Math.min(.12, seconds));
  clock += dt;
  const target = clamp(yaw, .92), vertical = clamp(pitch, .32);
  const axis = eye(target, 53 * speed, dt), height = elevation(vertical, 48 * speed, dt);
  const head = skull(target * .82, 10.5 * speed, dt), headPitch = nod(vertical * .58, 9 * speed, dt);
  const torso = chest(target * (seated ? .15 : .23), 5.8 * speed, dt);
  const blinkAge = clock - blinkStart;
  const blink = blinkAge <= 0 || blinkAge >= .22 ? 0 :
   (blinkAge < .065 ? .5 - .5 * Math.cos(Math.PI * blinkAge / .065) :
    .5 + .5 * Math.cos(Math.PI * (blinkAge - .065) / .155));
  if (blinkAge >= .22) blinkStart += intervals[index++ % intervals.length];
  // The authored iris targets translate about 6 mm sideways and 3 mm vertically.
  return {neckYaw: head - torso, neckPitch: headPitch, chestYaw: torso,
   eyeYaw: clamp((axis - head) / .49, .88), eyePitch: clamp((height - headPitch) / .27, .85), blink};
 };
}
