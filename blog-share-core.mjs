import {createHash,randomUUID} from 'node:crypto';
import {cleanSEOText,blogArticlePath} from './double-backend/blog-seo.js';
export const SITE='https://tectonique-des-ames.com';
const WORKER='https://ahmed-marie-double.meguiniahmed16.workers.dev';
const authUrl=WORKER+'/web-admin/auth/session';
const token=/^__Host-am_site_admin=[a-zA-Z0-9.\-]{1,200}$/;
const idRE=/^[a-zA-Z0-9_-]{1,100}$/;
const privateHeaders={'cache-control':'private, no-store','netlify-cdn-cache-control':'no-store','referrer-policy':'no-referrer','x-content-type-options':'nosniff',vary:'Cookie','x-robots-tag':'noindex'};
const response=(data,status=200)=>Response.json(data,{status,headers:privateHeaders});
const fail=(error,status=400)=>response({error},status);
const key=id=>'cards/'+id;
export const cardUrl=(id,digest)=>SITE+'/api/blog/carte?post='+encodeURIComponent(id)+'&v='+digest;
function jpeg(value,max,precise=false){
 if(typeof value!=='string'||value.length>Math.ceil(max/3)*4||!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(value))throw Error('Image JPEG manquante ou trop volumineuse.');
 const bin=Buffer.from(value.slice(23),'base64');
 if(bin.length<30||bin.length>max||bin[0]!==255||bin[1]!==216||bin.at(-2)!==255||bin.at(-1)!==217||'data:image/jpeg;base64,'+bin.toString('base64')!==value)throw Error('Image JPEG invalide.');
 let i=2,w=0,h=0;
 while(i+4<bin.length){
  if(bin[i++]!==255)break;
  while(bin[i]===255)i++;
  const marker=bin[i++];if(marker===0xda||marker===0xd9)break;
  if(marker>=0xd0&&marker<=0xd7||marker===1)continue;
  const n=bin.readUInt16BE(i);if(n<2||i+n>bin.length)break;
  if([0xc0,0xc1,0xc2].includes(marker)&&n>=8){h=bin.readUInt16BE(i+3);w=bin.readUInt16BE(i+5);break;}
  i+=n;
 }
 if(!w||!h||w>1800||h>1800||(precise&&(w!==1200||h!==630)))throw Error(precise?'La carte doit mesurer exactement 1200 × 630 pixels.':'Le format de la photo est invalide.');
 return bin;
}
export function normalizeCard(raw){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Carte invalide.');
 const title=cleanSEOText(raw.title,150),kicker=cleanSEOText(raw.kicker,65),alt=cleanSEOText(raw.alt,300);
 const seoTitle=cleanSEOText(raw.seoTitle,120),description=cleanSEOText(raw.description,250),socialTitle=cleanSEOText(raw.socialTitle,120),socialDescription=cleanSEOText(raw.socialDescription,250);
 const keywords=[...new Set((Array.isArray(raw.keywords)?raw.keywords:[]).map(x=>cleanSEOText(x,65)).filter(Boolean))].slice(0,12);
 const bg=String(raw.bg||'').toLowerCase();
 const point=v=>Number.isFinite(Number(v))?Math.max(0,Math.min(100,Number(v))):50;
 if(!title||!alt||!/^#[0-9a-f]{6}$/.test(bg))throw Error('Indique un titre, une couleur et une description de la carte.');
 const picture=jpeg(raw.picture,850000),card=jpeg(raw.card,850000,true);
 return {title,kicker,alt,seoTitle,description,socialTitle,socialDescription,keywords,bg,x:point(raw.x),y:point(raw.y),picture:raw.picture,card:raw.card,digest:createHash('sha256').update(card).digest('hex')};
}
async function boundedJSON(request,limit=2500000){
 if(!request.body||Number(request.headers.get('content-length'))>limit)throw Error('Les informations sont trop volumineuses.');
 const reader=request.body.getReader(),chunks=[];let total=0;
 for(;;){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>limit){await reader.cancel();throw Error('Les informations sont trop volumineuses.');}chunks.push(value);}
 try{return JSON.parse(Buffer.concat(chunks,total).toString('utf8'));}catch{throw Error('Les informations de la carte sont invalides.');}
}
async function publicPost(fetcher,id,clock){
 const r=await fetcher(WORKER+'/blog',{method:'POST',headers:{'content-type':'application/json'},body:'{}',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(6000)});
 if(!r.ok||!r.headers.get('content-type')?.includes('application/json'))throw Error('Catalogue public indisponible.');
 const data=await boundedJSON(r,6000000);
 if(!Array.isArray(data.posts))throw Error('Catalogue public indisponible.');
 return data.posts.find(p=>p?.id===id&&typeof p.title==='string'&&typeof p.body==='string'&&(p.status===undefined||p.status==='published')&&Number.isFinite(Date.parse(p.published_at))&&Date.parse(p.published_at)<=clock);
}
export function createCardHandler({store,fetcher=(...args)=>fetch(...args),now=()=>Date.now()}){
 return async request=>{
  const u=new URL(request.url),admin=u.pathname==='/api/admin/blog/partage',publicImage=u.pathname==='/api/blog/carte';
  if(u.origin!==SITE||(!admin&&!publicImage))return fail('Adresse indisponible.',404);
  if(!(admin?['GET','PUT']:['GET','HEAD']).includes(request.method))return fail('Méthode refusée.',405);
  if(request.method==='PUT'&&request.headers.get('origin')!==SITE)return fail('Origine refusée.',403);
  const postId=u.searchParams.get('post')||'';
  if(!idRE.test(postId))return fail('Billet introuvable.',404);
  try{
   if(admin){
    const cookies=(request.headers.get('cookie')||'').split(';').map(x=>x.trim()).filter(x=>token.test(x));
    if(cookies.length!==1)return fail('Connexion administrateur requise.',401);
    const auth=await fetcher(authUrl,{headers:{cookie:cookies[0],origin:SITE},redirect:'error',cache:'no-store',signal:AbortSignal.timeout(6000)});
    if(auth.status===401||auth.status===403)return fail('Connexion administrateur requise.',401);
    if(!auth.ok)return fail('Vérification de la session indisponible.',503);
    if((await auth.json()).ok!==true)return fail('Connexion administrateur requise.',401);
   }
   const post=await publicPost(fetcher,postId,now());
   if(!post)return fail('Ce billet n’est pas publié ou n’est plus disponible.',404);
   const db=store(),address=key(postId);
   if(admin&&request.method==='GET'){
    const existing=await db.getWithMetadata(address,{type:'json'});
    return response({card:existing?.data||null,path:blogArticlePath(post)});
   }
   if(admin){
    let input,sanitized;
    try{input=await boundedJSON(request);sanitized=normalizeCard(input);}catch(e){return fail(e.message);}
    const existing=await db.getWithMetadata(address,{type:'json'});
    if((existing?.data?.revision||null)!==(input.revision||null))return fail('La carte a changé. Recharge-la avant d’enregistrer.',409);
    const updated={...sanitized,revision:randomUUID(),updatedAt:new Date(now()).toISOString()};
    const result=await db.setJSON(address,updated,existing?{onlyIfMatch:existing.etag}:{onlyIfNew:true});
    if(!result.modified)return fail('La carte a changé. Recharge-la avant d’enregistrer.',409);
    const checked=await db.get(address,{type:'json'});
    if(checked?.revision!==updated.revision||checked.digest!==updated.digest)return fail('Enregistrement reçu, relecture non confirmée.',503);
    return response({card:checked,path:blogArticlePath(post)});
   }
   const saved=await db.get(address,{type:'json'});
   if(!saved||!/^[0-9a-f]{64}$/.test(saved.digest)||u.searchParams.get('v')!==saved.digest)return fail('Image introuvable.',404);
   const image=jpeg(saved.card,850000,true);
   if(createHash('sha256').update(image).digest('hex')!==saved.digest)return fail('Image indisponible.',503);
   return new Response(request.method==='HEAD'?null:image,{headers:{'content-type':'image/jpeg','content-length':String(image.length),'cache-control':'no-store','netlify-cdn-cache-control':'no-store','x-content-type-options':'nosniff'}});
  }catch{return fail('Service de partage momentanément indisponible.',503);}
 };
}
// Public article supplies a previously verified published post ID.
export async function publishedCardMetadata(db,id){
 if(!idRE.test(id||''))return null;
 const card=await db.get(key(id),{type:'json'});
 if(!card||typeof card.digest!=='string'||!/^[0-9a-f]{64}$/.test(card.digest))return null;
 return {image:{url:cardUrl(id,card.digest),alt:cleanSEOText(card.alt,300),width:1200,height:630,type:'image/jpeg'},title:cleanSEOText(card.seoTitle,120),description:cleanSEOText(card.description,250),socialTitle:cleanSEOText(card.socialTitle,120),socialDescription:cleanSEOText(card.socialDescription,250),keywords:Array.isArray(card.keywords)?card.keywords.map(k=>cleanSEOText(k,65)).filter(Boolean).slice(0,12):[],updatedAt:card.updatedAt};
}
