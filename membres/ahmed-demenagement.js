import {BufferAttribute,MathUtils} from 'three';
import {prepareAccueilOutfit} from './intro-wardrobe.js';
import {loadStudio} from './studio-model.js?v=incarnations33';
import {referenceStudio} from './studio-look.js?v=incarnations33';

const outfit = {
 veste:'mh629',
 haut:'mh2909',
 bas:'mh1655',
 souliers:'mh1743'
};

// The workwear uses independent MakeHuman garment meshes and only exposes
// the areas of skin needed at the hands. The neck remains part of the portrait.
export async function dressAhmedDemenagement(actor) {
 const look=referenceStudio('homme');
 look.outfit={...outfit};
 const figure=await loadStudio(look,'homme');
 const clothing=await prepareAccueilOutfit(actor,figure,{handsOnly:true});
 let jacket;
 for(const part of clothing.parts){
  const material=part.obj.material;
  const group=part.source.group;
  if(group==='vestes'){
   jacket=part;
   // The jacket has an opaque fabric shell, including the back of the collar.
   material.alphaTest=0;
   material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
     float weave=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
     float shade=.61+.65*smoothstep(.008,.28,weave);
     diffuseColor.rgb=vec3(.185,.152,.083)*shade;`)
     .replace('#include <opaque_fragment>',`
      if(!gl_FrontFacing)outgoingLight=max(outgoingLight,vec3(.085,.069,.037));
      #include <opaque_fragment>`);
   };
   material.customProgramCacheKey=()=> 'veste-vaneau-olive';
   material.needsUpdate=true;
  }
  if(group==='hauts'){
   material.color.set(0x56564c);
   // Only the top of the polo is exposed through the jacket opening.
   const indices=part.obj.geometry.index;
   const visible=[];
   for(let i=0;i<indices.count;i+=3){
    const a=indices.getX(i),b=indices.getX(i+1),c=indices.getX(i+2);
    if(Math.max(part.base[a*3+1],part.base[b*3+1],part.base[c*3+1])>1.30)visible.push(a,b,c);
   }
   part.obj.geometry.setIndex(visible);
   part.obj.geometry.setAttribute('poloRestPosition',new BufferAttribute(part.base,3));
   material.onBeforeCompile=shader=>{
    shader.vertexShader='attribute vec3 poloRestPosition; varying vec3 poloPoint;\n'+
     shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\npoloPoint=poloRestPosition;');
    shader.fragmentShader='varying vec3 poloPoint;\n'+
     shader.fragmentShader.replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
      float collarWidth=mix(.029,.073,smoothstep(1.33,1.42,poloPoint.y));
      if(abs(poloPoint.x)>collarWidth && poloPoint.y<1.447)discard;
      `);
   };
   material.customProgramCacheKey=()=> 'polo-demenagement-ajuste';
  }
  if(group==='pantalons')material.color.set(0x66665b);
 }
 if(jacket){
  const {position}=jacket.obj.geometry.attributes;
  const clearance=[];
  const smooth=MathUtils.smoothstep;
  for(let i=0;i<position.count;i++){
   const [x,y,z]=jacket.base.subarray(3*i,3*i+3);
   const trunk=smooth(y,1.02,1.22)*(1-smooth(Math.abs(x),.15,.22));
   const back=(1-smooth(z,-.073,-.035))*(1-smooth(Math.abs(x),.038,.083))*smooth(y,1.371,1.418);
   const front=trunk*smooth(z,.051,.103)*(1-smooth(Math.abs(x),.095,.16));
   const side=trunk*smooth(Math.abs(x),.106,.153);
   const upperSleeve=smooth(Math.abs(x),.168,.23)*smooth(y,1.11,1.24)*(1-smooth(y,1.34,1.42));
   if(back||front||side||upperSleeve)clearance.push([i,Math.sign(x)*(.010*side-.018*upperSleeve),.015*front-.011*back]);
  }
  const pose=clothing.pose;
  clothing.pose=matrices=>{
   pose(matrices);
   for(const [i,x,z] of clearance)position.setXYZ(i,position.getX(i)+x,position.getY(i),position.getZ(i)+z);
   position.needsUpdate=true;
  };
 }
 clothing.activate();
}

function tidyRearHair(body) {
 const seen=new Set();
 body.getObjectByName('portrait-12')?.traverse(mesh=>{
  if(!mesh.isMesh)return;
  const positions=mesh.geometry.attributes.position;
  if(seen.has(positions))return;
  seen.add(positions);
  for(let i=0;i<positions.count;i++){
   const x=positions.getX(i),y=positions.getY(i),z=positions.getZ(i);
   const rear=(1-MathUtils.smoothstep(z,-.072,-.025))*MathUtils.smoothstep(y,1.447,1.518);
   const width=MathUtils.smoothstep(Math.abs(x),.050,.116);
   const crown=MathUtils.smoothstep(y,1.619,1.667);
   const ends=1-MathUtils.smoothstep(z,-.145,-.079);
   positions.setXYZ(i,x*(1-.23*rear*width),
    y+.018*rear*(1-MathUtils.smoothstep(y,1.486,1.545))-.028*crown*rear,
    z+.041*rear*ends);
  }
  positions.needsUpdate=true;
  if(!mesh.material.userData.mixed)return;
  const material=mesh.material.clone();
  const prior=mesh.material.onBeforeCompile;
  const cacheKey=mesh.material.customProgramCacheKey();
  material.onBeforeCompile=shader=>{
   prior(shader);
   shader.vertexShader='varying vec3 scanPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\nscanPoint=position;');
   shader.fragmentShader='varying vec3 scanPoint;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
    float crown=smoothstep(1.589,1.611,scanPoint.y);
    float side=smoothstep(.060,.085,abs(scanPoint.x))
     *smoothstep(1.477,1.548,scanPoint.y)*(1.-smoothstep(.008,.050,scanPoint.z));
    float back=smoothstep(1.459,1.521,scanPoint.y)*(1.-smoothstep(-.060,-.022,scanPoint.z));
    float curls=max(crown,max(side,back));
    outgoingLight*=mix(vec3(1.),vec3(.43,.34,.26),curls);
    #include <opaque_fragment>`);
  };
  material.customProgramCacheKey=()=>cacheKey+'-boucles-chatain';
  mesh.material=material;
 });
}

