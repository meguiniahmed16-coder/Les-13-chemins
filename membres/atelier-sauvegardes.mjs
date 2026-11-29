const prefix = 'sauvegardes-atelier/v1/';
const base = '/api/intro-private/atelier-163/sauvegardes';
const idPattern = /^\d{8}T\d{6}Z-[a-f0-9]{12,64}$/;
const hashPattern = /^[a-f0-9]{64}$/;
const headers = {'cache-control':'private, no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer'};
const missing = () => new Response(null,{status:404,headers});
const esc = s => String(s).replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[c]));
const digest = async b => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');

export async function preserveRecipe(bucket, text, now = new Date()) {
  const data = new TextEncoder().encode(text);
  const hash = await digest(data);
  const stamp = now.toISOString().slice(0,19).replace(/[-:]/g,'')+'Z';
  const id = stamp+'-'+hash.slice(0,12);
  const block = {hash,bytes:data.length};
  const manifest = {id,created:now.toISOString(),title:'Réglages de l’atelier',filename:'Reglages-atelier-'+stamp+'.json',sha256:hash,bytes:data.length,blocks:[block]};
  await bucket.put(prefix+'blocs/'+hash,data,{onlyIf:{etagDoesNotMatch:'*'},sha256:hash});
  await bucket.put(prefix+'versions/'+id+'.json',JSON.stringify(manifest),{onlyIf:{etagDoesNotMatch:'*'},customMetadata:{title:manifest.title,bytes:String(data.length)}});
}
function valid(m,id) {
  return m && m.id===id && typeof m.filename==='string' && /^[A-Za-z0-9_.-]+$/.test(m.filename) &&
    hashPattern.test(m.sha256) && Number.isSafeInteger(m.bytes) && m.bytes>0 && Array.isArray(m.blocks) &&
    m.blocks.length>0 && m.blocks.every(b=>hashPattern.test(b.hash)&&Number.isSafeInteger(b.bytes)&&b.bytes>0) &&
    m.blocks.reduce((n,b)=>n+b.bytes,0)===m.bytes;
}
const downloadScript = `
document.querySelectorAll('li a').forEach(link=>link.addEventListener('click',async event=>{
  if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
  event.preventDefault();
  if(link.dataset.busy)return;
  link.dataset.busy='1';
  const info=link.parentElement.querySelector('small'),original=info.textContent;
  try{
    const get=async url=>{const r=await fetch(url,{credentials:'same-origin',cache:'no-store'});if(!r.ok)throw Error('HTTP '+r.status);return r};
    const meta=await(await get(link.href+'?manifeste=1')).json();
    const chunks=[];let size=0;
    for(let i=0;i<meta.blocks.length;i++){
      info.textContent='Téléchargement '+(i+1)+' / '+meta.blocks.length;
      const data=await(await get(link.href+'?bloc='+i)).arrayBuffer();
      const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),n=>n.toString(16).padStart(2,'0')).join('');
      if(hash!==meta.blocks[i].hash||data.byteLength!==meta.blocks[i].bytes)throw Error('Fragment incomplet');
      chunks.push(data);size+=data.byteLength;
    }
    if(size!==meta.bytes)throw Error('Taille incomplète');
    const object=URL.createObjectURL(new Blob(chunks,{type:meta.filename.endsWith('.zip')?'application/zip':'application/json'}));
    const a=document.createElement('a');a.href=object;a.download=meta.filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(object),60000);
    info.textContent=original+' · Fichier vérifié';
  }catch(e){info.textContent='Téléchargement interrompu. '+e.message+'. Tu peux réessayer.'}
  finally{delete link.dataset.busy}
}));
`;

