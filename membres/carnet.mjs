import {games} from './journey.js';

const gamesById=new Map(games.map(game=>[game.id,game]));
const themes=new Set(['papier','foret','mer','crepuscule']);
const kinds=new Set(['idee','bug','impression']);
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const fields='id,title,body,author_name,status,review_note,created,updated';
const feedbackFields='id,game,kind,body,created,seen';
const sql=(db,s,...args)=>db.prepare(s).bind(...args);
const fail=(status,message)=>{throw Object.assign(new Error(message),{status});};
const stamp=()=>Math.floor(Date.now()/1000);
const trim=(v,max,required=false)=>{
  if(typeof v!=='string'||v.length>max||required&&!v.trim())fail(400,'Vérifie les champs renseignés.');
  return v.trim();
};
const validId=id=>{if(typeof id!=='string'||!uuid.test(id))fail(404,'Élément introuvable.');return id;};
const randomAvatar=()=>{const a=new Uint32Array(1);do{crypto.getRandomValues(a);}while(a[0]>=4294967292);return a[0]%6;};

export async function carnetMember(db,member,companion,verb,path,body={},limit=async()=>{}){
  if(!member)fail(401,'Connecte-toi pour ouvrir ton carnet.');
  const postAccess=(verb==='GET'&&path==='carnet/posts')||
    (verb==='POST'&&(path==='carnet/post'||path==='carnet/post/delete'));
  if(!companion&&!postAccess)fail(403,'Ce carnet est réservé aux Compagnons de route.');
  const id=member.id,t=stamp();
  if(verb==='GET'&&path==='carnet/posts'){
    const posts=await sql(db,'SELECT '+fields+' FROM carnet_posts WHERE member_id=? ORDER BY updated DESC,id DESC LIMIT 100',id).all();
    return {posts:posts.results};
  }
  if(verb==='GET'&&path==='carnet'){
    await sql(db,'INSERT OR IGNORE INTO carnet_profiles(member_id,avatar,updated) VALUES(?,?,?)',id,randomAvatar(),t).run();
    const [profil,feedback,posts]=await Promise.all([
      sql(db,'SELECT avatar,display_name,theme,bio FROM carnet_profiles WHERE member_id=?',id).first(),
      sql(db,'SELECT '+feedbackFields+' FROM carnet_feedback WHERE member_id=? ORDER BY created DESC,id DESC LIMIT 200',id).all(),
      sql(db,'SELECT '+fields+' FROM carnet_posts WHERE member_id=? ORDER BY updated DESC,id DESC LIMIT 100',id).all()
    ]);
    return {profil,defaultName:member.pseudo||member.name||'Compagnon de route',feedback:feedback.results,posts:posts.results};
  }
  if(verb!=='POST')fail(404,'Page introuvable.');
  if(path==='carnet/profile'){
    const avatar=body.avatar,theme=body.theme;
    if(!Number.isInteger(avatar)||avatar<0||avatar>5||!themes.has(theme))fail(400,'Choisis un portrait et une couleur du carnet.');
    const display_name=trim(body.display_name,48),bio=trim(body.bio,180);
    await sql(db,'INSERT INTO carnet_profiles(member_id,avatar,display_name,theme,bio,updated) VALUES(?,?,?,?,?,?) ON CONFLICT(member_id) DO UPDATE SET avatar=excluded.avatar,display_name=excluded.display_name,theme=excluded.theme,bio=excluded.bio,updated=excluded.updated',id,avatar,display_name,theme,bio,t).run();
    return {profil:{avatar,display_name,theme,bio}};
  }
  if(path==='carnet/feedback'){
    await limit('carnet:feedback:'+id,24);
    const game=body.game||'',kind=body.kind;
    if(typeof game!=='string'||game&&!gamesById.has(game)||!kinds.has(kind))fail(400,'Choisis une rubrique et un type de retour.');
    const note=trim(body.body,3000,true),noteId=validId(body.id);
    // Client nonce makes retries safe after an interrupted request.
    await sql(db,'INSERT INTO carnet_feedback(id,member_id,game,kind,body,created) VALUES(?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING',noteId,id,game,kind,note,t).run();
    const saved=await sql(db,'SELECT '+feedbackFields+' FROM carnet_feedback WHERE id=? AND member_id=?',noteId,id).first();
    if(!saved)fail(409,'Ce retour n’a pas pu être enregistré.');
    return {feedback:saved};
  }
  if(path==='carnet/post'){
    await limit('carnet:post:'+id,60);
    const postId=validId(body.id),status=body.submit===true?'pending':'draft';
    const title=trim(body.title,150,status==='pending'),note=trim(body.body,5000,status==='pending');
    if(!title&&!note)fail(400,'Ajoute un titre ou quelques mots à ton billet.');
    const old=await sql(db,'SELECT status FROM carnet_posts WHERE id=? AND member_id=?',postId,id).first();
    if(old?.status==='pending'||old?.status==='accepted')fail(409,'Ce billet a déjà été proposé et n’est plus modifiable.');
    const chosen=await sql(db,'SELECT display_name FROM carnet_profiles WHERE member_id=?',id).first();
    const authorName=String(chosen?.display_name||member.pseudo||member.name||'Compagnon de route').slice(0,100);
    const result=await sql(db,`INSERT INTO carnet_posts(id,member_id,title,body,author_name,status,created,updated)
      VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET title=excluded.title,body=excluded.body,
      author_name=excluded.author_name,status=excluded.status,updated=excluded.updated
      WHERE carnet_posts.member_id=excluded.member_id AND carnet_posts.status IN ('draft','returned')`,
      postId,id,title,note,authorName,status,t,t).run();
    if(!result.meta.changes)fail(409,'Ce billet ne peut pas être modifié.');
    return {post:await sql(db,'SELECT '+fields+' FROM carnet_posts WHERE id=? AND member_id=?',postId,id).first()};
  }
  if(path==='carnet/post/delete'){
    const result=await sql(db,"DELETE FROM carnet_posts WHERE id=? AND member_id=? AND status IN ('draft','returned')",validId(body.id),id).run();
    if(!result.meta.changes)fail(404,'Brouillon introuvable.');
    return {ok:true};
  }
  fail(404,'Page introuvable.');
}

