import {BufferAttribute,BufferGeometry,DataTexture,DoubleSide,LinearFilter,LinearMipmapLinearFilter,
 MathUtils,Mesh,MeshStandardMaterial,SkinnedMesh,SRGBColorSpace,Vector3} from 'three';
import {loadMakehumanGroom} from './makehuman-groom.js';
import {makehumanHair} from './makehuman-catalog.js';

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

async function replaceHair(root) {
 const record=makehumanHair(22);
 const hair=await loadMakehumanGroom(record,{face:{hairTone:0}},'femme');
 const geometry=new BufferGeometry();
 const positions=Float32Array.from(hair.position,value=>value*.0001);
 // One uniform scale and translation align the authored groom to the portrait.
 for(let i=0;i<positions.length;i+=3){
  positions[i]=positions[i]*.98+.004;
  positions[i+1]=(positions[i+1]-1.56)*.98+1.554;
  positions[i+2]=positions[i+2]*.98+.026;
 }
 geometry.setAttribute('position',new BufferAttribute(positions,3));
 geometry.setAttribute('normal',new BufferAttribute(hair.normal,3,true));
 geometry.setAttribute('uv',new BufferAttribute(hair.uv,2,true));
 geometry.setIndex(new BufferAttribute(hair.faces,1));
 const texture=new DataTexture(new Uint8Array(hair.image.data),hair.image.width,hair.image.height);
 texture.colorSpace=SRGBColorSpace;
 texture.generateMipmaps=true;
 texture.minFilter=LinearMipmapLinearFilter;
 texture.magFilter=LinearFilter;
 texture.needsUpdate=true;
 const material=new MeshStandardMaterial({map:texture,roughness:.93,alphaTest:hair.alphaCutoff,side:DoubleSide});
 const mesh=new Mesh(geometry,material);
 mesh.name='Chignon tressé MakeHuman · Elvaerwyn';
 mesh.frustumCulled=false;
 const bun=root.getObjectByName('portrait-18');
 bun.parent.add(mesh);
 for(const number of [12,18,19])root.getObjectByName('portrait-'+number).traverse(part=>{
  if(!part.isMesh)return;
  if(/^(?:Frange|Fibres|Chevelure|Cheveux|Mèches)/.test(part.material.name)){
   part.visible=false;
   return;
  }
  if(number!==12 || !part.material.userData.mixed)return;
  const skin=part.material;
  const original=skin.onBeforeCompile;
  const cacheKey=skin.customProgramCacheKey();
  skin.onBeforeCompile=shader=>{
   original(shader);
   shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
    float scanLuma=dot(diffuseColor.rgb,vec3(.21,.72,.07));
    if(portraitPoint.y>.076 || ((portraitPoint.y>.036 || (portraitPoint.y>-.034 && abs(portraitPoint.x)>.048)) && scanLuma<.22))discard;`);
  };
  skin.customProgramCacheKey=()=>cacheKey+'-sans-cheveux-cuits';
  skin.needsUpdate=true;
 });
}

function refineChinAndNeck(root) {
 const seen=new Set();
 for(const name of ['portrait-1','portrait-17','nuque-13','corps-0'])root.getObjectByName(name).traverse(mesh=>{
  const geometry=mesh.geometry;
  if(!geometry || seen.has(geometry))return;
  seen.add(geometry);
  const position=geometry.attributes.position;
  for(let i=0;i<position.count;i++){
   const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
   const chinHeight=(y-1.438)/.011;
   const chinWidth=(x-.008)/.027;
   const chin=Math.exp(-.5*(chinHeight**2+chinWidth**2))
    *band(y,1.422,1.449,.007)*smooth(z,.060,.100);
   const neck=band(y,1.387,1.425,.014)*band(z,-.037,.016,.020)*smooth(Math.abs(x-.008),.032,.053);
   if(chin||neck)position.setXYZ(i,x-Math.sign(x-.008)*.0026*neck,y-.0035*chin,z+.014*chin);
  }
  position.needsUpdate=true;
 });
}

const dressProfile=[
  [.72,.205,.153,-.003],[.80,.197,.153,-.001],[.90,.181,.160,.018],
  [1.00,.173,.225,.059],[1.08,.159,.238,.066],[1.15,.140,.194,.043],
  [1.22,.147,.153,.024],[1.30,.137,.145,.019]
 ];
function dressSection(y) {
 const profile=dressProfile;
  const upper=profile.findIndex(row=>row[0]>=y), low=profile[Math.max(0,upper-1)],high=profile[upper];
  const blend=high===low?0:(y-low[0])/(high[0]-low[0]);
  const before=profile[Math.max(0,upper-2)],after=profile[Math.min(profile.length-1,upper+1)];
  const interval=high[0]-low[0];
  return high.slice(1).map((value,index)=>{
   const k=index+1,t=blend,t2=t*t,t3=t2*t;
   if(!interval)return value;
   const tangentLow=(high[k]-before[k])/(high[0]-before[0])*interval;
   const tangentHigh=(after[k]-low[k])/(after[0]-low[0])*interval;
   return (2*t3-3*t2+1)*low[k]+(t3-2*t2+t)*tangentLow
    +(-2*t3+3*t2)*value+(t3-t2)*tangentHigh;
  });
}

function breastVolume(y,side,front){
 return .036*band(y,1.241,1.288,.058)*smooth(front,.26,.87)
  *(.64+.36*Math.exp(-.5*((Math.abs(side)-.43)/.22)**2));
}

function addDress(robe) {
 const points=[],indices=[],joints=[],weights=[];
 const segments=56,rings=55;
 for(let i=0;i<=rings;i++){
  const y=MathUtils.lerp(dressProfile[0][0],dressProfile.at(-1)[0],i/rings);
  const [width,depth,center]=dressSection(y);
  const chest=smooth(y,1.01,1.24);
  for(let j=0;j<segments;j++){
   const theta=j/segments*2*Math.PI;
   const front=Math.cos(theta),side=Math.sin(theta);
   const neckline=.049*smooth(front,.18,.97)*smooth(y,1.22,1.30);
   points.push(width*side,y-neckline,center+depth*front+breastVolume(y,side,front));
   const leg=.33*(1-smooth(y,.72,.94));
   joints.push(0,14,side<0?8:11,0);
   weights.push((1-chest)*(1-leg),chest*(1-leg),leg,0);
   if(i<rings){
    const a=i*segments+j,b=i*segments+(j+1)%segments;
    indices.push(a,b,a+segments,b,b+segments,a+segments);
   }
  }
 }
 const geometry=new BufferGeometry();
 geometry.setAttribute('position',new BufferAttribute(new Float32Array(points),3));
 geometry.setAttribute('skinIndex',new BufferAttribute(new Uint16Array(joints),4));
 geometry.setAttribute('skinWeight',new BufferAttribute(new Float32Array(weights),4));
 geometry.setIndex(indices);
 geometry.computeVertexNormals();
 const dress=new SkinnedMesh(geometry,new MeshStandardMaterial({color:0x742b39,roughness:.89,side:DoubleSide}));
 dress.bind(robe.skeleton,robe.bindMatrix);
 dress.name='Robe bordeaux de maternité';
 dress.frustumCulled=false;
 robe.parent.add(dress);
}

function fitMaternityCostume(root) {
 const robe=root.getObjectByName('kimono-14'),geometry=robe.geometry;
 const position=geometry.attributes.position;
 const indices=geometry.index.array, kept=[];
 for(let i=0;i<indices.length;i+=3){
  const ids=[indices[i],indices[i+1],indices[i+2]];
  const y=ids.reduce((sum,k)=>sum+position.getY(k),0)/3;
  const x=ids.reduce((sum,k)=>sum+position.getX(k),0)/3;
  const z=ids.reduce((sum,k)=>sum+position.getZ(k),0)/3;
  const opening=.128+.024*(1-smooth(y,1.02,1.35));
  if(y>.76 && !(z>.040 && Math.abs(x)<opening))kept.push(...ids);
 }
 geometry.setIndex(kept);
 for(let i=0;i<position.count;i++){
  const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
  if(y<.75||y>1.34)continue;
  const [width,depth,center]=dressSection(MathUtils.clamp(y,.72,1.30));
  const lateral=x/width,front=(z-center)/depth;
  const angle=Math.atan2(lateral,front);
  const side=Math.sin(angle),forward=Math.cos(angle);
  const outerX=(width+.016)*side;
  const outerZ=center+(depth+.016)*forward+breastVolume(y,side,forward);
  const fade=1-smooth(y,1.282,1.34);
  if(Math.abs(x)<Math.abs(outerX))position.setX(i,MathUtils.lerp(x,outerX,fade));
  if((outerZ-z)*forward>0)position.setZ(i,MathUtils.lerp(z,outerZ,fade));
 }
 position.needsUpdate=true;
 geometry.computeVertexNormals();
 const knit=robe.material.clone();
 knit.color.set(0xaf926b);
 knit.roughness=.96;
 knit.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 clothPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\nclothPoint=position;');
  shader.fragmentShader='varying vec3 clothPoint;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   diffuseColor.rgb*=1.+.08*sin(415.*clothPoint.y)*sin(370.*clothPoint.x);`);
 };
 knit.customProgramCacheKey=()=> 'marianne-cardigan-maille';
 robe.material=knit;
 const body=root.getObjectByName('corps-0');
 if(Array.isArray(body.material))body.material[1].color.set(0x403338);
 addDress(robe);
}

export async function finishMarianneRencontre(root) {
 rebuildRightEar(root);
 refineChinAndNeck(root);
 fitMaternityCostume(root);
 await replaceHair(root);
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
