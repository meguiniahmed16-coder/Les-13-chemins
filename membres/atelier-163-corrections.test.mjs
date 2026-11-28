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

test('le pont cervical couvre les arêtes réelles et suit exactement le maillage adjacent',async()=>{
 const {planCervicalBridge}=await import('./atelier-163-neck-bridge-plan.js');
 const {prepareCervicalBridge}=await import('./atelier-163-neck-bridge.js');
 const n=8,cols=n+1,ring=Array.from({length:n},(_,i)=>[.05*Math.cos(i*2*Math.PI/n),0,.05*Math.sin(i*2*Math.PI/n)]),points=ring.concat(ring.map(p=>[p[0],.0104,p[2]])).map((p,i)=>[p[0],i<n ? .0004 : p[1],p[2]]),ix=[];
 for(let i=0;i<n;i++){const j=(i+1)%n;ix.push(i,j,n+j,i,n+j,n+i);}
 const plan=planCervicalBridge(i=>points[i],ix,ring);
 assert.equal(plan.strips.length,n);assert.ok(plan.coverage>.999);
 const ng=new T.BufferGeometry(),base=new Float32Array(ring.concat([ring[0]]).flat());
 ng.setAttribute('position',new T.BufferAttribute(base,3));ng.setAttribute('normal',new T.Float32BufferAttribute(ring.concat([ring[0]]).flatMap(p=>[p[0]/.05,0,p[2]/.05]),3));ng.setAttribute('color',new T.Float32BufferAttribute(Array(cols*3).fill(.5),3));ng.setAttribute('uv',new T.Float32BufferAttribute(Array(cols*2).fill(.5),2));
 const neck=new T.Mesh(ng,new T.MeshStandardMaterial({vertexColors:true})),sg=new T.BufferGeometry();sg.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3));sg.setIndex(ix);sg.computeVertexNormals();
 const source=new T.Mesh(sg,new T.MeshStandardMaterial()),root=new T.Group();root.add(neck,source);root.updateMatrixWorld(true);
 const join=prepareCervicalBridge(neck,[source],base,0,cols);assert.ok(join.coverage>.999);assert.equal(join.mesh.visible,false);
 join.set(1);assert.equal(join.mesh.visible,true);const pos=join.mesh.geometry.attributes.position;assert.ok(pos.count>=n*4);
 assert.ok(Array.from({length:pos.count},(_,i)=>pos.getY(i)).some(y=>Math.abs(y-.0004)<1e-6));
 assert.ok(Array.from({length:pos.count},(_,i)=>pos.getY(i)).some(y=>Math.abs(y)<1e-6));
 const before=pos.array.slice();source.position.x=.008;root.updateMatrixWorld(true);join.update();
 let changed=0,unchanged=0;for(let i=0;i<pos.count;i++){if(Math.abs(pos.getX(i)-before[i*3]-.008)<1e-6)changed++;if(Math.abs(pos.getX(i)-before[i*3])<1e-6)unchanged++;}
 assert.equal(changed,n*2);assert.ok(unchanged>=n*2);join.set(0);assert.equal(join.mesh.visible,false);
});

