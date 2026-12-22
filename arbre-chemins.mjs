// The labels are real SVG links. Per-letter baselines work even on pages with <base href="/">.
const words=[
 ['Plan du site','L’arbre des chemins','Le livre','L’auteur','La carte','Les jeux','Le carnet de route','Le salon 3D','Les films','Le podcast','L’odeur du bois','Récit, route et artisanat du bois'],
 ['Site map','The tree of paths','The book','The author','The map','Games','Travel journal','3D salon','Films','Podcast','The Scent of Wood','Travel writing and woodcraft'],
 ['Mapa del sitio','El árbol de los caminos','El libro','El autor','El mapa','Los juegos','Diario de viaje','Salón 3D','Las películas','El pódcast','El olor de la madera','Relatos, caminos y artesanía en madera']
];
const paths=['/le-livre/','/auteur/','/carte/','/jeu/','/ahmed-marie/#blog','/salon-3d/','/films/','/podcast/','/l-odeur-du-bois/'];
const metrics={A:722,B:667,C:667,D:722,E:611,F:556,G:722,H:722,I:333,J:389,K:722,L:611,M:889,N:722,O:722,P:556,Q:722,R:667,S:556,T:611,U:722,V:722,W:944,X:722,Y:722,Z:611,a:444,b:500,c:444,d:500,e:444,f:333,g:500,h:500,i:278,j:278,k:500,l:278,m:778,n:500,o:500,p:500,q:500,r:333,s:389,t:278,u:500,v:500,w:722,x:500,y:500,z:444,3:500,'’':333,' ':250};
const round=x=>Math.round(x*10)/10;
function label(word,mid,y,size,limit,rise,lean){
 const widths=Array.from(word,c=>(metrics[c.normalize('NFD')[0]]||500)/1000+.036);
 const total=widths.reduce((a,b)=>a+b,0);
 size=Math.min(size,limit/total);
 const span=total*size, left=mid-span/2, right=mid+span/2;
 let cursor=left;
 const x=[],ys=[],angles=[];
 for(const w of widths){
  const u=(cursor+w*size/2-mid)*2/span;
  x.push(round(cursor));ys.push(round(y+rise*u*u+lean*u));
  angles.push(round(Math.atan((4*rise*u+2*lean)/span)*180/Math.PI));
  cursor+=w*size;
 }
 return {left,right,yl:y+rise-lean-size*.25,yr:y+rise+lean-size*.25,
 svg:'<text x="'+x.join(' ')+'" y="'+ys.join(' ')+'" rotate="'+angles.join(' ')+'" font-size="'+round(size)+'">'+word+'</text>'};
}
const leaves=(x,y,d)=>`<g transform="translate(${round(x)} ${round(y)}) scale(${d} 1)" stroke="#9b7137" stroke-width=".8" fill="#627955"><path d="M0 0Q9 0 17 -6" fill="none"/><path d="M6 -1Q4 -8 0 -12Q9 -11 6 -1M10 -3Q14 -11 23 -9Q17 -2 10 -3M9 -2Q17 -3 20 3Q13 4 9 -2"/><path d="M10 -3L19 -8M6 -2L2 -10" fill="none" stroke="#f4d28e" stroke-width=".5"/></g>`;
const bird=i=>`<g role="button" tabindex="0" aria-pressed="false" aria-label="${['Écouter le chant de l’oiseau','Listen to the bird','Escuchar al pájaro'][i]}" data-arb-bird="${['Arrêter le chant et laisser l’oiseau s’envoler','Stop the song and let the bird fly away','Detener el canto y dejar volar al pájaro'][i]}">
 <rect x="166" y="0" width="65" height="55" rx="18" fill="transparent"/>
 <g class="arb-perch" aria-hidden="true" transform="translate(201 43)" stroke-linejoin="round">
 <path class="arb-feet" d="M-5 -7l1 7h-3m3 0l3 1M2 -7L4 0h3m-3 0h-3" stroke="#deb56d" stroke-width="1.1" fill="none"/>
 <g class="arb-body">
 <path class="arb-tail" d="M-10 -12L-33 -6L-27 -4L-30 -1L-7 -7Z" fill="#608675" stroke="#d7b574"/>
 <path d="M-20 -9C-10 -14 -11 -21 1 -21C14 -21 12 -5 3 -4Q-9 -2 -20 -9Z" fill="#ead3a5" stroke="#c19555"/>
 <path class="arb-chest" d="M-4 -16Q2 -21 10 -16Q14 -9 4 -5Q-4 -5 -4 -16" fill="#d77d43"/>
 <g class="arb-head">
 <path d="M-6 -17Q-5 -29 5 -29Q16 -28 13 -17Q11 -11 4 -12Q0 -18 -6 -17" fill="#59806f" stroke="#e0b770" stroke-width=".8"/>
 <path d="M2 -23Q11 -28 13 -20Q15 -15 7 -12Q0 -13 2 -23" fill="#e69a53"/>
 <g class="arb-eye"><circle cx="7" cy="-22" r="2.45" fill="#241810" stroke="#ffe0a6" stroke-width=".75"/><circle cx="7.6" cy="-22.8" r=".65" fill="white"/></g>
 <path d="M12 -21L21 -20L12 -19Z" fill="#ffda86"/><path class="arb-beak" d="M12 -19.5L20 -20L12 -17Z" fill="#e4a449"/>
 </g>
 <g class="arb-wing"><path d="M-20 -9Q-9 -26 1 -17Q-2 -7 -20 -9" fill="#365e50" stroke="#dcb26e"/>
 <path d="M-16 -10Q-9 -11 -5 -16M-12 -10Q-6 -11 -3 -15" fill="none" stroke="#a9b98a" stroke-width=".85"/></g>
 </g>
 <g fill="#9b7137"><path class="arb-song" d="M25 -21v-8q6 0 5 4l-4 -2v6a2.5 1.8 -20 1 1 -1 -1Z"/><path class="arb-song arb-late" d="M32 -27v-8l7 -2v8a2 1.5 0 1 1 -1 -1v-5l-5 1v7a2 1.5 0 1 1 -1 -1Z"/></g>
</g></g>`;
function branch(t,j,prefix){
 const side=j%2?1:-1,row=Math.floor(j/2),wide=j===8;
 const cy=[49,100,151,202,256][row];
 const mid=wide?200:200+side*[95,103,103,100][row];
 const a=label(t,mid,cy,wide?25:24,wide?241:row===2?157:148,wide?8:6,wide?0:-side*2);
 const start=side===1?a.left:a.right,end=side===1?a.yl:a.yr;
 const stem=wide?'':`<path d="M${[200,202,199,201][row]} ${cy+[37,39,35,34][row]} Q${200+side*7} ${end+3} ${round(start-side*1)} ${round(end)}" fill="none" stroke="#9b7137" stroke-width="1.45"/>`;
 const edges=(wide||side<0?leaves(a.left-1,a.yl,-1):'')+(wide||side>0?leaves(a.right+1,a.yr,1):'');
 return `<a href="${prefix+paths[j]}" aria-label="${t}"><rect x="${wide?50:side<0?3:203}" y="${cy-29}" width="${wide?300:194}" height="49" rx="14" fill="transparent"/>${stem}${a.svg}${edges}</a>`;
}
const trunk=`<g fill="none" stroke="#9b7137" stroke-linecap="round">
 <path stroke-width="2.1" d="M198 231C207 197 192 172 202 135S188 78 201 43"/>
 <path stroke-width="1" d="M191 44Q201 41 211 44M202 228Q210 209 201 187M199 143Q206 111 197 89"/>
 <path stroke-width="2" d="M200 266C200 299 192 305 174 310S145 312 133 319M202 267Q200 302 226 308T271 320"/>
 <path d="M197 267Q196 292 182 298T143 308M204 267Q208 296 222 298T260 308M200 288C200 316 186 311 175 328M201 287C202 317 217 316 226 328M200 304Q196 316 201 331M161 313L151 324M239 312Q245 313 250 323M184 298L175 305M220 298L228 304M189 309L161 328M212 308L239 327"/>
 </g><g fill="#9b7137">${[[51,25],[352,22],[176,113],[232,179],[43,239],[350,235],[103,301],[291,299]].map(([x,y])=>`<path transform="translate(${x} ${y})" d="M0 -4Q0 0 3 0Q0 0 0 4Q0 0 -3 0Q0 0 0 -4"/>`).join('')}</g>`;
