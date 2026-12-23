import {refinedMouthShape,dubbedMouthShape} from './intro-v7-mouth.js';
import {v7EyeOffset,v7EyeShader} from './intro-v7-eyes.js';
// Experimental finishing layer for the exact V7 GLBs. Their eyes and lips are
// part of one textured surface, not separately rigged objects. The measured
// face zones below come from the V7 mesh and its UV atlas, in GLB local metres.
const faceZones={
 m:{eyeX:.0186,eyeY:.8850,eyeRX:.0148,eyeRY:.0102,mouthX:.0002,mouthY:.8498,mouthRX:.0235,mouthRY:.0130},
 f:{eyeX:.0210,eyeY:.8994,eyeRX:.0150,eyeRY:.0100,mouthX:-.0009,mouthY:.8615,mouthRX:.0240,mouthRY:.0135}
};
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const smooth=v=>{v=clamp(v);return v*v*(3-2*v);};
const finite=v=>Number.isFinite(v)?v:0;
export function faceWeights(id,x,y,z){
 const a=faceZones[id];if(!a||z<.035||y<.82)return {eye:0,mouth:0,dx:0,dy:0,ey:0};
 const front=smooth((z-.035)/.012);
 const er=Math.hypot((Math.abs(x)-a.eyeX)/a.eyeRX,(y-a.eyeY)/a.eyeRY);
 const dx=x-a.mouthX,dy=y-a.mouthY;
 const mr=Math.hypot(dx/a.mouthRX,dy/a.mouthRY);
 return {eye:front*(1-smooth((er-.35)/.65)),mouth:front*(1-smooth((mr-.38)/.62)),dx,dy,ey:y-a.eyeY};
}
export function speechTargets(open,wide,blink,mouth,review=false){
 const seal=clamp(finite(mouth?.seal)),contact=clamp(finite(mouth?.contact));
 if(review){
  // The track has already blended these shapes against seal/contact. Only
  // finish the last fraction of a full closure here, without suppressing a
  // vowel twice around a consonant.
  const closing=1-smooth((seal-.68)/.32);
  return {jaw:clamp(finite(mouth?.jaw??open))*closing,round:clamp(finite(mouth?.round))*closing,
   spread:clamp(finite(mouth?.spread??wide))*closing,seal,contact:contact*(1-seal),blink:clamp(finite(blink))};
 }
 const jaw=clamp(finite(mouth?.jaw??open))*(1-seal)*(1-.45*contact);
 const round=clamp(finite(mouth?.round))*(1-seal);
 const spread=clamp(finite(mouth?.spread??wide))*(1-seal)*(1-.55*round);
 return {jaw,round,spread,seal,contact,blink:clamp(finite(blink))};
}
export function finishV7Surface(T,skin,id,maskURL,review=false,faceCut=false,dubbed=false){
 const geometry=skin.geometry,p=geometry.getAttribute('position');
 if(!p||!skin.material?.map)return null;
 // The V7 base surface has no morph targets. Do not overwrite any future
 // native facial rig: it should be preferred over these localized approximations.
 if(geometry.morphAttributes.position?.length)return null;
 const names=['cinemaRound','cinemaSpread','cinemaContact','cinemaBlink'];
 if(review)names.push('cinemaSeal');
 if(dubbed&&review&&faceCut)names.push('cinemaOpen');
 const shapes=names.map(()=>new Float32Array(p.count*3)),eyeWeights=new Float32Array(p.count);
 for(let i=0;i<p.count;i++){
  const w=faceWeights(id,p.getX(i),p.getY(i),p.getZ(i)),j=i*3;
  eyeWeights[i]=w.eye;
  // Small, feathered local changes, duplicated UV-border vertices receive
  // the same displacement. The original jaw weighting continues to work.
  if(w.mouth>0){
   shapes[0][j]=-.21*w.dx*w.mouth;shapes[0][j+2]=.0024*w.mouth;
   shapes[1][j]=.18*w.dx*w.mouth;shapes[1][j+1]=.0011*w.mouth*Math.min(1,Math.abs(w.dx)/.012);
   shapes[2][j+1]=.0018*w.mouth*smooth(-w.dy/.004);shapes[2][j+2]=-.0007*w.mouth;
   if(review){
    const lip=smooth(1-Math.abs(w.dy)/.008)*(.63+.37*smooth(1-Math.abs(w.dx)/.019));
    // Both lips meet in the centre; cap displacement to preserve the smile
    // corners, skin and teeth on the textured mesh.
    shapes[4][j+1]=-Math.sign(w.dy)*Math.min(.0033,Math.abs(w.dy)*.72)*w.mouth*lip;
    shapes[4][j+2]=-.00065*w.mouth*lip;
   }
  }
  if(review&&faceCut&&w.mouth>0){
   const lip=dubbed?dubbedMouthShape(id,w):refinedMouthShape(id,w);
   shapes[0].set(lip.round,j);
   shapes[1].set(lip.spread,j);
   shapes[2].set(lip.contact,j);
   shapes[4].set(lip.seal,j);
   if(dubbed&&shapes[5])shapes[5].set(lip.open,j);
  }
  if(w.eye>0)shapes[3][j+1]=-.76*w.ey*w.eye;
 }
 geometry.setAttribute('cinemaEye',new T.BufferAttribute(eyeWeights,1));
 geometry.morphAttributes.position=shapes.map((a,i)=>{const attr=new T.BufferAttribute(a,3);attr.name=names[i];return attr;});
 geometry.morphTargetsRelative=true;skin.updateMorphTargets();
 const material=skin.material;
 // The original atlas combines wool, cloth, skin and eye paint. Reduce the
 // overly strong metallic/normal-map contrast without removing seam detail.
 material.metalness=0;material.metalnessMap=null;
 material.roughness=.86;material.roughnessMap=null;
 if(material.normalMap)material.normalScale.multiplyScalar(.57);
 const eyeMove=faceCut?{value:new T.Vector2()}:null;
 const clothMask={value:null},clothReady={value:0},texel={value:new T.Vector2(1/2048,1/2048)};
 function refreshMap(){
  const image=material.map?.image;
  if(image?.width&&image?.height)texel.value.set(1/image.width,1/image.height);
 }
 refreshMap();
 new T.TextureLoader().load(maskURL,t=>{
  t.flipY=false;t.colorSpace=T.NoColorSpace;t.wrapS=t.wrapT=T.ClampToEdgeWrapping;
  t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.anisotropy=4;t.needsUpdate=true;
  clothMask.value=t;clothReady.value=1;
 },undefined,()=>{clothReady.value=0;});
 material.onBeforeCompile=shader=>{
  shader.uniforms.cinemaCloth=clothMask;shader.uniforms.cinemaClothReady=clothReady;shader.uniforms.cinemaTexel=texel;
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute float cinemaEye;\nvarying float vCinemaEye;')
   .replace('#include <begin_vertex>','#include <begin_vertex>\nvCinemaEye=cinemaEye;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
varying float vCinemaEye;
uniform sampler2D cinemaCloth;
uniform float cinemaClothReady;
uniform vec2 cinemaTexel;
float cinemaLuma(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}`)
   .replace('#include <map_fragment>',`#include <map_fragment>
#ifdef USE_MAP
 // Repair isolated dark texels only on clothing, comparing neighbours
 // from the same colour mask. No sharpening halo or skin-colour bleed.
 if(cinemaClothReady>.5){
  vec2 cm=texture2D(cinemaCloth,vMapUv).rg;
  float cloth=smoothstep(.55,.95,max(cm.r,cm.g));
  if(cloth>.001){
   vec3 base=texture2D(map,vMapUv).rgb;
   vec3 sum=vec3(0.0);float wsum=0.0;
   for(int i=0;i<4;i++){
    vec2 d=i==0?vec2(1.0,0.0):i==1?vec2(-1.0,0.0):i==2?vec2(0.0,1.0):vec2(0.0,-1.0);
    vec2 uv=vMapUv+d*cinemaTexel*${review?'1.85':'1.35'};
    vec2 mask=texture2D(cinemaCloth,uv).rg;
    float w=smoothstep(.62,.95,max(cm.r*mask.r,cm.g*mask.g));
    sum+=texture2D(map,uv).rgb*w;wsum+=w;
   }
   vec3 mean=sum/max(wsum,.001);
   float dark=smoothstep(.009,.065,cinemaLuma(mean)-cinemaLuma(base));
   diffuseColor.rgb+=max(mean-base,vec3(0.0))*(${review?'.51':'.36'}*dark*cloth*smoothstep(1.0,2.7,wsum));
  }
 }
 // The iris/sclera are painted on the face. Soften their harsh black/white
 // contrast and cool pure whites without painting over the skin.
 float eye=clamp(vCinemaEye,0.0,1.0);
 float l=cinemaLuma(diffuseColor.rgb);
 vec3 softened=diffuseColor.rgb*mix(vec3(1.0),vec3(${review?'.74,.73,.71':'.82,.79,.75'}),smoothstep(.42,.85,l));
 softened+=vec3(.012,.010,.008)*(1.0-smoothstep(.025,.12,l));
 diffuseColor.rgb=mix(diffuseColor.rgb,softened,eye*${review?'.92':'.83'});
#endif`)
   .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.49,vCinemaEye*.58);');
  if(faceCut)v7EyeShader(shader,eyeMove);
 };
 material.customProgramCacheKey=()=>faceCut?'cinema-v7-face-4':review?'cinema-v7-finish-3':'cinema-v7-finish-2';
 material.needsUpdate=true;
 return {refreshMap,gaze(yaw,pitch,blink){if(eyeMove)eyeMove.value.set(...v7EyeOffset(yaw,pitch,blink));},apply(values){
  const set=(name,value)=>{const index=skin.morphTargetDictionary?.[name];if(index!==undefined)skin.morphTargetInfluences[index]=clamp(value);};
  set(names[0],values.round);set(names[1],values.spread);
  set(names[2],review?values.contact:Math.max(values.contact,values.seal*.38));
  set(names[3],review?.13+.83*values.blink:.09+.87*values.blink);
  if(review)set(names[4],values.seal);
  if(dubbed&&names[5])set(names[5],values.aperture||0);
 }};
}