test('les intervalles manquants sont mesurés sans compter deux fois les chevauchements',async()=>{
 const {completeCervicalRing,sampleBoundaryGaps}=await import('./atelier-163-neck-bridge-plan.js');
 const ring=Array.from({length:8},(_,i)=>[Math.cos(i*Math.PI/4)*.05,0,Math.sin(i*Math.PI/4)*.05]);
 const strips=[{source:0,a:0,b:1,path:[0,1]},{source:0,a:0,b:1,path:[.1,.9]},...Array.from({length:6},(_,i)=>({source:0,a:i+2,b:(i+3)%8,path:[i+2,i+3]}))];
 const point=d=>ring[d.index],result=completeCervicalRing(strips,ring,point);
 assert.ok(Math.abs(result.originalCoverage-7/8)<1e-8);assert.equal(result.gaps.length+result.rejected.length,1);
 const fixed=sampleBoundaryGaps([...result.gaps,...result.rejected],[{source:0,a:1,b:2}],ring,point);
 assert.equal(fixed.coverage,1);assert.equal(fixed.unresolved.length,0);assert.ok(fixed.maxError<1e-8);
 const disconnected=sampleBoundaryGaps([...result.gaps,...result.rejected],[],ring,point);
 assert.ok(disconnected.coverage<1);
});
test('une ouverture sans arête adjacente peut être ancrée à un triangle réel',async()=>{
 const {sampleBoundaryGaps}=await import('./atelier-163-neck-bridge-plan.js');
 const ring=[[0,0,0],[.01,0,0],[.01,0,.01],[0,0,.01]],triangle=[[-.002,.0003,-.002],[.014,.0003,-.002],[-.002,.0003,.014]];
 const result=sampleBoundaryGaps([{path:[0,1]}],[],ring,d=>triangle[d.index],.0018,[],[{source:0,a:0,b:1,c:2}]);
 assert.equal(result.unresolved.length,0);assert.equal(result.coverage,1);
 assert.ok(result.patches.every(p=>p.a.c===2&&p.b.c===2));
 assert.ok(Math.abs(result.maxError-.0003)<1e-8);
});

test('le point le plus proche d’une face peut se trouver sur son arête',async()=>{
 const {sampleBoundaryGaps}=await import('./atelier-163-neck-bridge-plan.js');
 const ring=[[0,0,0],[.01,0,0],[.01,0,.01],[0,0,.01]];
 const tri=[[-.002,.0003,.0004],[.014,.0003,.0004],[-.002,.0003,.014]];
 const result=sampleBoundaryGaps([{path:[0,1]}],[],ring,d=>tri[d.index],.0018,[],[{source:0,a:0,b:1,c:2}]);
 assert.equal(result.unresolved.length,0);assert.equal(result.coverage,1);
 assert.ok(result.patches.every(p=>Math.abs(p.a.g)<1e-8&&Math.abs(p.b.g)<1e-8));
 assert.ok(Math.abs(result.maxError-.0005)<1e-8);
});

test('la forme cervicale V27 provient de deux références anatomiques distinctes et conserve les limites de la zone corrigée',async()=>{
 const {DONOR_NECK}=await import('./atelier-163-donor-neck.js');
 const {makeDonorFit}=await import('./atelier-163-donor-fit.js');
 for(const id of ['m','f']){
  const d=DONOR_NECK[id],cols=193,rows=13,base=new Float32Array(cols*rows*3),body=[],ix=[];
  assert.equal(d.sections.length,41);assert.equal(d.sections[0].length,67);
  const b=d.sections[d.baseIndex],h=d.sections.at(-1),u=d.units;
  for(let row=0;row<rows;row++)for(let i=0;i<cols;i++){
   const a=i*Math.PI*2/(cols-1),f=row/(rows-1),r=(b[3+Math.round(i*64/(cols-1))%64]*(1-f)+h[3+Math.round(i*64/(cols-1))%64]*f)*u;
   base.set([Math.cos(a)*r,1.397+f*.038,-.012+f*.035+Math.sin(a)*r],(row*cols+i)*3);
  }
  for(let row=0;row<15;row++)for(let i=0;i<64;i++){const a=i*Math.PI*2/64,section=d.sections[Math.floor(row*d.baseIndex/14)],r=section[3+i]*u;body.push(Math.cos(a)*r,1.337+row*.0042,-.012+Math.sin(a)*r);if(row>0){const j=row*64+i,k=row*64+(i+1)%64;ix.push(j-64,k-64,k,j-64,k,j);}}
  const saved=base.slice(),source=new Float32Array(body),fit=makeDonorFit(id,base,source,new Uint32Array(ix));
  assert.deepEqual(base,saved);assert.equal(fit.adjusted.length,base.length);
  assert.ok(fit.adjusted.every(Number.isFinite));assert.ok(Math.abs(fit.shift[2])<.065);
  assert.deepEqual(fit.mapBody(.12,1.2,.05),[.12,1.2,.05]);assert.deepEqual(fit.mapHead(.02,1.52,.07),[.02,1.52,.07]);
  for(let i=0;i<cols-1;i++){const k=i*3,a=fit.mapBody(base[k],base[k+1],base[k+2]);assert.ok(a.every((x,j)=>Math.abs(x-fit.adjusted[k+j])<1e-6));}
  for(let row=0;row<rows;row++){const k=row*cols*3;assert.deepEqual(fit.adjusted.slice(k,k+3),fit.adjusted.slice(k+(cols-1)*3,k+cols*3));}
 }
});

