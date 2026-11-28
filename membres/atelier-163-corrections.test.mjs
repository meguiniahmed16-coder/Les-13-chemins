import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {prepareWardrobe,prepareNeck} from './atelier-163-corrections.js';
import {neckProfile,warpPoint,monotoneSegment} from './atelier-163-neck-profile.js';

function fixture(){
 const scene=new T.Group(),root=new T.Group();scene.add(root);const bone=new T.Bone();root.add(bone);const skeleton=new T.Skeleton([bone]);
 const make=(n,idx)=>{const g=new T.BufferGeometry(),p=new Float32Array(n*3),normals=new Float32Array(n*3),weights=new Float32Array(n*4);for(let i=0;i<n;i++){p[i*3]=Math.cos(i);p[i*3+1]=Math.floor(i/193)*.005;normals[i*3]=1;weights[i*4]=1;}g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('normal',new T.BufferAttribute(normals,3));g.setAttribute('skinIndex',new T.Uint16BufferAttribute(new Uint16Array(n*4),4));g.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));g.setIndex(idx);const mesh=new T.SkinnedMesh(g,new T.MeshStandardMaterial());root.add(mesh);scene.updateMatrixWorld(true);mesh.bind(skeleton);return mesh;};
 const body=make(6,[0,1,2,3,4,5]),cloth=make(3,[0,1,2]),neck=make(2509,[0,1,193,1,194,193]),head=make(3,[0,1,2]),jaw=make(3,[0,1,2]),lining=make(3,[0,1,2]);lining.removeFromParent();
 const objects=new Map([[0,body],[14,cloth],[13,neck],[12,head],[1,jaw]]);
 const covered=new T.Uint16BufferAttribute([0,1,2],1),defs=Array.from({length:17},()=>({primitives:[{attributes:{POSITION:0}}]}));defs[15].name='Corps V27 · peau visible';defs[15].primitives[0].indices=99;defs[16].name='Sous-couche textile blanche · pantalon';
 const parser={json:{meshes:defs,nodes:[...objects.keys()].map(mesh=>({mesh}))},getDependency:async(type,index)=>type==='node'?objects.get([...objects.keys()][index]):type==='mesh'?lining:covered};
 return {scene,parser,body,cloth,neck,covered};
}
test('le corps et ses poids originaux sont préservés et l’index intégral revient exactement',async()=>{const f=fixture(),full=f.body.geometry.index,skeleton=f.body.skeleton,weights=f.body.geometry.attributes.skinWeight;const w=await prepareWardrobe(f);w.setDressed(true);assert.equal(f.body.geometry.index,f.covered);assert.equal(f.body.visible,true);assert.equal(f.cloth.visible,true);assert.equal(w.lining.visible,true);w.setDressed(false);assert.equal(f.body.geometry.index,full);assert.equal(f.body.visible,true);assert.equal(f.cloth.visible,false);assert.equal(w.lining.visible,false);assert.equal(f.body.skeleton,skeleton);assert.equal(f.body.geometry.attributes.skinWeight,weights);w.setDressed(true);assert.equal(f.body.geometry.index,f.covered);});
test('les réglages sont réversibles et ne touchent pas aux poids du cou',async()=>{const f=fixture(),w=await prepareWardrobe(f),p=f.cloth.geometry.attributes.position,base=p.array.slice();w.ease(3);assert.notDeepEqual(p.array,base);w.ease(0);assert.deepEqual(p.array,base);const neck=f.neck.geometry.attributes.position,original=neck.array.slice(),weight=f.neck.geometry.attributes.skinWeight;const correct=prepareNeck(w);correct(1);assert.deepEqual(neck.array.slice(0,193*3),original.slice(0,193*3));assert.deepEqual(neck.array.slice(-193*3),original.slice(-193*3));assert.equal(f.neck.geometry.attributes.skinWeight,weight);correct(0);assert.deepEqual(neck.array,original);});

test('un cou réellement décalé est redressé sans modifier les nœuds animés ni les poids',async()=>{
 const f=fixture(),w=await prepareWardrobe(f),p=w.neck.geometry.attributes.position;
 for(let row=0;row<13;row++)for(let i=0;i<193;i++){const t=row/12,theta=2*Math.PI*i/192;p.setXYZ(row*193+i,.07*Math.cos(theta),1.397+.038*t,-.014+.036*t+.055*Math.sin(theta));}
 const headBone=w.body.skeleton.bones[0],portrait=new T.Group(),headRoot=new T.Group();
 portrait.name='Portrait_Ahmed';headBone.add(portrait);portrait.add(headRoot);headRoot.add(w.head,w.jaw);
 f.scene.updateMatrixWorld(true);
 const base=p.array.slice(),headPosition=portrait.position.clone(),weights=w.neck.geometry.attributes.skinWeight;
 const correct=prepareNeck(w);correct(1);
 assert.equal(portrait.parent.name,'Correction_cervicale_non_destructive');
 assert.equal(portrait.parent.parent,headBone);assert.equal(w.neck.geometry.attributes.skinWeight,weights);
 assert.deepEqual(p.array.slice(0,193*3),base.slice(0,193*3));
 assert.ok(Math.abs((p.getZ(12*193)-base[12*193*3+2])-portrait.parent.position.z)<1e-6);
 assert.ok(portrait.parent.position.z<-.025&&portrait.parent.position.z>-.04);
 assert.ok(Math.abs(portrait.parent.position.y-.002)<1e-6);
 assert.deepEqual(portrait.position.toArray(),headPosition.toArray());
 correct(0);assert.deepEqual(p.array,base);assert.equal(portrait.parent.position.length(),0);
});

