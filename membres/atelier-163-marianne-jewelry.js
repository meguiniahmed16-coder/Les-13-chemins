import * as T from 'three';

// Coordinates are expressed in the original Marianne cervical rest space.
// Jewelry is fused into BOTH the stationary portrait and the mobile jaw.
// Never delete bones, morph targets or vertices from the original archive.
// This is an experimental index-only extraction, until the lobe is checked.
export function earringVertex(x,y,z,mobile){
 if(y<1.462||y>1.511||z<.034||z>.080||Math.abs(x-.009)<.035||Math.abs(x-.009)>.087)return false;
 const cx=x<0?-.050:.070,s=x<0?-1:1;
 const plane=Math.abs(x-(cx+s*.60*(z-.058)));
 const radius=Math.hypot((y-1.4875)/.0175,(z-.0525)/.0165);
 const lower=mobile&&y<1.479&&y>1.466&&z>.045&&z<.066&&Math.abs(x-(x<0?-.047:.066))<.009;
 return (plane<.0065&&radius>.65&&radius<1.45)||lower;
}
export function prepareEarringInspection({neck,head,jaw}){
 const inv=neck.matrixWorld.clone().invert(),v=new T.Vector3(),surfaces=[];
 for(const [mesh,mobile] of [[head,false],[jaw,true]]){
  const to=inv.clone().multiply(mesh.matrixWorld),p=mesh.geometry.attributes.position,original=mesh.geometry.index,ix=original.array,mask=new Uint8Array(p.count),next=[];
  for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(to);mask[i]=earringVertex(v.x,v.y,v.z,mobile)?1:0;}
  for(let i=0;i<ix.length;i+=3){const a=ix[i],b=ix[i+1],c=ix[i+2];if(!(mask[a]&&mask[b]&&mask[c]))next.push(a,b,c);}
  surfaces.push({mesh,original,filtered:new T.BufferAttribute(Uint32Array.from(next),1),removed:(ix.length-next.length)/3});
 }
 return {surfaces,apply(on){for(const s of surfaces)s.mesh.geometry.setIndex(on?s.filtered:s.original);}};
}
