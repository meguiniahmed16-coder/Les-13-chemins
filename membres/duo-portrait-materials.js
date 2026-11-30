import {DataTexture, RGBAFormat, HalfFloatType, EquirectangularReflectionMapping, LinearFilter, LinearSRGBColorSpace} from 'three';

// Studio Small 08, Sergej Majboroda / Poly Haven (CC0), sampled in linear light.
let reflections;
function portraitReflections() {
  if (!reflections) reflections = fetch('/assets/duo-accueil/reflets-e4a91f34.bin')
    .then(async response => {
      if (!response.ok) throw new Error('Reflets des portraits indisponibles.');
      const pixels = new Uint16Array(await response.arrayBuffer());
      if (pixels.length !== 256 * 128 * 4) throw new Error('Reflets incomplets.');
      const map = new DataTexture(pixels, 256, 128, RGBAFormat, HalfFloatType);
      map.mapping = EquirectangularReflectionMapping;
      map.minFilter = map.magFilter = LinearFilter;
      map.colorSpace = LinearSRGBColorSpace;
      map.needsUpdate = true;
      return map;
    }).catch(() => { reflections = undefined; return null; });
  return reflections;
}

export async function preparePortraitMaterials(root,person) {
  const origin=person==="f"?"vec3(.00405,1.54932,.13375)":"vec3(-.00233,1.59494,.06810)";
  let brushedHair=null;
  if(person==="f")root.traverse(o=>{const material=o.material;if(material?.name==="Cheveux relevés · tempes et arrière")brushedHair=material.map;});
  const surfaces=[];
  const seen=new Set();
  root.traverse(object=>{
    if(!object.isMesh)return;
    object.receiveShadow=true;
    for(const mat of (Array.isArray(object.material)?object.material:[object.material])){
      if(seen.has(mat))continue;
      seen.add(mat);
      if (mat.userData.portraitSurface || mat.userData.socket || mat.sheen > 0) surfaces.push(mat);
      if(mat.alphaTest>0)mat.alphaToCoverage=true;
      if(mat.userData.socket){
        const s=mat.userData.socket;
        const vec=a=>"vec3("+a.map(x=>Number(x).toFixed(7)).join(",")+")";
        mat.customProgramCacheKey=()=>"socket-v2-"+person+"-"+s.center[0]+"-"+s.white;
        mat.onBeforeCompile=shader=>{
          shader.vertexShader=shader.vertexShader.replace("#include <common>","#include <common>\nvarying vec2 orbitPoint;")
          .replace("#include <begin_vertex>",`#include <begin_vertex>
             vec3 orbitDelta=(position-${vec(s.origin)})*1000.;
             orbitPoint=vec2((dot(orbitDelta,${vec(s.axis)})-${s.center[0].toFixed(5)})/${s.half.toFixed(5)},dot(orbitDelta,${vec(s.up)})-${s.center[1].toFixed(5)});`.replace(/--/g,"+"));
          shader.fragmentShader=shader.fragmentShader.replace("#include <common>","#include <common>\nvarying vec2 orbitPoint;")
          .replace("#include <color_fragment>",`#include <color_fragment>
            float arch=pow(max(.0,1.-orbitPoint.x*orbitPoint.x),.68);
            float topDistance=max(.0,${s.height.toFixed(4)}*arch-orbitPoint.y);
            float bottomDistance=max(.0,orbitPoint.y+${s.lower.toFixed(4)}*arch);
            float overhang=exp(-topDistance/2.8);
            float edge=exp(-bottomDistance/1.11);
            diffuseColor.rgb*=1.-.49*overhang-.13*edge;
            ${s.white?`float corner=smoothstep(.28,1.03,abs(orbitPoint.x));diffuseColor.rgb*=mix(vec3(.86,.86,.85),vec3(.82,.57,.54),corner);`:""}
          `).replace("#include <lights_fragment_end>",`#include <lights_fragment_end>
            reflectedLight.directSpecular*=.14;
            #ifdef USE_CLEARCOAT
              clearcoatSpecularDirect*=.08;
            #endif`);
        };
      }
      if(mat.userData.portraitSurface!=="skin")continue;
      const mix=mat.userData.mixed?"smoothstep(.1,.34,diffuseColor.r)":"1.0";
      mat.customProgramCacheKey=()=>"portrait-scan-v2-"+person+"-"+mix;
      mat.onBeforeCompile=shader=>{
        if(person==="f"&&mat.userData.mixed&&brushedHair){
          shader.uniforms.brushedHair={value:brushedHair};
          shader.fragmentShader=shader.fragmentShader.replace("#include <common>","#include <common>\nuniform sampler2D brushedHair;")
          .replace("#include <color_fragment>",`#include <color_fragment>
            float darkHair=1.-smoothstep(.015,.083,dot(diffuseColor.rgb,vec3(.3,.58,.12)));
            float edgeHair=max(smoothstep(.026,.046,portraitPoint.y),smoothstep(.042,.066,abs(portraitPoint.x))*smoothstep(-.019,.004,portraitPoint.y));
            float hairPatch=darkHair*edgeHair;
            vec2 strandUV=vec2(.53+portraitPoint.x*4.8+portraitPoint.y*1.4,.42-portraitPoint.y*5.7+portraitPoint.z*2.);
            vec3 hairSample=texture2D(brushedHair,strandUV).rgb;
            diffuseColor.rgb=mix(diffuseColor.rgb,hairSample*.88,.88*hairPatch);
          `).replace("#include <lights_fragment_end>",`#include <lights_fragment_end>
             reflectedLight.indirectSpecular*=1.-.88*hairPatch;
             reflectedLight.directSpecular*=1.-.74*hairPatch;`);
        }
        shader.vertexShader=shader.vertexShader.replace("#include <common>","#include <common>\nvarying vec3 portraitPoint;")
          .replace("#include <begin_vertex>","#include <begin_vertex>\nportraitPoint=position-"+origin+";");
        shader.fragmentShader=shader.fragmentShader.replace("#include <common>","#include <common>\nvarying vec3 portraitPoint;")
          .replace("#include <roughnessmap_fragment>",`#include <roughnessmap_fragment>
          #ifdef USE_ROUGHNESSMAP
            vec3 point=portraitPoint;
            vec3 fineSkin=texture2D(roughnessMap,vRoughnessMapUv).rgb;
            float skinMask=${mix};
            float pigment=(fineSkin.r-.5)*.20;
            float redness=(fineSkin.b-.5)*.10;
            vec2 cheekUV=(vec2(abs(point.x),point.y)-vec2(.046,-.034))/vec2(.022,.027);
            float cheek=exp(-dot(cheekUV,cheekUV))*smoothstep(-.065,-.02,point.z);
            vec2 noseUV=vec2(point.x/.014,(point.y+.042)/.019);
            float tip=exp(-dot(noseUV,noseUV))*smoothstep(.014,.029,point.z);
            diffuseColor.rgb*=vec3(1.)+skinMask*(vec3(pigment)+vec3(redness,-.29*redness,-.22*redness)
              +vec3(.040,-.011,-.013)*cheek+vec3(.025,-.007,-.01)*tip);
            roughnessFactor=clamp(roughnessFactor-.072*tip*skinMask,.30,1.0);
          #endif`);
      };
    }
  });
  if (!surfaces.length) return;
  const map = await portraitReflections();
  if (!map) return;
  for (const material of surfaces) {
    material.envMap = map;
    material.envMapIntensity = material.userData.socket ? .62 : .28;
    material.needsUpdate = true;
  }
}
