import {createHash} from 'node:crypto';
import {getStore} from '@netlify/blobs';

const site='https://tectonique-des-ames.com';
const authUrl='https://ahmed-marie-double.meguiniahmed16.workers.dev/web-admin/auth/session';
const endpoint='/api/admin/journal';
const provider='https://api.emailoctopus.com';
const journalList='7fc918ee-f2d8-11f1-adec-75914dbdf65a';
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const identity=/^__Host-am_site_admin=[a-zA-Z0-9.\-]{1,200}$/;
const cursorRule=/^[A-Za-z0-9+/_=-]{1,550}$/;
const consentChannels=new Set(['email','ecrit']);
const headers={'cache-control':'private, no-store','cdn-cache-control':'no-store','netlify-cdn-cache-control':'no-store','referrer-policy':'no-referrer','x-content-type-options':'nosniff','x-robots-tag':'noindex, nofollow',vary:'Cookie'};
const reply=(data,status=200)=>Response.json(data,{status,headers});
const error=(message,status)=>reply({error:message},status);
const isoDate=/^\d{4}-\d{2}-\d{2}$/;
const timestamp=(value)=>typeof value==='string'&&value.length<=45&&Number.isFinite(Date.parse(value));
const states=new Set(['pending','subscribed','unsubscribed']);
function contactOf(row){
  if(!uuid.test(row?.id)||typeof row?.email_address!=='string'||row.email_address.length>254||!states.has(row.status)||!timestamp(row.last_updated_at)) return null;
  return {id:row.id,email:row.email_address,version:row.last_updated_at,created:timestamp(row.created_at)?row.created_at:null,status:row.status};
}
function dateAgrees(value,now,contact){
  if(typeof value!=='string'||!isoDate.test(value))return false;
  const date=new Date(value+'T00:00:00Z');
  if(!Number.isFinite(date.getTime())||date.toISOString().slice(0,10)!==value)return false;
  const parisDate=(when)=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris',year:'numeric',month:'2-digit',day:'2-digit'}).format(when);
  return value<=parisDate(now)&&Boolean(contact.created)&&value>=parisDate(new Date(contact.created));
}
async function smallJson(request){
  if(!request.headers.get('content-type')?.toLowerCase().startsWith('application/json'))return null;
  let size=0; const decoder=new TextDecoder();let value='';
  const reader=request.body?.getReader();
  if(!reader)return null;
  for(;;){
    const chunk=await reader.read();
    if(chunk.done)break;
    size+=chunk.value.byteLength;
    if(size>1500){await reader.cancel();return null;}
    value+=decoder.decode(chunk.value,{stream:true});
  }
  try{return JSON.parse(value+decoder.decode());}catch{return null;}
}

