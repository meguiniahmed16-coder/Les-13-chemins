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
 return {strips,covered,coverage:covered.reduce((s,x)=>s+Math.min(1,x),0)/n};
}
