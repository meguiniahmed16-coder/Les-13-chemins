import {BufferAttribute,BufferGeometry,DoubleSide,MathUtils,MeshStandardMaterial,SkinnedMesh,Vector3} from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';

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

function fitTempleOverlap(root, position) {
 const bins=new Map();
 const cell=.006;
 const key=(y,z)=>Math.floor(y/cell)+':'+Math.floor(z/cell);
 for(const name of ['portrait-1','portrait-17'])root.getObjectByName(name).traverse(mesh=>{
  if(!mesh.isMesh || mesh.material.userData.portraitSurface!=='skin')return;
  const skin=mesh.geometry.attributes.position;
  const indices=mesh.geometry.index.array;
  for(let i=0;i<indices.length;i+=3){
   const triangle=[indices[i],indices[i+1],indices[i+2]].map(j=>
    [skin.getX(j),skin.getY(j),skin.getZ(j)]);
   const ys=triangle.map(v=>v[1]),zs=triangle.map(v=>v[2]);
   if(Math.max(...ys)<1.522 || Math.min(...ys)>1.586 ||
      Math.max(...zs)<.064 || Math.min(...zs)>.126)continue;
   for(let y=Math.floor(Math.min(...ys)/cell);y<=Math.floor(Math.max(...ys)/cell);y++){
    for(let z=Math.floor(Math.min(...zs)/cell);z<=Math.floor(Math.max(...zs)/cell);z++){
     const id=y+':'+z;
     if(!bins.has(id))bins.set(id,[]);
     bins.get(id).push(triangle);
    }
   }
  }
 });
 for(let i=0;i<position.count;i++){
  const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
  const side=Math.sign(x-.004);
  const taper=band(y,1.535,1.575,.010)*band(z,.078,.111,.012)
   *smooth(Math.abs(x-.004),.046,.059);
  if(!taper)continue;
  let surface=0;
  for(const [a,b,c] of bins.get(key(y,z))||[]){
   const dy=b[1]-a[1],dz=b[2]-a[2],ey=c[1]-a[1],ez=c[2]-a[2];
   const det=dy*ez-dz*ey;
   if(Math.abs(det)<1e-10)continue;
   const v=((y-a[1])*ez-(z-a[2])*ey)/det;
   const w=(dy*(z-a[2])-dz*(y-a[1]))/det;
   if(Math.min(v,w,1-v-w)<0)continue;
   const sx=side*(a[0]+v*(b[0]-a[0])+w*(c[0]-a[0]));
   surface=Math.max(surface,sx);
  }
  // Recess only the scan layer that is covered by the intact face mesh.
  if(surface>.040 && side*x>surface-.006){
   position.setX(i,MathUtils.lerp(x,side*(surface-.006),taper));
  }
 }
}