test('la correction utilise le profil réel et ne crée pas de renflement entre les extrémités',()=>{
 const lo={x:.0089,z:.0009,y:1.3923,rx:.05305,rz:.0483},hi={x:.0064,z:.0471,y:1.4272,rx:.0517,rz:.02915};
 const p=neckProfile(lo,hi);assert.equal(p.shift[1],.002);assert.ok(Math.abs(p.shift[2]+.0462)<1e-6);assert.equal(p.upper[1],1.36);
 const a=warpPoint(hi.x,hi.y,hi.z+hi.rz,hi,p.upper,true);
 assert.ok(a[2]>hi.z+hi.rz+.01);
 assert.deepEqual(warpPoint(hi.x,hi.y+.04,hi.z+hi.rz,hi,p.upper,true),[hi.x,hi.y+.04,hi.z+hi.rz]);
 for(let i=0;i<=100;i++){const t=i/100,v=monotoneSegment(.049,.039,-2,2,.04,t);assert.ok(v<=.049+1e-10&&v>=.039-1e-10);}
});

test('le raccord suit la translation animée de la tête sans déplacer la base du cou',async()=>{
 const {prepareUpperSeam}=await import('./atelier-163-neck-motion.js');
 const root=new T.Group(),bone=new T.Bone();root.add(bone);const skeleton=new T.Skeleton([bone]),cols=193,rows=13;
 const p=new Float32Array(cols*rows*3),w=new Float32Array(cols*rows*4),j=new Uint16Array(cols*rows*4),ix=[];
 for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){const k=r*cols+c,a=c*Math.PI*2/(cols-1);p.set([.05*Math.cos(a),1.4+r*.003,.05*Math.sin(a)],k*3);w[k*4]=1;if(r&&c){const i=k-cols-1;ix.push(i,i+1,k,i,k,k-1);}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('skinIndex',new T.BufferAttribute(j,4));g.setAttribute('skinWeight',new T.BufferAttribute(w,4));g.setIndex(ix);g.computeVertexNormals();
 const neck=new T.SkinnedMesh(g,new T.MeshStandardMaterial());root.add(neck);root.updateMatrixWorld(true);neck.bind(skeleton);
 const hg=new T.BufferGeometry();hg.setAttribute('position',new T.BufferAttribute(p.slice(-cols*3),3));const head=new T.Mesh(hg,new T.MeshStandardMaterial()),jaw=new T.Mesh(hg.clone(),new T.MeshStandardMaterial());root.add(head,jaw);root.updateMatrixWorld(true);
 const base=p.slice(),follow=prepareUpperSeam({neck,head,jaw},base,{upper:[1,1],shift:[0,0,0]},{x:0,y:1.436,z:0,rx:.05,rz:.05},cols,rows);
 follow.reset(1);head.position.x=.008;jaw.position.x=.008;root.updateMatrixWorld(true);follow.update();
 assert.ok(Math.abs(g.attributes.position.getX((rows-1)*cols)-base[(rows-1)*cols*3]-.008)<1e-5);
 assert.deepEqual(p.slice(0,cols*3),base.slice(0,cols*3));
 head.position.x=0;jaw.position.x=0;root.updateMatrixWorld(true);follow.update();
 assert.ok(Math.abs(p[(rows-1)*cols*3]-base[(rows-1)*cols*3])<1e-5);
});

test('la peau adjacente utilise une transition locale, réversible et exclut les cheveux',async()=>{
 const {prepareSkinJoin}=await import('./atelier-163-skin-join.js');
 const cols=193,rows=13,positions=new Float32Array(cols*rows*3),normals=new Float32Array(cols*rows*3);
 for(let r=0;r<rows;r++)for(let i=0;i<cols;i++){const a=i*2*Math.PI/(cols-1),j=(r*cols+i)*3;positions.set([.05*Math.cos(a),1.4+r*.003,.05*Math.sin(a)],j);normals.set([Math.cos(a),0,Math.sin(a)],j);}
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(positions,3));geo.setAttribute('normal',new T.BufferAttribute(normals,3));const neck=new T.Mesh(geo,new T.MeshStandardMaterial());
 const skinGeo=new T.BufferGeometry();skinGeo.setAttribute('position',new T.Float32BufferAttribute([.05,1.436,0,.05,1.437,0,.05,1.50,0],3));skinGeo.setAttribute('normal',new T.Float32BufferAttribute([.8,.6,0,.8,.6,0,.8,.6,0],3));
 const mat=new T.MeshStandardMaterial(),skin=new T.Mesh(skinGeo,mat),root=new T.Group();root.add(neck,skin);root.updateMatrixWorld(true);
 const initial=skinGeo.attributes.normal.array.slice(),c=new T.Color(.65,.35,.2),hair=new T.Color(.03,.02,.01),edge=Array.from({length:cols},()=>c);
 const j=prepareSkinJoin(skin,neck,positions,12,cols,i=>i===1?hair:c,edge);
 j.apply(1);assert.equal(j.count,1);assert.notEqual(skin.material,mat);assert.ok(skinGeo.attributes.normal.getX(0)>.99);assert.ok(skinGeo.attributes.neckJoinMask.getX(0)>.99);assert.equal(skinGeo.attributes.neckJoinMask.getX(1),0);assert.equal(skinGeo.attributes.neckJoinMask.getX(2),0);
 const shader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>'};skin.material.onBeforeCompile(shader);
 assert.equal(shader.uniforms.neckJoinStrength.value,1);assert.match(shader.fragmentShader,/vNeckJoinRGB\*neckJoinStrength/);
 j.restore();j.apply(0);assert.deepEqual(skinGeo.attributes.normal.array,initial);assert.equal(skin.material,mat);
});
