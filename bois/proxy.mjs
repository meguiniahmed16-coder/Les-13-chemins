import {firstGiftId,displayGift} from './lib/don.mjs';
const backend='https://odeur-du-bois.meguiniahmed16.workers.dev';
export default async function handler(request){
 const url=new URL(request.url);
 const path=url.pathname.slice('/api/creations'.length);
 if(!/^\/(?:catalog|retractation|confirmation|checkout|reservation|cancel|buy\/santal-rose|media\/[a-f0-9-]+\.webp|admin\/(?:catalog|save|stripe|shipped|convert|retractations|accuse))$/.test(path))return new Response(null,{status:404});
 if(!['GET','POST'].includes(request.method))return new Response(null,{status:405});
 if(request.method==='POST'&&(url.origin!=='https://tectonique-des-ames.com'||request.headers.get('origin')!==url.origin))return new Response(null,{status:403});
 const headers=new Headers({origin:url.origin});if(path.startsWith('/admin/'))headers.set('cookie',request.headers.get('cookie')||'');
 if(request.method==='POST')headers.set('content-type','application/json');
 try{
  let body=request.method==='POST'?request.body:undefined;
  if(request.method==='POST'&&['/checkout','/reservation'].includes(path)){
   const reader=request.body?.getReader();if(!reader)return new Response(null,{status:400});
   let size=0;const chunks=[];for(;;){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>2048){await reader.cancel();return new Response(null,{status:413});}chunks.push(value);}
   const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
   const raw=new TextDecoder().decode(bytes);let data;try{data=JSON.parse(raw);}catch{return Response.json({error:'Formulaire invalide.'},{status:400});}
   if(data.piece===firstGiftId)return Response.json({error:'Cette pièce a été donnée. Elle n’est plus disponible.'},{status:409,headers:{'cache-control':'no-store'}});
   body=raw;
  }
  const r=await fetch(backend+path,{method:request.method,headers,body,duplex:'half',redirect:'manual',signal:AbortSignal.timeout(25000)});
  const out=new Headers({'cache-control':'private, no-store','x-content-type-options':'nosniff','netlify-cdn-cache-control':'no-store'});
  for(const k of ['content-type','location'])if(r.headers.has(k))out.set(k,r.headers.get(k));
  if(path==='/catalog'&&r.ok){const data=await r.json();return Response.json({...data,pieces:data.pieces.map(displayGift)},{status:r.status,headers:out});}
  return new Response(r.body,{status:r.status,headers:out});
 }catch{return Response.json({error:'La connexion au catalogue est temporairement indisponible.'},{status:503,headers:{'cache-control':'no-store'}});}
}
export const config={path:'/api/creations/*'};