const identities="coalesce(nullif(p.display_name,''),nullif(m.pseudo,''),nullif(m.name,''),'Compagnon de route') AS display_name";
export async function carnetOwner(db,authorized,verb,path,body={}){
  if(!authorized)fail(401,'Connecte-toi à l’administration.');
  if(verb==='GET'&&path==='admin/carnet'){
    const [feedback,posts]=await Promise.all([
      sql(db,'SELECT f.id,f.game,f.kind,f.body,f.created,f.seen,'+identities+' FROM carnet_feedback f JOIN members m ON m.id=f.member_id LEFT JOIN carnet_profiles p ON p.member_id=m.id ORDER BY f.created DESC,f.id DESC LIMIT 300').all(),
      sql(db,"SELECT "+fields+" FROM carnet_posts WHERE status IN ('pending','accepted') ORDER BY status='pending' DESC,updated DESC,id DESC LIMIT 200").all()
    ]);
    return {feedback:feedback.results,posts:posts.results};
  }
  if(verb==='POST'&&path==='admin/carnet/feedback'){
    const r=await sql(db,'UPDATE carnet_feedback SET seen=? WHERE id=?',body.seen===true?1:0,validId(body.id)).run();
    if(!r.meta.changes)fail(404,'Retour introuvable.');
    return {ok:true};
  }
  if(verb==='POST'&&path==='admin/carnet/review'){
    const action=body.action;
    if(action!=='accept'&&action!=='return')fail(400,'Choisis une décision de relecture.');
    const note=trim(body.note||'',1000,action==='return');
    const r=await sql(db,"UPDATE carnet_posts SET status=?,review_note=?,updated=? WHERE id=? AND status='pending'",
      action==='accept'?'accepted':'returned',note,stamp(),validId(body.id)).run();
    if(!r.meta.changes)fail(404,'Billet à relire introuvable.');
    return {ok:true};
  }
  fail(404,'Page introuvable.');
}
