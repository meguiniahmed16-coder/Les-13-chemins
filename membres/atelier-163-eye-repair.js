import * as T from 'three';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),mix=(a,b,t)=>a+(b-a)*t,smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
export function borderLoops(geo){const e=new Map(),ix=geo.index.array;for(let i=0;i<ix.length;i+=3){const a=[ix[i],ix[i+1],ix[i+2]];for(let k=0;k<3;k++){const x=a[k],y=a[(k+1)%3],key=Math.min(x,y)+','+Math.max(x,y);e.set(key,(e.get(key)||0)+1);}}const adj=new Map();for(const [key,n] of e)if(n===1){const [a,b]=key.split(',').map(Number);if(!adj.has(a))adj.set(a,[]);if(!adj.has(b))adj.set(b,[]);adj.get(a).push(b);adj.get(b).push(a);}const loops=[],seen=new Set();for(const a of adj.keys()){if(seen.has(a))continue;const loop=[];let b=a;while(!seen.has(b)){seen.add(b);loop.push(b);const next=adj.get(b).find(v=>!seen.has(v));if(next===undefined)break;b=next;}loops.push(loop);}return loops;}
export function eyeRim(lid){const p=lid.geometry.attributes.position,loops=borderLoops(lid.geometry),span=a=>Math.max(...a.map(i=>p.getX(i)))-Math.min(...a.map(i=>p.getX(i)));loops.sort((a,b)=>span(a)-span(b));if(loops.length!==2)throw Error('Anneaux de paupière incompatibles');return loops[0].map(i=>[p.getX(i),p.getY(i),p.getZ(i)]);}
export function repairEyeCap(lid,oldEye,head,reference,sign,{advance=.019,cornerLift=.005}={}){
 const rim=eyeRim(lid),lo=[0,1,2].map(k=>Math.min(...rim.map(p=>p[k]))),hi=[0,1,2].map(k=>Math.max(...rim.map(p=>p[k]))),W=hi[0]-lo[0],cx=(hi[0]+lo[0])/2,cy=(hi[1]+lo[1])/2;
 function cut(x){const pts=[];for(let i=0;i<rim.length;i++){const a=rim[i],b=rim[(i+1)%rim.length];if((a[0]<x)===(b[0]<x))continue;const t=(x-a[0])/(b[0]-a[0]);pts.push([mix(a[1],b[1],t),mix(a[2],b[2],t)]);}pts.sort((a,b)=>a[0]-b[0]);return pts.length>=2?[pts[0],pts.at(-1)]:null;}
 function closest(x,y){let dist=Infinity,p=null;for(let i=0;i<rim.length;i++){const a=rim[i],b=rim[(i+1)%rim.length],dx=b[0]-a[0],dy=b[1]-a[1],t=clamp(((x-a[0])*dx+(y-a[1])*dy)/Math.max(1e-12,dx*dx+dy*dy),0,1),q=a.map((v,k)=>mix(v,b[k],t)),d=Math.hypot(x-q[0],y-q[1]);if(d<dist){dist=d;p=q;}}return {dist,p};}
 const N=121,x0=cx-W*.72,y0=cy-W*.72,step=1.44*W/(N-1),surface=new Float32Array(N*N).fill(-10);
 for(const m of [lid,head]){const p=m.geometry.attributes.position,ix=m.geometry.index.array;for(let k=0;k<ix.length;k+=3){const a=ix[k],b=ix[k+1],c=ix[k+2],ax=(p.getX(a)-x0)/step,ay=(p.getY(a)-y0)/step,bx=(p.getX(b)-x0)/step,by=(p.getY(b)-y0)/step,cx=(p.getX(c)-x0)/step,cy=(p.getY(c)-y0)/step,za=p.getZ(a),zb=p.getZ(b),zc=p.getZ(c);if(Math.max(ax,bx,cx)<0||Math.min(ax,bx,cx)>=N||Math.max(ay,by,cy)<0||Math.min(ay,by,cy)>=N||Math.max(za,zb,zc)<.12)continue;const d=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);if(Math.abs(d)<1e-9)continue;for(let y=Math.max(0,Math.floor(Math.min(ay,by,cy)));y<=Math.min(N-1,Math.ceil(Math.max(ay,by,cy)));y++)for(let x=Math.max(0,Math.floor(Math.min(ax,bx,cx)));x<=Math.min(N-1,Math.ceil(Math.max(ax,bx,cx)));x++){const u=((by-cy)*(x-cx)+(cx-bx)*(y-cy))/d,v=((cy-ay)*(x-cx)+(ax-cx)*(y-cy))/d,w=1-u-v;if(u<-.001||v<-.001||w<-.001)continue;surface[y*N+x]=Math.max(surface[y*N+x],u*za+v*zb+w*zc);}}}
 function skin(x,y){const a=Math.round((x-x0)/step),b=Math.round((y-y0)/step);if(a<0||b<0||a>=N||b>=N)return -10;return surface[b*N+a];}
 const g0=oldEye.geometry,base=g0.attributes.position,uv0=g0.attributes.uv,pts=Array.from({length:base.count},(_,i)=>[base.getX(i),base.getY(i),base.getZ(i)]),uv=Array.from({length:base.count},(_,i)=>[uv0.getX(i),uv0.getY(i)]),weights=pts.map((_,i)=>[[i,1]]);let faces=Array.from(g0.index.array),loops=borderLoops(g0);
 if(loops.length!==1)throw Error('Globe source incompatible');
 for(let pass=0;pass<2;pass++){const edge=new Map(),out=[];function mid(a,b){const k=Math.min(a,b)+','+Math.max(a,b);if(edge.has(k))return edge.get(k);const i=pts.length;pts.push(pts[a].map((v,k)=>(v+pts[b][k])/2));uv.push(uv[a].map((v,k)=>(v+uv[b][k])/2));const s=new Map();for(const v of [a,b])for(const [j,w] of weights[v])s.set(j,(s.get(j)||0)+.5*w);weights.push([...s]);edge.set(k,i);return i;}for(let i=0;i<faces.length;i+=3){const a=faces[i],b=faces[i+1],c=faces[i+2],d=mid(a,b),e=mid(b,c),f=mid(c,a);out.push(a,d,f,d,b,e,f,e,c,d,e,f);}faces=out;}
 let count=0;const orig=pts.map(p=>p.slice());
 for(const p of pts){const [x,y,z]=p,e=cut(x),q=closest(x,y),inside=e&&y>=e[0][0]&&y<=e[1][0],corner=smooth((Math.abs(x-cx)/(.5*W)-.60)/.33);let target=z+advance;
 if(inside){const t=clamp((y-e[0][0])/Math.max(1e-7,e[1][0]-e[0][0]),0,1),depth=mix(e[0][1],e[1][1],t);target+=corner*cornerLift;target=Math.min(target,depth+.0018);if(corner>.05)target=Math.max(target,Math.min(depth-.0015,z+advance+cornerLift));}
 else{const zSkin=skin(x,y),cap=q.p[2]-.0015-.18*q.dist;target+=corner*cornerLift*(1-smooth(q.dist/.010));target=Math.min(target,cap);if(zSkin>-.1)target=Math.min(target,zSkin-.0015);}
 if(target<z-.003)target=z-.003;p[2]=target;if(Math.abs(target-z-advance)>.0005)count++;}
 const anterior=pts.length;
 // The original eye has an open posterior contour. Close that actual contour
 // with the measured MakeHuman depth, retaining its front surface and texture.
 const tmp=new T.BufferGeometry();tmp.setAttribute('position',new T.Float32BufferAttribute(pts.flat(),3));tmp.setIndex(faces);const ring=borderLoops(tmp)[0];if(!ring||ring.length<12)throw Error('Bord postérieur absent');
 const native=[];for(let i=0;i<reference.position.length;i+=3)if(Math.sign(reference.position[i])===sign)native.push(Array.from(reference.position.subarray(i,i+3)));const dims=[0,1,2].map(k=>Math.max(...native.map(p=>p[k]))-Math.min(...native.map(p=>p[k]))),center=ring.reduce((s,i)=>s.map((v,k)=>v+pts[i][k]/ring.length),[0,0,0]),depth=W*1.15*dims[2]/dims[0],backZ=Math.max(...pts.map(p=>p[2]))-depth;
 // Stitch the real open boundary to a smooth posterior dome. No visible front
 // vertices or UV islands are replaced by the donor.
 let prev=ring.slice();
 for(let j=1;j<=8;j++){const a=j/9*Math.PI/2,next=[];for(let k=0;k<ring.length;k++){const i=ring[k],p=pts[i];next.push(pts.length);pts.push([center[0]+(p[0]-center[0])*Math.cos(a),center[1]+(p[1]-center[1])*Math.cos(a),mix(p[2],backZ,Math.sin(a))]);uv.push(uv[i].slice());weights.push(weights[i].map(a=>a.slice()));}
 for(let k=0;k<ring.length;k++){const t=(k+1)%ring.length;faces.push(prev[k],next[t],next[k],prev[k],prev[t],next[t]);}prev=next;}
 const last=pts.length;pts.push([center[0],center[1],backZ]);uv.push(uv[ring[0]].slice());weights.push(weights[ring[0]].map(a=>a.slice()));for(let k=0;k<prev.length;k++)faces.push(prev[k],prev[(k+1)%prev.length],last);
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pts.flat(),3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv.flat(),2));geo.setIndex(faces);geo.computeVertexNormals();geo.computeBoundingSphere();
 return {geometry:geo,weights,stats:{originalVertices:base.count,anteriorVertices:anterior,closedVertices:pts.length,triangles:faces.length/3,cornerCorrections:count,remainingBoundaryLoops:borderLoops(geo).length,advance}};
}

