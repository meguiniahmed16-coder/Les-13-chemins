import {MathUtils} from 'three';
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
     diffuseColor.rgb=vec3(.235,.205,.108)*shade;`);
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
   if(back||front||side)clearance.push([i,Math.sign(x)*.010*side,.015*front-.011*back]);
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
   const rear=(1-MathUtils.smoothstep(z,-.073,-.019))*MathUtils.smoothstep(y,1.449,1.510);
   const width=MathUtils.smoothstep(Math.abs(x),.048,.125);
   positions.setXYZ(i,x*(1-.26*rear*width),
    y+.009*rear*(1-MathUtils.smoothstep(y,1.488,1.55)),
    z+.025*rear*(1-MathUtils.smoothstep(z,-.099,-.029)));
  }
  positions.needsUpdate=true;
 });
}

export function harmoniseAhmedDemenagement(body) {
 tidyRearHair(body);
 const materials=new Set();
 for(const name of ['portrait-1','portrait-12','nuque-13'])body.getObjectByName(name)?.traverse(mesh=>{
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
    #include <roughnessmap_fragment>`);
   if(name==='portrait-12'){
    shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
     if(portraitPoint.y<-.101 && portraitPoint.z<-.110 && abs(portraitPoint.x)<.043)discard;
     float curlPigment=max(smoothstep(.031,.066,portraitPoint.y),
      smoothstep(.050,.081,abs(portraitPoint.x))*(1.-smoothstep(-.029,.025,portraitPoint.z))*smoothstep(-.035,.019,portraitPoint.y));
     diffuseColor.rgb*=mix(vec3(1.),vec3(.46,.37,.31),curlPigment);
     float rearHair=(1.-smoothstep(-.097,-.040,portraitPoint.z))*smoothstep(-.098,-.026,portraitPoint.y);
     diffuseColor.rgb*=mix(vec3(1.),vec3(.31,.32,.35),rearHair);
     #include <roughnessmap_fragment>`).replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
      reflectedLight.directSpecular*=1.-.69*rearHair;
      reflectedLight.indirectSpecular*=1.-.74*rearHair;`);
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