function joinNeckToHead(body) {
 const neck=body.getObjectByName('nuque-13');
 neck?.traverse(mesh=>{
  const {position,skinWeight,skinIndex}=mesh.geometry?.attributes??{};
  if(!position || !skinWeight || !skinIndex)return;
  for(let i=0;i<position.count;i++){
   const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
   const upper=MathUtils.smoothstep(y,1.398,1.421);
   if(!upper)continue;
   // The top edge meets a rigid head mesh. Carry its skin weights smoothly
   // into the head joint so the join stays closed while the head turns.
   let head=0;
   for(let j=0;j<4;j++){
    const joint=skinIndex.getComponent(i,j);
    if(joint===1 || joint>=15)head+=skinWeight.getComponent(i,j);
   }
   const fitted=MathUtils.lerp(head,1,upper);
   skinIndex.setXYZW(i,1,14,0,0);
   skinWeight.setXYZW(i,fitted,1-fitted,0,0);
   const anterior=MathUtils.smoothstep(z,-.057,.025);
   const sides=MathUtils.smoothstep(Math.abs(x),.019,.044)*anterior;
   position.setXYZ(i,x+Math.sign(x)*.004*upper*sides,y+upper*(.003+.006*anterior),z);
  }
  position.needsUpdate=skinIndex.needsUpdate=skinWeight.needsUpdate=true;
 });
}

