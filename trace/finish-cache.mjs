// Call on the final HTML (after tests and any language build). Keep old
// browser tabs from mixing the new finish message with an old game bundle.
const changes=new Set([
 'plateaux.js','chapitre1-plateau.js','rendezvous-plateau.js',
 'catalogne-3d-runtime.js','marmousets-3d-runtime.js','sarajevo-cinema.js',
 'danse-runtime.js','manifestation-runtime.js','cyrano-runtime.js',
 'prison-3d-prototype-runtime.js','assets/stoppub/game-v16.js'
]);
const gamePaths=new Set([
 'arcade-a410.html','arcade-catalogne-3d.html','arcade-marmousets.html',
 'jeu-bosnie.html','jeu-danse.html','jeu-yoyo.html','jeu-manifestation.html',
 'jeu-cyrano-bd.html','jeu-rencontre.html'
]);
const NEW='tdaTraceFlow=1';
function revision(url,attribute){
 if(url.includes(NEW))return url;
 const mark=url.includes('?')?(attribute?'&amp;':'&'):'?';
 return url+mark+NEW;
}
const local=url=>url.split(/[?#]/)[0].replace(/^\//,'');
export function withFreshTraceFlow(html){
 html=html.replace(/(<script\b[^>]*\bsrc\s*=\s*)(["'])([^"']+)\2/gi,(full,lead,q,url)=>
    changes.has(local(url))?lead+q+revision(url,true)+q:full);
 html=html.replace(/\b(iframe|frame|cyranoFrame|rencontreFrame)\.src\s*=\s*(["'])([^"']+)\2/gi,(full,frame,q,url)=>
    gamePaths.has(local(url))?full.slice(0,-1).slice(0,-url.length)+revision(url,false)+q:full);
 // Prison/dance use makeDialog(...,url) rather than assigning a literal.
 html=html.replace(/(["'])(jeu-(?:danse|yoyo)\.html\?embedded=1[^"'\n]*)\1/g,(full,q,url)=>q+revision(url,false)+q);
 return html.replace(/(<iframe\b[^>]*\bsrc\s*=\s*)(["'])(\/jeux\/demenagement\/index.html)\2/gi,(match,lead,q,url)=>lead+q+revision(url,true)+q);
}
