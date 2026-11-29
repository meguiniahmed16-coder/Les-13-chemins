import * as T from 'three';
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const smooth=t=>{t=clamp(t);return t*t*(3-2*t);};
const Q=25000,cell=.008,key=(x,y,z)=>x+','+y+','+z;
function weldedBorder(g){
 const p=g.attributes.position,n=p.count,w=new Int32Array(n),unique=[],map=new Map();
 for(let i=0;i<n;i++){const h=key(Math.round(p.getX(i)*Q),Math.round(p.getY(i)*Q),Math.round(p.getZ(i)*Q));let j=map.get(h);if(j===undefined){j=unique.length;unique.push(i);map.set(h,j);}w[i]=j;}
 const ix=g.index.array,edges=new Map(),M=unique.length;for(let i=0;i<ix.length;i+=3){const a=[w[ix[i]],w[ix[i+1]],w[ix[i+2]]];for(let k=0;k<3;k++){const u=a[k],v=a[(k+1)%3];if(u===v)continue;const h=Math.min(u,v)*M+Math.max(u,v);edges.set(h,(edges.get(h)||0)+1);}}
 const border=new Uint8Array(M);for(const [k,v] of edges)if(v===1){border[Math.floor(k/M)]=1;border[k%M]=1;}
 return {w,unique,border};
}
// Match the real shared edge of the scan, after welding UV duplicates.
// No substitute surface is created. Only the mobile cheek/jaw region changes.
export function joinJawToHead(jaw,head){
 const g=jaw.geometry,h=head.geometry,p=g.attributes.position,q=h.attributes.position,n=g.attributes.normal,hn=h.attributes.normal;
 const skin=g.attributes.skinIndex,weights=g.attributes.skinWeight,headJoint=jaw.skeleton.bones.findIndex(b=>/Tête_V18|Tête V18|Tete_V18/i.test(b.name));
 if(headJoint<0)throw Error('Os fixe du visage absent.');
 const {w,unique,border}=weldedBorder(g),candidates=new Map(),matches=new Map();
 for(let j=0;j<unique.length;j++){if(!border[j])continue;const i=unique[j],x=p.getX(i),y=p.getY(i),z=p.getZ(i);
 // Restrict to the actual facial cut. Never pin the mouth or the cervical ring.
 if(y>-.012||y<-.315||z<.108||Math.abs(x)>.21)continue;
 const k=key(Math.floor(x/cell),Math.floor(y/cell),Math.floor(z/cell));if(!candidates.has(k))candidates.set(k,[]);candidates.get(k).push(j);}
 for(let i=0;i<q.count;i++){const x=q.getX(i),y=q.getY(i),z=q.getZ(i);if(y>-.01||y<-.317||z<.106||Math.abs(x)>.212)continue;
 const X=Math.floor(x/cell),Y=Math.floor(y/cell),Z=Math.floor(z/cell);
 for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(let c=-1;c<=1;c++)for(const j of candidates.get(key(X+a,Y+b,Z+c))||[]){
 const k=unique[j],ds=(x-p.getX(k))**2+(y-p.getY(k))**2+(z-p.getZ(k))**2;
 if(ds>0.0018**2||ds>=(matches.get(j)?.d??Infinity))continue;
 const dot=n.getX(k)*hn.getX(i)+n.getY(k)*hn.getY(i)+n.getZ(k)*hn.getZ(i);if(dot<.1)continue;matches.set(j,{i,d:ds});}}
 if(matches.size<30)throw Error('Raccord de mâchoire non reconnu : '+matches.size);
 const grid=new Map();for(const [j,m] of matches){const i=unique[j],x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=key(Math.floor(x/cell),Math.floor(y/cell),Math.floor(z/cell));if(!grid.has(a))grid.set(a,[]);grid.get(a).push({j,i,x,y,z,h:m.i});}
 const orig=p.array.slice(),origN=n.array.slice(),joint=new Uint16Array(skin.array),weight=new Float32Array(weights.array),factor=new Float32Array(p.count).fill(1),delta=new Float32Array(p.count*3),band=.024;
 let moved=0,anchored=0,maxMove=0;const nv=new T.Vector3(),targetN=new T.Vector3();
 for(let i=0;i<p.count;i++){const x=orig[3*i],y=orig[3*i+1],z=orig[3*i+2],X=Math.floor(x/cell),Y=Math.floor(y/cell),Z=Math.floor(z/cell);let d=band*band,best=null;
 if(matches.has(w[i])){const a=matches.get(w[i]);best={i,h:a.i};d=0;}else{
 for(let a=-3;a<=3;a++)for(let b=-3;b<=3;b++)for(let c=-3;c<=3;c++)for(const j of grid.get(key(X+a,Y+b,Z+c))||[]){const ds=(x-j.x)**2+(y-j.y)**2+(z-j.z)**2;if(ds<d){d=ds;best=j;}}}
 if(!best)continue;const f=1-smooth(Math.sqrt(d)/band),m=best.h,ref=best.i;
 // Match positions, normals and head attachment across the original cut.
 for(let k=0;k<3;k++){const shift=(q.array[3*m+k]-orig[3*ref+k])*f;delta[3*i+k]=shift;p.array[3*i+k]=orig[3*i+k]+shift;}
 nv.fromArray(origN,3*i).normalize();targetN.fromBufferAttribute(hn,m).normalize();nv.lerp(targetN,f).normalize().toArray(n.array,3*i);
 maxMove=Math.max(maxMove,Math.hypot(...delta.subarray(3*i,3*i+3)));moved++;factor[i]=1-f;
 if(f>.9999)anchored++;
 const map=new Map([[headJoint,f]]);for(let k=0;k<4;k++){const j=skin.array[4*i+k],v=weights.array[4*i+k]*(1-f);if(v>0)map.set(j,(map.get(j)||0)+v);}
 const top=[...map].filter(v=>v[1]>1e-9).sort((a,b)=>b[1]-a[1]).slice(0,4),sum=top.reduce((s,v)=>s+v[1],0);
 for(let k=0;k<4;k++){joint[4*i+k]=top[k]?.[0]??headJoint;weight[4*i+k]=(top[k]?.[1]??0)/sum;}
 }
 p.needsUpdate=true;n.needsUpdate=true;g.setAttribute('skinIndex',new T.BufferAttribute(joint,4));g.setAttribute('skinWeight',new T.BufferAttribute(weight,4));
 for(const name of ['position','normal'])for(const m of g.morphAttributes[name]||[]){for(let i=0;i<p.count;i++)for(let k=0;k<3;k++)m.array[3*i+k]*=factor[i];m.needsUpdate=true;}
 g.computeBoundingBox();g.computeBoundingSphere();
 return {paired:matches.size,anchored,moved,maxMove};
}
