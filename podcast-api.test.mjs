import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {ADMIN,MEDIA,PART,SITE,podcastHandler} from './podcast-api.mjs';

const read=pathname=>readFile(new URL(pathname,import.meta.url));
const templates={page:(await read('./podcast/index.html')).toString(),rss:(await read('./podcast/rss.xml')).toString()};
const audio=await read('./assets/podcast/les-marmousets.m4a');
const publicURL='/podcast/';
const rssURL='/podcast/rss.xml';
const cookie='__Host-am_site_admin=valid.test';
function memory(){
 const items=new Map();
 function put(key,value,options={}){
  const before=items.get(key), {onlyIfMatch,onlyIfNew,metadata}=options;
  if((onlyIfNew&&before)||(onlyIfMatch&&onlyIfMatch!==before?.etag))return {modified:false};
  const etag=createHash('sha256').update(value).digest('hex');
  items.set(key,{value,etag,metadata});return {modified:true,etag};
 }
 const unpack=(value,type)=>type==='json'?JSON.parse(value.toString()):value.buffer.slice(value.byteOffset,value.byteOffset+value.byteLength);
 return {
  set:(k,v,o)=>put(k,v,o), setJSON:(k,v,o)=>put(k,Buffer.from(JSON.stringify(v)),o),
  get:(k,o)=>items.has(k)?unpack(items.get(k).value,o.type):null,
  getMetadata:k=>items.get(k)??null,
  getWithMetadata:(k,o)=>items.has(k)?{...items.get(k),data:unpack(items.get(k).value,o.type)}:null
 };
}
function fixture(){
 const db=memory(), fn=podcastHandler(templates,{store:()=>db,requestFetch:async (_url,opts)=>{
  assert.equal(opts.headers.origin,SITE);return Response.json({ok:opts.headers.cookie===cookie});
 }});
 const call=(path,{method='GET',auth=false,origin=SITE,range,type,body}={})=>fn(new Request(SITE+path,{method,headers:{
  ...(auth?{cookie}:{}),...(origin?{origin}:{}),...(range?{range}:{}),...(type?{'content-type':type}:{})
 },body}));
 const post=(payload,opts)=>call(ADMIN,{method:'POST',auth:true,type:'application/json',body:JSON.stringify(payload),...opts});
 const put=(url,body,opts)=>call(url,{method:'PUT',auth:true,type:'application/octet-stream',body,...opts});
 return {call,post,put};
}
test('owner only, CSRF, clean defaults and static flagship compatibility',async()=>{
 const {call,post}=fixture();
 assert.equal((await call(ADMIN)).status,401);
 assert.equal((await post({action:'save'},{origin:'https://example.com'})).status,403);
 assert.equal((await post({action:'save'},{origin:''})).status,403);
 assert.equal((await call(ADMIN,{auth:true})).status,200);
 const initial=await (await call(publicURL)).text();
 const graph=JSON.parse(initial.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
 const episodes=graph.filter(n=>n['@type']==='PodcastEpisode');
 assert.equal(episodes.length,(templates.rss.match(/<item>/g)||[]).length);
 assert.ok(episodes.every(e=>e.author['@id']===SITE+'/#author'&&initial.includes(e.associatedMedia.contentUrl.slice(SITE.length))));
 assert.equal(initial.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/,''),templates.page);
 assert.equal(await (await call(rssURL)).text(),templates.rss);
});
test('draft upload + cross-part ranges + public publication, XML and original ID',async()=>{
 const {call,post,put}=fixture();
 const title='Le départ du lycée';
 const {id,revision}=await (await post({action:'save',revision:null,id:null,title,description:'Avant & après.\n\n<em>Texte</em>',explicit:false})).json();
 assert.ok(id);
 assert.equal((await post({action:'publish',id,revision})).status,400);
 assert.equal((await post({action:'save',id,revision:null,title:'Conflict',description:'',explicit:false})).status,409);
 assert.equal((await post({action:'start',id,revision,ext:'wav',size:1024})).status,400);
 const tiny=await (await post({action:'start',id,revision,ext:'mp3',size:1024})).json();
 const putTiny=ADMIN+'/upload/'+tiny.upload+'/0';
 assert.equal((await put(putTiny,Buffer.alloc(10))).status,400);
 assert.equal((await put(putTiny,Buffer.alloc(1024))).status,200);
 assert.equal((await put(putTiny,Buffer.alloc(1024))).status,200);
 assert.equal((await put(putTiny,Buffer.alloc(1024,1))).status,409);
 assert.equal((await post({action:'finish',id,revision,upload:tiny.upload})).status,415);
 const {upload}=await (await post({action:'start',id,revision,ext:'m4a',size:audio.length})).json();assert.ok(upload);
 const publishedAudio=MEDIA+upload+'.m4a', priv=ADMIN+'/preview/'+id;assert.ok(audio.length>PART);
 for(let start=0,n=0;start<audio.length;start+=PART,n++){
  const path=ADMIN+'/upload/'+upload+'/'+n;
  assert.equal((await put(path,audio.subarray(start,start+PART))).status,200);
 }
 assert.equal((await call(publishedAudio)).status,404);
 assert.equal((await call(priv,{auth:true})).status,404);
 const finished=await (await post({action:'finish',id,revision,upload})).json();assert.ok(finished.episodes[0].audio);
 assert.equal((await call(priv)).status,401);
 const preview=await call(priv,{auth:true,range:'bytes='+(PART-4)+'-'+(PART+3)});
 assert.equal(preview.status,206);
 assert.equal(preview.headers.get('content-range'),'bytes '+(PART-4)+'-'+(PART+3)+'/'+audio.length);
 assert.match(preview.headers.get('cache-control'),/no-store/);
 assert.deepEqual(Buffer.from(await preview.arrayBuffer()),audio.subarray(PART-4,PART+4));
 assert.equal((await call(publishedAudio)).status,404);
 assert.equal(await (await call(rssURL)).text(),templates.rss);
 const live=await (await post({action:'publish',id,revision:finished.revision})).json();
 assert.equal(live.episodes[0].number,3);
 const html=await (await call(publicURL)).text();assert.ok(html.includes('id="episode-'+id+'"'));assert.ok(html.includes('id="lecteur-titre"'));
 assert.ok(html.includes('Avant &amp; après.')&&html.includes('&lt;em&gt;Texte&lt;/em&gt;'));
 assert.ok(html.includes('Épisode 2')&&html.includes('src="'+publishedAudio+'"'));
 const rss=await (await call(rssURL)).text();assert.ok(rss.includes('les-voix-du-chemin-001-les-marmousets'));assert.ok(rss.includes('les-voix-du-chemin-'+id));
 assert.ok(rss.includes('url="'+SITE+publishedAudio+'" length="'+audio.length+'"'));assert.ok(rss.includes('&lt;em&gt;Texte&lt;/em&gt;'));
 assert.equal((await call(publishedAudio,{method:'HEAD'})).headers.get('content-length'),String(audio.length));
 assert.equal((await call(publishedAudio,{range:'bytes=0-0,1-1'})).status,416);
 const tail=await call(publishedAudio,{range:'bytes=-5'});
 assert.equal(tail.status,206);assert.deepEqual(Buffer.from(await tail.arrayBuffer()),audio.subarray(-5));
 const full=await call(publishedAudio);assert.deepEqual(Buffer.from(await full.arrayBuffer()),audio);
});
