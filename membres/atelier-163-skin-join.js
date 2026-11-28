import * as T from 'three';
import {smooth01} from './atelier-163-neck-profile.js';

// Find the adjacent part of each original skin surface. Keep the original
// texture, index, bones and morphs. Only the narrow strip at the join is
// affected, and only when the correction slider is nonzero.
export function prepareSkinJoin(mesh,neck,base,row,cols,sampleColor,edgeColors,options={}){
 const pos=mesh.geometry.attributes.position,norm=mesh.geometry.attributes.normal;
 const originalMat=mesh.material,meshToNeck=new T.Matrix4().multiplyMatrices(neck.matrixWorld.clone().invert(),mesh.matrixWorld),normalToMesh=new T.Matrix3().getNormalMatrix(meshToNeck.clone().invert());
 const v=new T.Vector3(),q=new T.Vector3(),target=new T.Vector3(),normal=new T.Vector3(),period=cols-1,upper=row>0;
 const band=options.band??(upper ? .026 : .034),axial=options.axial??(upper ? .016 : .020);
 const points=Array.from({length:period},(_,i)=>new T.Vector3().fromArray(base,(row*cols+i)*3));
 const y=points.reduce((s,p)=>s+p.y,0)/period,changes=[];
 const masks=new Uint8Array(pos.count),rgb=new Uint8Array(pos.count*3);
 let material=null;const amount={value:0};
 const validColor=c=>c&&c.r>c.b*1.02&&c.r>.075&&c.g>.035;
 for(let i=0;i<pos.count;i++){
  v.fromBufferAttribute(pos,i).applyMatrix4(meshToNeck);
  if(Math.abs(v.y-y)>band)continue;
  let distance=Infinity,near=0;
  for(let j=0;j<period;j++){const d=v.distanceToSquared(points[j]);if(d<distance){near=j;distance=d;}}
  const dist=Math.sqrt(distance);
  if(dist>band)continue;
  const source=sampleColor?.(i);
  // Exclude hair, beard and dark texture details. Do not paint them as skin.
  if(source&&!validColor(source))continue;
  const weight=1-smooth01(dist/band);
  const normalWeight=1-smooth01(dist/axial);
  if(weight<1e-5)continue;
  const j=near;
  changes.push({i,j,w:normalWeight,n:[norm.getX(i),norm.getY(i),norm.getZ(i)]});
  if(edgeColors?.[j]&&source){const c=edgeColors[j];masks[i]=Math.round(weight*255);rgb[i*3]=Math.round(T.MathUtils.clamp(c.r*weight,0,1)*255);rgb[i*3+1]=Math.round(T.MathUtils.clamp(c.g*weight,0,1)*255);rgb[i*3+2]=Math.round(T.MathUtils.clamp(c.b*weight,0,1)*255);}
 }
 if(!Array.isArray(originalMat)&&(masks.some(x=>x>0)||options.tint)){
  material=originalMat.clone();
 }
 if(material&&masks.some(x=>x>0)){
  mesh.geometry.setAttribute('neckJoinMask',new T.BufferAttribute(masks,1,true));
  mesh.geometry.setAttribute('neckJoinRGB',new T.BufferAttribute(rgb,3,true));
  material.onBeforeCompile=shader=>{
   shader.uniforms.neckJoinStrength=amount;
   shader.vertexShader='attribute float neckJoinMask; attribute vec3 neckJoinRGB; varying float vNeckJoinMask; varying vec3 vNeckJoinRGB;\n'+shader.vertexShader;
   shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvNeckJoinMask=neckJoinMask; vNeckJoinRGB=neckJoinRGB;');
   shader.fragmentShader='uniform float neckJoinStrength; varying float vNeckJoinMask; varying vec3 vNeckJoinRGB;\n'+shader.fragmentShader;
   shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb=diffuseColor.rgb*(1.0-clamp(vNeckJoinMask*neckJoinStrength,0.0,1.0))+vNeckJoinRGB*neckJoinStrength;');
  };
  material.customProgramCacheKey=()=> 'atelier163-neckjoin-v1';
 }
 function restore(){
  for(const a of changes)norm.setXYZ(a.i,...a.n);
  norm.needsUpdate=true;
 }
 function apply(strength){
  amount.value=strength;
  if(material){mesh.material=strength>0?material:originalMat;if(options.tint&&material.color)material.color.copy(originalMat.color).multiply(new T.Color(1,1,1).lerp(options.tint,strength));}
  if(strength<=0)return;
  const source=neck.geometry.attributes.normal;
  for(const a of changes){
   if(a.w<=0)continue;
   target.fromBufferAttribute(source,row*cols+a.j).applyMatrix3(normalToMesh).normalize();
   normal.fromBufferAttribute(norm,a.i).normalize();
   // Don't invert a real surface normal (e.g. a hair surface near the nape).
   if(normal.dot(target)<.12)continue;
   normal.lerp(target,strength*a.w).normalize();
   norm.setXYZ(a.i,normal.x,normal.y,normal.z);
  }
  norm.needsUpdate=true;
 }
 return {restore,apply,count:changes.length};
}