test('la reconstruction de peau préserve cheveux, lèvres rouges, zones neutres et transparence',async()=>{
 const {rebuildFacePixels,skinConfidence}=await import('./atelier-163-face-texture.js');
 const w=24,h=24,p=new Uint8ClampedArray(w*h*4),hair=[82,45,25,255],lip=[160,52,54,255],eye=[240,240,239,255];
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const rgb=x<3?hair:x>20?eye:y<3?lip:[228+(x%2)*8,163+(x%2)*5,108+(x%2)*4,255];p.set(rgb,(y*w+x)*4);}
 const saved=p.slice(),out=rebuildFacePixels(p,w,h,[.79,.43,.25],3);
 assert.deepEqual(p,saved);assert.ok(out.changed>0);
 for(const [x,y,color] of [[1,12,hair],[10,1,lip],[22,12,eye]])assert.deepEqual(Array.from(out.pixels.slice((y*w+x)*4,(y*w+x)*4+4)),color);
 assert.equal(skinConfidence(82/255,45/255,25/255),0);
 const a=(12*w+12)*4,b=a+4;
 assert.ok(out.pixels[a+2]>p[a+2]);assert.ok(out.pixels[b]!==out.pixels[a]);assert.equal(out.pixels[a+3],255);
});

test('les normales cervicales suivent la surface finale et ne créent pas de couture sur le bord UV',async()=>{
 const {finalCervicalNormals}=await import('./atelier-163-corrections.js');
 const cols=33,rows=13,p=new Float32Array(cols*rows*3),ix=[];
 for(let r=0;r<rows;r++)for(let i=0;i<cols;i++){const a=i*2*Math.PI/(cols-1),radius=.046+.008*(1-r/(rows-1))**2;p.set([Math.cos(a)*radius,r*.003,Math.sin(a)*radius],(r*cols+i)*3);if(r&&i){const j=r*cols+i;ix.push(j-cols-1,j-cols,j,j-cols-1,j,j-1);}}
 const n=finalCervicalNormals(p,new Uint32Array(ix),cols,rows);
 for(let r=0;r<rows;r++){const j=r*cols*3;assert.deepEqual(n.slice(j,j+3),n.slice(j+(cols-1)*3,j+cols*3));}
 for(let i=0;i<p.length;i+=3){assert.ok(Math.abs(Math.hypot(...n.slice(i,i+3))-1)<1e-5);assert.ok(p[i]*n[i]+p[i+2]*n[i+2]>.035);}
});

test('la comparaison privée ne remplace pas les proportions publiées de Marianne',async()=>{
 const {marianneProportions}=await import('./atelier-163-corrections.js');
 const before=marianneProportions(false),after=marianneProportions(true);
 assert.deepEqual(before,{headScale:1.035,drop:.009,width:.92,depth:.94});
 assert.ok(after.headScale>before.headScale&&after.drop>before.drop);
 assert.ok(after.width<before.width&&after.depth<before.depth);
});

