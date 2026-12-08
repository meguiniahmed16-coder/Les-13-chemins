/*
 * Public page text overrides. Discover the same static source fields in a
 * detached document (admin) and the displayed document (reader). No HTML is
 * accepted: the saved value can update only the original text node.
 */
const MAX_FIELDS=100, MAX_VALUE=3500;
const CANDIDATES='h1,h2,h3,h4,h5,h6,p,blockquote,figcaption,dt,dd,li';
const SKIP='nav,footer,form,dialog,script,style,template,noscript,svg,button,a,textarea,input,select,iframe,canvas,pre,code,[contenteditable],[aria-live],[hidden],[aria-hidden=true],[data-site-editor-exclude],#postTitle,#postBody,#conversationSection,#invitationMessage';
const STOP='[contenteditable], [data-site-editor-exclude], [hidden], [aria-hidden=true]';

export function normalizePagePath(raw) {
  if(typeof raw!=='string'||raw.length>180||!/^\/(?:[a-z0-9][a-z0-9/_-]*(?:\.html)?\/?)?$/i.test(raw)||raw.includes('//'))return '';
  const page=raw.replace(/\/index\.html$/i,'/')||'/';
  return /^\/films\/?$/i.test(page)?'/videos/':page;
}

function hashField(value) {
  let a=2166136261,b=3335557771;
  for(let i=0;i<value.length;i++){
    const c=value.charCodeAt(i);
    a=Math.imul(a^c,16777619);
    b=Math.imul(b^c,2246822507);
  }
  return (a>>>0).toString(36)+(b>>>0).toString(36);
}

export function collectEditableFields(root) {
  // Start with non-navigation editorial material; headings above <main> are
  // intentionally included, e.g. the Atlas heading. Preserve inline markup.
  const body=root.body||root;
  const seen=new Map(), fields=[];
  const doc=body.ownerDocument;
  if(!doc||typeof body.querySelectorAll!=='function')return fields;
  for(const element of body.querySelectorAll(CANDIDATES)){
    if(element.closest(SKIP)||element.matches(STOP))continue;
    const tag=element.localName;
    const walker=doc.createTreeWalker(element,4); // NodeFilter.SHOW_TEXT
    for(let node=walker.nextNode();node;node=walker.nextNode()){
      const owner=node.parentElement;
      if(!owner||owner.closest(CANDIDATES)!==element||owner.closest(SKIP))continue;
      const raw=node.nodeValue||'', original=raw.trim();
      if(original.length<2||original.length>MAX_VALUE||!/[\p{L}\p{N}]/u.test(original))continue;
      const stem=tag+'-'+hashField(original.replace(/\s+/g,' '));
      const count=seen.get(stem)||0;
      seen.set(stem,count+1);
      const key=stem+'-'+count;
      const start=raw.indexOf(original), prefix=raw.slice(0,start), suffix=raw.slice(start+original.length);
      fields.push({key,tag,original,element,node,prefix,suffix});
      if(fields.length===MAX_FIELDS)return fields;
    }
  }
  return fields;
}

export function applyEditableOverrides(rootOrFields, overrides) {
  if(!overrides||typeof overrides!=='object'||Array.isArray(overrides))return 0;
  const fields=Array.isArray(rootOrFields)?rootOrFields:collectEditableFields(rootOrFields);
  let count=0;
  for(const {key,node,prefix,suffix} of fields){
    if(!Object.hasOwn(overrides,key))continue;
    const replacement=overrides[key];
    if(typeof replacement!=='string'||replacement.length>MAX_VALUE||node.parentNode===null)continue;
    node.nodeValue=prefix+replacement+suffix;
    count++;
  }
  return count;
}
