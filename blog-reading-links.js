import {blogArticlePath} from './double-backend/blog-seo.js';

const origin='https://tectonique-des-ames.com';
const journal='/journal/';
const author='/auteur.html';
const pillar=/^\/(?:jeu(?:\.html)?|l-odeur-du-bois(?:\.html)?|films|auteur(?:\.html)?|ahmed-marie(?:\.html)?)\/?$/;
const byPublication=(a,b)=>Date.parse(b.published_at)-Date.parse(a.published_at)||a.id.localeCompare(b.id);

// Editorial links already in the story count; don't repeat them below it.
export function blogReadingLinks(html,post,posts,now=Date.now()){
 const urls=[...html.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)].map(([,href])=>{
  try{const u=new URL(href.replaceAll('&amp;','&'),origin);return u.origin===origin?u:null;}catch{return null;}
 }).filter(Boolean);
 const has=path=>urls.some(u=>u.pathname.replace(/\/$/,'')===path.replace(/\/$/,''));
 const target={...post,published_at:post?.published_at||new Date(now).toISOString()};
 const before=posts.filter(p=>p.id!==target.id&&(p.status===undefined||p.status==='published')&&
  Number.isFinite(Date.parse(p.published_at))&&Date.parse(p.published_at)<=now&&byPublication(target,p)<0).sort(byPublication)[0];
 return [
  ...(before&&!has(blogArticlePath(before))?[{href:blogArticlePath(before),rel:'prev',label:'Billet précédent : '+before.title}]:[]),
  ...(!urls.some(u=>pillar.test(u.pathname))?[{href:author,label:'Découvrir l’auteur et sa démarche'}]:[]),
  ...(!has(journal)?[{href:journal,label:'Pour suivre la suite, recevoir Le Journal des chemins'}]:[])
 ];
}