async function page(bucket,before) {
  const items=[];
  let cursor;
  do {
    const list=await bucket.list({prefix:prefix+'versions/',cursor,include:['customMetadata']});
    for(const o of list.objects) {
      const id=o.key.slice((prefix+'versions/').length,-5);
      if(idPattern.test(id) && (!before||id<before) && o.key.endsWith('.json'))items.push({id,title:o.customMetadata?.title});
    }
    cursor=list.truncated?list.cursor:undefined;
  } while(cursor);
  items.sort((a,b)=>b.id.localeCompare(a.id));
  const current=items.slice(0,15);
  const entries=await Promise.all(current.map(async item=>{
    if(item.title)return item;
    const object=await bucket.get(prefix+'versions/'+item.id+'.json');
    const record=object?await object.json():null;
    return {...item,title:record?.title};
  }));
  const older=items.length>current.length?'<a href="'+base+'?avant='+current.at(-1).id+'">Versions précédentes</a>':'';
  const rows=entries.map(({id,title})=>{
    const date=id.slice(6,8)+'/'+id.slice(4,6)+'/'+id.slice(0,4);
    const time=id.slice(9,11)+':'+id.slice(11,13);
    return '<li><a href="'+base+'/'+id+'">'+esc(title||('Sauvegarde du '+date+' à '+time+' UTC'))+'</a><small>'+date+' · '+time+' UTC</small></li>';
  }).join('');
  return new Response('<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sauvegardes de l’atelier privé</title><style>body{color:#1e302e;background:#f4f5ef;font:17px system-ui;margin:2rem auto;padding:0 1rem;max-width:42rem}a{color:#145649}li{margin:1.1rem 0}small{display:block;color:#52615a}h1{font-size:1.65rem}</style><a href="/membres/atelier-163.html">Retour à l’atelier</a><h1>Sauvegardes de l’atelier privé</h1>'+(rows?'<ul>'+rows+'</ul>':'<p>Aucune sauvegarde disponible.</p>')+older+'<script src="'+base+'/telecharger.js" defer></script></html>',{headers:{...headers,'content-type':'text/html; charset=utf-8','content-security-policy':"default-src 'none'; style-src 'unsafe-inline'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'"}});
}
async function openDownload(bucket,id,query) {
  if(!idPattern.test(id))return missing();
  const obj=await bucket.get(prefix+'versions/'+id+'.json');
  if(!obj)return missing();
  const m=await obj.json();
  if(!valid(m,id))return new Response('Archive invalide.',{status:503,headers});
  if(query.get('manifeste')==='1')return Response.json(m,{headers});
  if(query.has('bloc')){
    const key=query.get('bloc');
    if(!/^(0|[1-9]\d*)$/.test(key))return missing();
    const b=m.blocks[Number(key)];
    if(!b)return missing();
    const blob=await bucket.get(prefix+'blocs/'+b.hash);
    if(!blob||blob.size!==b.bytes)return new Response(null,{status:503,headers});
    return new Response(blob.body,{headers:{...headers,'content-type':'application/octet-stream','content-length':String(b.bytes)}});
  }
  let part=0,reader=null;
  const stream=new ReadableStream({
    async pull(controller) {
      try {
        while(true) {
          if(!reader) {
            if(part===m.blocks.length){controller.close();return}
            const b=m.blocks[part++];
            const blob=await bucket.get(prefix+'blocs/'+b.hash);
            if(!blob||blob.size!==b.bytes)throw Error('Fragment manquant');
            reader=blob.body.getReader();
          }
          const result=await reader.read();
          if(result.done){reader.releaseLock();reader=null;continue}
          controller.enqueue(result.value);return;
        }
      } catch(error){controller.error(error)}
    },
    cancel(reason){return reader?.cancel(reason)}
  });
  return new Response(stream,{headers:{...headers,'content-type':m.filename.endsWith('.zip')?'application/zip':'application/json','content-disposition':'attachment; filename="'+m.filename+'"','content-length':String(m.bytes),'etag':'"'+m.sha256+'"'}});
}
export async function serveBackups(request,bucket,path) {
  if(request.method!=='GET')return new Response(null,{status:405,headers});
  if(path===base+'/telecharger.js')return new Response(downloadScript,{headers:{...headers,'content-type':'application/javascript; charset=utf-8'}});
  if(path===base||path===base+'/')return page(bucket,new URL(request.url).searchParams.get('avant'));
  return openDownload(bucket,path.slice(base.length+1),new URL(request.url).searchParams);
}