async function replaceHair(root) {
 const {scene:hair}=await new GLTFLoader().loadAsync('/assets/board/marianne-demenagement-coiffure.glb');
 hair.name='Coiffure déménagement · FBX fourni';
 hair.scale.setScalar(.257);
 // The imported FBX faces +X, while the animated actor faces +Z.
 hair.rotation.y=-Math.PI/2;
 hair.position.set(-.003,1.547,.030);
 hair.updateMatrix();
 hair.traverse(mesh=>{
  if(!mesh.isMesh)return;
  const material=new MeshStandardMaterial({color:0x674322,roughness:.86,side:DoubleSide});
  material.onBeforeCompile=shader=>{
   shader.uniforms.headPlacement={value:hair.matrix.clone()};
   shader.vertexShader='uniform mat4 headPlacement; varying vec3 strandPoint;\n'+
    shader.vertexShader.replace('#include <begin_vertex>',
     '#include <begin_vertex>\nstrandPoint=(headPlacement*vec4(position,1.)).xyz;');
   shader.fragmentShader='varying vec3 strandPoint;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    float hairline=1.561-.018*smoothstep(.025,.068,abs(strandPoint.x-.004));
    float faceWidth=abs(strandPoint.x-.004);
    if(strandPoint.y<hairline && strandPoint.z>.071 && faceWidth<.065)discard;
    if(strandPoint.y<1.523 && strandPoint.z>.069 && faceWidth<.086)discard;
    if(strandPoint.y<1.508 && strandPoint.z>.040 && faceWidth<.106)discard;
    vec3 p=strandPoint;
    float fibre=sin(1620.*(p.x+.36*p.z)+5.5*sin(93.*p.y+31.*p.z));
    float lockTone=sin(114.*p.x+44.*p.z+2.4*sin(44.*p.y));
    diffuseColor.rgb*=1.+.013*fibre+.083*lockTone;`);
  };
  material.customProgramCacheKey=()=> 'fbx-marianne-front-degage';
  mesh.material=material;
  mesh.frustumCulled=false;
 });
 root.getObjectByName('portrait-18').parent.add(hair);
 // The old hairline is also baked into the cheek scan at the outer temple.
 root.getObjectByName('portrait-1').traverse(part=>{
  if(!part.isMesh || part.material.name!=='Marianne · joues, tempes et menton')return;
  const skin=part.material;
  const original=skin.onBeforeCompile;
  const cacheKey=skin.customProgramCacheKey();
  skin.onBeforeCompile=shader=>{
   original(shader);
   shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
    float outerTemple=smoothstep(.046,.055,abs(portraitPoint.x))
     *smoothstep(-.020,-.006,portraitPoint.y)
     *(1.-smoothstep(.029,.046,portraitPoint.y))
     *smoothstep(-.064,-.044,portraitPoint.z)
     *(1.-smoothstep(-.022,-.008,portraitPoint.z));
    float stain=1.-smoothstep(.24,.48,dot(diffuseColor.rgb,vec3(.22,.70,.08)));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55,.34,.229),outerTemple*stain);
    #include <roughnessmap_fragment>`).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    normal=normalize(mix(normal,nonPerturbedNormal,outerTemple*max(stain,.54)));`);
  };
  skin.customProgramCacheKey=()=>cacheKey+'-pigment-tempe';
  skin.needsUpdate=true;
 });
 for(const number of [12,17,18,19])root.getObjectByName('portrait-'+number).traverse(part=>{
  if(!part.isMesh)return;
  if(/^(?:Frange|Fibres|Chevelure|Cheveux|Mèches)/.test(part.material.name)){
   part.visible=false;
   return;
  }
  if(number!==12 && number!==17)return;
  const skin=part.material;
  const original=skin.onBeforeCompile;
  const cacheKey=skin.customProgramCacheKey();
  skin.onBeforeCompile=shader=>{
   original(shader);
   shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
    float forehead=smoothstep(.002,.016,portraitPoint.y)
     *smoothstep(-.003,.015,portraitPoint.z)
     *(1.-smoothstep(.049,.068,abs(portraitPoint.x)));
    float crown=smoothstep(.014,.036,portraitPoint.y);
    float rear=smoothstep(-.020,.012,portraitPoint.y)*(1.-smoothstep(-.084,-.035,portraitPoint.z));
    float temples=smoothstep(.044,.067,abs(portraitPoint.x))*smoothstep(-.018,.016,portraitPoint.y);
    float baseline=max(crown,max(rear,temples));
    float sideSkin=smoothstep(.045,.063,abs(portraitPoint.x))
     *smoothstep(-.009,.005,portraitPoint.y)
     *(1.-smoothstep(.036,.051,portraitPoint.y))
     *smoothstep(-.057,-.026,portraitPoint.z);
    float darkPigment=1.-smoothstep(.12,.34,dot(diffuseColor.rgb,vec3(.22,.70,.08)));
    float oldDye=max(smoothstep(.010,.026,portraitPoint.y),max(temples,sideSkin*darkPigment));
    float correction=max(oldDye*darkPigment,forehead*.20);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.58,.36,.245),correction);
    float scalpCover=max(rear,smoothstep(-.013,.012,portraitPoint.y)*(1.-smoothstep(-.079,-.018,portraitPoint.z)));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.109,.051,.022),scalpCover);
    #include <roughnessmap_fragment>`).replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
    reflectedLight.indirectSpecular*=1.-.80*max(baseline,scalpCover);
    reflectedLight.directSpecular*=1.-.75*max(baseline,scalpCover);`).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    normal=normalize(mix(normal,nonPerturbedNormal,correction));`);
  };
  skin.customProgramCacheKey=()=>cacheKey+'-cuir-chevelu-fbx-'+number;
  if(number===12 || number===17){
   const geometry=part.geometry.clone();
   part.geometry=geometry;
   const position=geometry.attributes.position, old=geometry.index.array, kept=[];
   for(let i=0;i<old.length;i+=3){
    const triangle=[old[i],old[i+1],old[i+2]];
    if(triangle.every(index=>{
     const y=position.getY(index),z=position.getZ(index),x=Math.abs(position.getX(index)-.004);
     // Keep the lower face and eyebrow strip from the original scan.
     // Above that, the temple skin mesh supplies the scalp beneath the FBX.
     return y>1.606 || (y>1.492 && z<.042) || (y>1.547 && x>.070);
    }))continue;
    kept.push(...triangle);
   }
   if(number===12){
    geometry.setIndex(kept);
    fitTempleOverlap(root,position);
   }
   const normal=geometry.attributes.normal, smoothNormal=new Vector3(), existing=new Vector3();
   for(let i=0;i<position.count;i++){
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
    const front=band(y,1.559,1.602,.012)*smooth(z,.090,.111)*(1-smooth(Math.abs(x-.004),.053,.078));
    if(!front)continue;
    const xx=x-.004, yy=Math.max(0,y-1.579);
    const surface=(number===17?.143:.135)-3.6*xx*xx-26*yy*yy;
    position.setZ(i,MathUtils.lerp(z,surface,front));
    smoothNormal.set(7.2*xx,52*yy,1).normalize();
    existing.fromBufferAttribute(normal,i).lerp(smoothNormal,front).normalize();
    normal.setXYZ(i,existing.x,existing.y,existing.z);
   }
   position.needsUpdate=normal.needsUpdate=true;
  }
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
   const eyeHeight=y-1.5307627;
   const eyeDepth=z-.1197509;
   const chinHeight=1000*((x-.0040146)*-.0752184+eyeHeight*.9971626-eyeDepth*.0029681);
   const chinFront=1000*((x-.0040146)*-.0394288+eyeDepth*.9992224);
   // HM08 profile, registered at the eye line and at the underside of the lip.
   const chin=band(chinHeight,-102,-87,7)*smooth(chinFront,-23,-3)
    *(1-smooth(Math.abs(x-.008),.017,.045));
   const support=band(chinHeight,-100,-84,5)*smooth(chinFront,-24,-7)
    *band(Math.abs(x-.008),.015,.030,.011);
   const neck=band(y,1.387,1.425,.014)*band(z,-.037,.016,.020)*smooth(Math.abs(x-.008),.032,.053);
   const tip=band(chinHeight,-103,-94,7)*smooth(chinFront,-22,-4)
    *(1-smooth(Math.abs(x-.008),.014,.039));
   if(chin||neck||support||tip)position.setXYZ(i,
    x-Math.sign(x-.008)*.0026*neck+(x-.008)*.12*chin,
    y+.0025*tip,z+.0038*support-.0036*tip);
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
   const neckline=.067*smooth(front,.26,.98)*smooth(y,1.22,1.30);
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
 const dress=new SkinnedMesh(geometry,new MeshStandardMaterial({color:0x713e3e,roughness:.89,side:DoubleSide}));
 dress.bind(robe.skeleton,robe.bindMatrix);
 dress.name='Robe bordeaux de maternité';
 dress.frustumCulled=false;
 robe.parent.add(dress);
}

