
const d=JSON.parse(globalThis.carnetParts.join('')), $=x=>document.getElementById(x);
const quotidiennes=globalThis.carnetQuotidien;
if(quotidiennes){d.questions.push(...quotidiennes.questions);d.sources.push(...quotidiennes.sources);globalThis.carnetQuotidien=undefined;}
const s=Object.fromEntries(d.sources.map(x=>[x.id,x]));
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const svg=k=>'<svg aria-hidden="true"><use href="#'+k+'"/></svg>';
const badge=k=>'<span class="med">'+svg(k)+'</span>';
const addr=url=>{try {const u=new URL(url);return /^https?:$/.test(u.protocol)?esc(u.href):'#';}catch{return '#';}};
const norm=t=>String(t||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/œ/g,'oe').replace(/[^a-z0-9]+/g,' ').trim();
const stop=new Set('pourquoi comment peut pouvoir quoi quand quel quel quelle quels quelles est sont etre qui quoi pour dans chez avec sans estce suis veux veut peut doit fait faire une les des aux par sur plus ici cela cette celui celles ceci entre mes mon moi nous vous vos votre notre nos leur ils elles elle lui dont alors selon signifie sais savoir quel que jai jai bonjour comprendre parle rapport cause rien comme quelque chose avoir moi trouve trouve je ne tu y a pas non en du de la le'.split(' '));
const words=t=>[...new Set(norm(t).split(' ').filter(x=>x.length>2&&!stop.has(x)).map(x=>x.length>5?x.replace(/[sx]$/,'').replace(/(ement|ation|able|ateur|atrice|aire|ance|ernelle)$/,''):x))];
const idx=d.questions.map((q,i)=>({...q,num:i+1,name:norm(q.question),ask:words(q.question),key:words((q.mots_cles||[]).join(' ')),text:words(q.reponse),refs:(q.sources||[]).map(k=>s[k]).filter(Boolean).map(x=>norm(x.reference))}));
const ids=Object.fromEntries(idx.map(x=>[x.id,x]));
const freq={};for(const q of idx)for(const w of new Set([...q.ask,...q.key]))freq[w]=(freq[w]||0)+1;
function match(txt){
 const t=norm(txt), w=words(txt);
 return idx.map(q=>{
 if(t===q.name)return {q,score:1e6,exact:true};
 const ref=q.refs.some(x=>x===t||(t.length>=4&&/\d/.test(t)&&x.startsWith(t+' ')));
 const a=w.filter(x=>q.ask.includes(x)), k=w.filter(x=>q.key.includes(x)&&!q.ask.includes(x));
 const evidence=a.length+k.length;
 if(!evidence&&!ref)return {q,score:0};
 if(w.length>=3&&!ref&&evidence<2&&!w.some(x=>(a.includes(x)||k.includes(x))&&(freq[x]||0)<=3))return {q,score:0};
 let score=ref?70:0;
 for(const x of a)score+=9+6/(1+Math.log2(freq[x]||1));
 for(const x of k)score+=6+4/(1+Math.log2(freq[x]||1));
 for(const x of w)if(q.text.includes(x))score+=.6;
 return {q,score:score*(.68+.32*evidence/Math.max(1,w.length)),exact:false};
 }).filter(x=>x.score>0).sort((a,b)=>b.score-a.score||a.q.num-b.q.num);
}
function row(q,k='book'){return '<button type="button" class="row" data-id="'+esc(q.id)+'">'+badge(k)+'<span>'+esc(q.question)+'</span><span class="arrow">'+svg('arrow')+'</span></button>'; }
function reference(id){
 const x=s[id];if(!x)return '';
 return '<li><a class="reference" href="'+addr(x.url)+'" target="_blank" rel="noopener noreferrer">'+badge('book')+'<span><span class="reference-label">'+esc(x.nature)+'</span><strong>'+esc(x.reference)+'</strong><small>'+esc(x.auteur)+' · '+esc(x.oeuvre)+'</small></span><span class="arrow">'+svg('arrow')+'</span></a>'+(x.apport?'<p class="bridge">'+esc(x.apport)+'</p>':'')+'</li>';
}
function refs(title,items){const list=[...new Set((items||[]).filter(k=>s[k]))];return list.length?'<h3>'+title+'</h3><ul>'+list.map(reference).join('')+'</ul>':'';}
function cite(id){const x=s[id];return x?'<a href="'+addr(x.url)+'" target="_blank" rel="noopener noreferrer">'+esc(x.reference)+'</a>':'';}
const correctionApi='/api/foi-corrections',reviewApi='/api/admin/foi-corrections';
const correctionMarkup=`<details class="corrections"><summary class="row"><span class="med" aria-hidden="true">✎</span><span>Proposer une correction</span><span aria-hidden="true" class="arrow">→</span></summary>
<p>Une référence à rectifier, un passage à nuancer ? Indiquez le changement et la source qui permet de le vérifier.</p>
<form class="correction-form"><label for="correction-text">Votre proposition</label><textarea id="correction-text" rows="3" minlength="12" maxlength="800" required></textarea><label for="correction-source">Source ou référence précise</label><input id="correction-source" type="text" minlength="4" maxlength="350" required placeholder="Par ex. : Lc 10, 25–37">
<div class="trap" aria-hidden="true" inert><label>Site personnel<input name="website" value="" tabindex="-1" autocomplete="off"></label></div>
<label class="consent"><input name="consent" type="checkbox" required><span>J’accepte que ma proposition et sa source soient visibles avant vérification. Je n’y inclus aucune information personnelle.</span></label>
<button class="action" type="submit">Déposer la proposition</button></form>
<p class="correction-status" role="status"></p><h3>Propositions des lecteurs</h3><div class="correction-list" aria-live="polite"></div></details>`;
async function correctionRequest(path,body,admin=false){
 const r=await fetch(path,{credentials:admin?'same-origin':'omit',cache:'no-store',...(body?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{})});
 let data;try{data=await r.json();}catch{}
 if(!r.ok||!data){const e=new Error(data?.error||'Le service est momentanément indisponible.');e.status=r.status;throw e;}return data;
}
function correctionCard(entry){
 const card=document.createElement('article');card.className='correction';
 const mark=document.createElement('mark');mark.textContent=entry.verified?'Vérifiée':'En cours de vérification';
 if(entry.verified)mark.dataset.verified='';
 const note=document.createElement('p');note.textContent=entry.note;
 const source=document.createElement('small');source.textContent='Source proposée : '+entry.source;
 card.append(mark,note,source);return card;
}
function showCorrections(q){
 const node=$('results').querySelector('.chapter');
 node.insertAdjacentHTML('beforeend',correctionMarkup);
 const block=node.querySelector('.corrections'),list=block.querySelector('.correction-list'),status=block.querySelector('.correction-status'),form=block.querySelector('form'),submit=form.querySelector('button');
 let serial=0, pendingId;
 const path=correctionApi+'?fiche='+encodeURIComponent(q.id);
 async function load(){
  const check=++serial;
  try{
   const {entries}=await correctionRequest(path);
   if(check!==serial||!block.isConnected)return true;
   list.replaceChildren(...entries.map(correctionCard));
   if(!entries.length)list.textContent='Aucune proposition pour cette fiche.';
   return true;
  }catch(e){if(check===serial&&block.isConnected)list.textContent=e.message;return false;}
 }
 block.addEventListener('toggle',()=>{if(block.open)load();});
 const previous=new AbortController();
 document.addEventListener('foi-reviewed',()=>{if(block.isConnected&&block.open)load();},{signal:previous.signal});
 document.addEventListener('foi-fiche',()=>previous.abort(),{once:true});
 form.addEventListener('input',()=>{if(!submit.disabled)pendingId=undefined;});
 form.onsubmit=async ev=>{
  ev.preventDefault();if(submit.disabled)return;
  submit.disabled=true;status.textContent='Envoi de la proposition…';
  try {
   pendingId??=crypto.randomUUID();
   await correctionRequest(correctionApi,{id:pendingId,fiche:q.id,note:$('correction-text').value,source:$('correction-source').value,website:form.elements.website.value,consent:form.elements.consent.checked});
   pendingId=undefined;form.reset();const loaded=await load();status.textContent=loaded?'Proposition affichée, en cours de vérification.':'Proposition reçue. Rouvre la fiche pour vérifier son affichage.';
  }catch(e){status.textContent=e.message||'La proposition n’a pas pu être envoyée.';}
  finally{submit.disabled=false;}
 };
}
function renderReview(entries){
 const container=$('review-list');container.replaceChildren();
 if(!entries.length){container.textContent='Aucune proposition.';return;}
 entries.sort((a,b)=>Number(a.verified)-Number(b.verified));
 for(const entry of entries){
  const card=correctionCard(entry),link=document.createElement('a'),actions=document.createElement('div');actions.className='tools';
  link.className='review-link';link.textContent=ids[entry.fiche]?.question||'Ouvrir la fiche';link.href='?fiche='+encodeURIComponent(entry.fiche)+'#results';card.prepend(link);
  function button(label,decision){
   const b=document.createElement('button');b.type='button';b.className='action minor';b.textContent=label;
   b.onclick=async()=>{
    for(const v of container.querySelectorAll('button'))v.disabled=true;
    try{const data=await correctionRequest(reviewApi,{id:entry.id,decision},true);renderReview(data.entries);$('review-status').textContent=decision==='verify'?'Proposition vérifiée. Le texte de la fiche reste inchangé.':'Proposition retirée.';document.dispatchEvent(new Event('foi-reviewed'));$('review-open').focus();}
    catch(e){$('review-status').textContent=e.message;$('review-login').hidden=e.status!==401;for(const v of container.querySelectorAll('button'))v.disabled=false;}
   };
   actions.append(b);
  }
  if(!entry.verified)button('Valider','verify');button('Retirer','remove');card.append(actions);container.append(card);
 }
}
$('review-open').onclick=async()=>{
 $('review-open').disabled=true;$('review-status').textContent='Vérification de la session…';$('review-login').hidden=true;$('review-list').replaceChildren();
 try{const data=await correctionRequest(reviewApi,null,true);renderReview(data.entries);$('review-status').textContent='Session d’administration reconnue.';}
 catch(e){$('review-status').textContent=e.message;$('review-login').hidden=e.status!==401;}
 finally{$('review-open').disabled=false;}
};

