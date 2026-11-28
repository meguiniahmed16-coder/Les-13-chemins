// Connect each real boundary edge to the original neck ring, including every
// intervening ring vertex. No invented skin strip or change to the source rig.
export function planCervicalBridge(points,triangles,ring,tolerance=.0016){
 const n=ring.length,canonical=new Map(),edges=new Map(),matches=new Map(),pointsById=new Map();
 const ry=ring.reduce((s,p)=>s+p[1],0)/n;
 const xyz=i=>{let p=pointsById.get(i);if(!p){p=points(i);pointsById.set(i,p);}return p;};
 function weld(i){const p=xyz(i),k=p.map(x=>Math.round(x*100000)).join(',');let v=canonical.get(k);if(v===undefined){v=canonical.size;canonical.set(k,v);}return v;}
 function match(i){if(matches.has(i))return matches.get(i);const p=xyz(i);if(Math.abs(p[1]-ry)>.0032){matches.set(i,null);return null;}
  let best=tolerance*tolerance,at=null;for(let j=0;j<n;j++){const a=ring[j],b=ring[(j+1)%n],d=b.map((x,k)=>x-a[k]),w=p.map((x,k)=>x-a[k]),l=d.reduce((s,x)=>s+x*x,0);if(l<1e-15)continue;const t=Math.max(0,Math.min(1,d.reduce((s,x,k)=>s+x*w[k],0)/l)),q=w.reduce((s,x,k)=>s+(x-d[k]*t)**2,0);if(q<best){best=q;at=(j+t)%n;}}
  matches.set(i,at);return at;
 }
 for(let i=0;i<triangles.length;i+=3){
  const a=triangles[i],b=triangles[i+1],c=triangles[i+2];
  for(const [u,v] of [[a,b],[b,c],[c,a]]){const p=xyz(u),q=xyz(v);if(Math.abs(p[1]-ry)>.0032||Math.abs(q[1]-ry)>.0032)continue;const k1=weld(u),k2=weld(v);if(k1===k2)continue;const key=k1<k2?k1+','+k2:k2+','+k1;const e=edges.get(key);if(e)e.count++;else edges.set(key,{a:u,b:v,count:1});}
 }
 const strips=[],covered=new Float32Array(n);
 for(const e of edges.values()){if(e.count!==1)continue;let a=e.a,b=e.b,s=match(a),t=match(b);if(s===null||t===null)continue;let span=t-s;while(span>n/2)span-=n;while(span< -n/2)span+=n;if(Math.abs(span)>n/7||Math.abs(span)<1e-5)continue;if(span<0){[a,b]=[b,a];[s,t]=[t,s];span=-span;}t=s+span;
  const path=[s];for(let j=Math.floor(s)+1;j<t-1e-7;j++)path.push(j);path.push(t);
  for(let j=0;j<path.length-1;j++){const k=Math.floor((path[j]+path[j+1])*.5)%n;covered[k]+=path[j+1]-path[j];}
  strips.push({a,b,path});
 }
 return {strips,covered,boundaries:[...edges.values()].filter(e=>e.count===1).map(({a,b})=>({a,b})),surfaceEdges:[...edges.values()].map(({a,b})=>({a,b})),coverage:covered.reduce((s,x)=>s+Math.min(1,x),0)/n};
}

// Measure the union of real edge intervals, not the sum of overlaps.
// Close small remaining intervals with triangles anchored to the two actual
// neighbouring endpoints. Large or disconnected gaps are never guessed.
export function completeCervicalRing(strips,ring,pointFor,{maxSpan=10,maxDistance=.018}={}){
 const n=ring.length,intervals=[];
 for(const s of strips){const start=((s.path[0]%n)+n)%n,span=s.path.at(-1)-s.path[0];if(span<=1e-7||span>=n/2)continue;for(const delta of [-n,0,n])intervals.push({s:start+delta,e:start+span+delta,a:s.a,b:s.b,source:s.source});}
 if(!intervals.length)return {gaps:[],rejected:[],originalCoverage:0,coverage:0};
 intervals.sort((a,b)=>a.s-b.s||b.e-a.e);
 const union=[];
 for(const v of intervals){const u=union.at(-1);if(!u||v.s>u.e+1e-7)union.push({s:v.s,e:v.e,left:v,right:v});else if(v.e>u.e){u.e=v.e;u.right=v;}}
 const gaps=[],rejected=[];
 const pathFor=(a,b)=>{const path=[a];for(let j=Math.floor(a)+1;j<b-1e-7;j++)path.push(j);path.push(b);return path;};
 for(let i=0;i<union.length-1;i++){
  const left=union[i],right=union[i+1],a=left.e,b=right.s;
  if(a<0||a>=n||b-a<1e-7)continue;
  const A={source:left.right.source,index:left.right.b},B={source:right.left.source,index:right.left.a},p=pointFor(A),q=pointFor(B),distance=Math.hypot(...p.map((x,k)=>x-q[k]));
  const item={A,B,path:pathFor(a,b),distance,span:b-a};
  if(b-a<=maxSpan&&distance<=maxDistance)gaps.push(item);else rejected.push(item);
 }
 // Every periodic gap is counted once even if it crosses the index-zero seam.
 const uncovered=[...gaps,...rejected].reduce((s,g)=>s+g.span,0);
 return {gaps,rejected,originalCoverage:Math.max(0,1-uncovered/n),coverage:Math.max(0,1-rejected.reduce((s,g)=>s+g.span,0)/n)};
}

