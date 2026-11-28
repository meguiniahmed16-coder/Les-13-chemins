// A garment is fitted against the unmodified anatomical surface. All units are metres.
// The solver only returns textile vertices; it never edits skin, indices or the rig.
export function makeBodySurface(positions,normals,indices,cell=.035){
 const grid=new Map(),count=indices.length/3,valid=new Uint8Array(count);
 const key=(x,y,z)=>((x+128)*512+(y+128))*512+z+128;
 for(let t=0;t<count;t++){
  const a=indices[t*3]*3,b=indices[t*3+1]*3,c=indices[t*3+2]*3;
  const ux=positions[b]-positions[a],uy=positions[b+1]-positions[a+1],uz=positions[b+2]-positions[a+2],vx=positions[c]-positions[a],vy=positions[c+1]-positions[a+1],vz=positions[c+2]-positions[a+2];
  if(Math.hypot(uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx)<1e-10)continue;
  valid[t]=1;
  const x0=Math.floor(Math.min(positions[a],positions[b],positions[c])/cell),x1=Math.floor(Math.max(positions[a],positions[b],positions[c])/cell);
  const y0=Math.floor(Math.min(positions[a+1],positions[b+1],positions[c+1])/cell),y1=Math.floor(Math.max(positions[a+1],positions[b+1],positions[c+1])/cell);
  const z0=Math.floor(Math.min(positions[a+2],positions[b+2],positions[c+2])/cell),z1=Math.floor(Math.max(positions[a+2],positions[b+2],positions[c+2])/cell);
  for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++)for(let z=z0;z<=z1;z++){const k=key(x,y,z);let list=grid.get(k);if(!list)grid.set(k,list=[]);list.push(t);}
 }
 const seen=new Uint32Array(count);let stamp=0;
 // Closest point on a triangle, with its true interpolated anatomical normal.
 function nearest(px,py,pz,maxDistance=.09){
  let best=maxDistance*maxDistance,result=null;stamp++;if(stamp===4294967295){seen.fill(0);stamp=1;}
  function tri(t){
   if(seen[t]===stamp||!valid[t])return;seen[t]=stamp;
   const ia=indices[t*3]*3,ib=indices[t*3+1]*3,ic=indices[t*3+2]*3,ax=positions[ia],ay=positions[ia+1],az=positions[ia+2];
   const ux=positions[ib]-ax,uy=positions[ib+1]-ay,uz=positions[ib+2]-az,vx=positions[ic]-ax,vy=positions[ic+1]-ay,vz=positions[ic+2]-az;
   const wx=px-ax,wy=py-ay,wz=pz-az,d1=ux*wx+uy*wy+uz*wz,d2=vx*wx+vy*wy+vz*wz;
   const uu=ux*ux+uy*uy+uz*uz,uv=ux*vx+uy*vy+uz*vz,vv=vx*vx+vy*vy+vz*vz;
   let f=0,g=0;const d3=d1-uu,d4=d2-uv,d5=d1-uv,d6=d2-vv;
   if(d1<=0&&d2<=0){}else if(d3>=0&&d4<=d3){f=1;}else{
    const vc=d1*d4-d3*d2;
    if(vc<=0&&d1>=0&&d3<=0){f=d1/(d1-d3);}
    else if(d6>=0&&d5<=d6){g=1;}
    else {const vb=d5*d2-d1*d6;if(vb<=0&&d2>=0&&d6<=0){g=d2/(d2-d6);}
     else{const va=d3*d6-d5*d4;if(va<=0&&d4-d3>=0&&d5-d6>=0){g=(d4-d3)/((d4-d3)+(d5-d6));f=1-g;}else{const den=va+vb+vc;if(Math.abs(den)<1e-25)return;f=vb/den;g=vc/den;}}}
   }
   const qx=ax+ux*f+vx*g,qy=ay+uy*f+vy*g,qz=az+uz*f+vz*g,dx=px-qx,dy=py-qy,dz=pz-qz,d=dx*dx+dy*dy+dz*dz;
   if(d>=best)return;
   const h=1-f-g;let nx=normals[ia]*h+normals[ib]*f+normals[ic]*g,ny=normals[ia+1]*h+normals[ib+1]*f+normals[ic+1]*g,nz=normals[ia+2]*h+normals[ib+2]*f+normals[ic+2]*g;
   const l=Math.hypot(nx,ny,nz);if(l<1e-8)return;nx/=l;ny/=l;nz/=l;best=d;
   result={x:qx,y:qy,z:qz,nx,ny,nz,distance:Math.sqrt(d),signed:dx*nx+dy*ny+dz*nz};
  }
  const cx=Math.floor(px/cell),cy=Math.floor(py/cell),cz=Math.floor(pz/cell),radius=Math.ceil(maxDistance/cell)+1;
  for(let r=0;r<=radius;r++){
   for(let x=cx-r;x<=cx+r;x++)for(let y=cy-r;y<=cy+r;y++)for(let z=cz-r;z<=cz+r;z++){
    if(r&&Math.max(Math.abs(x-cx),Math.abs(y-cy),Math.abs(z-cz))!==r)continue;
    const list=grid.get(key(x,y,z));if(list)for(const t of list)tri(t);
   }
   // Every triangle intersecting a cell was inserted in that cell. Once the
   // nearest result fits inside the inspected cube, no outside cell is closer.
   const limit=Math.min(px-(cx-r)*cell,(cx+r+1)*cell-px,py-(cy-r)*cell,(cy+r+1)*cell-py,pz-(cz-r)*cell,(cz+r+1)*cell-pz);
   if(limit>=Math.sqrt(best)||limit>=maxDistance)break;
  }
  return result;
 }
 return {nearest};
}
export function fitGarmentRest(surface,source,indices,margin=.006){
 const n=source.length/3,p=source.slice(),neighbours=Array.from({length:n},()=>new Set()),groups=new Map(),root=new Int32Array(n);
 for(let i=0;i<n;i++){const j=i*3,k=[source[j],source[j+1],source[j+2]].map(x=>Math.round(x*100000)).join(',');let r=groups.get(k);if(!r)groups.set(k,r=[]);r.push(i);root[i]=r[0];}
 for(let i=0;i<indices.length;i+=3){const a=root[indices[i]],b=root[indices[i+1]],c=root[indices[i+2]];for(const [u,v] of [[a,b],[b,c],[c,a]])if(u!==v){neighbours[u].add(v);neighbours[v].add(u);}}
 const maxPush=.075;
 const move=(x,y,z)=>{const q=surface.nearest(x,y,z);if(!q||q.signed>=0&&q.distance>=margin)return null;
  const dx=q.x+q.nx*margin-x,dy=q.y+q.ny*margin-y,dz=q.z+q.nz*margin-z,l=Math.hypot(dx,dy,dz);
  if(l>maxPush)return null;return [dx,dy,dz];};
 const delta=new Float32Array(p.length),next=new Float32Array(p.length);
 for(const ids of groups.values()){const i=ids[0],j=i*3,d=move(p[j],p[j+1],p[j+2]);if(d)delta.set(d,j);}
 // Distribute small corrections across neighbouring fabric, preserving folds.
 for(let pass=0;pass<3;pass++){
  next.set(delta);for(const ids of groups.values()){const i=ids[0],j=i*3,adj=neighbours[i];if(!adj.size)continue;
   for(let k=0;k<3;k++){let v=0;for(const a of adj)v+=delta[a*3+k];next[j+k]=delta[j+k]*.65+v/adj.size*.35;}}
  delta.set(next);
 }
 for(const ids of groups.values()){const j=ids[0]*3;for(const i of ids){const k=i*3;p[k]=source[k]+delta[j];p[k+1]=source[k+1]+delta[j+1];p[k+2]=source[k+2]+delta[j+2];}}
 // Reproject after smoothing. Never remove or replace any body triangles.
 for(let pass=0;pass<2;pass++){
  for(const ids of groups.values()){const j=ids[0]*3,d=move(p[j],p[j+1],p[j+2]);if(d)for(const i of ids)for(let k=0;k<3;k++)p[i*3+k]+=d[k];}
  // Triangle-centre clearance catches intersections missed by the vertices.
  if(pass===0){const sums=new Float32Array(p.length),counts=new Uint16Array(n);
   for(let i=0;i<indices.length;i+=3){const a=indices[i]*3,b=indices[i+1]*3,c=indices[i+2]*3,d=move((p[a]+p[b]+p[c])/3,(p[a+1]+p[b+1]+p[c+1])/3,(p[a+2]+p[b+2]+p[c+2])/3);if(!d)continue;
    for(let j=0;j<3;j++){const v=root[indices[i+j]];counts[v]++;for(let k=0;k<3;k++)sums[v*3+k]+=d[k];}}
   for(const ids of groups.values()){const i=ids[0],c=counts[i];if(c)for(const v of ids)for(let k=0;k<3;k++)p[v*3+k]+=sums[i*3+k]/c*.8;}
  }
 }
 let moved=0,maxDisplacement=0;for(let i=0;i<n;i++){const j=i*3,d=Math.hypot(p[j]-source[j],p[j+1]-source[j+1],p[j+2]-source[j+2]);if(d>.0001)moved++;maxDisplacement=Math.max(maxDisplacement,d);}
 return {positions:p,moved,maxDisplacement};
}
