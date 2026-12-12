const root=document.querySelector('#wiki');
const publicURL='/api/mars-wiki';
const adminURL='/api/admin/mars-wiki';
const byId=id=>document.getElementById(id);
function tag(name,value,cls){
 const node=document.createElement(name);
 if(value!==undefined)node.textContent=value;
 if(cls)node.className=cls;
 return node;
}
async function request(path,data,{admin=false}={}){
 const response=await fetch(path,{credentials:admin?'same-origin':'omit',cache:admin?'no-store':'default',...(data?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(data)}:{})});
 let result;
 try{result=await response.json();}catch{}
 if(!response.ok||!result){const e=new Error(result?.error||(response.status===429?'Trop de tentatives. Réessaie dans un instant.':'Le wiki ne répond pas pour le moment.'));e.status=response.status;throw e;}
 return result;
}
const dateFormat=new Intl.DateTimeFormat('fr-FR',{dateStyle:'long',timeZone:'Europe/Paris'});
function writeList(area,items,empty,action){
 area.replaceChildren();
 if(!items.length){area.append(tag('p',empty,'wiki-hint'));return;}
 for(const item of items){
  const card=tag('article',undefined,'wiki-entry');
  card.id=(action?'relecture-':'contribution-')+item.id;
  const name=tag(action?'h4':'h3',item.title);
  const moment=item.publishedAt||item.submittedAt;
  const when=moment&&Number.isFinite(Date.parse(moment))?' · '+dateFormat.format(new Date(moment)):'';
  card.append(tag('p',item.topic+' · '+item.pseudonym+when,'wiki-byline'),name,tag('p',item.body,'wiki-text'));
  if(item.reference)card.append(tag('p','Référence proposée : '+item.reference,'wiki-ref'));
  if(action)action(card,item);else{
   const link=tag('a','Lien vers cette contribution','wiki-link');link.href='#'+card.id;card.append(link);
  }
  area.append(card);
 }
}
function loadPublic(){
 return request(publicURL).then(({published})=>{
  writeList(byId('wiki-publications'),published,'Aucune contribution publiée pour le moment.');
  if(location.hash.startsWith('#contribution-'))byId(location.hash.slice(1))?.scrollIntoView();
 }).catch(e=>{byId('wiki-publications').textContent=e.message;});
}
function main(){
 let draftId=crypto.randomUUID();
 const form=byId('wiki-form'), feedback=byId('wiki-result');
 form.querySelector('button').disabled=false;
 form.addEventListener('submit',async e=>{
  e.preventDefault();
  const button=form.querySelector('button');
  if(button.disabled)return;
  button.disabled=true;feedback.textContent='Envoi de la proposition…';
  try{
   const values=Object.fromEntries(new FormData(form));
   values.consent=form.elements.consent.checked;
   await request(publicURL,{id:draftId,...values});
   form.reset();draftId=crypto.randomUUID();feedback.textContent='Proposition reçue. Elle reste privée jusqu’à sa validation.';
  }catch(e){feedback.textContent=e.message;}finally{button.disabled=false;}
 });
 loadPublic();
 const mod=byId('moderation'), info=byId('wiki-mod-status'), login=byId('wiki-login');
 function button(card,item,label,decision){
  const node=tag('button',label,decision==='publish'?'wiki-button':'wiki-button wiki-button--light');
  node.type='button';
  node.addEventListener('click',async ()=>{
   for(const b of card.querySelectorAll('button'))b.disabled=true;
   info.textContent='Enregistrement…';
   try{
    const state=await request(adminURL,{id:item.id,decision},{admin:true});
    renderModeration(state);
    info.textContent=decision==='publish'?'Contribution publiée.':decision==='withdraw'?'Contribution retirée.':'Proposition refusée.';
    if(decision!=='reject')writeList(byId('wiki-publications'),state.published,'Aucune contribution publiée pour le moment.');
   }catch(e){info.textContent=e.message;for(const b of card.querySelectorAll('button'))b.disabled=false;}
  });
  card.append(node);
 }
 function renderModeration({pending,published}){
  login.hidden=true;
  writeList(byId('wiki-pending'),pending,'Aucune proposition à relire.',(card,item)=>{button(card,item,'Publier','publish');button(card,item,'Refuser','reject');});
  writeList(byId('wiki-published-admin'),published,'Aucune contribution publiée.',(card,item)=>button(card,item,'Retirer de la page','withdraw'));
 }
 async function loadModeration(){
  info.textContent='Vérification de la session…';
  try{renderModeration(await request(adminURL,null,{admin:true}));info.textContent='Session auteur reconnue.';}
  catch(e){info.textContent=e.message;login.hidden=e.status!==401;byId('wiki-pending').replaceChildren();byId('wiki-published-admin').replaceChildren();}
 }
 mod.addEventListener('toggle',()=>{if(mod.open)loadModeration();});
 byId('wiki-reload-admin').addEventListener('click',loadModeration);
 if(location.hash==='#moderation')mod.open=true;
}
if(root)main();