// Resolve gaps from nearby *real* edges, sampled with a bounded spatial error.
// Every anchor is an exact linear combination of two original vertices.
export function sampleBoundaryGaps(intervals,boundaries,ring,pointFor,maxError=.0018,surfaceEdges=[],surfaceTriangles=[]){
 const n=ring.length,make=e=>({...e,p:pointFor({source:e.source,index:e.a}),q:pointFor({source:e.source,index:e.b})}),edges=boundaries.map(make),fallback=surfaceEdges.map(make),faces=surfaceTriangles.map(e=>({...e,p:pointFor({source:e.source,index:e.a}),q:pointFor({source:e.source,index:e.b}),r:pointFor({source:e.source,index:e.c})}));
 const at=t=>{const v=((t%n)+n)%n,i=Math.floor(v),f=v-i;return ring[i].map((x,k)=>x*(1-f)+ring[(i+1)%n][k]*f);};
 function anchor(t){const p=at(t);let best=null,d2=maxError*maxError;
  for(const e of edges.concat(fallback)){const v=e.q.map((x,k)=>x-e.p[k]),w=p.map((x,k)=>x-e.p[k]),l=v.reduce((s,x)=>s+x*x,0);if(l<1e-16)continue;
   const a=Math.max(0,Math.min(1,v.reduce((s,x,k)=>s+x*w[k],0)/l)),d=w.reduce((s,x,k)=>s+(x-a*v[k])**2,0);
   if(d<=d2){d2=d;best={source:e.source,a:e.a,b:e.b,f:a,t,error:Math.sqrt(d)};}
  }
  if(!best){for(const e of faces){
   const dx=p[0],dy=p[1],dz=p[2];
   // Reject triangles farther than the search radius using their AABB.
   if(dx<Math.min(e.p[0],e.q[0],e.r[0])-maxError||dx>Math.max(e.p[0],e.q[0],e.r[0])+maxError||dy<Math.min(e.p[1],e.q[1],e.r[1])-maxError||dy>Math.max(e.p[1],e.q[1],e.r[1])+maxError||dz<Math.min(e.p[2],e.q[2],e.r[2])-maxError||dz>Math.max(e.p[2],e.q[2],e.r[2])+maxError)continue;
   const u=e.q.map((x,k)=>x-e.p[k]),v=e.r.map((x,k)=>x-e.p[k]),w=p.map((x,k)=>x-e.p[k]);
   const dot=(a,b)=>a.reduce((s,x,k)=>s+x*b[k],0),uu=dot(u,u),uv=dot(u,v),vv=dot(v,v),wu=dot(w,u),wv=dot(w,v),den=uu*vv-uv*uv;
   function consider(f,g){
    const d=w.reduce((s,x,k)=>s+(x-f*u[k]-g*v[k])**2,0);
    if(d<=d2){d2=d;best={source:e.source,a:e.a,b:e.b,c:e.c,f,g,t,error:Math.sqrt(d)};}
   }
   // A plane projection alone misses the closest point when it lies
   // outside the face. Check all three finite edges as well.
   if(den>1e-22){const f=(wu*vv-wv*uv)/den,g=(wv*uu-wu*uv)/den;if(f>=0&&g>=0&&f+g<=1)consider(f,g);}
   const clamp=x=>Math.max(0,Math.min(1,x));
   if(uu>1e-20)consider(clamp(wu/uu),0);
   if(vv>1e-20)consider(0,clamp(wv/vv));
   const d=v.map((x,k)=>x-u[k]),z=w.map((x,k)=>x-u[k]),dd=dot(d,d);if(dd>1e-20){const q=clamp(dot(z,d)/dd);consider(1-q,q);}
  }}
  return best;
 }
 const patches=[],unresolved=[];
 for(const gap of intervals){const start=gap.path[0],end=gap.path.at(-1),times=[start];for(let t=Math.floor(start*2)/2+.5;t<end-1e-7;t+=.5)times.push(t);times.push(end);
  const samples=times.map(anchor);
  for(let i=0;i<times.length-1;i++){const a=samples[i],b=samples[i+1];if(!a||!b){unresolved.push({span:times[i+1]-times[i],t:times[i]});continue;}patches.push({a,b,path:[a.t,b.t]});}
 }
 return {patches,unresolved,coverage:Math.max(0,1-unresolved.reduce((s,x)=>s+x.span,0)/n),maxError:Math.max(0,...patches.flatMap(p=>[p.a.error,p.b.error]))};
}
