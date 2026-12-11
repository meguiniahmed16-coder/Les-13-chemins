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
      const query=new URLSearchParams(location.search);
      let toolbar=document.getElementById('site-page-edit-tools');
      if(!toolbar){
        toolbar=document.createElement('div');toolbar.id='site-page-edit-tools';toolbar.className='site-context-tools';toolbar.setAttribute('role','group');toolbar.setAttribute('aria-label','Outils de l’administrateur');
        toolbar.append(link('site-page-edit',labels.page));
        const footer=document.querySelector('footer#suivre-le-chemin')
          ||document.querySelector('footer[data-site-return-footer]')
          ||document.getElementById('journal-des-chemins')
          ||document.querySelector('.tda-legal-footer')
          ||document.querySelector('body > footer');
        if(footer)footer.before(toolbar);else document.body.append(toolbar);
      }
      const pageLink=toolbar.querySelector('a');
      if(carnet){
        const current=safePostId(document.querySelector('.blog-public-links [aria-current="page"][data-post-id]')?.dataset.postId);
        const opened=page===blogPage&&(query.has('billet')||location.hash==='#billet');
        const post=directPost||(opened?current:'');
        pageLink.href=post?contextualEditor(blogPage,{article:true,post}):contextualEditor(page);
        pageLink.textContent=post?labels.post:labels.page;
        return;
      }
      pageLink.href=contextualEditor(page,{film:query.get('film')||'',piece});
      pageLink.textContent=creation?'Éditer cette création':dedicated?(/\/(?:videos|films)\/[a-z0-9-]+\//.test(page)?'Éditer ce film':labels.film):labels.page;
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
