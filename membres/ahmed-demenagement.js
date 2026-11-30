import {MathUtils} from 'three';

export function fitAhmedDemenagement(body) {
 const seen=new Set();
 body.getObjectByName('portrait-12')?.traverse(mesh=>{
  if(!mesh.isMesh)return;
  const position=mesh.geometry.attributes.position;
  if(seen.has(position))return;
  seen.add(position);
  for(let i=0;i<position.count;i++){
   const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
   const curls=MathUtils.smoothstep(y,1.522,1.565)
    *(1-MathUtils.smoothstep(z,.012,.062));
   if(!curls)continue;
   position.setX(i,x*(1+.038*curls));
   position.setY(i,y+.006*curls);
  }
  position.needsUpdate=true;
 });

}

export function dressAhmedDemenagement(body) {
 const coat=body.getObjectByName('kimono-14');
 const fabric=coat.material.clone();
 fabric.roughness=.94;
 fabric.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 coatPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\ncoatPoint=position;');
  shader.fragmentShader='varying vec3 coatPoint;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   if(coatPoint.y<.82)discard;
   float opening=(1.-smoothstep(.066,.079,abs(coatPoint.x)))*smoothstep(.025,.063,coatPoint.z);
   vec3 canvasOlive=vec3(.25,.20,.097);
   vec3 charcoal=vec3(.041,.046,.041);
   diffuseColor.rgb*=mix(canvasOlive,charcoal,opening)
    *(1.+.065*sin(540.*coatPoint.y)*sin(470.*coatPoint.x));`);
 };
 fabric.customProgramCacheKey=()=> 'ahmed-vaneau-veste';
 coat.material=fabric;
 const skin=body.getObjectByName('corps-0');
 if(Array.isArray(skin.material))skin.material[1].color.set(0x424239);
 body.getObjectByName('portrait-12')?.traverse(mesh=>{
  if(!mesh.isMesh)return;
  const material=mesh.material;
  if(!material.userData.mixed)return;
  const original=material.onBeforeCompile,cacheKey=material.customProgramCacheKey();
  material.onBeforeCompile=shader=>{
   original(shader);
   shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
    float curlDarkness=max(smoothstep(.025,.065,portraitPoint.y),
     (1.-smoothstep(-.084,-.037,portraitPoint.z))*smoothstep(-.061,-.014,portraitPoint.y));
    diffuseColor.rgb*=mix(vec3(1.),vec3(.30,.34,.39),curlDarkness);
    #include <roughnessmap_fragment>`);
  };
  material.customProgramCacheKey=()=>cacheKey+'-ahmed-vaneau-boucles';
  material.needsUpdate=true;
 });
}