export function treeFooter(i,prefix,labels,profiles){
 const w=words[i];
 const row=items=>'<div class="arb-row">'+items.map(([t,h])=>'<a href="'+h+'">'+t+'</a>').join('')+'</div>';
 return `<footer class="am-tree" id="plan-du-site" aria-label="${w[0]}"><div class="arb-map">
 <div class="arb-kicker">${w[0]}</div>
 <svg viewBox="0 0 400 336" width="400" height="336" role="group" aria-label="${w[0]}" xmlns="http://www.w3.org/2000/svg">${trunk}${words[i].slice(2,11).map((t,j)=>branch(t,j,prefix)).join('')}${bird(i)}</svg></div>
 <div class="arb-info"><strong>Ahmed Marie</strong><em>${w[11]}</em><span aria-hidden="true">✦</span>
 ${row([[labels[0],prefix+'/ahmed-marie/#portrait'],[labels[1],'/contact/'],[labels[5],'https://treize-chemins-journal-inscription.meguiniahmed16.workers.dev/']])}
 ${row(['YouTube','Instagram','TikTok'].map((name,k)=>[name,profiles[k]]))}
 ${row([[labels[2],'/mentions-legales/'],[labels[4],'/confidentialite/']])}
 ${row([[labels[3],'/conditions-de-vente/']])}</div></footer><link rel="stylesheet" href="/oiseau.css?v=2"><script type="module" src="/oiseau.js?v=2"></script>`;
}