export function harmoniseAhmedDemenagement(body) {
 tidyRearHair(body);
 joinNeckToHead(body);
 const materials=new Set();
 for(const name of ['portrait-1','portrait-2','portrait-12','nuque-13'])body.getObjectByName(name)?.traverse(mesh=>{
  if(!mesh.isMesh || mesh.material.userData.portraitSurface!=='skin')return;
  const material=mesh.material;
  if(materials.has(material))return;
  materials.add(material);
  const original=material.onBeforeCompile,key=material.customProgramCacheKey();
  material.onBeforeCompile=shader=>{
   original(shader);
   shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
    float shadeLuma=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
    float toneSkin=smoothstep(.14,.34,shadeLuma);
    float aroundEar=smoothstep(.037,.058,abs(portraitPoint.x))
     *(1.-smoothstep(-.025,.021,portraitPoint.z))
     *(1.-smoothstep(-.027,.004,portraitPoint.y))
     *smoothstep(-.139,-.104,portraitPoint.y);
    vec3 neutralSkin=shadeLuma*vec3(1.39,.916,.652);
    diffuseColor.rgb=mix(diffuseColor.rgb,neutralSkin,.64*aroundEar*toneSkin);
    float faceX=abs(portraitPoint.x-.00633);
    float faceY=portraitPoint.y+1.54794;
    float faceZ=portraitPoint.z+.05310;
    float upperLip=1.487-.009*smoothstep(.013,.032,faceX);
    float moustache=smoothstep(upperLip-.002,upperLip+.002,faceY)
     *(1.-smoothstep(1.510,1.523,faceY))
     *(1.-smoothstep(.038,.054,faceX))*smoothstep(.045,.071,faceZ);
    float lowerCheek=smoothstep(1.410,1.422,faceY)
     *(1.-smoothstep(1.474,1.484,faceY+.27*max(0.,.030-faceX)))
     *smoothstep(-.023,.040,faceZ);
    float lipPigment=smoothstep(.16,.24,diffuseColor.r-diffuseColor.g)
     *(1.-smoothstep(.013,.031,faceX))*(1.-smoothstep(1.492,1.497,faceY));
    float stubble=max(moustache*(1.-lipPigment),lowerCheek);
    float warmth=smoothstep(.020,.076,faceZ);
    vec3 clearSkin=mix(vec3(.39,.227,.147),vec3(.49,.298,.191),warmth);
    ${name==='portrait-2'?`
    #ifdef USE_MAP
     vec2 skinUV=vec2(mix(.413,.657,smoothstep(-.032,.043,portraitPoint.x)),
      .542+.014*smoothstep(1.439,1.506,faceY));
     vec3 adjacentSkin=(texture2D(map,skinUV-vec2(.007,0.)).rgb
      +texture2D(map,skinUV).rgb+texture2D(map,skinUV+vec2(.007,0.)).rgb)/3.;
     clearSkin=mix(clearSkin,clamp(adjacentSkin,vec3(.30,.14,.08),vec3(.63,.40,.30)),.53);
    #endif`:''}
    clearSkin*=.94+.12*smoothstep(.18,.67,shadeLuma);
    diffuseColor.rgb=mix(diffuseColor.rgb,clearSkin,.99*stubble);
    #include <roughnessmap_fragment>`).replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    normal=normalize(mix(normal,nonPerturbedNormal,.72*stubble));`);
   if(name==='portrait-12'){
    shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
     if(portraitPoint.y<-.101 && portraitPoint.z<-.110 && abs(portraitPoint.x)<.043)discard;
     float curlPigment=max(smoothstep(.033,.060,portraitPoint.y),

      smoothstep(.050,.081,abs(portraitPoint.x))*(1.-smoothstep(-.029,.025,portraitPoint.z))*smoothstep(-.035,.019,portraitPoint.y));
     float rearHair=(1.-smoothstep(-.097,-.040,portraitPoint.z))*smoothstep(-.098,-.026,portraitPoint.y);
     #include <roughnessmap_fragment>`).replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
      reflectedLight.directSpecular*=1.-.82*max(rearHair,curlPigment);
      reflectedLight.indirectSpecular*=1.-.87*max(rearHair,curlPigment);`);
   }
  };
  if(name==='nuque-13'){
   const tinted=material.onBeforeCompile;
   material.onBeforeCompile=shader=>{
    tinted(shader);
    shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
     if(portraitPoint.y<-.079 && portraitPoint.z<-.040)discard;
     #include <roughnessmap_fragment>`);
   };
  }
  material.customProgramCacheKey=()=>key+'-ahmed-raccord-teint-'+name;
  material.needsUpdate=true;
 });
}