export function innerLidIds(lid){const g=lid.geometry,p=g.attributes.position,loops=borderLoops(g),span=a=>Math.max(...a.map(i=>p.getX(i)))-Math.min(...a.map(i=>p.getX(i)));loops.sort((a,b)=>span(a)-span(b));return loops[0];}
export function innerLidWall(lid,globe){
 const p=lid.geometry.attributes.position,uv=lid.geometry.attributes.uv,ids=innerLidIds(lid),n=ids.length,pos=[],tex=[],faces=[],base=[],end=[],sourceIds=[];
 const a=new T.Vector3(),ray=new T.Raycaster(),tmp=new T.Mesh(globe,new T.MeshBasicMaterial({side:T.DoubleSide}));tmp.updateMatrixWorld(true);
 const cx=ids.reduce((s,i)=>s+p.getX(i)/n,0),cy=ids.reduce((s,i)=>s+p.getY(i)/n,0);
 for(const i of ids){
 const x=p.getX(i),y=p.getY(i),z=p.getZ(i),dx=(cx-x),dy=(cy-y),q=[x,y,z],target=[x+dx*.018,y+dy*.018,z-.006];
 ray.set(new T.Vector3(target[0],target[1],z+.12),new T.Vector3(0,0,-1));const hit=ray.intersectObject(tmp,false)[0];
 if(hit)target[2]=Math.min(z-.0012,hit.point.z-.001);else target[2]=z-.012;
 base.push(q);end.push(target);
 }
 for(let row=0;row<4;row++){const t=row/3;for(let i=0;i<n;i++){pos.push(...base[i].map((v,k)=>mix(v,end[i][k],t)));tex.push(uv.getX(ids[i]),uv.getY(ids[i]));sourceIds.push(ids[i]);}}
 for(let row=1;row<4;row++)for(let i=0;i<n;i++){const j=(i+1)%n,a=(row-1)*n+i,b=(row-1)*n+j,c=row*n+i,d=row*n+j;faces.push(a,b,d,a,d,c);}
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new T.Float32BufferAttribute(tex,2));geo.setIndex(faces);geo.computeVertexNormals();tmp.material.dispose();
 return {geometry:geo,sourceIds,depth:Math.max(...base.map((p,i)=>p[2]-end[i][2]))};
}
// Transfer the original rig and relative morph deltas using the subdivision
// barycentric weights. Keep the original mesh object and animation bindings.
export function transferFaceAttributes(source,target,weights,{normalMorphs=false}={}){
 if(weights.length!==target.attributes.position.count)throw Error('Correspondance faciale incompatible.');
 const joint=source.attributes.skinIndex,weight=source.attributes.skinWeight;
 if(!joint||!weight)throw Error('Articulation faciale absente.');
 const j=new Uint16Array(weights.length*4),w=new Float32Array(weights.length*4);
 for(let i=0;i<weights.length;i++){
  const sums=new Map();
  for(const [a,f] of weights[i])for(let k=0;k<4;k++){const b=joint.array[a*4+k],v=weight.array[a*4+k]*f;if(v>0)sums.set(b,(sums.get(b)||0)+v);}
  const pairs=[...sums].sort((a,b)=>b[1]-a[1]).slice(0,4),total=pairs.reduce((s,p)=>s+p[1],0);
  if(!Number.isFinite(total)||total<=0)throw Error('Poids faciaux invalides.');
  for(let k=0;k<pairs.length;k++){j[4*i+k]=pairs[k][0];w[4*i+k]=pairs[k][1]/total;}
 }
 target.setAttribute('skinIndex',new T.BufferAttribute(j,4));
 target.setAttribute('skinWeight',new T.BufferAttribute(w,4));
 for(const name of normalMorphs?['position','normal']:['position']){
  if(!source.morphAttributes[name]?.length)continue;
  target.morphAttributes[name]=source.morphAttributes[name].map(a=>{
   const data=new Float32Array(weights.length*3);for(let i=0;i<weights.length;i++)for(const [k,f] of weights[i])for(let d=0;d<3;d++)data[3*i+d]+=a.array[3*k+d]*f;
   const attr=new T.BufferAttribute(data,3);attr.name=a.name;return attr;
  });
 }
 target.morphTargetsRelative=source.morphTargetsRelative;
 return target;
}


