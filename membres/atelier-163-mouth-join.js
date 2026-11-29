import * as T from 'three';
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),smooth=t=>{t=clamp(t);return t*t*(3-2*t);};
const cell=.008,key=(x,y,z)=>x+','+y+','+z;
function boundary(g){
 const p=g.attributes.position,ids=[],w=new Int32Array(p.count),map=new Map();
 for(let i=0;i<p.count;i++){const k=key(Math.round(p.getX(i)*20000),Math.round(p.getY(i)*20000),Math.round(p.getZ(i)*20000));let j=map.get(k);if(j===undefined){j=ids.length;ids.push(i);map.set(k,j);}w[i]=j;}
 const ix=g.index.array,N=ids.length,edges=new Map();
 for(let i=0;i<ix.length;i+=3){const a=[ix[i],ix[i+1],ix[i+2]];for(let j=0;j<3;j++){const aa=a[j],bb=a[(j+1)%3],x=w[aa],y=w[bb];if(x===y)continue;const k=Math.min(x,y)*N+Math.max(x,y),v=edges.get(k);if(v)v.n++;else edges.set(k,{n:1,a:aa,b:bb,x,y});}}
 const adj=new Map(),rimEdges=[];for(const e of edges.values())if(e.n===1){if(!adj.has(e.x))adj.set(e.x,[]);if(!adj.has(e.y))adj.set(e.y,[]);adj.get(e.x).push(e.y);adj.get(e.y).push(e.x);rimEdges.push(e);}
 const loops=[],seen=new Set();for(const a of adj.keys()){if(seen.has(a))continue;const stack=[a],group=[];seen.add(a);while(stack.length){const b=stack.pop();group.push(b);for(const j of adj.get(b))if(!seen.has(j)){seen.add(j);stack.push(j);}}loops.push(group);}
 return {ids,w,loops,adj,rimEdges};
}
export function repairMouthJoin(mouth,jaw,head){
 const g=mouth.geometry,p=g.attributes.position,n=g.attributes.normal,b=boundary(g),bounds=ids=>[0,1].map(k=>Math.max(...ids.map(j=>p.array[3*b.ids[j]+k]))-Math.min(...ids.map(j=>p.array[3*b.ids[j]+k]))).reduce((a,b)=>a*b,1);
 b.loops.sort((a,b)=>bounds(b)-bounds(a));if(b.loops.length<2)throw Error('Contour des lèvres absent.');
 const outer=new Set(b.loops[0]),inner=new Set(b.loops[1]),added=[];
 // Close the actual tiny missing triangles on the chin, not the mouth aperture.
 for(const l of b.loops.slice(2)){if(l.length!==3||l.some(j=>b.adj.get(j).length!==2))continue;const a=b.ids[l[0]],y=p.getY(a);if(y>-.223||y<-.29)continue;const e=b.rimEdges.find(e=>l.includes(e.x)&&l.includes(e.y));if(!e)continue;const c=b.ids[l.find(j=>j!==e.x&&j!==e.y)];added.push(e.b,e.a,c);}
 const grid=new Map(),all=[jaw,head],nv=new T.Vector3();
 for(let k=0;k<all.length;k++){const a=all[k].geometry.attributes.position;for(let i=0;i<a.count;i++){const x=a.getX(i),y=a.getY(i),z=a.getZ(i);if(x<-.139||x>.151||y<-.288||y>-.064||z<.14)continue;const h=key(Math.floor(x/cell),Math.floor(y/cell),Math.floor(z/cell));if(!grid.has(h))grid.set(h,[]);grid.get(h).push({k,i,x,y,z});}}
 const matches=new Map();
 for(const j of outer){const i=b.ids[j],x=p.getX(i),y=p.getY(i),z=p.getZ(i);let dist=.016**2,best=null;const X=Math.floor(x/cell),Y=Math.floor(y/cell),Z=Math.floor(z/cell);nv.fromBufferAttribute(n,i).normalize();
 for(let a=-2;a<=2;a++)for(let d=-2;d<=2;d++)for(let c=-2;c<=2;c++)for(const e of grid.get(key(X+a,Y+d,Z+c))||[]){const q=(x-e.x)**2+(y-e.y)**2+(z-e.z)**2;if(q>=dist)continue;const nn=all[e.k].geometry.attributes.normal;if(nv.x*nn.getX(e.i)+nv.y*nn.getY(e.i)+nv.z*nn.getZ(e.i)<.25)continue;dist=q;best=e;}
 if(best)matches.set(j,{...best,adjacentIndex:best.i,j,i,d:Math.sqrt(dist)});
 }
 if(matches.size<outer.size*.9)throw Error('Trop peu de points du contour raccordés.');
 const orig=p.array.slice(),originalN=n.array.slice(),skin=g.attributes.skinIndex,weights=g.attributes.skinWeight,js=skin.array.slice(),ws=weights.array.slice(),morphs=g.morphAttributes.position||[],morphBefore=morphs.map(a=>a.array.slice()),headJoint=mouth.skeleton.bones.findIndex(b=>/Tête_V18|Tête V18|Tete_V18/i.test(b.name));if(headJoint<0)throw Error('Os tête manquant');
 const jawBoneMap=jaw.skeleton.bones.map(a=>mouth.skeleton.bones.indexOf(a)),names=mouth.morphTargetDictionary||{},jawNames=jaw.morphTargetDictionary||{},band=.023,normal=new T.Vector3(),targetN=new T.Vector3();let touched=0,maxMove=0;
 for(let i=0;i<p.count;i++){if(inner.has(b.w[i]))continue;let best=matches.get(b.w[i]),dist=best?0:band;
 if(!best){for(const e of matches.values()){const a=e.i,d=Math.hypot(orig[3*i]-orig[3*a],orig[3*i+1]-orig[3*a+1],orig[3*i+2]-orig[3*a+2]);if(d<dist){dist=d;best=e;}}}if(!best)continue;
 const f=1-smooth(dist/band),a=best.i,k=best.k,q=all[k].geometry;
 // 'i' in a match denotes the patch representative; use the saved adjacent index below.
 const j=best.adjacentIndex;
 const sourceN=q.attributes.normal;
 const dx=best.x-orig[3*a],dy=best.y-orig[3*a+1],dz=best.z-orig[3*a+2];p.setXYZ(i,orig[3*i]+dx*f,orig[3*i+1]+dy*f,orig[3*i+2]+dz*f);
 normal.fromArray(originalN,3*i).normalize();targetN.fromBufferAttribute(sourceN,j).normalize();normal.lerp(targetN,f).normalize().toArray(n.array,3*i);maxMove=Math.max(maxMove,Math.hypot(dx,dy,dz)*f);touched++;
 const sum=new Map();if(k===0){const a=q.attributes.skinIndex,w=q.attributes.skinWeight;for(let z=0;z<4;z++){const b=jawBoneMap[a.array[4*j+z]],wgt=w.array[4*j+z]*f;if(b>=0&&wgt>0)sum.set(b,(sum.get(b)||0)+wgt);}}else sum.set(headJoint,f);
 for(let z=0;z<4;z++){const b=skin.array[4*i+z],wgt=weights.array[4*i+z]*(1-f);if(wgt>0)sum.set(b,(sum.get(b)||0)+wgt);}
 const top=[...sum].sort((a,b)=>b[1]-a[1]).slice(0,4),total=top.reduce((s,v)=>s+v[1],0);if(total>0)for(let z=0;z<4;z++){js[4*i+z]=top[z]?.[0]??headJoint;ws[4*i+z]=(top[z]?.[1]??0)/total;}
 for(const [name,mi] of Object.entries(names)){const m=morphs[mi],old=morphBefore[mi];if(!m||!old)continue;const a=k===0?q.morphAttributes.position?.[jawNames[name]]:null;for(let z=0;z<3;z++)m.array[3*i+z]=old[3*i+z]*(1-f)+(a?.array[3*j+z]||0)*f;}
 }
 p.needsUpdate=true;n.needsUpdate=true;g.setAttribute('skinIndex',new T.BufferAttribute(js,4));g.setAttribute('skinWeight',new T.BufferAttribute(ws,4));
 for(const m of morphs)m.needsUpdate=true;
 if(added.length){const ix=new Uint32Array(g.index.count+added.length);ix.set(g.index.array);ix.set(added,g.index.count);g.setIndex(new T.BufferAttribute(ix,1));}
 g.computeBoundingSphere();g.computeBoundingBox();return {rim:outer.size,matched:matches.size,closedTriangles:added.length/3,maxMove,touched};
}
