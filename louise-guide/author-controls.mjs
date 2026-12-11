const profileKey='louise-author-profile';
const empty=()=>({version:0,tone:'',continuity:''});
const canonicalSite='https://tectonique-des-ames.com';
const verifiers=[
 {name:'__Host-am_site_admin',format:/^\d{10}\.\d{1,8}\.[a-f\d-]{36}\.[a-f\d]{64}$/,url:'https://ahmed-marie-double.meguiniahmed16.workers.dev/web-admin/auth/session',check:d=>d?.ok===true&&d.username==='admin'},
 {name:'__Host-editor-admin',format:/^[a-f\d]{64}$/,url:'https://tectonique-des-ames.com/.netlify/functions/editor?action=owner-session',check:d=>d?.ok===true}
];
export async function verifiedAuthor(request,verify=fetch,admin){
 const site=request.headers.get('sec-fetch-site');
 if(site&&site!=='same-origin')return false;
 // Netlify reconstitue cet en-tête à partir des seuls cookies auteur avant l’appel.
 // Même transmis séparément, le jeton doit toujours être validé par le serveur d’authentification.
 const cookies=[request.headers.get('x-louise-session'),request.headers.get('cookie')].filter(s=>s&&s.length<500).join(';').split(';').map(s=>s.trim());
 const checks=verifiers.flatMap(v=>{
  const token=cookies.find(s=>s.startsWith(v.name+'='))?.slice(v.name.length+1);
  if(!token||!v.format.test(token))return [];
  return [(async()=>{
   try{
    const init={method:'GET',headers:{Cookie:v.name+'='+token,Origin:canonicalSite},redirect:'error',cache:'no-store',signal:AbortSignal.timeout(5200)};
    const r=v.name==='__Host-am_site_admin'&&admin?.fetch
     ? await admin.fetch(new Request(v.url,init))
     : await verify(v.url,init);
    return r.ok&&r.headers.get('content-type')?.includes('application/json')&&v.check(await r.json());
   }catch{return false;}
  })()];
 });
 return (await Promise.all(checks)).includes(true);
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
 const clean=answer.replace(/^(?:(?:bonjour|salut|bonsoir)[,\s]+)?(?:(?:mon\s+|cher\s+)?père)(?=[\s,!.?…:—-]|$)[\s,!.?…:—-]*/iu,'')
  .replace(/,\s*(?:(?:mon|cher)\s+)?père(?=\s*[,!.?…]|$)/giu,'').trim();
 const content=clean||'Je t’écoute.';
 return author&&first?'Bonjour père. '+content[0].toLocaleUpperCase('fr')+content.slice(1):content;
}
