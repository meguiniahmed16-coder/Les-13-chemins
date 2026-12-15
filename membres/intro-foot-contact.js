// Directed, distance-based foot contacts for the opening cinematic.
// A planted foot has a constant world position and yaw until its next swing.
// Sampling is stateless: pause, seek and replay return the same pose.
export function plantedPathWalk(sample, travel, length, scale=1, review=false){
 const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
 const ease=t=>{t=clamp(t);return t*t*t*(t*(t*6-15)+10)};
 const delta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
 const unit=.01*scale,steps=Math.max(2,Math.ceil(length/.31)+1),p=clamp(travel),q=p*steps,step=Math.min(steps-1,Math.floor(q)),local=q-step;
 const root=sample(p);
 function footprint(side,at){
  const mark=sample(clamp(at)),c=Math.cos(mark.yaw),s=Math.sin(mark.yaw);
  return {x:mark.x+unit*(c*side*8.65-s),z:mark.z+unit*(-s*side*8.65-c),yaw:mark.yaw};
 }
 const feet=[-1,1].map(side=>({side,mark:footprint(side,0),lift:0,roll:0,planted:true}));
 const landing=n=>n>=steps-2?1:(n+1.5)/steps;
 for(let n=0;n<step;n++){const foot=feet[n%2];foot.mark=footprint(foot.side,landing(n));}
 const swing=feet[step%2],from=swing.mark,to=footprint(swing.side,landing(step));
 const lag=review?.04:.075;
 const a=clamp((local-lag)/(1-2*lag)),w=ease(a);
 const lift=Math.sin(Math.PI*a)**2;
 swing.mark={x:from.x+(to.x-from.x)*w,z:from.z+(to.z-from.z)*w,yaw:from.yaw+delta(from.yaw,to.yaw)*w};
 swing.lift=(review?3.9:4.7)*lift;swing.roll=(review?.10:.14)*Math.sin(2*Math.PI*a)*Math.sin(Math.PI*a);swing.planted=a===0||a===1;
 const activity=ease(Math.min(q,steps-q));
 const c=Math.cos(root.yaw),s=Math.sin(root.yaw);
 return {kind:'walk',phase:q*.5,activity,direction:1,hipShift:[-swing.side*(review?.88:.65)*lift*activity,(review?-.43+.27*Math.cos(2*Math.PI*local):-.55+.45*Math.cos(2*Math.PI*local))*activity,0],feet:feet.map(f=>{
  const x=f.mark.x-root.x,z=f.mark.z-root.z;
  return {side:f.side,point:[(c*x-s*z)/unit,7.85+f.lift,(s*x+c*z)/unit],yaw:delta(root.yaw,f.mark.yaw)+f.side*.043,roll:f.roll,weight:activity*.78,planted:f.planted};
 })};
}

// Move the measured V7 rest-foot correction with the planted sole, not the pelvis.
export function retargetContactPoint(point,yaw,side,rest,k){
 const neutralX=side*Math.max(side*(rest[0]+side*(.0865-.157455)/k),.030);
 const x=neutralX-side*.0865/k,z=rest[2]+.018594/k;
 const a=yaw-side*.043,c=Math.cos(a),s=Math.sin(a);
 return [point[0]*.01/k+c*x+s*z,rest[1]+(point[1]*.01-.078552)/k,point[2]*.01/k-s*x+c*z];
}
