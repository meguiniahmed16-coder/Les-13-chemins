import {cats,films} from './films-data.mjs';

// The built-in films keep their URLs, translations and additional content.
// Only the layout and category choices belong to the editable catalog.
const originals=films.map(f=>f.slug);
const builtIn=new Set(originals);
export function categoryKey(value){
 return value.normalize('NFKD').replace(/\p{M}/gu,'').trim().replace(/\s+/g,' ').toLowerCase();
}
export function catalogFor({films:published,catalog}){
 const categories=catalog?.categories??Object.entries(cats).map(([id,label])=>({id,label}));
 const redirects=catalog?.redirects??{};
 const added=published.filter(f=>!builtIn.has(f.slug)).map(f=>f.slug);
 const visible=new Set([...originals,...added]);
 const ordered=(catalog?.order??[]).filter(slug=>visible.has(slug));
 // New releases enter just below the featured film, without disturbing a manual order.
 const first=ordered.shift()||originals[0];
 const placed=new Set([first,...ordered]);
 const order=[first,...added.filter(s=>!placed.has(s)),...ordered,...originals.filter(s=>!placed.has(s))];
 return {categories,redirects,order};
}
export function filmCategory(id,catalog){
 return catalog.redirects[id]??id;
}
export function validCategories(rows,catalog){
 const ids=new Set(catalog.categories.map(c=>c.id));
 return rows.every(f=>ids.has(f.cat));
}
export function cleanCatalog(raw,published){
 if(!raw||!Array.isArray(raw.categories)||!raw.categories.length||raw.categories.length>100||
    !Array.isArray(raw.order)||raw.order.length>originals.length+100||!raw.redirects||
    typeof raw.redirects!=='object'||Array.isArray(raw.redirects))return null;
 const categories=[],ids=new Set(),names=new Set(['tout']);
 for(const c of raw.categories){
  if(typeof c?.id!=='string'||(!Object.hasOwn(cats,c.id)&&!/^c-[a-f0-9-]{36}$/.test(c.id))||ids.has(c.id))return null;
  if(typeof c.label!=='string'||c.label.length>60||/[\x00-\x1f<>]/.test(c.label))return null;
  const label=c.label.trim().replace(/\s+/g,' '),key=categoryKey(label);
  if(!key||names.has(key)||Object.hasOwn(cats,c.id)&&label!==cats[c.id])return null;
  const note=c.note??'';
  if(typeof note!=='string'||note.length>240||/[\x00-\x1f<>]/.test(note))return null;
  names.add(key);ids.add(c.id);
  categories.push({id:c.id,label,...note.trim()&&{note:note.trim()}});
 }
 const redirects={};
 for(const id of Object.keys(cats)){
  if(ids.has(id))continue;
  const target=raw.redirects[id];
  if(!ids.has(target))return null;
  redirects[id]=target;
 }
 const known=new Set([...originals,...published.map(f=>f.slug)]);
 if(new Set(raw.order).size!==raw.order.length||raw.order.some(s=>!known.has(s)))return null;
 return catalogFor({films:published,catalog:{categories,redirects,order:raw.order}});
}

