import * as T from 'three';
import {makeDonorFit} from './atelier-163-donor-fit.js';
import {createRestoredKimono} from './atelier-kimono-source.js';
import {rebuiltFaceTexture} from './atelier-163-face-texture.js';
import {neckProfile,warpPoint,monotoneSegment} from './atelier-163-neck-profile.js';
import {prepareUpperSeam} from './atelier-163-neck-motion.js';
import {prepareSkinJoin} from './atelier-163-skin-join.js';
import {prepareCervicalBridge} from './atelier-163-neck-bridge.js';
// The source archive contains full skin (mesh 0), a second index set for visible skin
// when clothed (mesh 15), the original garment (mesh 14) and its lining (mesh 16).
// Never change a bone, original morph target or the full-body index.
export async function prepareWardrobe(gltf,{originalKimono=null}={}){
 const p=gltf.parser,defs=p.json.meshes;
 const meshAt=async index=>{const nodeIndex=p.json.nodes.findIndex(n=>n.mesh===index);if(nodeIndex<0)throw Error('Maillage original introuvable : '+index);const node=await p.getDependency('node',nodeIndex);if(node.isMesh)return node;let found=null;node.traverse(o=>{if(!found&&o.isMesh)found=o;});return found;};
 const [body,cloth,neck,head,jaw]=await Promise.all([0,14,13,12,1].map(meshAt));
 if(!body?.isSkinnedMesh||!cloth?.isSkinnedMesh||!neck?.isSkinnedMesh||!head||!jaw)throw Error('Structure du modèle original inattendue.');
 if(!body.geometry.index||defs[15]?.name!=='Corps V27 · peau visible'||defs[15].primitives[0].attributes.POSITION!==defs[0].primitives[0].attributes.POSITION||defs[16]?.name!=='Sous-couche textile blanche · pantalon')throw Error('Maillages anatomiques de référence incompatibles.');
 const full=body.geometry.index,covered=await p.getDependency('accessor',defs[15].primitives[0].indices);
 if(!covered?.isBufferAttribute||covered.count%3||covered.count>=full.count||covered.array.some(i=>i>=body.geometry.attributes.position.count))throw Error('Index de peau habillée invalide.');
 if(originalKimono){
  const restored=createRestoredKimono(body,cloth,originalKimono);
  function setDressed(dressed){body.geometry.setIndex(full);body.visible=true;cloth.visible=false;restored.visible=dressed;neck.visible=true;}
  // The source silhouette is exact: no rest deformation or extra trouser shell.
  return {body,cloth:restored,lining:null,neck,head,jaw,full,covered,originalKimono:true,setDressed,ease(){}};
 }
 // Reuse the archived lining, never a substitute garment. Its weight indices refer to
 // the original first 15 body joints, preserved by the 110-bone body skin.
 const liningSource=await p.getDependency('mesh',16);
 const source=liningSource.isMesh?liningSource:liningSource.children.find(x=>x.isMesh);
 if(!source?.geometry?.attributes?.skinIndex||!source.geometry.attributes.skinWeight||source.geometry.attributes.skinIndex.array.some(i=>i>=body.skeleton.bones.length))throw Error('Sous-couche textile incompatible.');
 const lining=new T.SkinnedMesh(source.geometry,source.material);lining.name='Sous-couche textile originale';lining.position.copy(body.position);lining.quaternion.copy(body.quaternion);lining.scale.copy(body.scale);
 body.parent.add(lining);lining.updateMatrixWorld(true);lining.bind(body.skeleton,body.bindMatrix);lining.bindMode=body.bindMode;lining.frustumCulled=false;lining.visible=false;
 const base=cloth.geometry.attributes.position.array.slice(),normal=cloth.geometry.attributes.normal.array.slice(),direction=new T.Vector3();
 // Positive allowance is in metres and is applied to the rest mesh, not the skeleton.
 function ease(mm=3){const a=cloth.geometry.attributes.position;for(let i=0;i<a.count;i++){const j=i*3;const n=direction.fromArray(normal,j).normalize();const v=mm*.001;a.setXYZ(i,base[j]+v*n.x,base[j+1]+v*n.y,base[j+2]+v*n.z);}a.needsUpdate=true;cloth.geometry.computeBoundingSphere();cloth.geometry.computeBoundingBox();}
 function setDressed(dressed){body.geometry.setIndex(dressed?covered:full);body.visible=true;cloth.visible=dressed;lining.visible=dressed;neck.visible=true;}
 return {body,cloth,lining,neck,head,jaw,full,covered,setDressed,ease};
}
// Sample the two actual skin boundaries in the neck's local rest coordinates.
const textureSamplers=new WeakMap();
function textureSampler(mesh,override=null){
 if(!override&&textureSamplers.has(mesh))return textureSamplers.get(mesh);
 const mat=Array.isArray(mesh.material)?mesh.material[0]:mesh.material;
 const tex=override||mat?.map,uv=mesh.geometry.attributes.uv,vc=mesh.geometry.attributes.color;
 if(!tex||!uv||typeof document==='undefined')return null;
 try{
  const im=tex.image;if(!im?.width||!im?.height)return null;
  const canvas=document.createElement('canvas'),scale=Math.min(1,1024/Math.max(im.width,im.height));
  canvas.width=Math.max(1,Math.round(im.width*scale));canvas.height=Math.max(1,Math.round(im.height*scale));
  const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(im,0,0,canvas.width,canvas.height);
  const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data,xy=new T.Vector2(),color=new T.Color();
  tex.updateMatrix();
  const sample=i=>{xy.fromBufferAttribute(uv,i);tex.transformUv(xy);const x=T.MathUtils.clamp(Math.round(xy.x*(canvas.width-1)),0,canvas.width-1),y=T.MathUtils.clamp(Math.round(xy.y*(canvas.height-1)),0,canvas.height-1),k=(y*canvas.width+x)*4;
   color.setRGB(pixels[k]/255,pixels[k+1]/255,pixels[k+2]/255,tex.colorSpace===T.SRGBColorSpace?T.SRGBColorSpace:T.LinearSRGBColorSpace);
   if(mat.color)color.multiply(mat.color);if(mat.vertexColors&&vc){color.r*=vc.getX(i);color.g*=vc.getY(i);color.b*=vc.getZ(i);}return color.clone();};
  if(!override)textureSamplers.set(mesh,sample);return sample;
 }catch{return null;}
}
function nearestRingSamples(meshes,neck,points,row,cols){
 const p=new T.Vector3(),n=new T.Vector3(),old=new T.Vector3(),matrix=new T.Matrix4(),nm=new T.Matrix3(),inv=neck.matrixWorld.clone().invert();
 const ring=Array.from({length:cols},(_,i)=>{const j=(row*cols+i)*3;return {p:new T.Vector3().fromArray(points,j),n:null,d:Infinity,color:null};});
 const y=ring.reduce((s,x)=>s+x.p.y,0)/cols,neckNormal=neck.geometry.attributes.normal;
 for(const mesh of meshes){const a=mesh.geometry.attributes.position,b=mesh.geometry.attributes.normal;if(!a||!b)continue;matrix.multiplyMatrices(inv,mesh.matrixWorld);nm.getNormalMatrix(matrix);const sample=textureSampler(mesh);
  for(let j=0;j<a.count;j++){p.fromBufferAttribute(a,j).applyMatrix4(matrix);if(Math.abs(p.y-y)>.012)continue;
   n.fromBufferAttribute(b,j).applyMatrix3(nm).normalize();let best=-1,d=.000144;
   for(let i=0;i<cols;i++){const s=ring[i],q=p.distanceToSquared(s.p);if(q>=d||q>=s.d)continue;old.fromBufferAttribute(neckNormal,row*cols+i).normalize();if(n.dot(old)<.15)continue;d=q;best=i;}
   if(best<0)continue;ring[best].n=n.clone();ring[best].d=d;ring[best].color=sample?.(j)||null;
  }
 }
 const period=cols-1;return ring.map((_,i)=>{const normal=new T.Vector3(),color=new T.Color(0,0,0);let w=0,cw=0;
  for(let j=-7;j<=7;j++){const a=ring[((i+j)%period+period)%period];if(!a.n)continue;const k=(8-Math.abs(j))/(1+4000*a.d);normal.addScaledVector(a.n,k);w+=k;
   if(a.color&&a.color.r+a.color.g+a.color.b>.075){color.r+=a.color.r*k;color.g+=a.color.g*k;color.b+=a.color.b*k;cw+=k;}}
  return {n:w?normal.normalize():null,color:cw?color.multiplyScalar(1/cw):null};
 });
}
function ringBounds(a,row,cols){
 let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity,y=0;
 for(let i=0;i<cols;i++){const j=(row*cols+i)*3;x0=Math.min(x0,a[j]);x1=Math.max(x1,a[j]);z0=Math.min(z0,a[j+2]);z1=Math.max(z1,a[j+2]);y+=a[j+1]/cols;}
 return {x:(x0+x1)/2,z:(z0+z1)/2,y,rx:(x1-x0)/2,rz:(z1-z0)/2};
}
function ringTangent(a,row,i,cols,normal){
 const period=cols-1,j=(row*cols+(i+period-1)%period)*3,k=(row*cols+(i+1)%period)*3;
 const around=new T.Vector3(a[k]-a[j],a[k+1]-a[j+1],a[k+2]-a[j+2]).normalize();
 if(!normal||around.lengthSq()<.1)return new T.Vector2();
 const along=new T.Vector3().crossVectors(around,normal);if(along.y<0)along.negate();
 if(along.y<.25)return new T.Vector2();
 const v=new T.Vector2(along.x/along.y,along.z/along.y);if(v.length()>.9)v.setLength(.9);return v;
}
// Local geometry-only edit. Store only affected vertices; the rest of each
// source mesh, all morph targets, the original indices and weights stay intact.
function prepareWarp(mesh,neck,ring,scale,upper){
 const p=mesh.geometry.attributes.position,n=mesh.geometry.attributes.normal;
 if(!p||!n||(Math.abs(scale[0]-1)+Math.abs(scale[1]-1)<1e-8))return ()=>{};
 const toNeck=new T.Matrix4().multiplyMatrices(neck.matrixWorld.clone().invert(),mesh.matrixWorld),back=toNeck.clone().invert(),normalTo=new T.Matrix3().getNormalMatrix(toNeck),normalBack=new T.Matrix3().getNormalMatrix(back);
 const v=new T.Vector3(),nv=new T.Vector3(),q=new T.Vector3(),t1=new T.Vector3(),t2=new T.Vector3(),u=new T.Vector3(),w=new T.Vector3(),nn=new T.Vector3(),changes=[];
 const warp=(v,out)=>out.fromArray(warpPoint(v.x,v.y,v.z,ring,scale,upper));
 for(let i=0;i<p.count;i++){
  v.fromBufferAttribute(p,i).applyMatrix4(toNeck);
  if(Math.abs(v.y-ring.y)>(upper ? .032 : .070))continue;
  warp(v,q);if(q.distanceToSquared(v)<1e-14)continue;
  const before=[p.getX(i),p.getY(i),p.getZ(i)],beforeN=[n.getX(i),n.getY(i),n.getZ(i)];
  nv.fromBufferAttribute(n,i).applyMatrix3(normalTo).normalize();t1.set(Math.abs(nv.y)<.9?0:1,Math.abs(nv.y)<.9?1:0,0).cross(nv).normalize();t2.crossVectors(nv,t1).normalize();
  u.copy(v).addScaledVector(t1,.00015);warp(u,u);u.sub(q);
  w.copy(v).addScaledVector(t2,.00015);warp(w,w);w.sub(q);
  nn.crossVectors(u,w).normalize();if(nn.dot(nv)<0)nn.negate();nn.applyMatrix3(normalBack).normalize();
  const after=q.applyMatrix4(back).toArray(),afterN=nn.toArray();
  changes.push([i,before,after,beforeN,afterN]);
 }
 return strength=>{for(const [i,b,a,bn,an] of changes){p.setXYZ(i,...b.map((x,k)=>T.MathUtils.lerp(x,a[k],strength)));nn.fromArray(bn).lerp(new T.Vector3().fromArray(an),strength).normalize();n.setXYZ(i,nn.x,nn.y,nn.z);}p.needsUpdate=true;n.needsUpdate=true;mesh.geometry.computeBoundingBox();mesh.geometry.computeBoundingSphere();};
}
function reliableSkin(samples,other=null){
 const cs=samples.map(s=>s.color).filter(Boolean).filter(c=>c.r>c.b*.98&&c.r>.075&&c.g>.035);
 if(!cs.length)return other?.clone()||null;
 const lum=c=>.2126*c.r+.7152*c.g+.0722*c.b;
 cs.sort((a,b)=>lum(a)-lum(b));
 const middle=cs.slice(Math.floor(cs.length*.25),Math.max(Math.floor(cs.length*.25)+1,Math.ceil(cs.length*.80)));
 const c=new T.Color(0,0,0);for(const a of middle){c.r+=a.r;c.g+=a.g;c.b+=a.b;}return c.multiplyScalar(1/middle.length);
}
export function prepareNeck(wardrobe){
 const {neck,body,head,jaw}=wardrobe;neck.updateWorldMatrix(true,false);body.updateWorldMatrix(true,false);head.updateWorldMatrix(true,false);jaw.updateWorldMatrix(true,false);
 const g=neck.geometry,pos=g.attributes.position,norm=g.attributes.normal,base=pos.array.slice(),baseN=norm.array.slice(),cols=193,rows=13;
 if(pos.count!==cols*rows)return ()=>{};
 const low=nearestRingSamples([body],neck,base,0,cols),high=nearestRingSamples([head,jaw],neck,base,rows-1,cols);
 const lo=ringBounds(base,0,cols),hi=ringBounds(base,rows-1,cols),length=hi.y-lo.y;
 // The original neck was a very short, nearly horizontal ramp: the head base
 // was 36 mm (Ahmed) / 46 mm (Marianne) forward of the lower cervical ring.
 // Translate the *whole* portrait rigidly, including facial bones and hair,
 // instead of deforming the face or bending the 4 cm connector around it.
 // An intermediate group retains every original animation target.
 let portrait=head.parent?.parent;
 const actual=portrait&&/^Portrait/i.test(portrait.name)&&portrait.parent&&portrait.parent!==neck.parent&&length>.02&&length<.07&&hi.rx>.025&&hi.rx<.11;
 if(!actual)portrait=null;
 const profile=actual?neckProfile(lo,hi):{shift:[0,0,0],lower:[1,1],upper:[1,1],height:length};
 const shift=new T.Vector3().fromArray(profile.shift);
 const seam=actual?prepareUpperSeam(wardrobe,base,profile,hi,cols,rows):null;
 const bridges=actual?[prepareCervicalBridge(neck,[body],base,0,cols),prepareCervicalBridge(neck,[head,jaw],base,rows-1,cols)]:[];
 const warpBody=prepareWarp(body,neck,lo,profile.lower,false),warpHead=prepareWarp(head,neck,hi,profile.upper,true),warpJaw=prepareWarp(jaw,neck,hi,profile.upper,true);
 // Keep the face and facial animations in their original hierarchy under a
 // static adjustment layer. The neck upper ring already has 100% head weights.
 let offset=null,localShift=new T.Vector3();
 if(portrait){const parent=portrait.parent;parent.updateWorldMatrix(true,false);const origin=neck.localToWorld(new T.Vector3()),worldEnd=neck.localToWorld(shift.clone());localShift=parent.worldToLocal(worldEnd).sub(parent.worldToLocal(origin));offset=new T.Group();offset.name='Correction_cervicale_non_destructive';parent.add(offset);offset.add(portrait);}
 const adjusted=base.slice(),height=length+shift.y;
 // The adjacent surfaces and the two end rings are edited together.
 // A monotonic Hermite curve removes the bulge and prevents a pinched
 // middle section or overshoot. The natural head height is retained.
 if(height>.015){for(let i=0;i<cols;i++){
  const a=i*3,b=((rows-1)*cols+i)*3;
  const lower=warpPoint(base[a],base[a+1],base[a+2],lo,profile.lower,false),upper=warpPoint(base[b],base[b+1],base[b+2],hi,profile.upper,true).map((x,k)=>x+shift.getComponent(k));
  const lt=ringTangent(base,0,i,cols,low[i].n),ht=ringTangent(base,rows-1,i,cols,high[i].n);
  for(let row=0;row<rows;row++){
   const t=row/(rows-1),j=(row*cols+i)*3;
   adjusted[j]=monotoneSegment(lower[0],upper[0],lt.x,ht.x,height,t);
   adjusted[j+1]=T.MathUtils.lerp(lower[1],upper[1],t);
   adjusted[j+2]=monotoneSegment(lower[2],upper[2],lt.y,ht.y,height,t);
  }
 }}
 // Weld the duplicated UV seam visually (positions and normals, not indices).
 for(let row=0;row<rows;row++){const a=row*cols*3,b=a+(cols-1)*3;if(new T.Vector3().fromArray(base,a).distanceTo(new T.Vector3().fromArray(base,b))<.0001)for(let k=0;k<3;k++)adjusted[b+k]=adjusted[a+k];}
 // Sample the body and head textures rather than leaving a separate solid
 // coloured band at their junction. Keep the original material for comparison.
 const originalMat=neck.material;let blendedMat=null;const colors=new Float32Array(pos.count*3);
 if(actual&&low.some(s=>s.color)&&high.some(s=>s.color)&&!Array.isArray(originalMat)){
  const lc=reliableSkin(low),hc=reliableSkin(high,lc);
  if(lc&&hc){
   // Hair and beard pixels at the lower scan edge must not turn into
   // dark bands across the cervical surface. Use robust local skin values.
   const bounded=(sample,mean)=>{const c=sample?.clone()||mean.clone();for(const k of ['r','g','b'])c[k]=T.MathUtils.clamp(c[k],mean[k]*.86,mean[k]*1.14);return c.lerp(mean,.72);};
   for(let row=0;row<rows;row++){const t=T.MathUtils.smoothstep(row/(rows-1),0,1);for(let i=0;i<cols;i++){const a=bounded(low[i].color,lc),b=bounded(high[i].color,hc);a.lerp(b,t).toArray(colors,(row*cols+i)*3);}}
   g.setAttribute('color',new T.BufferAttribute(colors,3));blendedMat=originalMat.clone();blendedMat.map=null;blendedMat.color.set(0xffffff);blendedMat.vertexColors=true;blendedMat.needsUpdate=true;
  }
 }
 const edgeColors=row=>blendedMat?Array.from({length:cols},(_,i)=>new T.Color().fromArray(colors,(row*cols+i)*3)):null;
 const joins=actual?[[body,0],[head,rows-1],[jaw,rows-1]].map(([mesh,row])=>prepareSkinJoin(mesh,neck,base,row,cols,textureSampler(mesh),edgeColors(row))):[];
 function apply(strength=1){
  strength=T.MathUtils.clamp(strength,0,1);if(offset)offset.position.copy(localShift).multiplyScalar(strength);
  for(const join of joins)join.restore();
  warpBody(strength);warpHead(strength);warpJaw(strength);
  for(let i=0;i<base.length;i++)pos.array[i]=T.MathUtils.lerp(base[i],adjusted[i],strength);pos.needsUpdate=true;
  if(strength===0){norm.array.set(baseN);neck.material=originalMat;}
  else{g.computeVertexNormals();const n=new T.Vector3(),old=new T.Vector3();for(let r=0;r<rows;r++)for(let i=0;i<cols;i++){const j=r*cols+i;old.fromArray(baseN,j*3).normalize();n.fromBufferAttribute(norm,j).normalize();if(n.lengthSq()<.1)n.copy(old);if(n.dot(old)<0)n.negate();
    if(low[i].n&&r<3)n.lerp(low[i].n,.65*(1-r/3)).normalize();if(high[i].n&&r>rows-4)n.lerp(high[i].n,.55*(1-(rows-1-r)/3)).normalize();n.lerp(old,1-strength).normalize();norm.setXYZ(j,n.x,n.y,n.z);}
   neck.material=blendedMat||originalMat;
  }
  norm.needsUpdate=true;g.computeBoundingSphere();g.computeBoundingBox();neck.updateWorldMatrix(true,false);if(offset)offset.updateWorldMatrix(true,true);
  for(const join of joins)join.apply(strength);
  seam?.reset(strength);
  if(strength>0)seam?.update();
  for(const bridge of bridges)bridge.set(strength);
 }
 apply.follow=()=>{seam?.update();for(const bridge of bridges)bridge.update();};
 return apply;
}

