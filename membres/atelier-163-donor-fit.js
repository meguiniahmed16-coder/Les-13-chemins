import {DONOR_NECK} from './atelier-163-donor-neck.js';
const TAU=2*Math.PI,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),mix=(a,b,t)=>a+(b-a)*t;
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
const N=64;
function radial(r,theta){let a=((theta%TAU)+TAU)%TAU/TAU*r.length,i=Math.floor(a);return mix(r[i],r[(i+1)%r.length],a-i);}
function sectionAt(sections,y){let a=0,b=sections.length-1;if(y<=sections[0][0])return sections[0];if(y>=sections[b][0])return sections[b];while(b-a>1){const k=(a+b)>>1;if(sections[k][0]<=y)a=k;else b=k;}const t=(y-sections[a][0])/(sections[b][0]-sections[a][0]);return sections[a].map((x,k)=>mix(x,sections[b][k],t));}
export function polarProfile(points,segments=null){
 const n=points.length,lo=[Infinity,Infinity],hi=[-Infinity,-Infinity];for(const p of points){lo[0]=Math.min(lo[0],p[0]);lo[1]=Math.min(lo[1],p[1]);hi[0]=Math.max(hi[0],p[0]);hi[1]=Math.max(hi[1],p[1]);}
 const center=lo.map((v,k)=>(v+hi[k])/2),edges=segments||points.map((p,i)=>[p,points[(i+1)%n]]),r=[];
 for(let i=0;i<N;i++){const theta=TAU*i/N,dx=Math.cos(theta),dz=Math.sin(theta);let best=0;
  for(const [a,b] of edges){const ux=b[0]-a[0],uz=b[1]-a[1],vx=a[0]-center[0],vz=a[1]-center[1],det=dx*uz-dz*ux;if(Math.abs(det)<1e-12)continue;const t=(vx*uz-vz*ux)/det,f=(vx*dz-vz*dx)/det;if(t>=0&&f>=-1e-7&&f<=1+1e-7)best=Math.max(best,t);}
  if(!best)return null;r.push(best);
 }
 return {center,r,rx:(hi[0]-lo[0])/2,rz:(hi[1]-lo[1])/2};
}
function ringAt(base,row,cols){const points=[];let y=0;for(let i=0;i<cols-1;i++){const k=(row*cols+i)*3;points.push([base[k],base[k+2]]);y+=base[k+1]/(cols-1);}const p=polarProfile(points);if(!p)throw Error('Anneau cervical original non fermé');return {...p,y};}
function cutProfile(p,ix,y){
 const edges=[],points=[];for(let i=0;i<ix.length;i+=3){const hits=[];for(let e=0;e<3;e++){const a=ix[i+e]*3,b=ix[i+(e+1)%3]*3,ya=p[a+1],yb=p[b+1];if((ya<y)===(yb<y))continue;const t=(y-ya)/(yb-ya);hits.push([mix(p[a],p[b],t),mix(p[a+2],p[b+2],t)]);}if(hits.length===2){edges.push(hits);points.push(...hits);}}
 return points.length>6?polarProfile(points,edges):null;
}
function blendProfile(a,b,t){return {center:a.center.map((x,k)=>mix(x,b.center[k],t)),r:a.r.map((x,k)=>mix(x,b.r[k],t)),rx:mix(a.rx,b.rx,t),rz:mix(a.rz,b.rz,t),y:mix(a.y,b.y,t)};}
function interpolateProfiles(profiles,y){let k=profiles.findIndex(p=>p.y>=y);if(k<=0)return k===0?profiles[0]:profiles.at(-1);return blendProfile(profiles[k-1],profiles[k],(y-profiles[k-1].y)/(profiles[k].y-profiles[k-1].y));}
// A smooth coordinate map from the donor's anatomical shoulder/neck profile to
// the original body, with no changes below the collarbone or above the jaw base.
export function makeDonorFit(id,base,bodyPositions,bodyIndices,cols=193,rows=13,proportions=null){
 const donor=DONOR_NECK[id];if(!donor||base.length!==cols*rows*3)throw Error('Référence cervicale incompatible.');
 const low=ringAt(base,0,cols),high=ringAt(base,rows-1,cols),s=donor.sections,baseY=s[donor.baseIndex][0],topY=id==='m'?14255:s.at(-1)[0],u=donor.units;
 const height=high.y-low.y;if(!(height>.02&&height<.08))throw Error('Hauteur cervicale originale incompatible.');
 const dr=s[donor.baseIndex].slice(3),dx=dr.map((r,i)=>r*Math.cos(TAU*i/dr.length)),dz=dr.map((r,i)=>r*Math.sin(TAU*i/dr.length)),sx=low.rx/((Math.max(...dx)-Math.min(...dx))*.5*u)*(proportions?.width??1),sz=low.rz/((Math.max(...dz)-Math.min(...dz))*.5*u)*(proportions?.depth??1);
 const headScale=proportions?.headScale??1,drop=proportions?.drop??0,pivot=[high.center[0],high.y,high.center[1]],heightFinal=height-drop;
 if(headScale<.9||headScale>1.15||heightFinal<.018)throw Error('Proportions cervicales hors limites.');
 const lowerY=low.y-.055,donorStart=Math.max(s[0][0],baseY-(low.y-lowerY)/u),slope=(topY-baseY)/height;
 function donorY(y){if(y>=low.y)return mix(baseY,topY,clamp((y-low.y)/height,0,1));const t=clamp((y-lowerY)/(low.y-lowerY),0,1),h=low.y-lowerY,t2=t*t,t3=t2*t;const m0=(baseY-donorStart)/h,m1=slope;return (2*t3-3*t2+1)*donorStart+(t3-2*t2+t)*h*m0+(-2*t3+3*t2)*baseY+(t3-t2)*h*m1;}
 function targetRaw(y){const section=sectionAt(s,donorY(y)),center=[low.center[0]+(section[1]-s[donor.baseIndex][1])*u*sx,low.center[1]+(section[2]-s[donor.baseIndex][2])*u*sz],r=section.slice(3);return {center,r,at(theta){const c=Math.cos(theta),q=Math.sin(theta),a=Math.atan2(q/sz,c/sx),radius=radial(r,a)*u/Math.hypot(c/sx,q/sz);return Math.max(.012,radius-(proportions?.throatInset??0)*smooth((y-low.y)/height)*Math.max(0,q)**2);}};}
 // Use a single continuously sloping surface through the old cut. The donor
 // profile controls both ends; its irregular intermediate curvature must not
 // create a separate raised band over the short cervical segment.
 const begin=targetRaw(low.y),finish=targetRaw(high.y);
 function target(y){
  const raw=targetRaw(y);if(!proportions?.continuousThroat)return raw;
  const t=clamp((y-low.y)/height,-.75,1),blend=y>=low.y?1:smooth((y-low.y+.018)/.018);
  const center=raw.center.map((v,k)=>mix(v,mix(begin.center[k],finish.center[k],t),blend));
  return {center,r:raw.r,at(theta){return Math.max(.012,mix(raw.at(theta),mix(begin.at(theta),finish.at(theta),t),blend));}};
 }
 const upper=target(high.y),shift=[upper.center[0]-high.center[0],-drop,upper.center[1]-high.center[1]];
 function transformHead(x,y,z){return [x,y,z].map((v,k)=>pivot[k]+(v-pivot[k])*headScale+shift[k]);}
 if(Math.hypot(shift[0],shift[2])>.065||sx<.55||sx>1.8||sz<.55||sz>1.8)throw Error('Échelle du cou de référence hors limites.');
 const source=[];for(let i=0;i<14;i++){const y=mix(lowerY,low.y,i/14),profile=cutProfile(bodyPositions,bodyIndices,y);if(profile)source.push({...profile,y});}source.push(low);
 function deform(x,y,z,from,to,w){if(w<=0)return [x,y,z];const dx=x-from.center[0],dz=z-from.center[1],theta=Math.atan2(dz,dx),r=Math.hypot(dx,dz),sr=Math.max(.0001,radial(from.r,theta)),tr=to.at(theta);
 const a=to.center[0]+dx*tr/sr,b=to.center[1]+dz*tr/sr;
 return [mix(x,a,w),y,mix(z,b,w)];}
 function mapBody(x,y,z){if(y<lowerY||y>low.y+.001)return [x,y,z];const from=interpolateProfiles(source,Math.min(y,low.y)),to=target(Math.min(y,low.y)),w=smooth((y-lowerY)/(low.y-lowerY));const q=deform(x,y,z,from,to,w),d=Math.hypot(q[0]-x,q[2]-z),cap=.018+.004*smooth((y-low.y+.012)/.012);return d>cap?[mix(x,q[0],cap/d),y,mix(z,q[2],cap/d)]:q;}
 function mapHead(x,y,z){const dy=y-high.y;if(Math.abs(dy)>.036)return [x,y,z];const theta=Math.atan2(z-high.center[1],x-high.center[0]),r=Math.hypot(x-high.center[0],z-high.center[1]),sr=radial(high.r,theta);
 const w=(1-smooth(Math.abs(dy)/.036))*(1-smooth(Math.max(0,r-sr-.003)/.026));
 if(!proportions?.continuousThroat)return deform(x,y,z,high,{center:high.center,at:theta=>upper.at(theta)/headScale},w);
 // Extend the cervical surface into the real lower jaw using a displacement
 // field with matched first derivatives on both sides of the old cut.
 const dx=Math.cos(theta),dz=Math.sin(theta),L=.028;
 const prev=target(high.y-.0015),dY=.0015*heightFinal/height;
 const radius=upper.at(theta)/headScale,d0=radius-sr;
 const slope=radial(proportions.skinSlopes||Array(64).fill(.4),theta);
 const tx=(upper.center[0]-prev.center[0]+dx*(upper.at(theta)-prev.at(theta)))/dY;
 const tz=(upper.center[1]-prev.center[1]+dz*(upper.at(theta)-prev.at(theta)))/dY;
 const t=clamp(Math.max(0,dy)/L,0,1),t2=t*t,t3=t2*t,H0=2*t3-3*t2+1,H1=(t3-2*t2+t)*L;
 const ex=dx*d0*H0+clamp(tx-dx*slope,-1.2,1.2)*H1,ez=dz*d0*H0+clamp(tz-dz*slope,-1.2,1.2)*H1;
 const residual=(sr-r)*(1-smooth(Math.abs(dy)/.007));
 const expected=sr+slope*Math.max(0,dy),radialWeight=1-smooth(Math.max(0,Math.abs(r-expected)-.006)/.018),verticalWeight=dy<0?1-smooth(-dy/.012):1;
 // Cancel the measured residual concavity on the anterior throat, in world
 // coordinates: zero displacement at the seam, matching first derivatives,
 // then zero value and derivative before reaching the underside of the chin.
 const tt=clamp(Math.max(0,dy)*headScale/.009,0,1),w2=(1-tt)*(1-tt);
 const fair=(.0072*tt*w2+.012*tt*tt*w2)/headScale*Math.max(0,dz)**4;
 // Posterior correction is based on the measured sagittal notch at
 // y=1413..1423 mm in the C7 neck. The initial derivative matches the
 // cervical segment; displacement and derivative vanish before the hairline.
 const tn=clamp(Math.max(0,dy)*headScale/.019,0,1);
 const nape=proportions.napeFairing?( .015*tn+.038*tn*tn)*Math.pow(1-tn,4)/headScale*Math.pow(Math.max(0,-dz),4):0;
 return [x+(ex+dx*(residual+fair+nape))*radialWeight*verticalWeight,y,z+(ez+dz*(residual+fair+nape))*radialWeight*verticalWeight];
 }
 const adjusted=base.slice();
 for(let i=0;i<cols;i++){const a=i*3,b=((rows-1)*cols+i)*3,L=mapBody(base[a],base[a+1],base[a+2]),H=transformHead(...mapHead(base[b],base[b+1],base[b+2]));
  let al=Math.atan2(L[2]-low.center[1],L[0]-low.center[0]),ah=Math.atan2(H[2]-upper.center[1],H[0]-upper.center[0]);while(ah-al>Math.PI)ah-=TAU;while(ah-al< -Math.PI)ah+=TAU;
  for(let row=0;row<rows;row++){const t=row/(rows-1),y=mix(low.y,high.y,t),p=target(y),theta=mix(al,ah,t),r=p.at(theta),j=(row*cols+i)*3;adjusted[j]=p.center[0]+Math.cos(theta)*r;adjusted[j+1]=mix(L[1],H[1],t);adjusted[j+2]=p.center[1]+Math.sin(theta)*r;
   if(row===0)adjusted.set(L,j);if(row===rows-1)adjusted.set(H,j);
  }
 }
 // Exact duplicated UV border, never a physical opening.
 for(let r=0;r<rows;r++){const j=r*cols*3;adjusted.set(adjusted.subarray(j,j+3),j+(cols-1)*3);}
 return {adjusted,shift,mapBody,mapHead,transformHead,pivot,headScale,drop,heightFinal,low,high,lowerY,sx,sz,target};
}
