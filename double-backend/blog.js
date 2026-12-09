import {normalizeDoc,normalizeCover,plainDoc,docText,mediaIds} from './blog-content.js';
import {normalizeDisplayDate,normalizePublicationTime,publicationState} from './publication-date.js';
import { FEATURE_POST_ID, normalizeBlogSEO, readBlogSEO, suggestBlogSlug } from './blog-seo.js';
// A planned post becomes public by time, with no scheduler or queue to miss it.
// COALESCE preserves old published posts from before published_at was recorded.
export const PUBLIC_POST="status='published' AND julianday(COALESCE(published_at,created_at))<=julianday(?)";
export const publicPostById=(db,id,now,withText=false)=>db.prepare("SELECT "+(withText?"title,body":"id")+" FROM posts WHERE id=? AND "+PUBLIC_POST).bind(id,now).first();

export async function invite(db,token){if(typeof token!=='string'||token.length<32||token.length>100)return null;return db.prepare('SELECT id,label FROM invitations WHERE token=? AND active=1').bind(token).first();}
export async function blogGet(db){const [posts,invites,comments]=await Promise.all([db.prepare('SELECT * FROM posts ORDER BY created_at DESC').all(),db.prepare('SELECT * FROM invitations ORDER BY id').all(),db.prepare('SELECT * FROM comments ORDER BY created_at DESC LIMIT 1000').all()]);return{posts:posts.results,invites:invites.results,comments:comments.results};}
export async function blogPost(path,p,db,isAdmin,now,reply){
 const valid=(s,n)=>typeof s==='string'&&s.trim().length>0&&s.length<=n;
 if(path==='/admin/blog'){
  if(!isAdmin)return reply({error:'Accès auteur requis.'},401);
  if(!valid(p.title,200)||!['draft','published'].includes(p.status))return reply({error:'Un titre et un état sont nécessaires.'},400);
  let content,cover;try{content=normalizeDoc(p.content||plainDoc(p.body||''));cover=normalizeCover(p.cover);}catch(e){return reply({error:e.message},400);}
  const body=docText(content);const assets=mediaIds(content,cover);
  if(body.length>50000||(!body.trim()&&!assets.length))return reply({error:'Ajoute un texte ou une image. Le texte est limité à 50 000 caractères.'},400);
  for(const asset of assets)if(!await db.prepare('SELECT id FROM blog_media WHERE id=?').bind(asset).first())return reply({error:'Une image est introuvable. Ajoute-la à nouveau avant d’enregistrer.'},400);
  const old=p.id?await db.prepare('SELECT * FROM posts WHERE id=?').bind(p.id).first():null;if(p.id&&!old)return reply({error:'Billet introuvable.'},404);
  const id=old?.id||crypto.randomUUID(),oldState=publicationState(old,Date.parse(now));
  const scheduleGiven=p.schedule_for!==undefined&&p.schedule_for!==null&&p.schedule_for!=='';
  const displayGiven=Object.hasOwn(p,'display_date');
  const display=displayGiven?(p.display_date===null||p.display_date===''?null:normalizeDisplayDate(p.display_date)):(old?.display_date||null);
  if(display==='')return reply({error:'La date visible du billet est invalide.'},400);
  const planned=scheduleGiven?normalizePublicationTime(p.schedule_for):'';
  if(scheduleGiven&&(!planned||Date.parse(planned)<=Date.parse(now)||p.status!=='published'))return reply({error:'Choisis une date et une heure futures pour programmer le billet.'},400);
  if(scheduleGiven&&oldState==='published')return reply({error:'Ce billet est déjà visible. Dépublie-le d’abord si tu veux le reprogrammer.'},409);
  // An older UI's ordinary save preserves a schedule; explicit null means publish now.
  const published=p.status==='published'
    ?(planned||(oldState==='scheduled'&&!Object.hasOwn(p,'schedule_for')?old.published_at:oldState==='published'?(old.published_at||old.created_at):now))
    :(oldState==='scheduled'?null:(old?.published_at||null));
  const previousSEO=readBlogSEO(old?.content_json);
  let seo;try{seo=Object.hasOwn(p,'seo')?normalizeBlogSEO(p.seo):previousSEO;}catch(e){return reply({error:e.message},400);}
  // Keep the first published URL stable; updating a title or a draft must not break old links.
  if(id===FEATURE_POST_ID||oldState==='published'||(oldState==='draft'&&old?.published_at)){
   if(Object.hasOwn(p,'seo')&&seo.slug!==previousSEO.slug)return reply({error:'L’adresse d’un billet déjà publié reste inchangée.'},409);
   seo.slug=previousSEO.slug;
  }else if(!seo.slug&&!old?.published_at&&p.status==='published'){
   seo.slug=suggestBlogSlug(p.title);
  }
  if(seo.slug){
   const taken=await db.prepare("SELECT id FROM posts WHERE id<>? AND (id=? OR CASE WHEN json_valid(content_json) THEN json_extract(content_json,'$.seo.slug') END=?) LIMIT 1").bind(id,seo.slug,seo.slug).first();
   if(taken||seo.slug===FEATURE_POST_ID)return reply({error:'Cette adresse est déjà réservée à un autre billet. Choisis-en une autre.'},409);
  }
  // Existing content and revision fields carry the metadata: no schema migration.
  const json=JSON.stringify({...content,...(seo.title||seo.description||seo.slug?{seo}:{})}),coverJson=cover?JSON.stringify(cover):null;
  await db.batch([
   db.prepare('INSERT INTO posts(id,title,body,status,created_at,updated_at,published_at,content_json,cover_json,display_date) VALUES(?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET title=excluded.title,body=excluded.body,status=excluded.status,updated_at=excluded.updated_at,published_at=excluded.published_at,content_json=excluded.content_json,cover_json=excluded.cover_json,display_date=excluded.display_date').bind(id,p.title.trim(),body,p.status,old?.created_at||now,now,published,json,coverJson,display),
   db.prepare('INSERT INTO post_revisions(id,post_id,title,body,status,created_at,content_json,cover_json,display_date,publication_at) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(crypto.randomUUID(),id,p.title.trim(),body,p.status,now,json,coverJson,display,published),
   db.prepare('DELETE FROM post_media WHERE post_id=?').bind(id),
   ...assets.map(asset=>db.prepare('INSERT INTO post_media(post_id,media_id) VALUES(?,?)').bind(id,asset))
  ]);
  return reply({post:await db.prepare('SELECT * FROM posts WHERE id=?').bind(id).first()});
 }
 if(path==='/admin/invite'){
  const old=await db.prepare('SELECT id FROM invitations WHERE id=?').bind(p.id||'').first();if(!old)return reply({error:'Invitation introuvable.'},404);
  if(p.rotate===true)await db.prepare('UPDATE invitations SET token=?,active=1 WHERE id=?').bind(crypto.randomUUID().replaceAll('-','')+crypto.randomUUID().replaceAll('-',''),p.id).run();
  else if(typeof p.active==='boolean')await db.prepare('UPDATE invitations SET active=? WHERE id=?').bind(p.active?1:0,p.id).run();
  else return reply({error:'Action invalide.'},400);return reply({ok:true});
 }
 if(path==='/admin/comment'){await db.prepare('UPDATE comments SET hidden=? WHERE id=?').bind(p.hidden?1:0,p.id||'').run();return reply({ok:true});}
 if(!['/blog','/comments','/comment'].includes(path))return null;

 if(path==='/blog'){const posts=await db.prepare("SELECT id,title,body,COALESCE(published_at,created_at) AS published_at,updated_at,display_date,content_json,cover_json FROM posts WHERE "+PUBLIC_POST+" ORDER BY julianday(COALESCE(published_at,created_at)) DESC").bind(now).all();return reply({posts:posts.results});}
 const post=await publicPostById(db,p.post_id||'',now);if(!post)return reply({error:'Billet indisponible.'},404);
 if(path==='/comments'){const rows=await db.prepare('SELECT id,name,body,created_at FROM comments WHERE post_id=? AND hidden=0 ORDER BY created_at').bind(post.id).all();return reply({comments:rows.results});}
 if(!valid(p.name,80)||!valid(p.body,3000))return reply({error:'Indique ton prénom et un commentaire (3 000 caractères maximum).'},400);
 const key=now.slice(0,10)+':comment:'+p.visitor_key;const rate=await db.prepare('INSERT INTO daily_access(key,count) VALUES(?,1) ON CONFLICT(key) DO UPDATE SET count=count+1 WHERE count<20 RETURNING count').bind(key).first();if(!rate)return reply({error:'Vingt commentaires suffisent pour aujourd’hui ; tu pourras poursuivre demain.'},429);
 const id=crypto.randomUUID();await db.prepare('INSERT INTO comments(id,post_id,invite_id,name,body,created_at) VALUES(?,?,?,?,?,?)').bind(id,post.id,p.visitor_key,p.name.trim(),p.body.trim(),now).run();return reply({ok:true,id});
}