// Apply the V27 anatomical field to the existing surfaces, keeping all indices,
// morph channels, facial features and skin weights. Normals are mapped by the
// differential of the same deformation, not painted over a geometric kink.
function prepareDonorWarp(mesh,neck,map,lo,hi){
 const p=mesh.geometry.attributes.position,n=mesh.geometry.attributes.normal;
 const to=new T.Matrix4().multiplyMatrices(neck.matrixWorld.clone().invert(),mesh.matrixWorld),back=to.clone().invert(),nt=new T.Matrix3().getNormalMatrix(to),nb=new T.Matrix3().getNormalMatrix(back);
 const v=new T.Vector3(),q=new T.Vector3(),no=new T.Vector3(),t1=new T.Vector3(),t2=new T.Vector3(),u=new T.Vector3(),w=new T.Vector3(),nn=new T.Vector3(),changes=[];
 for(let i=0;i<p.count;i++){
  v.fromBufferAttribute(p,i).applyMatrix4(to);if(v.y<lo||v.y>hi)continue;
  q.fromArray(map(v.x,v.y,v.z));if(q.distanceToSquared(v)<1e-14)continue;
  const old=[p.getX(i),p.getY(i),p.getZ(i)],oldN=[n.getX(i),n.getY(i),n.getZ(i)];
  no.fromBufferAttribute(n,i).applyMatrix3(nt).normalize();t1.set(Math.abs(no.y)<.9?0:1,Math.abs(no.y)<.9?1:0,0).cross(no).normalize();t2.crossVectors(no,t1).normalize();
  u.copy(v).addScaledVector(t1,.00015);u.fromArray(map(u.x,u.y,u.z)).sub(q);w.copy(v).addScaledVector(t2,.00015);w.fromArray(map(w.x,w.y,w.z)).sub(q);
  nn.crossVectors(u,w).normalize();if(nn.dot(no)<0)nn.negate();if(nn.lengthSq()<.1)nn.copy(no);nn.applyMatrix3(nb).normalize();
  changes.push([i,old,q.applyMatrix4(back).toArray(),oldN,nn.toArray()]);
 }
 return strength=>{for(const [i,a,b,na,nb] of changes){p.setXYZ(i,...a.map((x,k)=>T.MathUtils.lerp(x,b[k],strength)));nn.fromArray(na).lerp(no.fromArray(nb),strength).normalize();n.setXYZ(i,nn.x,nn.y,nn.z);}p.needsUpdate=true;n.needsUpdate=true;mesh.geometry.computeBoundingBox();mesh.geometry.computeBoundingSphere();};
}
function sampledSkin(meshes,neck,region){
 const samples=[],inv=neck.matrixWorld.clone().invert(),mat=new T.Matrix4(),v=new T.Vector3();
 for(const mesh of meshes){const sample=textureSampler(mesh),p=mesh.geometry.attributes.position;if(!sample)continue;mat.multiplyMatrices(inv,mesh.matrixWorld);
  const step=Math.max(1,Math.floor(p.count/12000));for(let i=0;i<p.count;i+=step){v.fromBufferAttribute(p,i).applyMatrix4(mat);if(!region(v))continue;const color=sample(i);if(color&&color.r>color.b*1.01&&color.r>.075&&color.g>.04&&color.r<color.g*2.8)samples.push({color});}}
 return reliableSkin(samples);
}
function donorNormal(fit,y,theta,out){
 const point=(y,a)=>{const r=fit.target(y),d=r.at(a);return new T.Vector3(r.center[0]+Math.cos(a)*d,y,r.center[1]+Math.sin(a)*d);};
 const low=Math.max(fit.lowerY,y-.0015),high=Math.min(fit.high.y,y+.0015),vertical=point(high,theta).sub(point(low,theta)),around=point(y,theta+.025).sub(point(y,theta-.025));
 if(y>=fit.low.y)vertical.y*=fit.heightFinal/(fit.high.y-fit.low.y);
 out.crossVectors(vertical,around).normalize();if(out.lengthSq()<.1)out.set(Math.cos(theta),0,Math.sin(theta));return out;
}
// Fair only the last four existing cervical rows into the measured skin
// tangent. Keep both attachment boundaries and the donor silhouette intact.
function fairAnatomicalJoin(fit,base,high,cols,rows){
 const a=fit.adjusted,period=cols-1,start=rows-5,top=rows-1,n=new T.Vector3(),p=new T.Vector3(),q=new T.Vector3(),u=new T.Vector3(),v=new T.Vector3(),t1=new T.Vector3(),t2=new T.Vector3();
 const normals=[];
 for(let i=0;i<cols;i++){
  const k=(top*cols+i)*3,source=high[i].n;
  if(!source){normals.push(null);continue;}
  p.fromArray(base,k);n.copy(source).normalize();t1.set(Math.abs(n.y)<.9?0:1,Math.abs(n.y)<.9?1:0,0).cross(n).normalize();t2.crossVectors(n,t1).normalize();
  q.fromArray(fit.mapHead(p.x,p.y,p.z));u.copy(p).addScaledVector(t1,.00012);u.fromArray(fit.mapHead(u.x,u.y,u.z)).sub(q);v.copy(p).addScaledVector(t2,.00012);v.fromArray(fit.mapHead(v.x,v.y,v.z)).sub(q);u.cross(v).normalize();if(u.dot(n)<0)u.negate();
  if(u.lengthSq()<.5){normals.push(null);continue;}normals.push(u.clone());
  const end=ringTangent(a,top,i,cols,u),j=(start*cols+i)*3,j2=j+cols*3,dy=a[k+1]-a[j+1],d0=a[j2+1]-a[j+1];
  if(dy<.004||d0<.0001)continue;
  const slopes=[(a[j2]-a[j])/d0,(a[j2+2]-a[j+2])/d0];
  for(let row=start+1;row<top;row++){
   const m=(row*cols+i)*3,t=(a[m+1]-a[j+1])/dy,t2=t*t,t3=t2*t;
   for(const [axis,component] of [[0,'x'],[2,'y']]){
    const x=(2*t3-3*t2+1)*a[j+axis]+(t3-2*t2+t)*dy*slopes[axis===0?0:1]+(-2*t3+3*t2)*a[k+axis]+(t3-t2)*dy*end[component];
    a[m+axis]+=T.MathUtils.clamp(x-a[m+axis],-.0018,.0018);
   }
  }
 }
 for(let r=start;r<rows;r++){const i=r*cols*3;a.set(a.subarray(i,i+3),i+period*3);}
 return normals;
}
// Derive normals from the final, actual surface rather than the derivative
// of an approximate polar reference. Weld the duplicate UV seam in normal
// space and smooth the tiny triangulation variations around each ring.
export function finalCervicalNormals(positions,indices,cols=193,rows=13){
 const raw=new Float64Array(positions.length),out=new Float32Array(positions.length),period=cols-1;
 for(let i=0;i<indices.length;i+=3){
  const a=3*indices[i],b=3*indices[i+1],c=3*indices[i+2],ux=positions[b]-positions[a],uy=positions[b+1]-positions[a+1],uz=positions[b+2]-positions[a+2],vx=positions[c]-positions[a],vy=positions[c+1]-positions[a+1],vz=positions[c+2]-positions[a+2];
  const n=[uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx];
  for(const j of [a,b,c])for(let k=0;k<3;k++)raw[j+k]+=n[k];
 }
 for(let r=0;r<rows;r++){
  const a=r*cols*3,b=(r*cols+period)*3;
  for(let k=0;k<3;k++)raw[a+k]=raw[b+k]=raw[a+k]+raw[b+k];
  let cx=0,cz=0;for(let i=0;i<period;i++){cx+=positions[(r*cols+i)*3]/period;cz+=positions[(r*cols+i)*3+2]/period;}
  for(let i=0;i<period;i++){
   const j=(r*cols+i)*3,x=positions[j]-cx,z=positions[j+2]-cz;let n=[0,0,0];
   for(let k=-2;k<=2;k++){const a=(r*cols+(i+k+period)%period)*3,w=3-Math.abs(k);for(let d=0;d<3;d++)n[d]+=raw[a+d]*w;}
   if(n[0]*x+n[2]*z<0)n=n.map(v=>-v);
   const l=Math.hypot(...n);if(l>1e-12)n=n.map(v=>v/l);else{const m=Math.hypot(x,z)||1;n=[x/m,0,z/m];}
   out.set(n,j);
  }
  out.set(out.subarray(a,a+3),b);
 }
 return out;
}
// The alternative is available only in the author's comparison view.
export function marianneProportions(inspection=false){
 return inspection?{headScale:1.085,drop:.015,width:.83,depth:.88,continuousThroat:true,throatInset:.010,skinSlopes:[0.492,0.422,0.378,0.337,0.311,0.294,0.289,0.3,0.362,0.444,0.539,0.636,0.718,0.781,0.82,0.836,0.826,0.791,0.728,0.641,0.539,0.433,0.341,0.274,0.203,0.165,0.14,0.112,0.07,0.079,0.06,0.041,0.026,0.112,0.308,0.673,1.05,1.293,1.38,1.374,1.36,1.338,1.306,1.27,1.233,1.202,1.18,1.167,1.165,1.171,1.186,1.211,1.242,1.279,1.316,1.323,1.264,1.196,1.11,0.992,0.888,0.837,0.724,0.588]}:{headScale:1.035,drop:.009,width:.92,depth:.94};
}
export function prepareAnatomicalNeck(wardrobe,id,options={}){
 const {neck,body,head,jaw}=wardrobe;for(const m of [neck,body,head,jaw])m.updateWorldMatrix(true,false);
 const g=neck.geometry,pos=g.attributes.position,norm=g.attributes.normal,base=pos.array.slice(),baseN=norm.array.slice(),cols=193,rows=13;
 if(pos.count!==cols*rows)throw Error('Maillage cervical original incompatible.');
 const toNeck=new T.Matrix4().multiplyMatrices(neck.matrixWorld.clone().invert(),body.matrixWorld),bp=body.geometry.attributes.position,b=new Float32Array(bp.count*3),v=new T.Vector3();
 for(let i=0;i<bp.count;i++)v.fromBufferAttribute(bp,i).applyMatrix4(toNeck).toArray(b,i*3);
 // Marianne: eye spacing 59 mm in body coordinates versus 59.3 mm V27.
 // The visible neck base was 106 mm wide, almost the width of the lower face.
 // Preserve facial proportions; correct the neck primarily, not the skull arbitrarily.
 const proportions=id==='f'?marianneProportions(options.comparison===true):null;
 if(proportions?.continuousThroat&&options.nape===true)proportions.napeFairing=true;
 const fit=makeDonorFit(id,base,b,wardrobe.full.array,cols,rows,proportions);
 const originalMat=neck.material,low=nearestRingSamples([body],neck,base,0,cols),high=nearestRingSamples([head,jaw],neck,base,rows-1,cols);
 const continuous=id==='f'&&options.comparison===true;
 const boundaryNormals=id==='f'&&!continuous?fairAnatomicalJoin(fit,base,high,cols,rows):null;
 const bodyRef=sampledSkin([body],neck,p=>p.y>fit.low.y-.075&&p.y<fit.low.y-.012&&Math.abs(p.x-fit.low.center[0])<.105&&p.z>fit.low.center[1])||reliableSkin(low);
 const sampler=textureSampler(neck),sourceColors=sampler?Array.from({length:pos.count},(_,i)=>sampler(i)):null;
 // The beard and hair dominate some samples immediately below the face.
 // Measure exposed cheeks and the existing neck skin separately instead.
 const upperRef=sourceColors?reliableSkin(sourceColors.slice((rows-1)*cols).map(color=>({color})),bodyRef):reliableSkin(high,bodyRef);
 const faceRef=sampledSkin([head,jaw],neck,p=>p.y>fit.high.y+.065&&p.y<fit.high.y+.118&&Math.abs(p.x-fit.high.center[0])>.025&&Math.abs(p.x-fit.high.center[0])<.075&&p.z>fit.high.center[1]+.022)||upperRef;
 let tint=null,edgeColors=null,colAttr=null,neckMat=null,skinCalibration=null,neckColors=null,faceTarget=null;
 if(bodyRef&&faceRef&&upperRef&&!Array.isArray(originalMat)){
  // Keep the character's original complexion, reducing photographic colour
  // casts instead of reproducing the face's warm baked lighting on the body.
  const target=bodyRef.clone().lerp(faceRef,id==='f' ? .12 : .35);faceTarget=target.clone();
  const gain=(from,min=.5,max=2.2)=>new T.Color(...['r','g','b'].map(k=>T.MathUtils.clamp(target[k]/Math.max(.025,from[k]),min,max)));
  tint=gain(bodyRef,.65,1.45);
  skinCalibration={lower:gain(upperRef),upper:gain(faceRef,.65,1.55),center:fit.high.center,y:fit.high.y};
  const bounded=(c,m)=>{const a=c?.clone()||m.clone();for(const k of ['r','g','b'])a[k]=T.MathUtils.clamp(a[k],m[k]*.88,m[k]*1.12);return a.lerp(m,.60);};
  const lc=low.map(s=>bounded(s.color?.clone().multiply(tint),target));
  const hc=high.map((s,i)=>bounded(sourceColors?.[(rows-1)*cols+i]?.clone().multiply(skinCalibration.lower),target));
  edgeColors=[lc,hc];
  // Marianne's old neck map contains an artificial dark horizontal band.
  // Rebuild its actual albedo from the skin at both ends. Retain only fine
  // local luminance residuals, not the baked shadow on that old map.
  const direct=id==='f',colors=new Float32Array(pos.count*3);
  const luminance=c=>c?.r*.2126+c?.g*.7152+c?.b*.0722;
  for(let r=0;r<rows;r++)for(let i=0;i<cols;i++){
   const j=r*cols+i,t=r/(rows-1),c=lc[i].clone().lerp(hc[i],T.MathUtils.smoothstep(t,0,1)),src=sourceColors?.[j];
   if(direct&&src){
    let sum=0,n=0;for(let dy=-2;dy<=2;dy++)for(let dx=-4;dx<=4;dx++){
     const rr=T.MathUtils.clamp(r+dy,0,rows-1),ii=(i+dx+cols-1)%(cols-1),s=sourceColors[rr*cols+ii];
     if(s){sum+=luminance(s);n++;}
    }
    const detail=T.MathUtils.clamp(luminance(src)/Math.max(.06,sum/Math.max(1,n)),.88,1.12);
    c.multiplyScalar(1+(detail-1)*.23*Math.sin(Math.PI*t));
   }else if(!direct&&src){for(const k of ['r','g','b'])c[k]=T.MathUtils.clamp(c[k]/Math.max(.015,src[k]),.25,3.5);}
   c.toArray(colors,j*3);
  }
  neckColors=colors.slice();colAttr=new T.BufferAttribute(colors,3);g.setAttribute('color',colAttr);
  neckMat=originalMat.clone();if(direct||!sourceColors){neckMat.map=null;neckMat.color.set(0xffffff);}neckMat.vertexColors=true;neckMat.roughness=body.material.roughness;neckMat.metalness=body.material.metalness;neckMat.needsUpdate=true;
 }
 const bridges=[prepareCervicalBridge(neck,[body],base,0,cols),prepareCervicalBridge(neck,[head,jaw],base,rows-1,cols)];
 const seam=prepareUpperSeam(wardrobe,base,{mapHead:fit.mapHead,transformHead:fit.transformHead,shift:fit.shift,upper:[1,1]}, {y:fit.high.y,x:fit.high.center[0],z:fit.high.center[1],rx:fit.high.rx,rz:fit.high.rz},cols,rows);
 const joins=[[body,0],[head,rows-1],[jaw,rows-1]].map(([m,row])=>prepareSkinJoin(m,neck,base,row,cols,textureSampler(m),edgeColors?.[row?1:0],row?{band:.045,axial:.027,commonSurface:continuous,skinCalibration,rebuiltTexture:id==='f'&&faceTarget?rebuiltFaceTexture(m.material.map,faceTarget):null}:{band:.048,axial:.032,tint}));
 const warpBody=prepareDonorWarp(body,neck,fit.mapBody,fit.lowerY,fit.low.y+.001),warpHead=prepareDonorWarp(head,neck,fit.mapHead,fit.high.y-.036,fit.high.y+.036),warpJaw=prepareDonorWarp(jaw,neck,fit.mapHead,fit.high.y-.036,fit.high.y+.036);
 const portrait=head.parent?.parent;if(!portrait||!/^Portrait/i.test(portrait.name)||!portrait.parent||portrait.parent===neck.parent)throw Error('Hiérarchie du portrait original incompatible.');
 const parent=portrait.parent,offset=new T.Group(),origin=neck.localToWorld(new T.Vector3()),end=neck.localToWorld(new T.Vector3().fromArray(fit.shift)),localShift=parent.worldToLocal(end).sub(parent.worldToLocal(origin));
 const localPivot=parent.worldToLocal(neck.localToWorld(new T.Vector3().fromArray(fit.pivot)));
 offset.name='Correction_cervicale_non_destructive';parent.add(offset);offset.add(portrait);
 const adjustedN=id==='f'?finalCervicalNormals(fit.adjusted,g.index.array,cols,rows):new Float32Array(baseN.length),no=new T.Vector3(),old=new T.Vector3();
 for(let r=0;r<rows;r++)for(let i=0;i<cols;i++){const j=(r*cols+i)*3,y=fit.low.y+(fit.high.y-fit.low.y)*r/(rows-1),t=fit.target(y),theta=Math.atan2(fit.adjusted[j+2]-t.center[1],fit.adjusted[j]-t.center[0]);if(continuous)donorNormal(fit,y,theta,no);else if(id==='f'){no.fromArray(adjustedN,j);if(boundaryNormals?.[i]&&r>rows-3&&no.dot(boundaryNormals[i])>.65)no.lerp(boundaryNormals[i],.28*T.MathUtils.smoothstep(r,rows-3,rows-1)).normalize();}else donorNormal(fit,y,theta,no);no.toArray(adjustedN,j);}
 function apply(strength=1){
  strength=T.MathUtils.clamp(strength,0,1);for(const j of joins)j.restore();
  const scale=T.MathUtils.lerp(1,fit.headScale,strength);offset.scale.setScalar(scale);
  offset.position.copy(localShift).multiplyScalar(strength).addScaledVector(localPivot,1-scale);
  warpBody(strength);warpHead(strength);warpJaw(strength);
  for(let i=0;i<base.length;i++)pos.array[i]=T.MathUtils.lerp(base[i],fit.adjusted[i],strength);
  for(let i=0;i<norm.count;i++){old.fromArray(baseN,i*3).lerp(no.fromArray(adjustedN,i*3),strength).normalize();norm.setXYZ(i,old.x,old.y,old.z);}
  if(colAttr&&sourceColors&&id!=='f'){for(let i=0;i<neckColors.length;i++)colAttr.array[i]=T.MathUtils.lerp(1,neckColors[i],strength);colAttr.needsUpdate=true;}
  if(strength===0)norm.array.set(baseN);pos.needsUpdate=true;norm.needsUpdate=true;neck.material=strength>0&&neckMat?neckMat:originalMat;
  g.computeBoundingBox();g.computeBoundingSphere();neck.updateWorldMatrix(true,false);offset.updateWorldMatrix(true,true);
  for(const j of joins)j.apply(strength);seam.reset(strength);if(strength>0)seam.update();for(const j of bridges)j.set(strength);
 }
 apply.follow=()=>{seam.update();for(const j of bridges)j.update();};
 apply.reference=fit;return apply;
}
