export const SITE_ORIGIN='https://tectonique-des-ames.com';
export function pageURL(filename){return SITE_ORIGIN+(filename==='index.html'?'/':filename==='jeu.html'?'/jeu':filename==='le-projet.html'?'/le-projet':filename==='blog/ou-demarre-le-voyage/index.html'?'/blog/ou-demarre-le-voyage/':filename==='blog/preparer-chemin-de-compostelle/index.html'?'/blog/preparer-chemin-de-compostelle/':filename==='blog/salon-3d/index.html'?'/blog/salon-3d/':filename==='salon-3d/index.html'?'/salon-3d/':filename==='podcast/index.html'?'/podcast/':filename==='blog/podcast/les-marmousets/index.html'?'/blog/podcast/les-marmousets/':'/'+filename);}
export function canonicalizeSource(content,filename){
 // Only replace this site's former public origins, never external media/API hosts.
 content=content.replace(/https?:\/\/(?:tectonique-des-ames\.netlify\.app|(?:www\.)?tectonic-d-am\.com|www\.tectonique-des-ames\.com)(?=[/"'\s?#<]|$)/gi,SITE_ORIGIN);
 if(!filename.endsWith('.html'))return content;
 content=content.replace(/<link\b(?=[^>]*\brel\s*=\s*["']canonical["'])[^>]*>/gi,'');
 const url=pageURL(filename==='atelier.html'?'l-odeur-du-bois.html':filename);
 content=content.replace(/<meta\b(?=[^>]*\bproperty\s*=\s*["']og:url["'])[^>]*>/gi,'');
 return content.replace(/<\/head>/i,`<link rel="canonical" href="${url}"><meta property="og:url" content="${url}"></head>`);
}
