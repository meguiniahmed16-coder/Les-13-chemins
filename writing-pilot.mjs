import {createHash,createSign,randomBytes} from 'node:crypto';

const KEY='writing-pilot/v1';
const MAX_DRAFT=80000;
const MAX_EXPORT=9_000_000;
const DOCX='application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const DEFAULT='Note d’essai privée : enregistrement de contrôle du 8 décembre.';
const sha=x=>createHash('sha256').update(x).digest('hex');
const newRev=()=>randomBytes(20).toString('hex');
const plain=(text,max=MAX_DRAFT)=>typeof text==='string'&&text.length<=max&&!/[\u0000-\u0008\u000b-\u001f]/u.test(text);
const STATUS={
  off:'La synchronisation Drive n’est pas encore reliée à ton site. Un essai privé est disponible ici.',
  partial:'Google Drive a enregistré la correction. La copie du site reste à actualiser.',
  conflict:'Le document a changé depuis son ouverture. Garde ton texte et relis la nouvelle version avant de réessayer.',
};

export class PilotError extends Error{constructor(status,message){super(message);this.status=status;}}
export function paragraphList(doc){
  const first=doc.tabs?.[0], content=first?.documentTab?.body?.content;
  if(doc.tabs?.length!==1||!first?.tabProperties?.tabId||!Array.isArray(content)||content.length>1500||!doc.revisionId)throw new PilotError(422,'Ce document ne correspond pas au format du pilote.');
  const rows=[];
  for(const item of content){
    const para=item.paragraph;
    if(!para)continue;
    const elements=para.elements||[];
    const run=elements[0],t=run?.textRun?.content;
    const end=run?.endIndex,start=run?.startIndex;
    const editable=elements.length===1&&typeof t==='string'&&t.endsWith('\n')&&!t.slice(0,-1).includes('\n')&&t.trim()&&plain(t,6000)&&Number.isSafeInteger(start)&&end-start===t.length&&!run.textRun.textStyle?.link
      && !run.textRun.suggestedInsertionIds?.length&&!run.textRun.suggestedDeletionIds?.length&&!run.textRun.suggestedTextStyleChanges;
    const display=elements.map(e=>e.textRun?.content||'').join('').trim();
    if(display)rows.push({key:String(item.startIndex??start),style:para.paragraphStyle?.namedStyleType||'NORMAL_TEXT',text:editable?t.slice(0,-1):display.slice(0,350),editable:Boolean(editable),start,end});
  }
  if(!rows.length)throw new PilotError(422,'Aucun paragraphe utilisable dans cette copie.');
  return {tabId:first.tabProperties.tabId,revision:doc.revisionId,rows};
}
export function editParagraph(row,text,tabId){
  if(!row?.editable||!plain(text,6000)||!text.trim()||text.includes('\n'))throw new PilotError(400,'Choisis un paragraphe simple et saisis une seule ligne de texte.');
  if(row.text===text)return [];
  // Change only the selected paragraph. Leave its ending mark, named style, and every other paragraph intact.
  return [{insertText:{location:{index:row.start,tabId},text}},
          {deleteContentRange:{range:{startIndex:row.start+text.length,endIndex:row.end-1+text.length,tabId}}}];
}
export function configFromEnv(env=process.env){
  const id=env.TDA_WRITING_GOOGLE_DOC_ID;
  if(!id||!env.TDA_WRITING_GOOGLE_SERVICE)return null;
  try{
    const s=JSON.parse(env.TDA_WRITING_GOOGLE_SERVICE);
    if(!/^[A-Za-z0-9_-]{20,120}$/.test(id)||!/@[^ ]+\.iam\.gserviceaccount\.com$/.test(s.client_email)||!s.private_key?.startsWith('-----BEGIN PRIVATE KEY-----'))return null;
    return {id,email:s.client_email,key:s.private_key};
  }catch{return null;}
}
export function googlePilot(cfg,{fetcher=fetch,now=Date.now}={}){
  if(!cfg)return null;
  let token;let validUntil=0;
  async function access(){
    if(token&&now()<validUntil)return token;
    const time=Math.floor(now()/1000), enc=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
    const req=enc({alg:'RS256',typ:'JWT'})+'.'+enc({iss:cfg.email,scope:'https://www.googleapis.com/auth/documents https://www.googleapis.com/auth/drive.readonly',aud:'https://oauth2.googleapis.com/token',iat:time,exp:time+3600});
    const signature=createSign('RSA-SHA256').update(req).sign(cfg.key,'base64url');
    const response=await fetcher('https://oauth2.googleapis.com/token',{method:'POST',body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:req+'.'+signature}),redirect:'error',signal:AbortSignal.timeout(10000)});
    if(!response.ok)throw new PilotError(503,'La connexion Drive de l’essai doit être vérifiée.');
    const data=await response.json();if(!data.access_token)throw new PilotError(503,'Google Drive ne répond pas.');
    token=data.access_token;validUntil=now()+Math.max(0,Math.min(3500,Number(data.expires_in)-60))*1000;
    return token;
  }
  async function ask(url,opts={}){
    const a=await access();
    const response=await fetcher(url,{...opts,headers:{Authorization:'Bearer '+a,...opts.headers},redirect:'error',signal:AbortSignal.timeout(12000),cache:'no-store'});
    if(!response.ok){
      if(opts.method==='POST'&&(response.status===400||response.status===409))throw new PilotError(409,STATUS.conflict);
      if(response.status===403||response.status===404||response.status===401)throw new PilotError(503,'La copie d’essai n’est pas accessible à la connexion Drive de ton site.');
      throw new PilotError(502,'Google Drive n’a pas confirmé cette opération.');
    }
    return response;
  }
  const doc='https://docs.googleapis.com/v1/documents/'+encodeURIComponent(cfg.id);
  return {
    async read(){
      // Read only the one approved copy, never arbitrary IDs from the browser.
      const fields='revisionId,tabs(tabProperties,documentTab(body(content(startIndex,endIndex,paragraph(paragraphStyle(namedStyleType),elements(startIndex,endIndex,textRun))))) )'.replaceAll(' ','');
      return paragraphList(await (await ask(doc+'?'+new URLSearchParams({includeTabsContent:'true',fields}))).json());
    },
    async update(revision,requests){
      const res=await (await ask(doc+':batchUpdate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({writeControl:{requiredRevisionId:revision},requests})})).json();
      return res.writeControl?.requiredRevisionId||null;
    },
    async word(){
      const res=await ask('https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(cfg.id)+'/export?'+new URLSearchParams({mimeType:DOCX}));
      if(Number(res.headers.get('content-length'))>MAX_EXPORT)throw new PilotError(413,'L’export Word dépasse la taille maximale prévue pour l’essai.');
      const bytes=Buffer.from(await res.arrayBuffer());
      if(bytes.length>MAX_EXPORT||bytes.length<4||bytes.subarray(0,4).toString('hex')!=='504b0304')throw new PilotError(502,'L’export Word reçu ne peut pas être utilisé.');
      return bytes;
    },
  };
}

export async function pilotAction({action,store,body,bridge,now=Date.now}){
  const old=await store.getWithMetadata(KEY,{type:'json'});
  const data=old?.data||{local:{text:DEFAULT,revision:'initial',at:null}};
  function publish(value){
    return store.setJSON(KEY,value,old?{onlyIfMatch:old.etag}:{onlyIfNew:true});
  }
  function view(){
    return {mode:bridge?'drive':'local',banner:bridge?'Essai réservé à une copie privée.':STATUS.off,local:data.local,mirror:data.mirror?{at:data.mirror.at}:null};
  }
  if(action==='owner-writing-load'){
    const base=view();
    if(!bridge)return {payload:base};
    const doc=await bridge.read();
    const rows=doc.rows.map(({editable,text,style,key})=>({editable,text,style,key}));
    return {payload:{...base,drive:{revision:doc.revision,rows},mirror:data.mirror?{at:data.mirror.at,current:data.mirror.revision===doc.revision}:null}};
  }
  if(action==='owner-writing-copy'){
    if(!data.mirror?.key)throw new PilotError(404,'Aucune copie Word n’a encore été enregistrée.');
    const bytes=await store.get(data.mirror.key,{type:'arrayBuffer'});
    if(!bytes||sha(Buffer.from(bytes))!==data.mirror.hash)throw new PilotError(503,'La copie privée est indisponible.');
    return {file:bytes,mime:DOCX};
  }
  if(action==='owner-writing-local'){
    if(bridge)throw new PilotError(409,'L’essai Drive est actif ; recharge le panneau.');
    if(body?.revision!==data.local.revision)throw new PilotError(409,STATUS.conflict);
    if(!plain(body?.text))throw new PilotError(400,'Le texte de démonstration dépasse la taille maximale.');
    const local={text:body.text,revision:newRev(),at:new Date(now()).toISOString()};
    if(!(await publish({...data,local})).modified)throw new PilotError(409,STATUS.conflict);
    return {payload:{local}};
  }
  if(!bridge)throw new PilotError(503,STATUS.off);
  const doc=await bridge.read();
  if(!body?.revision||body.revision!==doc.revision)throw new PilotError(409,STATUS.conflict);
  let expected=doc.revision,changed=false;
  if(action==='owner-writing-drive'){
    const row=doc.rows.find(r=>r.key===body.paragraph);
    const ops=editParagraph(row,body.text,doc.tabId);
    if(ops.length){expected=await bridge.update(doc.revision,ops);changed=true;}
  }
  // An export is a second operation. Report partial success, never repeat a successful Drive edit.
  try{
    if(!expected)throw new Error('revision unknown');
    const bytes=await bridge.word();
    const after=await bridge.read();
    if(after.revision!==expected)throw new Error('export revision changed');
    const hash=sha(bytes),key=KEY+'/exports/'+hash;
    await store.set(key,bytes,{onlyIfNew:true});
    const stamp={revision:after.revision,hash,key,at:new Date(now()).toISOString()};
    if(!(await publish({...data,mirror:stamp})).modified)throw new Error('snapshot conflict');
    return {payload:{driveSaved:true,siteSaved:true,revision:after.revision,at:stamp.at}};
  }catch{
    if(!changed)throw new PilotError(503,'La copie du site n’a pas pu être actualisée. Son ancienne version est conservée.');
    return {status:202,payload:{driveSaved:true,siteSaved:false,revision:expected,message:STATUS.partial}};
  }
}
