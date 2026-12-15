// V7 uses a shared texture atlas, with one painted eye per side. Translate
// only the centre of each eye in the *unposed* face coordinate system.
// The UV Jacobian is recovered per triangle, so an atlas island rotated
// relative to its partner does not make the two pupils move opposite ways.
const clamp=(v,n)=>Number.isFinite(v)?Math.max(-n,Math.min(n,v)):0;

export function v7EyeOffset(yaw,pitch,blink=0){
 const visible=1-Math.max(0,clamp(blink,1));
 return [clamp(yaw,.88)*.0028*visible,clamp(pitch,.85)*-.00145*visible];
}

export function v7EyeShader(shader,move){
 shader.uniforms.cinemaEyeMove=move;
 shader.vertexShader=shader.vertexShader
  .replace('#include <common>','#include <common>\nvarying vec2 vCinemaEyeRest;')
  .replace('#include <begin_vertex>','#include <begin_vertex>\nvCinemaEyeRest=position.xy;');
 shader.fragmentShader=shader.fragmentShader
  .replace('#include <common>','#include <common>\nvarying vec2 vCinemaEyeRest;\nuniform vec2 cinemaEyeMove;')
  .replace('#include <map_fragment>',`
#ifdef USE_MAP
 vec2 cinemaEyeMap=vMapUv;
 // Derivatives must be taken outside the eye mask and before sampling.
 vec2 ex=dFdx(vCinemaEyeRest),ey=dFdy(vCinemaEyeRest);
 vec2 ux=dFdx(vMapUv),uy=dFdy(vMapUv);
 float ed=ex.x*ey.y-ex.y*ey.x;
 float aperture=smoothstep(.29,.83,vCinemaEye);
 if(abs(ed)>1.e-10 && aperture>.001){
  vec2 shift=cinemaEyeMove*aperture;
  vec2 pixels=vec2(ey.y*shift.x-ey.x*shift.y,-ex.y*shift.x+ex.x*shift.y)/ed;
  vec2 uvShift=ux*pixels.x+uy*pixels.y;
  // Limit atlas movement on steep or nearly degenerate UV triangles.
  cinemaEyeMap-=uvShift*min(1.0,.0055/max(length(uvShift),.000001));
 }
 #define vMapUv cinemaEyeMap
#endif
#include <map_fragment>
#ifdef USE_MAP
 #undef vMapUv
#endif`);
}
