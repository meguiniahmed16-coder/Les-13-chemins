// Experimental only: not imported by the viewer; visible seams remain.
import * as T from 'three';
// C10: separate the photographed anterior face from its fused hair.
// The posterior donor is a native anatomical head, not another body.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
export function donorPosition(raw){
 const p=new Float32Array(raw.length);
 for(let i=0;i<raw.length;i+=3){p[i]=raw[i]/10000*3.28-.0085;p[i+1]=(raw[i+1]/10000-1.5410)*3.23+.0372;p[i+2]=(raw[i+2]/10000-.0851)*3.28+.2186;}return p;
}
function faceLimit(x,y){return .132-.055*(1-smooth((y+.36)/.19))+.018*smooth((Math.abs(x)-.12)/.10);}
function skinPixel(r,g,b){return r>104&&g>68&&b>35&&r>g*1.035&&r-g<100&&g-b<75;}
export function filterPortrait(mesh,image,{mobile=false}={}){
 const p=mesh.geometry.attributes.position,uv=mesh.geometry.attributes.uv,ix=mesh.geometry.index.array;
 const n=p.count,keep=new Uint8Array(n),c=image.data,w=image.width,h=image.height,samples=[];
 for(let i=0;i<n;i++){
 const x=p.getX(i),y=p.getY(i),z=p.getZ(i),u=clamp(Math.round(uv.getX(i)*(w-1)),0,w-1),v=clamp(Math.round(uv.getY(i)*(h-1)),0,h-1),k=(v*w+u)*4,r=c[k],g=c[k+1],b=c[k+2],skin=skinPixel(r,g,b);
 const anterior=z>faceLimit(x,y)&&Math.abs(x)<.236&&y<.31;
 const critical=z>.177&&Math.abs(x)<.203&&y<.115;
 // The earlobes are part of the native donor behind this cut. Do not
 // retain the fused earrings or partially scanned ear fragments.
 const earZone=Math.abs(x)>.171&&y>-.205&&y<.135&&z<.177;
 const nt=smooth((y+.340)/.095);
 const neckSkin=y<-.245&&y>-.344&&skin&&Math.abs(x)<.170+.015*nt&&z>-.136-.112*nt&&z<.071+.185*nt;
 const cleanForehead=y<.12||r>150&&g>108&&b>60&&r-g<88;
 const crown=y>.270||(y>.085&&z>.137&&Math.abs(x)<.235);
 keep[i]=(!earZone&&(critical&&y>-.35||anterior&&cleanForehead&&(skin||y<.11)||neckSkin||crown))?1:0;
 if(skin&&z>.20&&y>-.23&&y<-.04&&Math.abs(x)>.11&&Math.abs(x)<.18&&i%7===0)samples.push([r,g,b]);
 }
 const out=new Uint32Array(ix.length);let off=0;
 for(let i=0;i<ix.length;i+=3){const a=ix[i],b=ix[i+1],c=ix[i+2];if(keep[a]&&keep[b]&&keep[c]){out[off++]=a;out[off++]=b;out[off++]=c;}}
 return {index:out.slice(0,off),samples,keep,removed:(ix.length-off)/3};
}
export function buildNativeScalp(raw,indices,skinColor){
 const p=donorPosition(raw),faces=[];
 for(let i=0;i<indices.length;i+=3){const t=[indices[i],indices[i+1],indices[i+2]];if(t.every(j=>{const x=p[3*j],y=p[3*j+1],z=p[3*j+2];return y>-.355&&(z<faceLimit(x,y)+.065||y>.225);}))faces.push(...t);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.setIndex(faces);g.computeVertexNormals();
 const col=new T.Color().setRGB(...skinColor.map(x=>x/255),T.SRGBColorSpace);
 const mat=new T.MeshStandardMaterial({color:col,roughness:.85,side:T.DoubleSide});
 return new T.Mesh(g,mat);
}
export function buildNativeBun(raw,indices,uv,texture){
 const p=donorPosition(raw),n=p.length/3;
 // Preserve the original native hair cap, reduce only the distinct bun
 // and its tie using their original connected components.
 const parent=Int32Array.from({length:n},(_,i)=>i),size=new Int32Array(n).fill(1);
 const find=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
 const join=(a,b)=>{a=find(a);b=find(b);if(a===b)return;if(size[a]<size[b])[a,b]=[b,a];parent[b]=a;size[a]+=size[b];};
 const exact=new Map();for(let i=0;i<n;i++){const key=[raw[3*i],raw[3*i+1],raw[3*i+2]].join(',');if(exact.has(key))join(i,exact.get(key));else exact.set(key,i);}
 for(let i=0;i<indices.length;i+=3){join(indices[i],indices[i+1]);join(indices[i],indices[i+2]);}
 const groups=new Map();for(let i=0;i<n;i++){const k=find(i);groups.set(k,(groups.get(k)||0)+1);}
 const roots=[...groups].sort((a,b)=>b[1]-a[1]).slice(0,2).map(v=>v[0]);
 const tie=[],hair=[];for(let i=0;i<indices.length;i+=3){const a=indices[i],b=indices[i+1],c=indices[i+2];(find(a)===roots[0]?tie:hair).push(a,b,c);}
 for(let i=0;i<n;i++)if(roots.includes(find(i))){p[3*i]=-.0085+(p[3*i]+.0085)*.80;p[3*i+1]=.237+(p[3*i+1]-.22)*.80;p[3*i+2]=-.34+(p[3*i+2]+.37)*.80;}
 const make=(ix,mat)=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('uv',new T.BufferAttribute(Float32Array.from(uv,x=>x/65535),2));g.setIndex(ix);g.computeVertexNormals();return new T.Mesh(g,mat);};
 const group=new T.Group();group.add(make(hair,new T.MeshStandardMaterial({map:texture,roughness:.83,side:T.DoubleSide,alphaTest:.33,color:0xdfc5b1})),make(tie,new T.MeshStandardMaterial({color:0x493023,roughness:.92,side:T.DoubleSide})));
 return group;
}