export function createJournalHandler({readKey=()=>process.env.EMAILOCTOPUS_API_KEY,store=()=>getStore({name:'journal-validations-v1',consistency:'strong'}),requestFetch=(...args)=>fetch(...args),now=()=>new Date()}={}){
  return async function journalAdmin(request){
    const url=new URL(request.url);
    if(url.origin!==site||url.pathname!==endpoint)return error('Accès interdit.',403);
    if(!['GET','POST'].includes(request.method))return error('Méthode interdite.',405);
    if(request.method==='POST'&&request.headers.get('origin')!==site)return error('Origine invalide.',403);
    const cookies=(request.headers.get('cookie')||'').split(';').map(s=>s.trim()).filter(s=>identity.test(s));
    if(cookies.length!==1)return error('Connexion administrateur requise.',401);

    try{
      const auth=await requestFetch(authUrl,{headers:{cookie:cookies[0],origin:site},redirect:'error',cache:'no-store',signal:AbortSignal.timeout(6000)});
      if(auth.status===401||auth.status===403)return error('Reconnecte-toi à ton espace administrateur.',401);
      if(!auth.ok)return error('Session administrateur momentanément impossible à vérifier.',503);
      if((await auth.json()).ok!==true)return error('Connexion administrateur requise.',401);

      const apiKey=String(readKey()||'').trim();
      if(!apiKey)return reply({connected:false});
      const apiBase='/lists/'+journalList+'/contacts';
      const upstream=(path,method='GET',body)=>requestFetch(provider+path,{method,headers:{authorization:'Bearer '+apiKey,accept:'application/json',...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),redirect:'error',cache:'no-store',signal:AbortSignal.timeout(6500)});

      if(request.method==='GET'){
        const cursor=url.searchParams.get('cursor')||'';
        if(cursor&&!cursorRule.test(cursor))return error('Page introuvable.',400);
        const params=new URLSearchParams({status:'pending',limit:'30'});
        if(cursor)params.set('starting_after',cursor);
        const response=await upstream(apiBase+'?'+params);
        if(!response.ok)return error('Impossible de lire les inscriptions dans EmailOctopus.',502);
        const result=await response.json();
        if(!Array.isArray(result?.data))return error('Réponse inattendue d’EmailOctopus.',502);
        const contacts=result.data.map(contactOf).filter(contact=>contact?.status==='pending');
        const next=result?.paging?.next?.starting_after;
        return reply({connected:true,contacts,next:typeof next==='string'&&cursorRule.test(next)?next:null});
      }

      const data=await smallJson(request);
      if(data?.attested!==true||typeof data.id!=='string'||!uuid.test(data.id)||!consentChannels.has(data.channel)||!timestamp(data.version)||typeof data.date!=='string'||!isoDate.test(data.date))return error('Indique le canal et la date du consentement explicite.',400);
      const path=apiBase+'/'+data.id;
      const response=await upstream(path);
      if(response.status===404)return error('Cette demande n’existe plus.',409);
      if(!response.ok)return error('Impossible de vérifier le statut dans EmailOctopus.',502);
      const contact=contactOf(await response.json());
      if(!contact||contact.id!==data.id)return error('Réponse inattendue d’EmailOctopus.',502);
      if(contact.status!=='pending'||contact.version!==data.version)return error('La demande a changé. Actualise la liste. Aucun statut n’a été modifié.',409);
      const when=now();
      if(!dateAgrees(data.date,when,contact))return error('Choisis une date comprise entre la demande et aujourd’hui.',400);

      // Store intent before the write, without keeping the address or a copy of the message.
      // An existing attempt blocks repeats on the same version, including a timed-out update.
      const audit=store();
      const key=createHash('sha256').update(data.id+'\n'+contact.version).digest('hex');
      const record={channel:data.channel,consentDate:data.date,attemptedAt:when.toISOString(),status:'pending'};
      if(!(await audit.setJSON(key,record,{onlyIfNew:true})).modified)return error('Une validation a déjà été tentée. Vérifie le statut dans EmailOctopus avant de continuer.',409);

      // Recheck after obtaining the audit lock. EmailOctopus has no documented conditional write.
      const current=await upstream(path);
      if(!current.ok)return error('Statut impossible à revérifier. Vérifie dans EmailOctopus.',502);
      const before=contactOf(await current.json());
      if(!before||before.id!==contact.id||before.status!=='pending'||before.version!==contact.version||before.email!==contact.email){
        await audit.setJSON(key,{...record,status:'cancelled'});
        return error('La demande a changé. Aucun statut n’a été modifié.',409);
      }
      const updated=await upstream(path,'PUT',{status:'subscribed'});
      if(!updated.ok)return error('Validation non confirmée. Vérifie le statut dans EmailOctopus.',502);
      const after=contactOf(await updated.json());
      if(after?.status!=='subscribed'||after.id!==data.id||after.email!==contact.email)return error('Validation non confirmée. Vérifie le statut dans EmailOctopus.',502);
      await audit.setJSON(key,{...record,status:'subscribed',confirmedAt:now().toISOString()});
      return reply({connected:true,validated:true});
    }catch{
      // Do not expose provider diagnostics, the API key, or any email address.
      return error('Service momentanément indisponible. Actualise et vérifie le statut avant de réessayer.',503);
    }
  };
}
export default createJournalHandler();
export const config={path:'/api/admin/journal'};
