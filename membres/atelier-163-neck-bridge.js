import * as T from 'three';
import {planCervicalBridge,completeCervicalRing,sampleBoundaryGaps} from './atelier-163-neck-bridge-plan.js';

// Fill only the sub-millimetre slit between the existing boundaries.
// Both ends of every triangle follow the real skinned surfaces each frame.
export function prepareCervicalBridge(neck,sources,base,row,cols=193){
 const period=cols-1,start=row*cols,ring=Array.from({length:period},(_,i)=>Array.from(base.subarray((start+i)*3,(start+i)*3+3)));
 const y=ring.reduce((s,p)=>s+p[1],0)/period,inv=new T.Matrix4().copy(neck.matrixWorld).invert(),tmp=new T.Vector3();
 const descriptors=[],triangles=[],strips=[],boundaries=[],surfaceEdges=[],surfaceTriangles=[],matrices=new Map();
 const searchRadius=row>0 ? .008 : .0018;
 const margin=row>0 ? .016 : .008;
 const min=[0,1,2].map(k=>Math.min(...ring.map(p=>p[k]))-margin),max=[0,1,2].map(k=>Math.max(...ring.map(p=>p[k]))+margin);
 function pointFor(d){return tmp.fromBufferAttribute(d.source.geometry.attributes.position,d.index).applyMatrix4(matrices.get(d.source)).toArray();}
 function addStrip(a,b,path){const first=descriptors.length;descriptors.push(a,b);for(let j=path.length-1;j>=0;j--)descriptors.push({t:path[j]});for(let k=first+1;k<descriptors.length-1;k++)triangles.push(first,k,k+1);}
 for(const mesh of sources){
  const p=mesh.geometry.attributes.position,ix=mesh.geometry.index?.array;
  if(!ix||!p)continue;
  const mat=new T.Matrix4().multiplyMatrices(inv,mesh.matrixWorld),ys=new Float32Array(p.count),el=mat.elements;matrices.set(mesh,mat);
  for(let i=0;i<p.count;i++)ys[i]=el[1]*p.getX(i)+el[5]*p.getY(i)+el[9]*p.getZ(i)+el[13];
  const cropped=[];
  for(let k=0;k<ix.length;k+=3){const a=ix[k],b=ix[k+1],c=ix[k+2];if(Number(Math.abs(ys[a]-y)<.0033)+Number(Math.abs(ys[b]-y)<.0033)+Number(Math.abs(ys[c]-y)<.0033)>=2)cropped.push(a,b,c);
   if(row>0&&Math.min(ys[a],ys[b],ys[c])<=max[1]&&Math.max(ys[a],ys[b],ys[c])>=min[1]){const vs=[a,b,c].map(index=>pointFor({source:mesh,index}));if([0,2].every(j=>Math.min(...vs.map(v=>v[j]))<=max[j]&&Math.max(...vs.map(v=>v[j]))>=min[j]))surfaceTriangles.push({source:mesh,a,b,c});}
  }
  const plan=planCervicalBridge(i=>tmp.fromBufferAttribute(p,i).applyMatrix4(mat).toArray(),cropped,ring);
  for(const s of plan.strips){strips.push({...s,source:mesh});addStrip({mesh,index:s.a,t:s.path[0]},{mesh,index:s.b,t:s.path.at(-1)},s.path);}
  boundaries.push(...plan.boundaries.map(e=>({...e,source:mesh})));surfaceEdges.push(...plan.surfaceEdges.map(e=>({...e,source:mesh})));
 }
 const missing=completeCervicalRing(strips,ring,pointFor),fill=sampleBoundaryGaps([...missing.gaps,...missing.rejected],boundaries,ring,pointFor,searchRadius,surfaceEdges,surfaceTriangles);
 for(const s of fill.patches){const descriptor=d=>({mesh:d.source,index:d.a,indexB:d.b,indexC:d.c,f:d.f,g:d.g??0,t:d.t});addStrip(descriptor(s.a),descriptor(s.b),s.path);}
 const coverage=strips.length?fill.coverage:0;
 if(coverage<.9||!triangles.length)return {coverage,set(){},update(){}};
 const geometry=new T.BufferGeometry(),positions=new Float32Array(descriptors.length*3),normals=new Float32Array(positions.length),colors=new Float32Array(positions.length),uvs=new Float32Array(descriptors.length*2),indices=new Uint32Array(triangles);
 geometry.setAttribute('position',new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage));
 geometry.setAttribute('normal',new T.BufferAttribute(normals,3).setUsage(T.DynamicDrawUsage));
 geometry.setAttribute('color',new T.BufferAttribute(colors,3));geometry.setAttribute('uv',new T.BufferAttribute(uvs,2));
 geometry.setIndex(new T.BufferAttribute(indices,1).setUsage(T.DynamicDrawUsage));
 const bridge=new T.Mesh(geometry,neck.material);bridge.name='Jonction_cervicale_sur_aretes';bridge.frustumCulled=false;bridge.visible=false;neck.add(bridge);
 const rp=Array.from({length:period},()=>new T.Vector3()),rn=Array.from({length:period},()=>new T.Vector3());
 const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),e1=new T.Vector3(),e2=new T.Vector3(),n=new T.Vector3(),color=new T.Vector3(),color2=new T.Vector3(),uv=new T.Vector2(),uv2=new T.Vector2();
 let active=false,last=[],dirty=true;
 const checkObjects=[neck,...sources,...(neck.skeleton?.bones||[]),...sources.flatMap(s=>s.skeleton?.bones||[])];
 function changed(){
  const next=[neck.geometry.attributes.position.version,neck.geometry.attributes.normal.version];
  for(const o of checkObjects){next.push(...o.matrixWorld.elements);if(o.morphTargetInfluences)next.push(...o.morphTargetInfluences);}
  const yes=dirty||next.length!==last.length||next.some((v,i)=>Math.abs(v-last[i])>1e-7);last=next;dirty=false;return yes;
 }
 function endpoints(t){const v=((t%period)+period)%period,i=Math.floor(v);return [i,(i+1)%period,v-i];}
 function set(strength){active=strength>0;bridge.visible=active;bridge.material=neck.material;dirty=true;if(active)update();}
 function update(){
  if(!active||!changed())return;
  inv.copy(neck.matrixWorld).invert();
  const g=neck.geometry,p=g.attributes.position,no=g.attributes.normal,co=g.attributes.color,tex=g.attributes.uv;
  for(let i=0;i<period;i++){
   const j=start+i;neck.getVertexPosition(j,rp[i]);rn[i].fromBufferAttribute(no,j);
   if(neck.isSkinnedMesh){a.fromBufferAttribute(p,j);b.copy(a).add(rn[i]);neck.applyBoneTransform(j,a);neck.applyBoneTransform(j,b);rn[i].copy(b).sub(a);}
   rn[i].normalize();
  }
  const cache=new Map();
  for(let i=0;i<descriptors.length;i++){
   const d=descriptors[i],[u,v,f]=endpoints(d.t);
   n.copy(rn[u]).lerp(rn[v],f).normalize();
   if(d.mesh){let cm=cache.get(d.mesh);if(!cm)cache.set(d.mesh,cm=new Map());const get=index=>{let value=cm.get(index);if(!value){value=d.mesh.getVertexPosition(index,new T.Vector3()).applyMatrix4(d.mesh.matrixWorld).applyMatrix4(inv);cm.set(index,value);}return value;};a.copy(get(d.index));if(d.indexB!==undefined){a.multiplyScalar(1-d.f-d.g).addScaledVector(get(d.indexB),d.f);if(d.indexC!==undefined)a.addScaledVector(get(d.indexC),d.g);}}
   else a.copy(rp[u]).lerp(rp[v],f);
   a.toArray(positions,i*3);n.toArray(normals,i*3);
   if(co){color.fromBufferAttribute(co,start+u);color2.fromBufferAttribute(co,start+v);color.lerp(color2,f);}else color.set(1,1,1);color.toArray(colors,i*3);
   if(tex){uv.fromBufferAttribute(tex,start+u);uv2.fromBufferAttribute(tex,start+v);uv.lerp(uv2,f);}else uv.set(0,0);uv.toArray(uvs,i*2);
  }
  // Ensure every non-degenerate triangle faces the actual skin normal.
  // The gap can change sign when the jaw moves, so keep winding coherent.
  for(let i=0;i<triangles.length;i+=3){const ia=triangles[i],ib=triangles[i+1],ic=triangles[i+2];a.fromArray(positions,ia*3);b.fromArray(positions,ib*3);c.fromArray(positions,ic*3);e1.subVectors(b,a);e2.subVectors(c,a);n.fromArray(normals,ia*3);indices[i]=ia;if(e1.cross(e2).dot(n)<0){indices[i+1]=ic;indices[i+2]=ib;}else{indices[i+1]=ib;indices[i+2]=ic;}}
  for(const name of ['position','normal','color','uv'])geometry.attributes[name].needsUpdate=true;
  geometry.index.needsUpdate=true;
 }
 return {coverage,unresolved:fill.unresolved.length,maxAnchorError:fill.maxError,mesh:bridge,set,update};
}
