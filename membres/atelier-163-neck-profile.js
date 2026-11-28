// All measurements are in the original mesh's rest metres.
export function neckProfile(lo,hi){
 const height=hi.y-lo.y,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 const shift=[clamp(lo.x-hi.x,-.008,.008),.002,clamp(lo.z-hi.z,-.055,.055)];
 // Use the body's existing cervical surface, not an enlarged collar. Reduce the
 // lower rim only when it is substantially broader than the upper rim.
 const lx=clamp((hi.rx+.010)/lo.rx,.90,1),lz=1;
 // A shallow cut underneath a scanned head must not pinch the cervical column.
 const uz=clamp((lo.rz*.86)/hi.rz,1,1.36);
 return {shift,lower:[lx,lz],upper:[1,uz],height:height+shift[1]};
}
const clamp01=t=>Math.max(0,Math.min(1,t));
export function smooth01(t){t=clamp01(t);return t*t*(3-2*t);}
export function warpPoint(x,y,z,ring,scale,upper){
 const dy=y-ring.y;
 // The transition extends into the real neighbouring surfaces, with zero
 // displacement and zero derivative outside the local cervical zone.
 const h=upper ? .032 : .070;
 const vertical=1-smooth01(Math.abs(dy)/h);
 const rx=Math.max(.001,ring.rx),rz=Math.max(.001,ring.rz);
 const radial=Math.max(Math.abs(x-ring.x)/rx,Math.abs(z-ring.z)/rz);
 const w=vertical*(1-smooth01((radial-1.12)/.48));
 return [x+(x-ring.x)*(scale[0]-1)*w,y,z+(z-ring.z)*(scale[1]-1)*w];
}
export function monotoneSegment(a,b,m0,m1,h,t){
 const d=(b-a)/Math.max(h,.000001);
 if(Math.abs(d)<1e-6){m0=0;m1=0;}else{
  if(m0*d<=0)m0=0;if(m1*d<=0)m1=0;
  const s=Math.hypot(m0/d,m1/d);if(s>3){m0*=3/s;m1*=3/s;}
 }
 const t2=t*t,t3=t2*t;
 return (2*t3-3*t2+1)*a+(t3-2*t2+t)*h*m0+(-2*t3+3*t2)*b+(t3-t2)*h*m1;
}