// The outer edge of the eyelids is part of the stationary face. Anchor
// this real topological edge to the head bone; keep the lid motion only
// toward the eye opening, with a smooth weight transition.
export function anchorLidOuter(lid){
 const g=lid.geometry,p=g.attributes.position,loops=borderLoops(g);
 const span=a=>Math.max(...a.map(i=>p.getX(i)))-Math.min(...a.map(i=>p.getX(i)));
 if(loops.length!==2)throw Error('Contours des paupières incompatibles.');
 loops.sort((a,b)=>span(a)-span(b));
 const inner=loops[0],outer=loops[1],outSet=new Set(outer),inSet=new Set(inner);
 const idx=g.attributes.skinIndex,weights=g.attributes.skinWeight,headJoint=lid.skeleton.bones.findIndex(b=>/Tête_V18|Tête V18|Tete_V18/i.test(b.name));
 if(headJoint<0)throw Error('Os de tête introuvable.');
 const joints=new Uint16Array(idx.array),w=new Float32Array(weights.array),factor=new Float32Array(p.count);
 const d=(i,loop)=>{let r=Infinity;for(const j of loop){const x=p.getX(i)-p.getX(j),y=p.getY(i)-p.getY(j),z=p.getZ(i)-p.getZ(j);r=Math.min(r,x*x+y*y+z*z);}return Math.sqrt(r);};
 for(let i=0;i<p.count;i++){
  const a=d(i,outer),b=d(i,inner),t=outSet.has(i)?0:inSet.has(i)?1:smooth((a/Math.max(.000001,a+b)-.11)/.61);
  factor[i]=t;
  const m=new Map([[headJoint,1-t]]);for(let k=0;k<4;k++){const j=idx.array[i*4+k],v=weights.array[i*4+k]*t;if(v>0)m.set(j,(m.get(j)||0)+v);}
  const top=[...m].filter(v=>v[1]>1e-9).sort((a,b)=>b[1]-a[1]).slice(0,4),sum=top.reduce((s,v)=>s+v[1],0);
  for(let k=0;k<4;k++){joints[i*4+k]=top[k]?.[0]??headJoint;w[i*4+k]=(top[k]?.[1]??0)/sum;}
 }
 g.setAttribute('skinIndex',new T.BufferAttribute(joints,4));
 g.setAttribute('skinWeight',new T.BufferAttribute(w,4));
 for(const name of ['position','normal'])for(const m of g.morphAttributes[name]||[]){for(let i=0;i<p.count;i++)for(let k=0;k<3;k++)m.array[i*3+k]*=factor[i];m.needsUpdate=true;}
 return {outer:outer.length,inner:inner.length,headJoint};
}

