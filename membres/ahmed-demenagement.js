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
 for(const part of clothing.parts){
  const material=part.obj.material;
  const group=part.source.group;
  if(group==='vestes'){
   material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
     float weave=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
     float shade=.61+.65*smoothstep(.008,.28,weave);
     diffuseColor.rgb=vec3(.235,.205,.108)*shade;`);
   };
   material.customProgramCacheKey=()=> 'veste-vaneau-olive';
   material.needsUpdate=true;
  }
  if(group==='hauts')material.color.set(0x56564c);
  if(group==='pantalons')material.color.set(0x66665b);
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
   positions.setXYZ(i,x*(1-.11*rear*width),
    y+.009*rear*(1-MathUtils.smoothstep(y,1.488,1.55)),
    z+.018*rear*(1-MathUtils.smoothstep(z,-.136,-.072)));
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
   if(name==='portrait-12' && material.userData.mixed){
    shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
     float rearHair=(1.-smoothstep(-.097,-.040,portraitPoint.z))*smoothstep(-.100,-.027,portraitPoint.y);
     diffuseColor.rgb*=mix(vec3(1.),vec3(.57,.59,.62),rearHair);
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
     if(portraitPoint.y<-.145 && portraitPoint.z<-.056)discard;
     #include <roughnessmap_fragment>`);
   };
  }
  material.customProgramCacheKey=()=>key+'-ahmed-raccord-teint-'+name;
  material.needsUpdate=true;
 });
}
