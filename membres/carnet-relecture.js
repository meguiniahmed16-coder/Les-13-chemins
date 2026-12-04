import {games} from './journey.js';
const $=id=>document.getElementById(id);
const state=$('carnet-review-status'),target=$('carnet-review-data');
const labels=new Map([['','Le site en général'],...games.map(g=>[g.id,g.title])]);
const kinds={idee:'Idée',bug:'Problème',impression:'Impression'};
const fmt=t=>new Intl.DateTimeFormat('fr-FR',{dateStyle:'medium',timeStyle:'short'}).format(new Date(t*1000));
function el(tag,body,className){const x=document.createElement(tag);if(body)x.textContent=body;if(className)x.className=className;return x;}
function button(text){const b=el('button',text,'carnet-button');b.type='button';return b;}
function apply(b,fn){b.onclick=async()=>{b.disabled=true;state.textContent='';try{await fn();}catch(e){state.textContent=e.message;}finally{b.disabled=false;}};}
async function req(base,path='',data){
 const r=await fetch(base+path,{method:data?'POST':'GET',credentials:'same-origin',cache:'no-store',headers:data?{'content-type':'application/json'}:undefined,body:data?JSON.stringify(data):undefined,signal:AbortSignal.timeout(20000)});
 const result=await r.json().catch(()=>({}));
 if(!r.ok)throw new Error(result.error||result.message||'La demande n’a pas abouti.');
 return result;
}
const api=(path,data)=>req('/api/membres/admin/carnet',path,data);
async function openDraft(post){
 // Never publish from here. Let the existing blog editor handle the final decision.
 const base='/api/atelier/double/admin/blog';
 const body='Billet invité de '+post.author_name+'\n\n'+post.body;
 const repo=await req(base);
 const normalized=value=>String(value||'').trim().replace(/\s+/g,' ');
 const exact=repo.posts.find(p=>p.title===post.title&&normalized(p.body)===normalized(body));
 if(exact){state.textContent=exact.status==='published'?'Ce billet est déjà publié.':'Ce billet a déjà un brouillon dans le blog.';return;}
 const created=await req(base,'',{title:post.title,body,status:'draft'});
 if(!created.post?.id||created.post.status!=='draft')throw new Error('Vérifie le résultat dans le blog avant de recommencer.');
 state.textContent='Le brouillon signé a été créé dans le blog. Il n’est pas publié.';
}
function review(data){
 const feedback=el('section','','carnet-card'),posts=el('section','','carnet-card');
 feedback.append(el('h2','Retours privés'));
 const filter=document.createElement('select');filter.setAttribute('aria-label','Filtrer les retours par jeu');
 for(const [id,title] of [['*','Tous les jeux et le site'],...labels]){const opt=el('option',title);opt.value=id;filter.append(opt);}
 const rows=el('div');feedback.append(filter,rows);
 const draw=()=>{
  const selected=filter.value;
  const items=data.feedback.filter(f=>selected==='*'||f.game===selected);
  rows.replaceChildren(...items.map(f=>{
   const item=el('article','','carnet-review-entry');
   item.append(el('h3',labels.get(f.game)||'Jeu'),el('p',f.display_name+' · '+kinds[f.kind]+' · '+fmt(f.created)),el('pre',f.body));
   const seen=button(f.seen?'Marquer non lu':'Marquer comme lu');
   apply(seen,async()=>{await api('/feedback',{id:f.id,seen:!f.seen});f.seen=!f.seen;seen.textContent=f.seen?'Marquer non lu':'Marquer comme lu';state.textContent='Statut enregistré.';});item.append(seen);return item;
  }));
  if(!items.length)rows.append(el('p','Aucun retour ici.'));
 };
 filter.onchange=draw;draw();
 posts.append(el('h2','Billets à relire'));
 if(!data.posts.length)posts.append(el('p','Aucun billet proposé pour le moment.'));
 for(const p of data.posts){
  const item=el('article','','carnet-review-entry');
  item.append(el('h3',p.title),el('p','Billet invité de '+p.author_name+' · '+fmt(p.updated)),el('pre',p.body));
  const actions=el('div','','carnet-links');
  if(p.status==='pending'){
   const note=document.createElement('textarea');note.maxLength=1000;note.rows=2;
   const label=el('label','Mot privé pour le compagnon (obligatoire en cas de retour)','carnet-field');label.append(note);item.append(label);
   const accept=button('Retenir ce billet'),back=button('Renvoyer à l’auteur');
   apply(accept,async()=>{await api('/review',{id:p.id,action:'accept',note:note.value});await load('Billet retenu ; rien n’a été publié.');});
   apply(back,async()=>{await api('/review',{id:p.id,action:'return',note:note.value});await load('Le billet a été renvoyé avec ton mot.');});
   actions.append(accept,back);
  }else{
   item.append(el('p','Retenu après relecture. Aucune publication automatique.'));
   const draft=button('Créer le brouillon signé dans le blog');apply(draft,()=>openDraft(p));actions.append(draft);
  }
  item.append(actions);posts.append(item);
 }
 target.replaceChildren(feedback,posts);target.hidden=false;
}
async function load(message=''){
 try{review(await api(''));state.textContent=message;}
 catch(e){target.hidden=true;target.replaceChildren();state.textContent=e.message+' Ouvre ton espace d’auteur pour te reconnecter.';}
}
addEventListener('pagehide',()=>{target.replaceChildren();target.hidden=true;});
addEventListener('pageshow',e=>{if(e.persisted)void load();});
void load();
