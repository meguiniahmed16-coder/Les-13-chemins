import baseRecords from './atelier-catalogue.js?v=journal1';
import wardrobe from './atelier-vestiaire.js?v=1';
const records=[...baseRecords,...wardrobe];
const pages = {
 explorer:['01 · Faire le tour','Choisis une porte d’entrée','Le récit, le Salon, la carte, le bois et ce qui les relie.'],
 refaire:['02 · Passer à l’atelier','Essaie par toi-même','Des exercices courts, sans avoir à refaire tout le site.'],
 projets:['03 · Entrer par une scène','Les projets','Retrouve le résultat, un point d’entrée dans le code et ses ressources.'],
 catalogue:['04 · Trouver une source','Le catalogue','Filtre les ressources par projet, type, usage ou licence. Les essais sont signalés.']
};
const labels = {project:'Projet',type:'Type',status:'Usage',license:'Licence'};
const $ = s=>document.querySelector(s);
const cardList=$('#cards'), search=$('#q'), tabs=[...document.querySelectorAll('[data-view]')], filters=[...document.querySelectorAll('[data-filter]')];
const normal=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const byId=new Map(records.map(r=>[r.id,r]));
const PAGE_SIZE=24;
let view='explorer',selected='',searchFrame=0,limit=PAGE_SIZE;
function el(tag,content,cls){
 const node=document.createElement(tag);if(content!=null)node.textContent=content;if(cls)node.className=cls;return node;
}
function link(text,href){const a=el('a',text);a.href=href;return a;}
function active(){return filters.filter(n=>n.value);}
function urlFor(id){
 const u=new URL(location.href);u.search='';u.hash=id||'recherche';
 if(view!=='explorer')u.searchParams.set('vue',view);
 if(search.value.trim())u.searchParams.set('q',search.value.trim());
 for(const n of active())u.searchParams.set(n.dataset.filter,n.value);
 return u;
}
function save(mode='replaceState',id=selected){limit=PAGE_SIZE;history[mode](null,'',urlFor(id));}
function state(){
 limit=PAGE_SIZE;
 const u=new URL(location.href),key=u.searchParams.get('vue');selected=decodeHash(u.hash);
 view=Object.hasOwn(pages,key||'')?key:(byId.get(selected)?.tab||'explorer');
 search.value=u.searchParams.get('q')||'';
 for(const n of filters)n.value=[...n.options].some(o=>o.value===u.searchParams.get(n.dataset.filter))?u.searchParams.get(n.dataset.filter):'';
}
function decodeHash(hash){try{const id=decodeURIComponent(hash.slice(1));return byId.has(id)?id:'';}catch{return '';}}
for(const n of filters){
 n.add(new Option('Tous', ''));
 const options=[...new Set(records.map(r=>r[n.id]).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'fr'));
 for(const v of options)n.add(new Option(v,v));
 n.addEventListener('change',()=>{selected='';save();render();});
}
for(const a of tabs){
 a.addEventListener('click',ev=>{
  if(ev.button||ev.metaKey||ev.ctrlKey||ev.altKey||ev.shiftKey)return;
  ev.preventDefault();view=a.dataset.view;selected='';save('pushState');render();
 });
}
$('.af-search').addEventListener('submit',ev=>{ev.preventDefault();});
search.addEventListener('input',()=>{
 selected='';cancelAnimationFrame(searchFrame);
 searchFrame=requestAnimationFrame(()=>{save();render();});
});
$('#filter-box').addEventListener('toggle',()=>{$('#filter-number').textContent=active().length?('· '+active().length):'';});
const glbExample=`<!-- Exemple autonome ; licence MIT (voir la licence intégrale liée). -->
<!doctype html><meta charset="utf-8"><title>Faire marcher un modèle GLB</title>
<style>body{margin:0}canvas{display:block}</style>
<script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.js","three/addons/":"https://cdn.jsdelivr.net/npm/three@0.169.0/examples/jsm/"}}</script>
<script type="module">
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
const scene=new THREE.Scene();
scene.background=new THREE.Color(0xf6eedc);
const camera=new THREE.PerspectiveCamera(38,innerWidth/innerHeight,.1,100);
camera.position.set(1.7,1.3,3.8);camera.lookAt(0,.9,0);
const renderer=new THREE.WebGLRenderer({antialias:true});
renderer.setSize(innerWidth,innerHeight);document.body.append(renderer.domElement);
scene.add(new THREE.HemisphereLight(0xfff4db,0x697f70,2));
const soleil=new THREE.DirectionalLight(0xffffff,2);
soleil.position.set(2,4,3);scene.add(soleil);
let mixer;
new GLTFLoader().load('./personnage.glb', ({scene:actor,animations})=>{
  scene.add(actor);
  const clip=animations.find(a=>/marche|walk/i.test(a.name));
  if(!clip){document.body.append('Aucun clip Marche ou Walk dans ce GLB.');return;}
  mixer=new THREE.AnimationMixer(actor);
  mixer.clipAction(clip).play();
},undefined,()=>document.body.append('Place personnage.glb à côté de cette page.'));
const clock=new THREE.Clock();
renderer.setAnimationLoop(()=>{mixer?.update(Math.min(clock.getDelta(),.05));renderer.render(scene,camera);});
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});
</script>`;
const shelfExample=`<!-- Exemple original "L’étagère". Licence MIT (voir la licence intégrale liée). -->
<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>L’étagère</title><style>body{background:#f6eedc;color:#203b33;font:18px system-ui;max-width:40rem;margin:40px auto;padding:16px}button{font:inherit;margin:4px;padding:12px}</style>
<h1>L’étagère</h1><p id="etat" role="status"></p><div id="cases"></div>
<script>
const pile=[2,1,3], etagere=[1,3,2], remplie=new Set();
let n=0;
const etat=document.querySelector('#etat'), cases=document.querySelector('#cases');
const annoncer=()=>{etat.textContent=n===pile.length?'Étagère complète !':'Livre à ranger : taille '+pile[n];};
etagere.forEach((taille,i)=>{
 const b=document.createElement('button');b.textContent='Case '+taille;
 b.onclick=()=>{
  if(remplie.has(i)||n===pile.length)return;
  if(pile[n]!==taille){etat.textContent='Essaie une case de taille '+pile[n]+'.';return;}
  remplie.add(i);n++;b.textContent='Livre '+taille+' placé';b.disabled=true;annoncer();
 };
 cases.append(b);
});
annoncer();
</script>`;
const MIT = 'MIT License\n\nCopyright (c) 2026 Les Treize Chemins (exemples pédagogiques originaux\n« L’étagère » et « Faire marcher un modèle GLB » de la page Comment c’est fait).\n\nPermission is hereby granted, free of charge, to any person obtaining a copy\nof this software and associated documentation files (the "Software"), to deal\nin the Software without restriction, including without limitation the rights\nto use, copy, modify, merge, publish, distribute, sublicense, and/or sell\ncopies of the Software, and to permit persons to whom the Software is\nfurnished to do so, subject to the following conditions:\n\nThe above copyright notice and this permission notice shall be included in all\ncopies or substantial portions of the Software.\n\nTHE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR\nIMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,\nFITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE\nAUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER\nLIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,\nOUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE\nSOFTWARE.';
function download(str,name){
 const u=URL.createObjectURL(new Blob(['<!--\n'+MIT+'\n-->\n',str],{type:'text/html;charset=utf-8'}));
 const a=link('',u);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),3500);
}
function exercise(detail,id){
 if(id==='recette-etagere'){
  const demo=el('div');const hint=el('p');hint.setAttribute('role','status');
  const buttons=el('div',null,'demo-slots');const again=el('button','Rejouer','action');again.type='button';
  let i=0;const sequence=[2,1,3],shelf=[1,3,2];
  function setup(){
   i=0;hint.textContent='Livre à ranger : taille '+sequence[i];buttons.replaceChildren();
   for(const size of shelf){
    const b=el('button','Case '+size,'action');b.type='button';
    b.onclick=()=>{if(sequence[i]!==size){hint.textContent='Essaie une case de taille '+sequence[i]+'.';return;}
     b.disabled=true;b.textContent='Livre '+size+' placé';i++;
     if(i===sequence.length){hint.textContent='Étagère complète !';again.focus();}
     else{hint.textContent='Livre à ranger : taille '+sequence[i];buttons.querySelector(':enabled')?.focus();}
    };buttons.append(b);
   }
  }
  again.onclick=()=>{setup();buttons.querySelector('button').focus();};
  setup();demo.append(hint,buttons,again);detail.append(demo);
 }
 if(id==='recette-etagere'||id==='recette-glb'){
  const isGlb=id==='recette-glb', text=isGlb?glbExample:shelfExample;
  const b=el('button','Télécharger l’exemple HTML','action');b.type='button';b.onclick=()=>download(text,isGlb?'personnage-glb.html':'etagere.html');
  if(isGlb)detail.append(el('p','Conseil : avec Python installé, lance python -m http.server 8000 dans le dossier, puis ouvre localhost:8000. L’exemple GLB télécharge Three.js à l’ouverture.'));
  const d=el('details');d.append(el('summary','Lire le code de l’exemple'),el('pre',text));detail.append(b,d,link('Licence MIT des exemples','/atelier-exemples-licence.txt'));
 }
}
function create(r){
 const article=el('article',null,'af-card');article.id=r.id;
 if(r.image){const img=el('img');img.src=r.image;img.alt='';img.loading='lazy';article.append(img);}
 const wrap=el('div');const badges=el('div',null,'af-card-labels');
 for(const v of [r.type,r.project,...(r.tab==='catalogue'?[r.status,r.license]:[])])badges.append(el('span',v));
 wrap.append(badges,el('h3',r.title),el('p',r.summary));
 const detail=el('details');detail.append(el('summary',r.tab==='refaire'?'Ouvrir la recette':'Ouvrir la fiche'),el('p',r.detail));
 detail.open=selected===r.id;
 if(r.steps?.length){
  const ol=el('ol');for(const [a,b] of r.steps){const li=el('li');li.append(el('strong',a+' : '),document.createTextNode(b));ol.append(li);}detail.append(ol);
 }
 exercise(detail,r.id);
 const links=el('div',null,'af-card-links');for(const [t,h] of r.links)links.append(link(t,h));
 if(r.tab==='projets'){const u=new URL(location.pathname,location.origin);u.searchParams.set('vue','catalogue');u.searchParams.set('projet',r.project);u.hash='recherche';links.append(link('Voir les ressources de ce projet',u));}
 const permalink=link('Lien direct vers la fiche','?vue='+r.tab+'#'+r.id);
 permalink.onclick=ev=>{if(ev.button||ev.metaKey||ev.ctrlKey||ev.altKey||ev.shiftKey)return;ev.preventDefault();view=r.tab;selected=r.id;search.value='';for(const n of filters)n.value='';save('pushState');render(true);};
 links.append(permalink);detail.append(links);wrap.append(detail);article.append(wrap);return article;
}
function clear(){
 search.value='';for(const f of filters)f.value='';selected='';save();render();
}
function render(scroll=false){
 const query=search.value.trim();const terms=normal(query).split(/\s+/).filter(Boolean);
 const chosen=active();
 $('#filter-box').hidden=view!=='catalogue'&&!query&&chosen.length===0;
 $('#filter-number').textContent=chosen.length?'· '+chosen.length:'';
 $('#chips').replaceChildren();$('#chips').hidden=!chosen.length;
 for(const f of chosen){
  const b=el('button',labels[f.id]+' : '+f.value+' ×');b.type='button';b.setAttribute('aria-label','Retirer le filtre '+labels[f.id]+' : '+f.value);
  b.onclick=()=>{f.value='';selected='';save();render();const next=$('#chips button');if(next)next.focus();else $('#filter-box summary').focus();};$('#chips').append(b);
 }
 for(const a of tabs){if(a.dataset.view===view)a.setAttribute('aria-current','true');else a.removeAttribute('aria-current');}
 const list=records.filter(r=>{
  if(!terms.length&&r.tab!==view&&!(chosen.length&&view!=='catalogue'&&r.tab==='catalogue'))return false;
  if(!chosen.every(n=>n.value===r[n.id]))return false;
  const corpus=normal([r.title,r.type,r.project,r.summary,r.detail,r.tags,r.status,r.license].join(' '));
  return terms.every(t=>corpus.includes(t));
 });
 if(terms.length&&view!=='catalogue')list.sort((a,b)=>Number(b.tab===view)-Number(a.tab===view));
 const [k,h,d]=pages[view];$('#out-kicker').textContent=query?'Recherche dans tout l’atelier':k;$('#out-title').textContent=query?('Résultats pour « '+query+' »'):h;
 $('#out-desc').textContent=query?'Les résultats couvrent les quatre rubriques.':d;
 $('#count').textContent=list.length+' '+(list.length===1?'fiche':'fiches');
 cardList.classList.toggle('list',view==='catalogue'||!!query);const fragment=document.createDocumentFragment();
 if(selected){const n=list.findIndex(r=>r.id===selected);if(n>=limit){list.unshift(list.splice(n,1)[0]);}}
 if(list.length)for(const r of list.slice(0,limit))fragment.append(create(r));
 else{const div=el('div',null,'af-empty');const b=el('button','Effacer la recherche et les filtres');b.type='button';b.onclick=()=>{clear();search.focus();};div.append(el('p','Aucune fiche avec ces critères. Essaie un terme plus court ou enlève un filtre.'),b);fragment.append(div);}
 cardList.replaceChildren(fragment);
 if(list.length>limit){
  const next=el('button','Afficher '+Math.min(PAGE_SIZE,list.length-limit)+' fiches de plus','af-more');
  next.type='button';next.onclick=()=>{
   const old=limit;limit+=PAGE_SIZE;render();
   const first=cardList.querySelectorAll('article')[old];if(first){first.tabIndex=-1;first.focus();}
  };cardList.append(next);
 }
 if(scroll&&selected)requestAnimationFrame(()=>document.getElementById(selected)?.scrollIntoView({block:'start'}));
}
function load(){state();render(true);}
window.addEventListener('popstate',load);
window.addEventListener('hashchange',load);
load();
