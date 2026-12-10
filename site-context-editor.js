import {hasAuthorSession} from './membres/author-access.js';
import {applyEditableOverrides,collectEditableFields,normalizePagePath} from './site-editor-content.js';

const safePostId=(value)=>typeof value==='string'&&/^[a-z0-9][a-z0-9_-]{0,100}$/i.test(value)?value:'';
const filmSlug=(value)=>typeof value==='string'&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)&&value.length<=100?value:'';
const admin='/admin-blog.html';
const blogPage='/ahmed-marie.html';

export function contextualEditor(path,{film='',post='',article=false,piece=''}={}) {
  const page=normalizePagePath(path);
  if(!page)return '';
  if((page==='/l-odeur-du-bois.html'||page.startsWith('/boutique/'))&&safePostId(piece))
    return admin+'?view=creations&piece='+encodeURIComponent(piece);
  const slug=filmSlug(page.match(/^\/(?:videos|films)\/([^/]+)\/$/)?.[1]||film);
  if(page==='/videos/'||page==='/videos'||/^\/(?:videos|films)\/[a-z0-9-]+\/$/.test(page)){
    return admin+'?view=films'+(slug?'&film='+encodeURIComponent(slug):'');
  }
  if(page===blogPage&&article&&safePostId(post))return admin+'?view=blog&post='+encodeURIComponent(post);
  return admin+'?view=pages&page='+encodeURIComponent(page);
}

if(typeof document!=='undefined'){
  const marker=document.querySelector('meta[name=site-editor-page]');
  const page=normalizePagePath(marker?.content);
  if(page){
    const labels={page:'Éditer cette page',post:'Éditer ce billet',film:'Éditer les films'};
    const params=new URLSearchParams(location.search);
    const carnet=page===blogPage||page.startsWith('/blog/');
    const directPost=page.startsWith('/blog/billets/')?safePostId(document.querySelector('meta[name=site-editor-post]')?.content):'';
    const requestedPiece=params.get('piece')||'';
    const piece=document.querySelector('meta[name=site-editor-piece]')?.content
      || (page==='/l-odeur-du-bois.html'&&(params.get('vue')==='piece'||params.get('depuis')==='salon')&&/^(?:[a-f0-9-]{36}|santal-rose)$/.test(requestedPiece)?requestedPiece:'');
    const dedicated=contextualEditor(page,{piece}).includes('view=films');
    const creation=contextualEditor(page,{piece}).includes('view=creations');
    // Capture nodes before an asynchronously loaded widget can change the DOM.
    const fields=(dedicated&&page!=='/videos/')||creation||directPost?[]:collectEditableFields(document);
    let publicRequest=0, applied=new Set();
    async function applyPublic(){
      if(!fields.length)return;
      const run=++publicRequest;
      try{
        const r=await fetch('/api/pages?'+new URLSearchParams({page}),{
          cache:'no-store',credentials:'omit',headers:{Accept:'application/json'},signal:AbortSignal.timeout(6000),
        });
        if(!r.ok||!r.headers.get('content-type')?.includes('application/json'))return;
        const {fields:records}=await r.json();
        if(run!==publicRequest||!Array.isArray(records))return;
        const overrides=Object.create(null);
        for(const entry of records.slice(0,100))if(typeof entry?.id==='string'&&typeof entry.value==='string')overrides[entry.id]=entry.value;
        const current=new Set(Object.keys(overrides));
        // Restore fields removed while this document was in bfcache, but
        // never touch a node that did not have an override.
        for(const field of fields)if(applied.has(field.key)&&!current.has(field.key))overrides[field.key]=field.original;
        applyEditableOverrides(fields,overrides);
        applied=current;
      }catch{/* public HTML remains usable if editing service is unavailable */}
    }

    function link(id,label){
      const a=document.createElement('a');
      a.id=id;
      a.className='site-context-edit';
      a.textContent=label;
      return a;
    }
    function render(){
      const host=document.querySelector('nav.site-nav')||document.body.firstElementChild;
      if(carnet){
        let footer=document.getElementById('tda-return');
        if(!footer){
          footer=document.createElement('nav');footer.id='tda-return';footer.className='tda-return tda-return-carnet';
          footer.setAttribute('aria-label','Revenir dans le site');document.body.append(footer);
        }
        let edit=document.getElementById('site-page-edit-tools');
        if(!edit){
          edit=link('site-page-edit-tools','Éditer la page');
          edit.className='site-context-edit tda-return-link';
          edit.dataset.carnetEditor='true';
          footer.append(edit);
        }
        const current=safePostId(document.querySelector('.blog-public-links [aria-current="page"][data-post-id]')?.dataset.postId);
        const opened=page===blogPage&&(new URLSearchParams(location.search).has('billet')||location.hash==='#billet');
        const post=directPost||(opened?current:'');
        edit.href=post?contextualEditor(blogPage,{article:true,post}):contextualEditor(page);
        edit.textContent=post?'Éditer le billet':'Éditer la page';
        return;
      }

      if(!host)return;
      let toolbar=document.getElementById('site-page-edit-tools');
      if(!toolbar){
        toolbar=document.createElement('div');toolbar.id='site-page-edit-tools';toolbar.className='site-context-tools';toolbar.setAttribute('role','group');toolbar.setAttribute('aria-label','Outils de l’administrateur');
        toolbar.append(link('site-page-edit',creation?'Éditer cette création':dedicated?labels.film:page.startsWith('/blog/')?labels.post:labels.page));
        const homeFooter=page==='/'?document.querySelector('footer#suivre-le-chemin'):null;
        if(homeFooter)homeFooter.before(toolbar);
        else if(host.matches('nav.site-nav'))host.after(toolbar);
        else document.body.prepend(toolbar);
      }
      const film=new URLSearchParams(location.search).get('film')||'';
      const pageLink=toolbar.querySelector('a');
      pageLink.href=contextualEditor(page,{film,piece});
      if(dedicated&&/\/(?:videos|films)\/[a-z0-9-]+\//.test(page))pageLink.textContent='Éditer ce film';
      if(page!==blogPage)return;
      const article=document.getElementById('billet'), select=document.getElementById('postSelect');
      let edit=document.getElementById('site-post-edit');
      const target=safePostId(select?.value);
      if(!article||!target){edit?.remove();return;}
      if(!edit){
        edit=link('site-post-edit',labels.post);
        edit.classList.add('site-context-edit-post');
        article.prepend(edit);
      }
      edit.href=contextualEditor(page,{post:target,article:true});
      // A direct link to a note should use the note’s manager without scrolling.
      const linked=new URLSearchParams(location.search).has('billet')||location.hash==='#billet';
      if(linked){pageLink.href=edit.href;pageLink.textContent=labels.post;}
      else pageLink.textContent=labels.page;
    }
    let authorRequest=0,author=false;
    const refreshLink=()=>{if(author)render();};
    async function verify(){
      const run=++authorRequest;
      author=false;
      document.getElementById('site-page-edit-tools')?.remove();
      document.getElementById('site-post-edit')?.remove();
      try{
        if(!await hasAuthorSession('atelier',{passive:true})||run!==authorRequest)return;
        author=true;render();
      }catch{/* never show controls when author session cannot be confirmed */}
    }
    document.addEventListener('change',event=>{if(event.target?.id==='postSelect')refreshLink();});
    document.addEventListener('site-blog-post-change',refreshLink);
    window.addEventListener('hashchange',refreshLink);
    window.addEventListener('popstate',refreshLink);
    window.addEventListener('pageshow',event=>{if(event.persisted){void verify();void applyPublic();}});
    void verify();
    void applyPublic();
  }
}
