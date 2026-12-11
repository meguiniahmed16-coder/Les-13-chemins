const callKey='louise-author-call-session';
const ttl=3*60_000;
const validId=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
const hex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
const encoder=new TextEncoder();
const callStore=env=>env.QUOTA?.get(env.QUOTA.idFromName(callKey));
async function stored(env,token,origin,action){
 if(!validId(token))return false;
 const hash=hex(new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(token))));
 try{
  return (await callStore(env)?.fetch('https://quota/louise-call-identity',{method:'POST',
    body:JSON.stringify({hash,origin,action})}))?.status===204;
 }catch{return false;}
}
export async function beginAuthorCall(env,origin){
 const token=hex(crypto.getRandomValues(new Uint8Array(32)));
 return await stored(env,token,origin,'start')?token:null;
}
export async function hasAuthorCall(env,token,origin){
 return stored(env,token,origin,'check');
}
export async function authorCallIdentityStore(storage,request,now=Date.now()){
 if(request.method!=='POST')return new Response(null,{status:405});
 const {hash,origin,action}=await request.json();
 if(!validId(hash)||typeof origin!=='string'||!['start','check'].includes(action))return new Response(null,{status:400});
 const key='sessions';
 if(action==='check'){
  const rows=await storage.get(key)??[];
  return new Response(null,{status:rows.some(r=>r.hash===hash&&r.origin===origin&&r.expires>now)?204:401});
 }
 await storage.transaction(async tx=>{
  const rows=await tx.get(key)??[];
  await tx.put(key,[...rows.filter(r=>r.expires>now).slice(-15),{hash,origin,expires:now+ttl}]);
 });
 return new Response(null,{status:204});
}