function article(q){ document.dispatchEvent(new Event('foi-fiche'));
 const direct=q.references_directes??[];
 const thematic=q.textes_en_regard??[];
 const bridge=(q.passerelles||[]).map(b=>'<li class="bridge"><strong>'+cite(b.de)+' → '+cite(b.vers)+'</strong><br>'+esc(b.type)+' · '+esc(b.lecture)+'</li>').join('');
 $('results').innerHTML='<article class="chapter"><div class="chapter-head"><span class="eyebrow">Fiche '+q.num+' · '+esc(q.theme)+'</span><h2>'+esc(q.question)+'</h2><p>'+esc(q.reponse)+'</p>'+(q.nuance?'<p class="bridge"><strong>À distinguer : </strong>'+esc(q.nuance)+'</p>':'')+'</div><div class="chapter-body">'+refs('Références de la réponse',direct)+refs('Sources annotées',q.references_directes?[]:q.sources)+(bridge?'<h3>Ancien Testament en regard</h3><ul>'+bridge+'</ul>':'')+refs('Textes en regard dans ce dossier',thematic.filter(k=>!direct.includes(k)))+refs('Prolongements',q.prolongements)+'</div></article>';
 showCorrections(q);
}
function openQ(q){$('status').textContent='Fiche choisie';$('fallback').hidden=true;$('related').hidden=true;article(q);$('results').focus();}
function fallback(txt,near){
 $('missing').textContent=near?'Ce carnet n’a pas de réponse rédigée exactement pour votre formulation.':'Aucune fiche suffisamment proche.';
 $('explain').textContent=near?'La fiche ci-dessus peut servir de piste. Pour poser la question telle quelle, copiez-la dans une conversation.':'Essayez un mot-clé ou un passage, ou gardez votre formulation pour l’approfondir dans une conversation.';
 $('draft').value=txt;$('draft').hidden=true;$('copy-status').textContent='';$('fallback').hidden=false;
}
$('ask').onsubmit=evt=>{
 evt.preventDefault();const txt=$('q').value.trim();if(!txt){$('q').focus();return;}
 document.dispatchEvent(new Event('foi-fiche'));const found=match(txt),best=found[0];$('results').innerHTML='';$('related').hidden=true;$('fallback').hidden=true;
 $('status').textContent=best?(best.exact?'Question trouvée':'Fiche proche de votre question'):'Aucun résultat direct';
 if(best){article(best.q);if(!best.exact)fallback(txt,true);
 const next=found.slice(1,4).filter(x=>x.score>=5);
 if(next.length&&!best.exact){$('related-rows').innerHTML=next.map(x=>row(x.q)).join('');$('related').hidden=false;}}
 else fallback(txt,false);
 if(best)$('results').focus();else $('copy').focus();
};
$('copy').onclick=async()=>{let ok=false;try{await navigator.clipboard.writeText($('draft').value);ok=true;}catch{}if(ok){$('copy-status').textContent='Question copiée.';}else{$('draft').hidden=false;$('draft').select();try{ok=document.execCommand('copy');}catch{}$('copy-status').textContent=ok?'Question copiée.':'Question sélectionnée pour la copier manuellement.';}};
globalThis.carnetParts=undefined;
$('examples').innerHTML=['prochain','resurrection','suite-prier-dans-une-journee-pleine-1','personnel-paroles-numeriques-2'].filter(k=>ids[k]).map((k,i)=>row(ids[k],['trail','spark','leaf','book'][i])).join('');
document.addEventListener('click',ev=>{const b=ev.target.closest('button[data-id]');if(!b)return;const chosen=ids[b.dataset.id];if(chosen)openQ(chosen);});
for(const t of [...new Set(idx.map(x=>x.theme))].sort((a,b)=>a.localeCompare(b,'fr')))$('theme').add(new Option(t,t));
let page=0;
function browse(){const theme=$('theme').value,list=idx.filter(q=>(!theme||q.theme===theme)&&(!$('personal')?.checked||q.application_personnelle));$('total').textContent=list.length+' fiches · Page '+(page+1)+' sur '+Math.max(1,Math.ceil(list.length/12));$('browse').innerHTML=list.slice(page*12,page*12+12).map(q=>row(q)).join('');$('prev').disabled=page===0;$('next').disabled=(page+1)*12>=list.length;}
if($('personal'))$('personal').onchange=()=>{page=0;browse();};
$('theme').onchange=()=>{page=0;browse();};$('prev').onclick=()=>{if(page>0)page--;browse();};$('next').onclick=()=>{page++;browse();};browse();const linked=new URL(location.href).searchParams.get('fiche'); if(ids[linked]&&Object.hasOwn(ids,linked))article(ids[linked]);else if(ids.prochain)article(ids.prochain);
