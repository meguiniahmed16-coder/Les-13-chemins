import {randomUUID} from 'node:crypto';
import {getStore} from '@netlify/blobs';
import {blogArticlePath,readBlogSEO} from './double-backend/blog-seo.js';
import {films} from './films-data.mjs';

const origin='https://tectonique-des-ames.com';
const worker='https://ahmed-marie-double.meguiniahmed16.workers.dev';
const publicPath='/api/menus',adminPath='/api/admin/menus';
const cookie=/^__Host-am_site_admin=[A-Za-z0-9.\-]{1,200}$/;
const reId=/^[A-Za-z0-9_-]{1,100}$/;
const format=new Set(['links','dropdown','accordion']),placement=new Set(['navigation','page']);
const sourceKinds=new Set(['manual','category','keyword']);
export const menuIcons=Object.freeze(['book','audio','game','film','map','home','star','person','bag','link','menu','mail']);
const iconSet=new Set(menuIcons);
const maxMenus=20,maxItems=24,recordKey='layout-v1',maxBody=256_000;
const own=(o,k)=>Object.hasOwn(o,k);
const plain=(s,n)=>typeof s==='string'&&s.length<=n&&!/[\u0000-\u001f\u007f<>]/u.test(s)?s.trim().replace(/\s+/gu,' '):'';
const fold=s=>(typeof s==='string'?s:'').toLowerCase().replace(/œ/g,'oe').replace(/æ/g,'ae').normalize('NFD').replace(/\p{M}/gu,'').replace(/[^a-z0-9]+/g,' ').trim();
const obj=o=>o&&typeof o==='object'&&!Array.isArray(o);
const safeId=id=>typeof id==='string'&&reId.test(id);
const viewHeaders={'cache-control':'private, no-store','cdn-cache-control':'no-store','netlify-cdn-cache-control':'no-store','x-content-type-options':'nosniff'};
const reply=(data,status=200,admin=true)=>Response.json(data,{status,headers:{
 ...viewHeaders,...(admin?{'x-robots-tag':'noindex, nofollow',vary:'Cookie'}:{})
}});
const fail=(error,status)=>reply({error},status);
const primary='navigation-principale';
const stopWordKeys=/^(?:token|code|coupon|email|key|secret|invite|session|signature|sig|auth|password|checkout|stripe|preview|auteur|edit)$/i;
// No URL values from secrets, account, checkout or preview routes can enter public navigation.
const allowedParameters=new Set(['niveau','plateau','scene','vue','extrait','film','piece','rubrique','billet']);
const deniedPath=/^\/(?:admin(?:[^/]*)(?:\/|$)|api(?:\/|$)|editeurs(?:[.\/]|$)|membres?(?:[.\/\-]|$)|salon-invite(?:[.\/]|$)|espace-editeur(?:[.\/]|$)|checkout(?:[.\/]|$)|login(?:[.\/]|$)|connexion(?:[.\/]|$)|paiement(?:[.\/]|$)|\.netlify(?:\/|$))/i;
const staticPages=[
 ['Accueil','/'],['Le voyage','/jeu'],['Le Carnet','/ahmed-marie.html#blog'],['Soutenir','/soutien.html'],['L’odeur du bois','/l-odeur-du-bois.html'],
 ['Les films','/films/'],['L’auteur','/auteur.html'],['Le Salon en 3D','/salon-3d/'],['Le livre','/le-livre.html'],['Les cartes','/carte.html'],
 ['Les extraits du manuscrit','/lecture.html'],['Présentation du projet','/presentation.html'],['Parcours pour les éditeurs','/parcours-editeurs.html'],
 ['Dialogues publiés','/dialogues.html'],['L’atelier des coulisses','/atelier-fabrication.html'],['La Voix des chemins','/podcast/'],
 ['Le Journal des chemins','/journal/'],['Contact','/contact.html'],['La prière à deux voix','/extrait-chemin-de-compostelle.html'],['Le ciel s’est refermé','/extrait-sarajevo.html'],
 ['Lectures hors connexion','/extraits-a-emporter.html'],['Les Marmousets','/arcade-marmousets.html'],['Le départ du lycée','/arcade-a410.html'],
 ['Barcelone','/arcade-catalogne-3d.html'],['Sarajevo','/sarajevo-v31/'],['Le déménagement','/jeu-demenagement.html'],
 ['Mentions légales','/mentions-legales.html'],['Confidentialité','/confidentialite.html']
];
const categories=[
 {title:'Préparer le chemin de Compostelle',href:'/blog/preparer-chemin-de-compostelle/',aliases:['Préparer Compostelle','Guide du pèlerin vagabond','Compostelle'],posts:['lenteur-chemin-de-compostelle']},
 {title:'Les notes d’atelier sur le Salon en 3D',href:'/blog/salon-3d/',aliases:['Salon en 3D','Les notes d’atelier','Notes du Salon en 3D'],posts:['le-salon-en-3d']}
];
const categoryKey=value=>{
 const k=fold(value);
 return fold(categories.find(c=>[c.title,c.href,c.href.split('/').filter(Boolean).at(-1),...c.aliases].map(fold).includes(k))?.title||value);
};
const defaultDraft=()=>({
 menus:[{id:primary,title:'Menu principal',icon:'menu',format:'links',placement:'navigation',page:'',source:{kind:'manual',value:''},
 items:[
  ['voyage','Le voyage','/jeu','map'],['blog','Blog','/ahmed-marie.html#blog','book'],['support','Soutenir','/soutien.html','star'],
  ['atelier','L’odeur du bois','/l-odeur-du-bois.html','bag'],['films','Les films','/films/','film'],['auteur','L’auteur','/auteur.html','person']
 ].map(([id,title,href,icon])=>({id,title,href,icon}))}]
});
const empty=()=>({menus:[]});
function rawURL(text){
 if(typeof text!=='string'||text.length>220||!text.trim()||text!==text.trim()
   ||/[\x00-\x20\x7f\\]/u.test(text)||text.startsWith('//')||/%(?:00|2e|2f|5c)/i.test(text)
   ||!/^\/(?!\/)|^https:\/\/tectonique-des-ames\.com\//i.test(text))return null;
 try{
  const u=new URL(text,origin);
  if(u.origin!==origin||u.username||u.password||deniedPath.test(u.pathname))return null;
  if(u.hash&&!/^#[a-zA-Z0-9][a-zA-Z0-9_.:\-]{0,80}$/.test(u.hash))return null;
  for(const [k,v] of u.searchParams){
   if(stopWordKeys.test(k)||!allowedParameters.has(k)||!v||!/^[-a-zA-Z0-9_]{1,100}$/.test(v)||u.searchParams.getAll(k).length!==1)return null;
  }
  return u;
 }catch{return null;}
}
function pageKey(path) {
 return path==='/'?'/':path.replace(/(?:\/index\.html|\.html|\/)$/i,'');
}
function publicURL(text,catalog){
 const u=rawURL(text);
 if(!u||!catalog.some(c=>{const base=rawURL(c.href);return base&&pageKey(base.pathname)===pageKey(u.pathname);} ))return null;
 return u.pathname+u.search+u.hash;
}
function tags(values){
 const entries=Array.isArray(values)?values:typeof values==='string'?values.split(/[;,]/u):[];
 return [...new Set(entries.slice(0,30).map(s=>plain(s,90)).filter(Boolean))];
}
function readMetadata(post){
 let data=post.content_json;
 try{if(typeof data==='string')data=JSON.parse(data);}catch{data={};}
 return obj(data)?data:{};
}
function postCatalog(raw,now){
 return (Array.isArray(raw)?raw:[]).filter(p=>
  obj(p)&&safeId(p.id)&&(p.status===undefined||p.status==='published')&&
  Number.isFinite(Date.parse(p.published_at))&&Date.parse(p.published_at)<=now&&plain(p.title,180)
 ).sort((a,b)=>Date.parse(b.published_at)-Date.parse(a.published_at)).slice(0,450).flatMap(post=>{
  const seo=readBlogSEO(post.content_json),href=blogArticlePath(post,seo);
  if(!rawURL(href))return [];
  const data=readMetadata(post),slug=href.split('/').filter(Boolean).at(-1);
  const knownCategories=categories.filter(c=>c.posts.includes(post.id)||c.posts.includes(slug)).map(c=>c.title);
  const text=[post.title,seo.title,seo.description,typeof post.body==='string'?post.body.slice(0,42000):''].filter(Boolean).join(' ');
  const explicit=tags([...tags(post.keywords),...tags(data.keywords),...tags(data.tags),...tags(data.seo?.keywords)]);
  const words=[...new Set(fold(text).split(' ').filter(w=>w.length>=3&&!/^\d+$/.test(w)))];
  return [{
   row:{title:plain(post.title,180),href,kind:'post',categories:tags([...knownCategories,...tags(post.categories),...tags(post.category),...tags(data.categories),...tags(data.category)]),keywords:tags([...explicit,...words.slice(0,30)])},
   search:fold(text+' '+explicit.join(' '))
  }];
 });
}
function buildCatalog(extra,posts,now){
 const chosen=new Map();
 function add(row){
  const u=rawURL(row?.href),title=plain(row?.title,180);
  if(u&&title&&['page','post','category'].includes(row.kind)){
   const href=u.pathname+u.search+u.hash;
   if(!chosen.has(href))chosen.set(href,{title,href,kind:row.kind,...(row.categories?.length?{categories:tags(row.categories)}:{}),...(row.keywords?.length?{keywords:tags(row.keywords)}:{})});
  }
 }
 for(const [title,href] of [...staticPages,...films.map(f=>[f.title,'/films/'+f.slug+'/'])])add({title,href,kind:'page'});
 for(const c of categories)add({title:c.title,href:c.href,kind:'category',keywords:c.aliases});
 // The integration may pass trusted public build-time page labels/sitemap entries.
 for(const row of Array.isArray(extra)?extra.slice(0,350):[])if(['page','category'].includes(row?.kind))add(row);
 const published=postCatalog(posts,now);
 for(const p of published)add(p.row);
 return {items:[...chosen.values()],search:new Map(published.map(i=>[i.row.href,i.search]))};
}
export function normalizeMenus(rows,catalog,{publish=false,allowUnavailable=false}={}){
 if(!Array.isArray(rows)||rows.length>maxMenus)return null;
 const ids=new Set(),out=[];
 for(const raw of rows){
  if(!obj(raw)||!safeId(raw.id)||ids.has(raw.id)||!format.has(raw.format)||!placement.has(raw.placement)||!iconSet.has(raw.icon)||!obj(raw.source)||!sourceKinds.has(raw.source.kind)||!Array.isArray(raw.items)||raw.items.length>maxItems)return null;
  const title=plain(raw.title,90);
  const value=raw.source.kind==='manual'?'':plain(raw.source.value,100);
  if(!title||raw.source.kind!=='manual'&&!value)return null;
  if(raw.id===primary&&(raw.placement!=='navigation'||raw.format!=='links'||raw.source.kind!=='manual'))return null;
  let page='';
  if(raw.placement==='page'){
   page=publicURL(raw.page,catalog);
   if(!page)return null;
   const url=rawURL(page);
   if(url.search)return null;
   page=url.pathname;
  }
  const items=[],itemIds=new Set(),hrefs=new Set();
  for(const item of raw.items){
   if(!obj(item)||!safeId(item.id)||itemIds.has(item.id)||!iconSet.has(item.icon))return null;
   const href=publicURL(item.href,catalog),label=plain(item.title,180);
   if(!href&&allowUnavailable&&label&&rawURL(item.href))continue;
   if(!href||!label||hrefs.has(href))return null;
   itemIds.add(item.id);hrefs.add(href);
   items.push({id:item.id,title:label,href,icon:item.icon});
  }
  if(publish&&raw.source.kind==='manual'&&!items.length&&raw.id===primary)return null;
  ids.add(raw.id);out.push({id:raw.id,title,icon:raw.icon,format:raw.format,placement:raw.placement,page,source:{kind:raw.source.kind,value},items});
 }
 return out;
}
export function resolveMenus(rows,catalog,search=new Map()){
 return rows.map(menu=>{
  const v=fold(menu.source.value),links=[...menu.items],seen=new Set(links.map(l=>l.href));
  if(menu.source.kind!=='manual'&&v){
   for(const c of catalog){
    if(links.length>=maxItems)break;
    if(seen.has(c.href)||!['post','page'].includes(c.kind))continue;
    const matches=menu.source.kind==='category'
      ?c.kind==='post'&&c.categories?.some(cat=>categoryKey(cat)===categoryKey(menu.source.value))
      :(' '+(search.get(c.href)||fold([c.title,...(c.keywords||[])].join(' ')))+' ').includes(' '+v+' ');
    if(!matches)continue;
    seen.add(c.href);
    let id='auto-'+links.length;
    while(links.some(i=>i.id===id))id='_'+id;
    links.push({id,title:c.title,href:c.href,icon:c.kind==='post'?'book':menu.icon});
   }
  }
  return {...menu,items:links};
 }).filter(m=>m.items.length);
}
async function smallJSON(request){
 if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type')||'')||Number(request.headers.get('content-length')||0)>maxBody)return null;
 const reader=request.body?.getReader();
 if(!reader)return null;
 const dec=new TextDecoder('utf-8',{fatal:true});
 let read=0,text='';
 try{
  for(;;){
   const {done,value}=await reader.read();
   if(done)break;
   read+=value.byteLength;if(read>maxBody){await reader.cancel();return null;}
   text+=dec.decode(value,{stream:true});
  }
  return JSON.parse(text+dec.decode());
 }catch{return null;}
}
export function createMenuHandler({catalog=[],store=()=>getStore({name:'tda-site-menus-v1',consistency:'strong'}),requestFetch=(...args)=>fetch(...args),now=Date.now}={}){
 const call=(url,options={})=>requestFetch(url,{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(6000),...options});
 const articles=async()=>{
  const r=await call(worker+'/blog',{method:'POST',headers:{'content-type':'application/json'},body:'{}'});
  if(!r.ok)throw Error('Blog unavailable');
  const data=await r.json();if(!Array.isArray(data.posts))throw Error('Blog unavailable');
  return data.posts;
 };
 return async request=>{
  const u=new URL(request.url),admin=u.pathname===adminPath;
  if(u.origin!==origin||(!admin&&u.pathname!==publicPath))return fail('Adresse indisponible.',404);
  if(!['GET',...(admin?['PUT','POST']:[])].includes(request.method))return fail('Méthode refusée.',405);
  if(request.method!=='GET'&&request.headers.get('origin')!==origin)return fail('Origine refusée.',403);
  try{
   if(admin){
    const cookies=(request.headers.get('cookie')||'').split(';').map(s=>s.trim()).filter(s=>cookie.test(s));
    if(cookies.length!==1)return fail('Connexion administrateur requise.',401);
    const auth=await call(worker+'/web-admin/auth/session',{headers:{cookie:cookies[0],origin}});
    if(auth.status===401||auth.status===403)return fail('Connexion administrateur requise.',401);
    if(!auth.ok)return fail('Vérification de la session indisponible.',503);
    if((await auth.json()).ok!==true)return fail('Connexion administrateur requise.',401);
   }
   if(admin&&request.method==='POST'){
    const payload=await smallJSON(request);
    if(!obj(payload)||!Array.isArray(payload.menus))return fail('Menu à prévisualiser invalide.',400);
    const index=buildCatalog(catalog,await articles(),+now());
    const menus=normalizeMenus(payload.menus,index.items,{publish:true});
    if(!menus)return fail('Vérifie les titres, les icônes et les liens publics de tes menus.',422);
    return reply({menus:resolveMenus(menus,index.items,index.search)});
   }
   const db=store(),snapshot=await db.getWithMetadata(recordKey,{type:'json'});
   const previous=snapshot?.data??{},revision=previous.revision??null;
   const draft=previous.draft??defaultDraft(),published=previous.published??(admin?defaultDraft():empty());
   if(!admin){
    if(!Array.isArray(published.menus)||!published.menus.length)return reply(empty(),200,false);
    const needs=published.menus.some(m=>m.source?.kind!=='manual'||[m.page,...(m.items||[]).map(i=>i.href)].some(h=>h?.startsWith('/blog/billets/')||h==='/blog/ou-demarre-le-voyage/'));
    const posts=needs?await articles().catch(()=>[]):[];
    const index=buildCatalog(catalog,posts,+now());
    const publicRows=(published.menus||[]).flatMap(m=>normalizeMenus([m],index.items,{allowUnavailable:true})||[]);
    return reply({menus:resolveMenus(publicRows,index.items,index.search)},200,false);
   }
   if(request.method==='GET'){
    const index=buildCatalog(catalog,await articles().catch(()=>[]),+now());
    return reply({draft,published,revision,catalog:index.items});
   }
   const payload=await smallJSON(request);
   if(!obj(payload)||!Array.isArray(payload.menus)||typeof payload.publish!=='boolean'||!own(payload,'revision'))return fail('Menu ou action invalide.',400);
   if(payload.revision!==revision)return fail('Les menus ont changé. Recharge avant de modifier.',409);
   const posts=await articles();
   const index=buildCatalog(catalog,posts,+now());
   const menus=normalizeMenus(payload.menus,index.items,{publish:payload.publish});
   if(!menus)return fail('Vérifie les titres, les icônes et les liens publics de tes menus.',422);
   const state={draft:{menus},published:payload.publish?{menus}:previous.published??null,revision:randomUUID()};
   const written=await db.setJSON(recordKey,state,snapshot?{onlyIfMatch:snapshot.etag}:{onlyIfNew:true});
   if(!written.modified)return fail('Les menus ont changé. Recharge avant de modifier.',409);
   return reply({...state,published:state.published??defaultDraft(),catalog:index.items});
  }catch{return fail('Les menus sont momentanément indisponibles.',503);}
 };
}