test('la variante d’inspection utilise un raccord cervical continu sans affecter la version publiée',async()=>{
 const {marianneProportions}=await import('./atelier-163-corrections.js');
 const {makeDonorFit}=await import('./atelier-163-donor-fit.js');
 const p=marianneProportions(true),cols=193,rows=13,base=new Float32Array(cols*rows*3);
 for(let row=0;row<rows;row++)for(let i=0;i<cols;i++){const theta=i*2*Math.PI/(cols-1),t=row/(rows-1);base.set([Math.cos(theta)*(.053-.008*t),1.392+.035*t,.047*t+Math.sin(theta)*(.050-.020*t)],(row*cols+i)*3);}
 const f=makeDonorFit('f',base,new Float32Array(),new Uint32Array(),cols,rows,p);
 const a=f.target(f.low.y),b=f.target(f.high.y);
 for(let i=0;i<64;i++){const theta=i*2*Math.PI/64;for(let t=.1;t<1;t+=.1){const q=f.target(f.low.y+(f.high.y-f.low.y)*t);assert.ok(Math.abs(q.at(theta)-(a.at(theta)*(1-t)+b.at(theta)*t))<1e-8);}}
 assert.ok(f.adjusted.every(Number.isFinite));assert.equal(marianneProportions(false).continuousThroat,undefined);
});

test('la C7 est appliquée à Marianne entière dans l’atelier et le comparateur conserve le cadrage intégral',async()=>{
 const {readFile}=await import('node:fs/promises');
 const viewer=await readFile(new URL('./atelier-163-viewer.js',import.meta.url),'utf8');
 const html=await readFile(new URL('./atelier-163.html',import.meta.url),'utf8');
 assert.ok(viewer.includes("comparison:id==='f'&&mode!=='avant'"));
 assert.ok(viewer.includes('renderer.clippingPlanes=[]'));
 assert.ok(!viewer.includes('renderer.clippingPlanes=[new T.Plane'));
 for(const id of ["compareBack","compareNape","compareNeck","compareWardrobe"]) {assert.ok(viewer.includes(id));assert.ok(html.includes(`id="${id}"`));}
 assert.ok(html.includes('data-view="nape"'));
});

test('le vêtement FBX restauré conserve exactement le corps et ne reçoit aucun morph de collision',async()=>{
 const f=fixture(),full=f.body.geometry.index,bodyPos=f.body.geometry.attributes.position,bodyBefore=bodyPos.array.slice(),oldPos=f.cloth.geometry.attributes.position.array.slice();
 const names=['V27 Bassin','V27 Tête','V27 Bras D','V27 Avant-bras D','V27 Main D','V27 Bras G','V27 Avant-bras G','V27 Main G','V27 Cuisse D','V27 Jambe D','V27 Pied D','V27 Cuisse G','V27 Jambe G','V27 Pied G','V27 Thorax'];
 const bones=names.map(name=>{const b=new T.Bone();b.name=name.replace(/ /g,'_');f.body.parent.add(b);return b;});
 f.scene.updateMatrixWorld(true);const skeleton=new T.Skeleton(bones);f.body.bind(skeleton);f.cloth.bind(skeleton);
 const rest=new Float32Array(4395*3),position=rest.slice(),joints=new Uint16Array(4395*4),weights=new Float32Array(4395*4),index=new Uint32Array(24993);
 for(let i=0;i<4395;i++){rest.set([Math.sin(i)*.15,.5+i*.0001,Math.cos(i)*.15],i*3);weights[i*4]=1;}
 position.set(rest);position[1]+=.057;for(let i=0;i<index.length;i++)index[i]=i%4395;
 const w=await prepareWardrobe(f,{originalKimono:{rest,position,joints,weights,index}});
 assert.equal(w.originalKimono,true);assert.equal(w.lining,null);assert.notEqual(w.cloth,f.cloth);assert.equal(w.cloth.skeleton,skeleton);
 assert.deepEqual(w.cloth.geometry.attributes.position.array,rest);
 assert.deepEqual(w.cloth.geometry.index.array,index);
 assert.equal(Object.keys(w.cloth.geometry.morphAttributes).length,0);
 w.ease(9);assert.deepEqual(w.cloth.geometry.attributes.position.array,rest);
 for(const dressed of [true,false,true]){w.setDressed(dressed);assert.equal(f.body.geometry.index,full);assert.equal(f.body.geometry.attributes.position,bodyPos);assert.deepEqual(bodyPos.array,bodyBefore);assert.equal(f.cloth.visible,false);assert.equal(w.cloth.visible,dressed);}
 assert.deepEqual(f.cloth.geometry.attributes.position.array,oldPos);
});

