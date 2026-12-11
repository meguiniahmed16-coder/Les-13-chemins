const SITE='https://tectonique-des-ames.com';
const BACKEND='https://louise-guide.meguiniahmed16.workers.dev/api/louise-guide';
const responseHeaders={'cache-control':'private, no-store','vary':'Origin, Cookie','x-content-type-options':'nosniff'};
const error=(status,message)=>Response.json({error:message},{status,headers:responseHeaders});
const allowedCookies=/^(?:__Host-am_site_admin|__Host-editor-admin)=/;
export async function forwardLouise(request,send=fetch){
 const url=new URL(request.url);
 const check=request.method==='GET'&&url.searchParams.get('session')==='1';
 if(url.origin!==SITE||(!check&&(request.method!=='POST'||request.headers.get('origin')!==SITE)))
   return error(403,'Ouvre Louise depuis le site.');
 const from=request.headers.get('sec-fetch-site');
 if(!check&&from&&from!=='same-origin')return error(403,'Origine invalide.');
 if(!check&&!request.headers.get('content-type')?.toLowerCase().startsWith('application/json'))return error(415,'Format non pris en charge.');
 const cookie=(request.headers.get('cookie')||'').split(';').map(x=>x.trim()).filter(x=>allowedCookies.test(x)&&x.length<230).join('; ');
 const transport={origin:SITE,'content-type':'application/json','sec-fetch-site':'same-origin',...(cookie?{cookie,'x-louise-session':cookie}:{})};
 try {
  if(check){
   const upstream=await send(BACKEND,{method:'POST',headers:transport,body:JSON.stringify({authorAction:'status'}),redirect:'error',cache:'no-store',signal:AbortSignal.timeout(9000)});
   if(!upstream.ok)return error(503,'Impossible de joindre le contrôle de connexion de Louise.');
   const {author}=await upstream.json();
   if(typeof author!=='boolean')return error(503,'Le contrôle de connexion de Louise n’a pas répondu.');
   return new Response(author?'Louise reconnaît ta session administrateur.':(cookie?'Louise reçoit ta session, mais ne la reconnaît pas.':'Louise ne reçoit pas de session administrateur dans cet onglet.'),{headers:{...responseHeaders,'content-type':'text/plain; charset=utf-8','x-robots-tag':'noindex, nofollow'}});
  }
  const reader=request.body?.getReader();
  if(!reader)return error(400,'La question n’a pas pu être lue.');
  const decoder=new TextDecoder();let length=0,body='';
  for(;;){const {done,value}=await reader.read();if(done)break;length+=value.length;
    if(length>8200){await reader.cancel();return error(413,'Message trop long.');}
    body+=decoder.decode(value,{stream:true});
  }
  body+=decoder.decode();
  const upstream=await send(BACKEND,{method:'POST',headers:transport,body,redirect:'error',cache:'no-store',signal:request.signal});
  const headers=new Headers(responseHeaders);
  for(const key of ['content-type','x-louise-author','x-louise-last-reply','x-louise-journal','x-louise-voice-status','server-timing']){
    const value=upstream.headers.get(key);if(value)headers.set(key,value);
  }
  return new Response(upstream.status===204?null:upstream.body,{status:upstream.status,headers});
 }catch{return error(503,'Louise est momentanément indisponible.');}
}
export default request=>forwardLouise(request);
