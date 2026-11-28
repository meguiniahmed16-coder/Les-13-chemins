import * as T from 'three';
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
function boundaryLoops(geo){
 const counts=new Map(),ix=geo.index.array;
 for(let i=0;i<ix.length;i+=3){const a=[ix[i],ix[i+1],ix[i+2]];for(let k=0;k<3;k++){const x=a[k],y=a[(k+1)%3],key=Math.min(x,y)+','+Math.max(x,y);counts.set(key,(counts.get(key)||0)+1);}}
 const adj=new Map();for(const [key,n] of counts)if(n===1){const [a,b]=key.split(',').map(Number);if(!adj.has(a))adj.set(a,[]);if(!adj.has(b))adj.set(b,[]);adj.get(a).push(b);adj.get(b).push(a);}
 const loops=[],seen=new Set();for(const a of adj.keys()){if(seen.has(a))continue;const q=[a],loop=[];seen.add(a);while(q.length){const b=q.pop();loop.push(b);for(const i of adj.get(b))if(!seen.has(i)){seen.add(i);q.push(i);}}loops.push(loop);}
 return loops;
}
function sampler(mesh){
 const m=mesh.material,tex=m.userData?.rebuiltFaceTexture||m.map,uv=mesh.geometry.attributes.uv;
 if(!tex?.image||!uv)return null;const im=tex.image,cv=document.createElement('canvas');cv.width=im.width;cv.height=im.height;
 const ct=cv.getContext('2d',{willReadFrequently:true});ct.drawImage(im,0,0);const p=ct.getImageData(0,0,cv.width,cv.height).data,q=new T.Vector2(),c=new T.Color();
 tex.updateMatrix();
 return i=>{q.fromBufferAttribute(uv,i);tex.transformUv(q);const x=clamp(Math.round(q.x*(cv.width-1)),0,cv.width-1),y=clamp(Math.round(q.y*(cv.height-1)),0,cv.height-1),k=(y*cv.width+x)*4;c.setRGB(p[k]/255,p[k+1]/255,p[k+2]/255,T.SRGBColorSpace);return c.clone().multiply(m.color);};
}
export function prepareFaceEdge(patch,surround,{band=.045}={}){
 const geo=patch.geometry,p=geo.attributes.position,n=geo.attributes.normal,loops=boundaryLoops(geo),span=ids=>[0,1].reduce((a,k)=>a*(Math.max(...ids.map(i=>p.array[3*i+k]))-Math.min(...ids.map(i=>p.array[3*i+k]))),1);
 if(!loops.length)throw Error('Contour absent');loops.sort((a,b)=>span(b)-span(a));const outer=loops[0],min=[0,1,2].map(k=>Math.min(...outer.map(i=>p.array[3*i+k]))-.035),max=[0,1,2].map(k=>Math.max(...outer.map(i=>p.array[3*i+k]))+.035),samples=[],cell=.008,grid=new Map();
 const key=(x,y,z)=>x+','+y+','+z;
 const v=new T.Vector3(),q=new T.Vector3(),no=new T.Vector3();
 const samplers=surround.map(sampler),patchSample=sampler(patch);
 if(!patchSample||samplers.some(x=>!x))throw Error('Textures du contour indisponibles');
 for(let j=0;j<surround.length;j++){const mesh=surround[j],a=mesh.geometry.attributes.position,b=mesh.geometry.attributes.normal;
 for(let i=0;i<a.count;i++){v.fromBufferAttribute(a,i);if(v.x<min[0]||v.y<min[1]||v.z<min[2]||v.x>max[0]||v.y>max[1]||v.z>max[2])continue;const k=key(Math.floor(v.x/cell),Math.floor(v.y/cell),Math.floor(v.z/cell));if(!grid.has(k))grid.set(k,[]);grid.get(k).push([j,i]);}}
 function close(v,no){
 const a=Math.floor(v.x/cell),b=Math.floor(v.y/cell),c=Math.floor(v.z/cell);let d=.016**2,best=null;
 for(let x=-2;x<=2;x++)for(let y=-2;y<=2;y++)for(let z=-2;z<=2;z++){for(const [j,i] of grid.get(key(a+x,b+y,c+z))||[]){const g=surround[j].geometry;q.fromBufferAttribute(g.attributes.position,i);const ds=q.distanceToSquared(v);if(ds>=d)continue;const nn=new T.Vector3().fromBufferAttribute(g.attributes.normal,i).normalize();if(nn.dot(no)<.12)continue;d=ds;best={j,i,n:nn,d};}}
 return best;
 }
 const origNormal=n.array.slice(),oldColor=geo.attributes.color,origMat=patch.material;
 const boundary=[];
 for(const i of outer){v.fromBufferAttribute(p,i);no.fromBufferAttribute(n,i).normalize();const hit=close(v,no),a=patchSample(i);if(!hit)continue;const b=samplers[hit.j](hit.i);
 const gain=[a.r,a.g,a.b].map((v,k)=>clamp([b.r,b.g,b.b][k]/Math.max(.018,v),.5,1.9));boundary.push({i,p:v.clone(),gain,n:hit.n,d:Math.sqrt(hit.d)});
 }
 if(!boundary.length)throw Error('Aucune correspondance cutanée');
 const colors=new Float32Array(p.count*3).fill(1),normals=origNormal.slice(),edgeSet=new Map(boundary.map(x=>[x.i,x]));
 for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);no.fromBufferAttribute(n,i).normalize();let best=Infinity,near=[];for(const a of boundary){const d=v.distanceTo(a.p);if(d<best)best=d;if(d<band)near.push([a,d]);}if(best>=band)continue;
 let gain=[0,0,0],normal=new T.Vector3(),sum=0;const exact=edgeSet.get(i);
 if(exact){gain=exact.gain.slice();normal.copy(exact.n);sum=1;}else{for(const [a,d] of near){if(d>best+.016)continue;const w=1/(d+.0025)**2;gain=gain.map((x,k)=>x+w*a.gain[k]);normal.addScaledVector(a.n,w);sum+=w;}gain=gain.map(x=>x/Math.max(1e-9,sum));normal.normalize();}
 const col=patchSample(i),red=col.r>col.g*1.65&&col.g<.24,black=col.r+col.g+col.b<.09;
 const w=exact?1:1-smooth(best/band),cWeight=(red||black)&&!exact?w*.12:w;
 for(let k=0;k<3;k++)colors[i*3+k]=1+(gain[k]-1)*cWeight;
 if(normal.dot(no)>.12){no.lerp(normal,.72*w).normalize().toArray(normals,i*3);}
 }
 const mat=origMat.clone();mat.vertexColors=true;mat.needsUpdate=true;
 function apply(on){patch.material=on?mat:origMat;if(on)geo.setAttribute('color',new T.BufferAttribute(colors,3));else if(oldColor)geo.setAttribute('color',oldColor);else geo.deleteAttribute('color');n.array.set(on?normals:origNormal);n.needsUpdate=true;}
 return {apply,stats:{boundary:outer.length,matched:boundary.length,medianDistance:boundary.map(a=>a.d).sort((a,b)=>a-b)[Math.floor(boundary.length/2)],maxGain:Math.max(...boundary.flatMap(a=>a.gain)),minGain:Math.min(...boundary.flatMap(a=>a.gain))}};
}