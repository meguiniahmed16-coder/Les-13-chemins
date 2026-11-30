import {DataTexture, RGBAFormat, HalfFloatType, EquirectangularReflectionMapping, LinearFilter, LinearSRGBColorSpace} from 'three';

// Studio Small 08, Sergej Majboroda / Poly Haven (CC0), sampled in linear light.
let reflections;
const marianneHair = /^(?:Cheveux |Chevelure |Frange |Fibres de la frange$|Mèches fines )/;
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
  const origin=person==="f"?"vec3(.00405,1.53032,.11975)":"vec3(-.00233,1.54794,.05310)";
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
      if (person === 'f' && marianneHair.test(mat.name)) {
        // Broaden grazing highlights on the hair cards under the cinema lights.
        mat.roughness = Math.max(mat.roughness, .88);
        if (mat.isMeshPhysicalMaterial) {
          mat.specularIntensity *= .42;
          mat.sheen *= .32;
          mat.sheenRoughness = Math.max(mat.sheenRoughness, .80);
          mat.anisotropy *= .25;
        }
      }
      if (mat.userData.portraitSurface || mat.sheen > 0 || /iris du portrait/.test(mat.name)) surfaces.push(mat);
      if(mat.alphaTest>0)mat.alphaToCoverage=true;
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
    material.envMapIntensity = person === 'f' && marianneHair.test(material.name)
      ? .14 : /iris du portrait/.test(material.name) ? .46 : .28;
    material.needsUpdate = true;
  }
}
