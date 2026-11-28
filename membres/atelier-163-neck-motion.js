import * as T from 'three';
import {warpPoint,smooth01} from './atelier-163-neck-profile.js';

// Follow the moving lower edge of the portrait, not merely the head bone.
// The source facial mesh has jaw weights at that edge, while the upper
// cervical ring is attached solely to the head. Do not edit either rig.
export function prepareUpperSeam({neck,head,jaw},base,profile,ring,cols=193,rows=13){
 const period=cols-1,top=(rows-1)*cols,p=new T.Vector3(),restToNeck=new T.Matrix4(),neckInv=neck.matrixWorld.clone().invert();
 const anchors=Array.from({length:period},()=>null);
 for(const mesh of [head,jaw]){
  const a=mesh.geometry.attributes.position;restToNeck.multiplyMatrices(neckInv,mesh.matrixWorld);
  for(let i=0;i<a.count;i++){
   p.fromBufferAttribute(a,i).applyMatrix4(restToNeck);
   if(Math.abs(p.y-ring.y)>.003)continue;
   for(let c=0;c<period;c++){
    const j=(top+c)*3,d=(p.x-base[j])**2+(p.y-base[j+1])**2+(p.z-base[j+2])**2;
    if(d>.003**2||d>=(anchors[c]?.d??Infinity))continue;
    anchors[c]={mesh,i,d,rest:p.clone(),fixed:new T.Vector3().fromArray(profile.transformHead?profile.transformHead(...profile.mapHead(p.x,p.y,p.z)):(profile.mapHead?profile.mapHead(p.x,p.y,p.z):warpPoint(p.x,p.y,p.z,ring,profile.upper,true)).map((v,k)=>v+profile.shift[k]))};
   }
  }
 }
 const ready=anchors.filter(Boolean).length>=period*.9;
 const pos=neck.geometry.attributes.position,norm=neck.geometry.attributes.normal,skinIndex=neck.geometry.attributes.skinIndex,skinWeight=neck.geometry.attributes.skinWeight;
 const sameSkin=skinIndex&&skinWeight&&Array.from({length:period},(_,i)=>top+i).every(i=>[0,1,2,3].every(k=>skinIndex.getComponent(i,k)===skinIndex.getComponent(top,k)&&Math.abs(skinWeight.getComponent(i,k)-skinWeight.getComponent(top,k))<1e-6));
 if(!ready||!sameSkin||!neck.isSkinnedMesh)return {reset(){},update(){}};
 const origin=new T.Vector3(),ex=new T.Vector3(),ey=new T.Vector3(),ez=new T.Vector3(),invSkin=new T.Matrix4(),sample=new T.Vector3(),expected=new T.Vector3(),q=new T.Vector3(),staticPosition=new Float32Array(pos.array.length),staticNormal=new Float32Array(norm.array.length);
 const deltas=Array.from({length:period},()=>new T.Vector3()),filtered=Array.from({length:period},()=>new T.Vector3()),last=new Float32Array(period*3);
 let strength=0,dirty=false;
 function reset(s){strength=s;staticPosition.set(pos.array);staticNormal.set(norm.array);last.fill(0);dirty=false;}
 function update(){
  if(strength<=0)return;
  // Matrices must describe this frame, including the facial animation.
  // The viewer calls updateMatrixWorld on the model before this method.
  neckInv.copy(neck.matrixWorld).invert();
  neck.applyBoneTransform(top,origin.set(0,0,0));
  neck.applyBoneTransform(top,ex.set(1,0,0));ex.sub(origin);
  neck.applyBoneTransform(top,ey.set(0,1,0));ey.sub(origin);
  neck.applyBoneTransform(top,ez.set(0,0,1));ez.sub(origin);
  invSkin.makeBasis(ex,ey,ez).setPosition(origin);
  if(Math.abs(invSkin.determinant())<1e-9)return;
  invSkin.invert();
  for(let c=0;c<period;c++){
   const a=anchors[c],d=deltas[c];d.set(0,0,0);if(!a)continue;
   a.mesh.getVertexPosition(a.i,sample).applyMatrix4(a.mesh.matrixWorld).applyMatrix4(neckInv).applyMatrix4(invSkin);
   expected.copy(a.rest).lerp(a.fixed,strength);d.copy(sample).sub(expected);
   if(!Number.isFinite(d.lengthSq()))d.set(0,0,0);
   // Guard against a malformed animation while allowing normal jaw motion.
   if(d.length()>.035)d.setLength(.035);
  }
  let maxChange=0,maxDelta=0;
  for(let c=0;c<period;c++){const d=filtered[c];d.set(0,0,0);let sum=0;for(let k=-3;k<=3;k++){const j=(c+k+period)%period;if(!anchors[j])continue;const w=4-Math.abs(k);d.addScaledVector(deltas[j],w);sum+=w;}if(sum)d.divideScalar(sum);
   const i=c*3;maxChange=Math.max(maxChange,Math.abs(d.x-last[i]),Math.abs(d.y-last[i+1]),Math.abs(d.z-last[i+2]));maxDelta=Math.max(maxDelta,d.length());
  }
  if(maxChange<.000035)return;
  for(let c=0;c<period;c++)filtered[c].toArray(last,c*3);
  for(let row=0;row<rows;row++){
   const w=smooth01((row-3)/(rows-4))*strength;
   for(let c=0;c<cols;c++){const j=(row*cols+c)*3,d=filtered[c%period];pos.array[j]=staticPosition[j]+w*d.x;pos.array[j+1]=staticPosition[j+1]+w*d.y;pos.array[j+2]=staticPosition[j+2]+w*d.z;}
  }
  pos.needsUpdate=true;
  if(maxDelta>.000035){neck.geometry.computeVertexNormals();for(let i=0;i<norm.count;i++){q.fromBufferAttribute(norm,i).normalize();expected.fromArray(staticNormal,i*3).normalize();if(q.lengthSq()<.1)q.copy(expected);if(q.dot(expected)<0)q.negate();q.lerp(expected,.5).normalize();norm.setXYZ(i,q.x,q.y,q.z);}dirty=true;}
  else if(dirty){norm.array.set(staticNormal);dirty=false;}
  norm.needsUpdate=true;
 }
 return {reset,update};
}