export function fitScalpToPortrait(raw,indices,skinColor,sources,image){
 const p=donorPosition(raw);
 // Bring the donor's posterior section onto Marianne's real cervical ring.
 // At y=-.3398, the measured back is z=-.12535, not the donor's -.2731.
 for(let i=0;i<p.length;i+=3){const y=p[i+1],z=p[i+2],u=smooth((y+.340)/.145),posterior=smooth((-.006-z)/.20);if(y<-.195){p[i+2]+= .14775*(1-u)*posterior;}}
 const N=180,H=200,y0=-.39,dy=.004,ox=-.0085,oz=-.055,tau=2*Math.PI;
 const radius=new Float32Array(N*H).fill(-1),color=new Uint8Array(N*H*3);
 function coord(x,y,z){let a=Math.atan2(x-ox,z-oz);if(a<0)a+=tau;return [Math.floor(a/tau*N)%N,Math.round((y-y0)/dy),Math.hypot(x-ox,z-oz)];}
 const rgb=image.data,w=image.width,h=image.height;
 for(const {mesh,keep} of sources){const g=mesh.geometry,a=g.attributes.position,uv=g.attributes.uv;
 for(let i=0;i<a.count;i++){if(!keep[i])continue;const x=a.getX(i),y=a.getY(i),z=a.getZ(i),u=clamp(Math.round(uv.getX(i)*(w-1)),0,w-1),v=clamp(Math.round(uv.getY(i)*(h-1)),0,h-1),k=(v*w+u)*4,R=rgb[k],G=rgb[k+1],B=rgb[k+2];if(!skinPixel(R,G,B)||y<-.355||y>.31)continue;const [j,l,r]=coord(x,y,z);if(l<0||l>=H)continue;const q=l*N+j;if(r>radius[q]){radius[q]=r;color.set([R,G,B],q*3);}}}
 const outColor=new Float32Array(p.length),col=new T.Color(),faces=[],base=new T.Color().setRGB(...skinColor.map(v=>v/255),T.SRGBColorSpace);
 let fitted=0,maxMove=0;
 for(let i=0;i<p.length;i+=3){const x=p[i],y=p[i+1],z=p[i+2],[j,l,r]=coord(x,y,z);let dr=0,rr=0,cr=0,cg=0,cb=0,ws=0,best=Infinity;for(let a=-9;a<=9;a++)for(let b=-12;b<=12;b++){const yy=l+b;if(yy<0||yy>=H)continue;const q=yy*N+(j+a+N)%N,s=radius[q];if(s<0)continue;const dist=Math.hypot(a/9,b/12);if(dist>1)continue;best=Math.min(best,dist);const weight=Math.exp(-dist*dist*7);rr+=s*weight;cr+=color[3*q]*weight;cg+=color[3*q+1]*weight;cb+=color[3*q+2]*weight;ws+=weight;}
 col.copy(base);
 if(ws>0&&r>.04){const target=rr/ws-.0018,blend=(1-smooth(best))*(1-smooth((y-.06)/.15))*smooth((y+.3398)/.070);dr=clamp(target-r,-.055,.055)*blend;const s=(r+dr)/r;p[i]=ox+(x-ox)*s;p[i+2]=oz+(z-oz)*s;const q=new T.Color().setRGB(cr/ws/255,cg/ws/255,cb/ws/255,T.SRGBColorSpace);col.lerp(q,1-smooth(best));if(Math.abs(dr)>.0001)fitted++;maxMove=Math.max(maxMove,Math.abs(dr));}
 col.toArray(outColor,i);
 }
 // Only the posterior and the transition band. The original central
 // face is the only rendered surface forward of the cut.
 for(let i=0;i<indices.length;i+=3){const t=[indices[i],indices[i+1],indices[i+2]];if(t.every(j=>{const x=p[j*3],y=p[j*3+1],z=p[j*3+2];return y>-.333&&(z<faceLimit(x,y)+.037||y>.23&&z<.105);}))faces.push(...t);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('color',new T.BufferAttribute(outColor,3));g.setIndex(faces);g.computeVertexNormals();const m=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:.9,side:T.DoubleSide}));return {mesh:m,fitted,maxMove};
}