function fitMaternityCostume(root) {
 const robe=root.getObjectByName('kimono-14'),geometry=robe.geometry;
 const {position,skinIndex,skinWeight}=geometry.attributes;
 for(let i=0;i<position.count;i++){
  const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
  let armWeight=0,forearmWeight=0;
  for(let j=0;j<4;j++){
   const bone=skinIndex.getComponent(i,j),weight=skinWeight.getComponent(i,j);
   if(bone>=2&&bone<=7)armWeight+=weight;
   if(bone===3||bone===6)forearmWeight+=weight;
  }
  const sleeve=.22*forearmWeight*smooth(Math.abs(x),.181,.235)*band(y,.88,1.05,.095);
  const torso=1-smooth(armWeight,.20,.68);
  if(sleeve){
   position.setX(i,MathUtils.lerp(x,Math.sign(x)*.239,sleeve));
   position.setZ(i,MathUtils.lerp(z,-.045,sleeve));
  }
  if(y<.75||y>1.34)continue;
  const [width,depth,center]=dressSection(MathUtils.clamp(y,.72,1.30));
  const lateral=x/width,front=(z-center)/depth;
  const angle=Math.atan2(lateral,front);
  const side=Math.sin(angle),forward=Math.cos(angle);
  const outerX=(width+.024)*side;
  const outerZ=center+(depth+.023)*forward+breastVolume(y,side,forward);
  const fade=(1-smooth(y,1.282,1.34))*torso;
  if(Math.abs(x)<Math.abs(outerX))position.setX(i,MathUtils.lerp(position.getX(i),outerX,fade));
  if((outerZ-z)*forward>0)position.setZ(i,MathUtils.lerp(position.getZ(i),outerZ,fade));
 }
 position.needsUpdate=true;
 geometry.computeVertexNormals();
 const knit=robe.material.clone();
 knit.color.set(0xa68b6b);
 knit.roughness=.96;
 knit.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 clothPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\nclothPoint=position;');
  shader.fragmentShader='varying vec3 clothPoint;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   float opening=.129+.028*(1.-smoothstep(1.02,1.35,clothPoint.y));
   if(clothPoint.y<.76 || (clothPoint.z>.050 && abs(clothPoint.x)<opening))discard;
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