export function installMarianneEyes({head,lids,eyes},reference){
 if(lids.length!==2||eyes.length!==2)throw Error('Portrait oculaire incomplet.');
 const variants=[],walls=[];
 // Prepare both sides before committing any change.
 for(let i=0;i<2;i++){
  const lid=lids[i],eye=eyes[i],sign=i===0?-1:1;
  if(!lid.isSkinnedMesh||!eye.isSkinnedMesh||!lid.parent||!eye.parent)throw Error('Armature oculaire incompatible.');
  const anchored=anchorLidOuter(lid);
  const old=eye.geometry;
  const repair=repairEyeCap(lid,eye,head,reference,sign);
  if(repair.stats.remainingBoundaryLoops!==0)throw Error('Globe non refermé.');
  transferFaceAttributes(old,repair.geometry,repair.weights);
  const wall=innerLidWall(lid,repair.geometry),weights=wall.sourceIds.map(j=>[[j,1]]);
  transferFaceAttributes(lid.geometry,wall.geometry,weights);
  const mesh=new T.SkinnedMesh(wall.geometry,lid.material);
  mesh.name='Commissure palpébrale interne '+(i===0?'D':'G');
  mesh.position.copy(lid.position);mesh.quaternion.copy(lid.quaternion);mesh.scale.copy(lid.scale);
  mesh.frustumCulled=false;mesh.bind(lid.skeleton,lid.bindMatrix.clone());mesh.bindMode=lid.bindMode;
  variants.push({eye,old,repair,mesh,lid,wall,anchored});
 }
 for(const a of variants){
  const {eye,repair,mesh,lid}=a;
  const morph=eye.morphTargetInfluences?.slice()||[],dict={...eye.morphTargetDictionary};
  eye.geometry=repair.geometry;eye.morphTargetInfluences=morph;eye.morphTargetDictionary=dict;
  lid.parent.add(mesh);mesh.updateWorldMatrix(true,false);
  mesh.morphTargetInfluences=lid.morphTargetInfluences?.slice()||[];
  mesh.morphTargetDictionary={...lid.morphTargetDictionary};
  walls.push({mesh,lid});
 }
 return {stats:variants.map(a=>({...a.repair.stats,wallDepth:a.wall.depth,anchored:a.anchored})),follow(){
  for(const {mesh,lid} of walls)for(let i=0;i<(lid.morphTargetInfluences?.length||0);i++)mesh.morphTargetInfluences[i]=lid.morphTargetInfluences[i];
 },disposeOriginals(){for(const a of variants)a.old.dispose();}};
}
