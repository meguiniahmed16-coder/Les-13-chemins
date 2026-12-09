// The author-facing editor, storage validation and public renderer agree on these rules.
export const SLUG_RE=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const FEATURE_POST_ID='ou-demarre-le-voyage';
export const BLOG_ARTICLE_ROOT='/blog/billets/';
export const cleanSEOText=(value,max=200)=>typeof value==='string'?value.replace(/[\u0000-\u001f\u007f]+/gu,' ').replace(/\s+/gu,' ').trim().slice(0,max):'';
export function suggestBlogSlug(value) {
 return cleanSEOText(value,400).toLowerCase().replace(/œ/g,'oe').replace(/æ/g,'ae').normalize('NFD')
  .replace(/\p{M}/gu,'').replace(/[’']/gu,'-').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,90).replace(/-$/,'');
}
export function normalizeBlogSEO(value={}) {
 if (!value||typeof value!=='object'||Array.isArray(value)) throw new Error('Les informations de référencement sont invalides.');
 const slug=typeof value.slug==='string'?value.slug.trim():'';
 if (slug && (slug.length>90||!SLUG_RE.test(slug))) throw new Error('Utilise des lettres minuscules, des chiffres et des tirets pour l’adresse du billet (90 caractères maximum).');
 return {title:cleanSEOText(value.title,120),description:cleanSEOText(value.description,250),slug};
}
export function readBlogSEO(content) {
 try { const doc=typeof content==='string'?JSON.parse(content):content; return normalizeBlogSEO(doc?.seo||{}); }
 catch { return normalizeBlogSEO(); }
}
export function blogArticlePath(post,seo=readBlogSEO(post?.content_json)){
 return post?.id===FEATURE_POST_ID?'/blog/ou-demarre-le-voyage/':BLOG_ARTICLE_ROOT+encodeURIComponent(seo.slug||post?.id||'')+'/';
}
export function defaultBlogDescription(body,limit=155) {
 const text=cleanSEOText(body,60_000);
 if(text.length<=limit)return text;
 const cut=text.slice(0,limit-1);
 return (cut.lastIndexOf(' ')>limit-30?cut.slice(0,cut.lastIndexOf(' ')):cut).replace(/[,;:.!?…]+$/u,'')+'…';
}