test('la subdivision faciale conserve les poids normalisés et les morphes de regard',async()=>{
 const {transferFaceAttributes}=await import('./atelier-163-eye-repair.js');
 const source=new T.BufferGeometry();source.setAttribute('position',new T.Float32BufferAttribute([0,0,0,1,0,0],3));
 source.setAttribute('skinIndex',new T.Uint16BufferAttribute([2,0,0,0,5,0,0,0],4));
 source.setAttribute('skinWeight',new T.Float32BufferAttribute([1,0,0,0,1,0,0,0],4));
 source.morphTargetsRelative=true;source.morphAttributes.position=[new T.Float32BufferAttribute([.1,0,0,.2,0,0],3)];
 source.morphAttributes.position[0].name='RegardG';
 const target=new T.BufferGeometry();target.setAttribute('position',new T.Float32BufferAttribute([.5,0,0],3));
 transferFaceAttributes(source,target,[[[0,.5],[1,.5]]]);
 assert.equal(target.morphTargetsRelative,true);assert.equal(target.morphAttributes.position[0].name,'RegardG');
 assert.ok(Math.abs(target.morphAttributes.position[0].getX(0)-.15)<1e-6);
 assert.deepEqual(Array.from(target.attributes.skinIndex.array).slice(0,2),[2,5]);
 assert.deepEqual(Array.from(target.attributes.skinWeight.array).slice(0,2),[.5,.5]);
});
test('la frontière extérieure des paupières reste attachée au visage lors du clignement',async()=>{
 const {anchorLidOuter,borderLoops}=await import('./atelier-163-eye-repair.js');
 const g=new T.BufferGeometry(),p=[],ix=[],j=[],w=[];
 const n=12;for(let row=0;row<3;row++)for(let i=0;i<n;i++){const a=2*Math.PI*i/n,r=.03+row*.015;p.push(r*Math.cos(a),.45*r*Math.sin(a),.2);j.push(1,0,0,0);w.push(1,0,0,0);}
 for(let row=0;row<2;row++)for(let i=0;i<n;i++){const k=(i+1)%n,a=row*n+i,b=row*n+k,c=(row+1)*n+i,d=(row+1)*n+k;ix.push(a,c,b,b,c,d);}
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('skinIndex',new T.Uint16BufferAttribute(j,4));g.setAttribute('skinWeight',new T.Float32BufferAttribute(w,4));g.setIndex(ix);g.computeVertexNormals();
 g.morphTargetsRelative=true;g.morphAttributes.position=[new T.Float32BufferAttribute(Array(p.length).fill(.01),3)];
 const a=new T.Bone(),b=new T.Bone();a.name='Tête_V18_raccordée';b.name='Paupiere';a.add(b);const s=new T.Skeleton([a,b]),mesh=new T.SkinnedMesh(g,new T.MeshStandardMaterial());mesh.bind(s);
 assert.equal(borderLoops(g).length,2);const r=anchorLidOuter(mesh);assert.equal(r.outer,n);assert.equal(r.inner,n);
 for(let i=0;i<n;i++){assert.equal(g.attributes.skinIndex.getX(i),1);assert.equal(g.attributes.skinWeight.getX(i),1);assert.equal(g.attributes.skinIndex.getX(i+2*n),0);assert.equal(g.attributes.skinWeight.getX(i+2*n),1);assert.equal(g.morphAttributes.position[0].getX(i+2*n),0);}
});
