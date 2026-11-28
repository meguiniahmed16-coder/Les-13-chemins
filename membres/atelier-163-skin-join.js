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
 const masks=new Uint8Array(pos.count),rgb=new Uint8Array(pos.count*3),cal=options.skinCalibration,rebuilt=options.rebuiltTexture;
 const skinWeight=cal?new Uint8Array(pos.count):null,skinHeight=cal?new Uint8Array(pos.count):null;
 const ramp=(a,b,x)=>smooth01((x-a)/(b-a));
 let material=null;const amount={value:0};
 const validColor=c=>c&&c.r>c.b*1.02&&c.r>.075&&c.g>.035;
 for(let i=0;i<pos.count;i++){
  v.fromBufferAttribute(pos,i).applyMatrix4(meshToNeck);
  if(cal){const dy=v.y-cal.y,dx=Math.abs(v.x-cal.center[0]),dz=v.z-cal.center[1];
   const lower=ramp(-.012,-.002,dy)*(1-ramp(.04,.075,dy))*(1-ramp(.075,.125,dx))*(1-ramp(.080,.13,Math.abs(dz)));
   const face=ramp(.025,.065,dy)*(1-ramp(.18,.225,dy))*(1-ramp(.07,.12,dx))*ramp(-.01,.035,dz);
   const rebuiltWeight=ramp(-.015,-.004,dy)*(1-ramp(.205,.245,dy))*(1-ramp(.087,.115,dx))*ramp(-.055,-.012,dz);
   skinWeight[i]=Math.round(255*(rebuilt?Math.max(lower,rebuiltWeight):Math.max(lower,face)));skinHeight[i]=Math.round(255*ramp(.028,.09,dy));
  }
  if(Math.abs(v.y-y)>band)continue;
  let distance=Infinity,near=0;
  for(let j=0;j<period;j++){const d=v.distanceToSquared(points[j]);if(d<distance){near=j;distance=d;}}
  const dist=Math.sqrt(distance);
  if(dist>band)continue;
  const source=sampleColor?.(i);
  // Exclude hair, beard and dark texture details. Do not paint them as skin.
  if(source&&!validColor(source))continue;
  const weight=1-smooth01(dist/band);
  const normalWeight=options.commonSurface?1-smooth01(Math.max(0,dist-.002)/.018):1-smooth01(dist/axial);
  if(weight<1e-5)continue;
  const j=near;
  changes.push({i,j,w:normalWeight,dist,n:[norm.getX(i),norm.getY(i),norm.getZ(i)]});
  if(edgeColors?.[j]&&source){const c=edgeColors[j];masks[i]=Math.round(weight*255);rgb[i*3]=Math.round(T.MathUtils.clamp(c.r*weight,0,1)*255);rgb[i*3+1]=Math.round(T.MathUtils.clamp(c.g*weight,0,1)*255);rgb[i*3+2]=Math.round(T.MathUtils.clamp(c.b*weight,0,1)*255);}
 }
 if(!Array.isArray(originalMat)&&(masks.some(x=>x>0)||options.tint||cal)){
  material=originalMat.clone();
 }
 if(material&&(masks.some(x=>x>0)||cal)){
  mesh.geometry.setAttribute('neckJoinMask',new T.BufferAttribute(masks,1,true));
  mesh.geometry.setAttribute('neckJoinRGB',new T.BufferAttribute(rgb,3,true));
  if(cal){mesh.geometry.setAttribute('skinCalibWeight',new T.BufferAttribute(skinWeight,1,true));mesh.geometry.setAttribute('skinCalibHeight',new T.BufferAttribute(skinHeight,1,true));}
  material.onBeforeCompile=shader=>{
   shader.uniforms.neckJoinStrength=amount;
   shader.vertexShader='attribute float neckJoinMask; attribute vec3 neckJoinRGB; varying float vNeckJoinMask; varying vec3 vNeckJoinRGB;\n'+shader.vertexShader;
   shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvNeckJoinMask=neckJoinMask; vNeckJoinRGB=neckJoinRGB;');
   shader.fragmentShader='uniform float neckJoinStrength; varying float vNeckJoinMask; varying vec3 vNeckJoinRGB;\n'+shader.fragmentShader;
   if(cal){
    shader.uniforms.skinGainLower={value:new T.Vector3(cal.lower.r,cal.lower.g,cal.lower.b)};shader.uniforms.skinGainUpper={value:new T.Vector3(cal.upper.r,cal.upper.g,cal.upper.b)};
    shader.vertexShader='attribute float skinCalibWeight; attribute float skinCalibHeight; varying float vSkinWeight; varying float vSkinHeight;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvSkinWeight=skinCalibWeight; vSkinHeight=skinCalibHeight;');
    shader.fragmentShader='uniform vec3 skinGainLower; uniform vec3 skinGainUpper; varying float vSkinWeight; varying float vSkinHeight;\n'+shader.fragmentShader;
   }
   if(rebuilt){shader.uniforms.rebuiltFaceAlbedo={value:rebuilt};shader.fragmentShader='uniform sampler2D rebuiltFaceAlbedo;\n'+shader.fragmentShader;}
   const calibration=rebuilt?`
    #ifdef USE_MAP
     vec3 rebuiltSkin=texture2D(rebuiltFaceAlbedo,vMapUv).rgb;
     diffuseColor.rgb=mix(diffuseColor.rgb,rebuiltSkin,clamp(vSkinWeight*neckJoinStrength,0.0,1.0));
    #endif
   `:cal?`
    vec3 skinPixel=diffuseColor.rgb;
    float skinLum=dot(skinPixel,vec3(.2126,.7152,.0722));
    float skinLike=smoothstep(.14,.28,(skinPixel.r-skinPixel.g)/max(.001,skinPixel.r))*smoothstep(.12,.28,(skinPixel.g-skinPixel.b)/max(.001,skinPixel.g))*smoothstep(.12,.26,skinLum);
    diffuseColor.rgb*=mix(vec3(1.0),mix(skinGainLower,skinGainUpper,vSkinHeight),clamp(vSkinWeight*skinLike*neckJoinStrength,0.0,1.0));
   `:'';
   shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n'+calibration+'\ndiffuseColor.rgb=diffuseColor.rgb*(1.0-clamp(vNeckJoinMask*neckJoinStrength,0.0,1.0))+vNeckJoinRGB*neckJoinStrength;');
  };
  material.customProgramCacheKey=()=>rebuilt?'atelier163-face-albedo-v1':cal?'atelier163-skin-calibration-v2':'atelier163-neckjoin-v1';
  if(rebuilt)material.userData.rebuiltFaceTexture=rebuilt;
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
   if(normal.dot(target)<(options.commonSurface&&a.dist<.0025?-.20:.12))continue;
   normal.lerp(target,strength*a.w).normalize();
   norm.setXYZ(a.i,normal.x,normal.y,normal.z);
  }
  norm.needsUpdate=true;
 }
 return {restore,apply,count:changes.length};
}
