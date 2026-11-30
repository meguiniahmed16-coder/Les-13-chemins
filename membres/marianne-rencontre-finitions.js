import {MathUtils, Vector3} from 'three';

const smooth = MathUtils.smoothstep;
const band = (value, start, end, fade) =>
 smooth(value,start-fade,start)*(1-smooth(value,end,end+fade));

function rebuildRightEar(root) {
 const geometry=root.getObjectByName('portrait-17').geometry;
 const {position,normal,color}=geometry.attributes;
 const original=position.clone(), normals=normal.clone(), colors=color.clone();
 const bins=new Map(), uvKey=(y,z)=>Math.floor(y/.006)+':'+Math.floor(z/.006);
 const indices=geometry.index.array;
 for(let i=0;i<indices.length;i+=3){
  const triangle=[indices[i],indices[i+1],indices[i+2]];
  if(triangle.some(index=>original.getX(index)<.055))continue;
  const ys=triangle.map(index=>original.getY(index)),zs=triangle.map(index=>original.getZ(index));
  if(Math.max(...ys)<1.469 || Math.min(...ys)>1.552 || Math.max(...zs)<-.003 || Math.min(...zs)>.073)continue;
  for(let j=Math.floor(Math.min(...ys)/.006);j<=Math.floor(Math.max(...ys)/.006);j++){
   for(let k=Math.floor(Math.min(...zs)/.006);k<=Math.floor(Math.max(...zs)/.006);k++){
    const key=j+':'+k;
    if(!bins.has(key))bins.set(key,[]);
    bins.get(key).push(triangle);
   }
  }
 }
 const value=new Vector3();
 for(let i=0;i<position.count;i++){
  const x=original.getX(i),y=original.getY(i),z=original.getZ(i);
  const weight=band(y,1.489,1.535,.012)*band(z,.012,.043,.017)*smooth(-x,.044,.066);
  if(!weight)continue;
  // Align the lobes and sample the visible surface of the left ear.
  const sy=y+.004,sz=z+.009;
  let best=0, match, barycentric;
  for(const triangle of bins.get(uvKey(sy,sz))||[]){
   const [a,b,c]=triangle;
   const ay=original.getY(a),az=original.getZ(a);
   const by=original.getY(b)-ay,bz=original.getZ(b)-az;
   const cy=original.getY(c)-ay,cz=original.getZ(c)-az;
   const determinant=by*cz-bz*cy;
   if(Math.abs(determinant)<1e-10)continue;
   const v=((sy-ay)*cz-(sz-az)*cy)/determinant;
   const w=(by*(sz-az)-bz*(sy-ay))/determinant,u=1-v-w;
   if(Math.min(u,v,w)<0)continue;
   const sx=u*original.getX(a)+v*original.getX(b)+w*original.getX(c);
   if(sx>best){best=sx;match=triangle;barycentric=[u,v,w];}
  }
  if(!match)continue;
  position.setX(i,MathUtils.lerp(x,.009-best,weight*.86));
  for(const [source,dest] of [[normals,normal],[colors,color]]){
   const components=[0,1,2].map(channel=>match.reduce((sum,index,j)=>sum+barycentric[j]*source.getComponent(index,channel),0));
   if(dest===normal)components[0]*=-1;
   value.fromBufferAttribute(source,i).lerp(new Vector3(...components),weight*.80);
   if(dest===normal)value.normalize();
   dest.setXYZ(i,value.x,value.y,value.z);
  }
 }
 // Hide the overlap at the cheek-side edge of both temple surfaces.
 for(let i=0;i<position.count;i++){
  const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
  const seamZ=.051+.08*(y-1.493)+(x>0?.004:0);
  const seam=band(y,1.479,1.527,.012)*band(z,seamZ+.003,seamZ+.018,.008)
   *smooth(Math.abs(x),.048,.065);
  if(seam)position.setX(i,x-Math.sign(x)*.0055*seam);
 }
 position.needsUpdate=normal.needsUpdate=color.needsUpdate=true;
}

function styleHair(root) {
 for(const number of [12,18,19])root.getObjectByName('portrait-'+number)?.traverse(mesh=>{
  if(!mesh.isMesh || !/^(?:Frange|Fibres|Chevelure|Cheveux|Mèches)/.test(mesh.material.name))return;
  const geometry=mesh.geometry.clone();
  mesh.geometry=geometry;
  const position=geometry.attributes.position;
  for(let i=0;i<position.count;i++){
   const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
   if(number===18){
    position.setXYZ(i,.004+(x-.004)*1.13,1.5675+(y-1.577)*1.08,z-.007);
   }else if(number===19){
    const strand=smooth(Math.abs(x-.004),.045,.078)*band(z,.045,.094,.027)*band(y,1.52,1.56,.025);
    position.setXYZ(i,x+Math.sign(x-.004)*.005*strand,y-.024*strand,z+.007*strand);
   }else{
    const part=band(y,1.546,1.612,.018)*smooth(z,.076,.120);
    position.setXYZ(i,x+Math.tanh((x-.004)/.013)*.006*part,y+.009*part,z-.003*part);
   }
  }
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
 });
}

export function finishMarianneRencontre(root) {
 rebuildRightEar(root);
 styleHair(root);
 for(const number of [5,6])root.getObjectByName('portrait-'+number)?.traverse(mesh=>{
  if(!mesh.isMesh || !/iris du portrait/.test(mesh.material.name))return;
  const material=mesh.material.clone();
  material.onBeforeCompile=shader=>{
   shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
    float irisValue=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
    float irisMask=smoothstep(.008,.040,irisValue)*(1.-smoothstep(.53,.82,irisValue));
    vec3 irisBlue=irisValue*vec3(.46,1.14,1.66);
    diffuseColor.rgb=mix(diffuseColor.rgb,irisBlue,irisMask*.97);`);
  };
  material.customProgramCacheKey=()=> 'marianne-rencontre-iris-bleu';
  mesh.material=material;
 });
}
