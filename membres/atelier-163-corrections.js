import * as T from 'three';
// The source archive contains full skin (mesh 0), a second index set for visible skin
// when clothed (mesh 15), the original garment (mesh 14) and its lining (mesh 16).
// Never change a bone, original morph target or the full-body index.
export async function prepareWardrobe(gltf){
 const p=gltf.parser,defs=p.json.meshes;
 const meshAt=async index=>{const nodeIndex=p.json.nodes.findIndex(n=>n.mesh===index);if(nodeIndex<0)throw Error('Maillage original introuvable : '+index);const node=await p.getDependency('node',nodeIndex);if(node.isMesh)return node;let found=null;node.traverse(o=>{if(!found&&o.isMesh)found=o;});return found;};
 const [body,cloth,neck,head,jaw]=await Promise.all([0,14,13,12,1].map(meshAt));
 if(!body?.isSkinnedMesh||!cloth?.isSkinnedMesh||!neck?.isSkinnedMesh||!head||!jaw)throw Error('Structure du modèle original inattendue.');
 if(!body.geometry.index||defs[15]?.name!=='Corps V27 · peau visible'||defs[15].primitives[0].attributes.POSITION!==defs[0].primitives[0].attributes.POSITION||defs[16]?.name!=='Sous-couche textile blanche · pantalon')throw Error('Maillages anatomiques de référence incompatibles.');
 const full=body.geometry.index,covered=await p.getDependency('accessor',defs[15].primitives[0].indices);
 if(!covered?.isBufferAttribute||covered.count%3||covered.count>=full.count||covered.array.some(i=>i>=body.geometry.attributes.position.count))throw Error('Index de peau habillée invalide.');
 // Reuse the archived lining, never a substitute garment. Its weight indices refer to
 // the original first 15 body joints, preserved by the 110-bone body skin.
 const liningSource=await p.getDependency('mesh',16);
 const source=liningSource.isMesh?liningSource:liningSource.children.find(x=>x.isMesh);
 if(!source?.geometry?.attributes?.skinIndex||!source.geometry.attributes.skinWeight||source.geometry.attributes.skinIndex.array.some(i=>i>=body.skeleton.bones.length))throw Error('Sous-couche textile incompatible.');
 const lining=new T.SkinnedMesh(source.geometry,source.material);lining.name='Sous-couche textile originale';lining.position.copy(body.position);lining.quaternion.copy(body.quaternion);lining.scale.copy(body.scale);
 body.parent.add(lining);lining.updateMatrixWorld(true);lining.bind(body.skeleton,body.bindMatrix);lining.bindMode=body.bindMode;lining.frustumCulled=false;lining.visible=false;
 const base=cloth.geometry.attributes.position.array.slice(),normal=cloth.geometry.attributes.normal.array.slice(),direction=new T.Vector3();
 // Positive allowance is in metres and is applied to the rest mesh, not the skeleton.
 function ease(mm=3){const a=cloth.geometry.attributes.position;for(let i=0;i<a.count;i++){const j=i*3;const n=direction.fromArray(normal,j).normalize();const v=mm*.001;a.setXYZ(i,base[j]+v*n.x,base[j+1]+v*n.y,base[j+2]+v*n.z);}a.needsUpdate=true;cloth.geometry.computeBoundingSphere();cloth.geometry.computeBoundingBox();}
 function setDressed(dressed){body.geometry.setIndex(dressed?covered:full);body.visible=true;cloth.visible=dressed;lining.visible=dressed;neck.visible=true;}
 return {body,cloth,lining,neck,head,jaw,full,covered,setDressed,ease};
}
// Sample the two actual skin boundaries in the neck's local rest coordinates.
function textureSampler(mesh){
 const mat=Array.isArray(mesh.material)?mesh.material[0]:mesh.material;
 const tex=mat?.map,uv=mesh.geometry.attributes.uv,vc=mesh.geometry.attributes.color;
 if(!tex||!uv||typeof document==='undefined')return null;
 try{
  const im=tex.image;if(!im?.width||!im?.height)return null;
  const canvas=document.createElement('canvas'),scale=Math.min(1,1024/Math.max(im.width,im.height));
  canvas.width=Math.max(1,Math.round(im.width*scale));canvas.height=Math.max(1,Math.round(im.height*scale));
  const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(im,0,0,canvas.width,canvas.height);
  const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data,xy=new T.Vector2(),color=new T.Color();
  tex.updateMatrix();
  return i=>{xy.fromBufferAttribute(uv,i);tex.transformUv(xy);const x=T.MathUtils.clamp(Math.round(xy.x*(canvas.width-1)),0,canvas.width-1),y=T.MathUtils.clamp(Math.round(xy.y*(canvas.height-1)),0,canvas.height-1),k=(y*canvas.width+x)*4;
   color.setRGB(pixels[k]/255,pixels[k+1]/255,pixels[k+2]/255,tex.colorSpace===T.SRGBColorSpace?T.SRGBColorSpace:T.LinearSRGBColorSpace);
   if(mat.color)color.multiply(mat.color);if(mat.vertexColors&&vc){color.r*=vc.getX(i);color.g*=vc.getY(i);color.b*=vc.getZ(i);}return color.clone();};
 }catch{return null;}
}
function nearestRingSamples(meshes,neck,points,row,cols){
 const p=new T.Vector3(),n=new T.Vector3(),old=new T.Vector3(),matrix=new T.Matrix4(),nm=new T.Matrix3(),inv=neck.matrixWorld.clone().invert();
 const ring=Array.from({length:cols},(_,i)=>{const j=(row*cols+i)*3;return {p:new T.Vector3().fromArray(points,j),n:null,d:Infinity,color:null};});
 const y=ring.reduce((s,x)=>s+x.p.y,0)/cols,neckNormal=neck.geometry.attributes.normal;
 for(const mesh of meshes){const a=mesh.geometry.attributes.position,b=mesh.geometry.attributes.normal;if(!a||!b)continue;matrix.multiplyMatrices(inv,mesh.matrixWorld);nm.getNormalMatrix(matrix);const sample=textureSampler(mesh);
  for(let j=0;j<a.count;j++){p.fromBufferAttribute(a,j).applyMatrix4(matrix);if(Math.abs(p.y-y)>.012)continue;
   n.fromBufferAttribute(b,j).applyMatrix3(nm).normalize();let best=-1,d=.000144;
   for(let i=0;i<cols;i++){const s=ring[i],q=p.distanceToSquared(s.p);if(q>=d||q>=s.d)continue;old.fromBufferAttribute(neckNormal,row*cols+i).normalize();if(n.dot(old)<.15)continue;d=q;best=i;}
   if(best<0)continue;ring[best].n=n.clone();ring[best].d=d;ring[best].color=sample?.(j)||null;
  }
 }
 const period=cols-1;return ring.map((_,i)=>{const normal=new T.Vector3(),color=new T.Color(0,0,0);let w=0,cw=0;
  for(let j=-7;j<=7;j++){const a=ring[((i+j)%period+period)%period];if(!a.n)continue;const k=(8-Math.abs(j))/(1+4000*a.d);normal.addScaledVector(a.n,k);w+=k;
   if(a.color&&a.color.r+a.color.g+a.color.b>.075){color.r+=a.color.r*k;color.g+=a.color.g*k;color.b+=a.color.b*k;cw+=k;}}
  return {n:w?normal.normalize():null,color:cw?color.multiplyScalar(1/cw):null};
 });
}
function ringBounds(a,row,cols){
 let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity,y=0;
 for(let i=0;i<cols;i++){const j=(row*cols+i)*3;x0=Math.min(x0,a[j]);x1=Math.max(x1,a[j]);z0=Math.min(z0,a[j+2]);z1=Math.max(z1,a[j+2]);y+=a[j+1]/cols;}
 return {x:(x0+x1)/2,z:(z0+z1)/2,y,rx:(x1-x0)/2,rz:(z1-z0)/2};
}
function ringTangent(a,row,i,cols,normal){
 const period=cols-1,j=(row*cols+(i+period-1)%period)*3,k=(row*cols+(i+1)%period)*3;
 const around=new T.Vector3(a[k]-a[j],a[k+1]-a[j+1],a[k+2]-a[j+2]).normalize();
 if(!normal||around.lengthSq()<.1)return new T.Vector2();
 const along=new T.Vector3().crossVectors(around,normal);if(along.y<0)along.negate();
 if(along.y<.25)return new T.Vector2();
 const v=new T.Vector2(along.x/along.y,along.z/along.y);if(v.length()>.9)v.setLength(.9);return v;
}
export function prepareNeck(wardrobe){
 const {neck,body,head,jaw}=wardrobe;neck.updateWorldMatrix(true,false);body.updateWorldMatrix(true,false);head.updateWorldMatrix(true,false);jaw.updateWorldMatrix(true,false);
 const g=neck.geometry,pos=g.attributes.position,norm=g.attributes.normal,base=pos.array.slice(),baseN=norm.array.slice(),cols=193,rows=13;
 if(pos.count!==cols*rows)return ()=>{};
 const low=nearestRingSamples([body],neck,base,0,cols),high=nearestRingSamples([head,jaw],neck,base,rows-1,cols);
 const lo=ringBounds(base,0,cols),hi=ringBounds(base,rows-1,cols),length=hi.y-lo.y;
 // The original neck was a very short, nearly horizontal ramp: the head base
 // was 36 mm (Ahmed) / 46 mm (Marianne) forward of the lower cervical ring.
 // Translate the *whole* portrait rigidly, including facial bones and hair,
 // instead of deforming the face or bending the 4 cm connector around it.
 // An intermediate group retains every original animation target.
 let portrait=head.parent?.parent;
 const actual=portrait&&/^Portrait/i.test(portrait.name)&&portrait.parent&&portrait.parent!==neck.parent&&length>.02&&length<.07&&hi.rx>.025&&hi.rx<.11;
 if(!actual)portrait=null;
 const shift=new T.Vector3(actual?T.MathUtils.clamp((lo.x-hi.x)*.8,-.01,.01):0,actual ? .016 : 0,actual?T.MathUtils.clamp((lo.z-hi.z)*.84,-.055,.055):0);
 // Keep the face and facial animations in their original hierarchy under a
 // static adjustment layer. The neck upper ring already has 100% head weights.
 let offset=null,localShift=new T.Vector3();
 if(portrait){const parent=portrait.parent;parent.updateWorldMatrix(true,false);const origin=neck.localToWorld(new T.Vector3()),worldEnd=neck.localToWorld(shift.clone());localShift=parent.worldToLocal(worldEnd).sub(parent.worldToLocal(origin));offset=new T.Group();offset.name='Correction_cervicale_non_destructive';parent.add(offset);offset.add(portrait);}
 const adjusted=base.slice(),height=length+shift.y;
 // Cubic Hermite in the cervical direction, with endpoint tangents measured
 // from the real adjoining skin. Preserve circumference, topology and weights.
 if(height>.015){for(let i=0;i<cols;i++){
  const a=i*3,b=((rows-1)*cols+i)*3,lt=ringTangent(base,0,i,cols,low[i].n),ht=ringTangent(base,rows-1,i,cols,high[i].n);
  for(let row=0;row<rows;row++){
   const t=row/(rows-1),t2=t*t,t3=t2*t,j=(row*cols+i)*3,h00=2*t3-3*t2+1,h10=t3-2*t2+t,h01=-2*t3+3*t2,h11=t3-t2;
   adjusted[j]=h00*base[a]+h10*height*lt.x+h01*(base[b]+shift.x)+h11*height*ht.x;
   adjusted[j+1]=T.MathUtils.lerp(base[a+1],base[b+1]+shift.y,t);
   adjusted[j+2]=h00*base[a+2]+h10*height*lt.y+h01*(base[b+2]+shift.z)+h11*height*ht.y;
  }
 }}
 // Weld the duplicated UV seam visually (positions and normals, not indices).
 for(let row=0;row<rows;row++){const a=row*cols*3,b=a+(cols-1)*3;if(new T.Vector3().fromArray(base,a).distanceTo(new T.Vector3().fromArray(base,b))<.0001)for(let k=0;k<3;k++)adjusted[b+k]=adjusted[a+k];}
 // Sample the body and head textures rather than leaving a separate solid
 // coloured band at their junction. Keep the original material for comparison.
 const originalMat=neck.material;let blendedMat=null;const colors=new Float32Array(pos.count*3);
 if(actual&&low.some(s=>s.color)&&high.some(s=>s.color)&&!Array.isArray(originalMat)){
  const mean=s=>{const c=new T.Color(0,0,0);let n=0;for(const x of s)if(x.color){c.r+=x.color.r;c.g+=x.color.g;c.b+=x.color.b;n++;}return c.multiplyScalar(1/Math.max(n,1));};
  const lc=mean(low),hc=mean(high);
  for(let row=0;row<rows;row++){const t=T.MathUtils.smoothstep(row/(rows-1),0,1);for(let i=0;i<cols;i++){const a=low[i].color||lc,b=high[i].color||hc,co=a.clone().lerp(b,t);co.toArray(colors,(row*cols+i)*3);}}
  g.setAttribute('color',new T.BufferAttribute(colors,3));blendedMat=originalMat.clone();blendedMat.map=null;blendedMat.color.set(0xffffff);blendedMat.vertexColors=true;blendedMat.needsUpdate=true;
 }
 return function apply(strength=1){
  strength=T.MathUtils.clamp(strength,0,1);if(offset)offset.position.copy(localShift).multiplyScalar(strength);
  for(let i=0;i<base.length;i++)pos.array[i]=T.MathUtils.lerp(base[i],adjusted[i],strength);pos.needsUpdate=true;
  if(strength===0){norm.array.set(baseN);neck.material=originalMat;}
  else{g.computeVertexNormals();const n=new T.Vector3(),old=new T.Vector3();for(let r=0;r<rows;r++)for(let i=0;i<cols;i++){const j=r*cols+i;old.fromArray(baseN,j*3).normalize();n.fromBufferAttribute(norm,j).normalize();if(n.lengthSq()<.1)n.copy(old);if(n.dot(old)<0)n.negate();
    if(low[i].n&&r<4)n.lerp(low[i].n,.88*(1-r/4)).normalize();if(high[i].n&&r>rows-5)n.lerp(high[i].n,.88*(1-(rows-1-r)/4)).normalize();n.lerp(old,1-strength).normalize();norm.setXYZ(j,n.x,n.y,n.z);}
   neck.material=blendedMat||originalMat;
  }
  norm.needsUpdate=true;g.computeBoundingSphere();g.computeBoundingBox();neck.updateWorldMatrix(true,false);if(offset)offset.updateWorldMatrix(true,true);
 };
}
