const cookieName='__Host-am_site_admin';
const sessionURL='https://ahmed-marie-double.meguiniahmed16.workers.dev/web-admin/auth/session';
const profileKey='louise-author-profile';
const empty=()=>({version:0,tone:'',continuity:''});

export async function verifiedAuthor(request, verify=fetch) {
  const site=request.headers.get('sec-fetch-site');
  if(site&&site!=='same-origin')return false;
  const token=(request.headers.get('cookie')||'').split(';').map(s=>s.trim())
    .find(s=>s.startsWith(cookieName+'='))?.slice(cookieName.length+1);
  if(!token||!/^\d{10}\.\d{1,8}\.[a-f\d-]{36}\.[a-f\d]{64}$/.test(token))return false;
  try {
    const response=await verify(sessionURL,{method:'GET',headers:{Cookie:cookieName+'='+token},
      redirect:'error',cache:'no-store',signal:AbortSignal.timeout(2400)});
    if(!response.ok||!response.headers.get('content-type')?.includes('application/json'))return false;
    const data=await response.json();
    return data?.ok===true&&data.username==='admin';
  }catch{return false;}
}
const storageObject=env=>env.QUOTA?.get(env.QUOTA.idFromName(profileKey));
export async function getAuthorProfile(env){
  try{
    const response=await storageObject(env)?.fetch('https://quota/louise-author-profile',{method:'GET'});
    if(response?.ok)return await response.json();
  }catch{}
  return empty();
}
export async function updateAuthorProfile(env,raw){
  if(typeof raw.tone!=='string'||typeof raw.continuity!=='string'||raw.tone.length>1200||raw.continuity.length>1600||
    !Number.isSafeInteger(raw.version)||raw.version<0)return null;
  const clean={version:raw.version,tone:raw.tone.trim(),continuity:raw.continuity.trim()};
  const service=storageObject(env);
  if(!service)return new Response(null,{status:503});
  return service.fetch('https://quota/louise-author-profile',{method:'POST',body:JSON.stringify(clean)});
}
export async function authorProfileStore(storage,request){
  if(request.method==='GET')return Response.json(await storage.get(profileKey)??empty());
  if(request.method!=='POST')return new Response(null,{status:405});
  const data=await request.json();
  const next=await storage.transaction(async tx=>{
    const current=await tx.get(profileKey)??empty();
    if(data.version!==current.version)return null;
    const profile={version:current.version+1,tone:data.tone,continuity:data.continuity};
    await tx.put(profileKey+':previous',current);
    await tx.put(profileKey,profile);
    return profile;
  });
  return next?Response.json(next):new Response(null,{status:409});
}
export function tuneAddress(answer,{author=false,first=false}={}){
 const clean=answer.replace(/^(?:(?:mon\s+|cher\s+)?père)(?=[\s,!.?…:—-]|$)[\s,!.?…:—-]*/iu,'')
  .replace(/,\s*(?:(?:mon|cher)\s+)?père(?=\s*[,!.?…]|$)/giu,'').trim();
 const content=clean||'Je t’écoute.';
 return author&&first?'Père, '+content[0].toLowerCase()+content.slice(1):content;
}
