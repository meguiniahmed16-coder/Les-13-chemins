const title='Le calepin · La Tectonique des âmes';
const chapterKey='tda-salon-lecture-v1';
const X0=1.424,X1=1.601,Z0=.715,Z1=.910;
const center=[(X0+X1)/2,.672,(Z0+Z1)/2];

export function carnetPages(paragraphs,measure,width=427,perPage=11){
 const lines=[];
 for(const text of paragraphs){
  let line='';
  for(const word of text.trim().split(/\s+/)){
   const next=line?line+' '+word:word;
   if(line&&measure(next)>width){lines.push(line);line=word;}else line=next;
  }
  if(line)lines.push(line,'');
 }
 if(lines.at(-1)==='')lines.pop();
 const pages=[];
 for(let i=0;i<lines.length;i+=perPage)pages.push(lines.slice(i,i+perPage));
 return pages;
}
export function mountSalonCalepin({T,indoor,cam,canvas,clearInput,inside}){
 const wrap=document.createElement('section');wrap.className='salon-calepin';wrap.hidden=true;wrap.setAttribute('aria-label',title);
 wrap.innerHTML='<header><b>Le calepin</b><button type="button" class="calepin-close" aria-label="Refermer le calepin">×</button></header><label><span>Choisir un passage</span><select aria-label="Choisir un passage" disabled></select></label><div class="calepin-controls"><button type="button" aria-label="Page précédente">‹</button><span class="calepin-counter" role="status">…</span><button type="button" aria-label="Page suivante">›</button><button type="button" class="calepin-big">Texte agrandi</button></div><article tabindex="0" hidden></article>';
 document.getElementById('stage').append(wrap);
 const select=wrap.querySelector('select'),[prev,next]=wrap.querySelectorAll('.calepin-controls button'),big=wrap.querySelector('.calepin-big'),count=wrap.querySelector('.calepin-counter'),article=wrap.querySelector('article');
 const trigger=document.getElementById('salonCalepinButton');
 trigger.hidden=false;
 const page=document.createElement('canvas');page.width=1024;page.height=1024;const ctx=page.getContext('2d');
 const texture=new T.CanvasTexture(page);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
 const mat=new T.MeshBasicMaterial({map:texture,side:T.DoubleSide});
 // Trace the upper surface of the open notebook already in the scene. The low folds are on the right.
 const contour=[[0.6488,0.6486,0.6486,0.6486,0.6506,0.6526,0.6546,0.6567,0.6585,0.6606,0.6627,0.6606,0.6528],[0.6488,0.6486,0.6486,0.6487,0.6508,0.6529,0.6549,0.6569,0.6587,0.6608,0.6629,0.6603,0.6638],[0.6488,0.6486,0.6486,0.6489,0.6511,0.6531,0.6551,0.6571,0.6589,0.661,0.6632,0.66,0.6664],[0.6488,0.6487,0.6487,0.649,0.6512,0.6533,0.6553,0.6573,0.6591,0.6612,0.6632,0.6598,0.6689],[0.6487,0.6487,0.6487,0.6492,0.6514,0.6535,0.6555,0.6575,0.6593,0.6614,0.6631,0.6595,0.6715],[0.6487,0.6487,0.6487,0.6494,0.6516,0.6537,0.6558,0.6578,0.6595,0.6617,0.6629,0.6592,0.6741],[0.6488,0.6488,0.6487,0.6496,0.6518,0.654,0.656,0.658,0.6597,0.6619,0.6628,0.6587,0.6727],[0.6488,0.6488,0.6486,0.6498,0.6519,0.6541,0.6562,0.6582,0.6599,0.6621,0.6627,0.6576,0.674],[0.6489,0.6488,0.6486,0.6499,0.6521,0.6543,0.6564,0.6584,0.6602,0.6623,0.6626,0.6566,0.6754],[0.6489,0.6488,0.6486,0.6501,0.6523,0.6545,0.6566,0.6587,0.6604,0.6625,0.6625,0.6555,0.6767],[0.6489,0.6488,0.6486,0.6503,0.6525,0.6547,0.6569,0.6589,0.6606,0.6627,0.6623,0.6545,0.6808],[0.6489,0.6488,0.6486,0.6505,0.6527,0.6549,0.657,0.6585,0.6608,0.6626,0.6622,0.6534,0.681],[0.6489,0.6487,0.6486,0.6506,0.6528,0.655,0.6572,0.6587,0.661,0.6624,0.6621,0.6524,0.6796]];
 const p=[],uv=[],ix=[],N=12;
 for(let row=0;row<=N;row++)for(let col=0;col<=N;col++){
  const t=col/N,v=row/N,k=row*(N+1)+col;
  p.push(X0+(X1-X0)*t,contour[row][col],Z0+(Z1-Z0)*v);uv.push(t,1-v);
  if(row<N&&col<N){const n=k+N+1;ix.push(k,n,k+1,k+1,n,n+1);}
 }
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(ix);
 const paper=new T.Mesh(geo,mat);paper.name='Calepin de lecture';paper.userData.salonCalepin=true;indoor.add(paper);
 let items=null,request=null,entry=null,pages=[],index=0,from=null,frameStart=0,sourcePos=null,sourceRot=null,sourceFov=48,open=false;
 const target=new T.Vector3(...center),destination=new T.Vector3(),flightCam=new T.PerspectiveCamera();
 function fill(){
  ctx.fillStyle='#efe4ca';ctx.fillRect(0,0,1024,1024);
  const grad=ctx.createLinearGradient(0,0,1024,0);
  for(const [x,col] of [[0,'#e1cfaa'],[.11,'#f8edd6'],[.43,'#f3e7cd'],[.5,'#c7b48f'],[.57,'#f7ecd5'],[.91,'#f6ead1'],[1,'#e1cfaa']])grad.addColorStop(x,col);
  ctx.fillStyle=grad;ctx.fillRect(0,0,1024,1024);
  ctx.strokeStyle='#b49b69';ctx.lineWidth=2;ctx.strokeRect(26,31,461,956);ctx.strokeRect(537,31,461,956);
  ctx.strokeStyle='#b57d60';ctx.beginPath();ctx.moveTo(48,143);ctx.lineTo(464,143);ctx.moveTo(560,143);ctx.lineTo(976,143);ctx.stroke();
 }
 function draw(){
  fill();
  ctx.fillStyle='#294438';
  if(!entry){
   ctx.textAlign='center';ctx.font='bold 34px Georgia';ctx.fillText('LA TECTONIQUE',257,369);ctx.fillText('DES ÂMES',257,426);
   ctx.font='italic 31px Georgia';ctx.fillText('Ahmed Marie',257,532);ctx.fillText('Extraits du manuscrit',770,435);ctx.textAlign='left';
  }else{
   for(let side=0;side<2;side++){
    const n=index+side,ox=side?563:51;
    ctx.fillStyle='#526055';ctx.font='28px Georgia';ctx.fillText('CHAPITRE '+entry.chapter,ox,71);
    ctx.font='bold 34px Georgia';ctx.fillText(entry.title,ox,123,417);
    ctx.fillStyle='#27332c';ctx.font='37px Georgia';
    for(const [line,text] of (pages[n]||[]).entries())ctx.fillText(text,ox,202+line*55,417);
    ctx.fillStyle='#596051';ctx.font='25px Georgia';
    if(n<pages.length)ctx.fillText(String(n+1),ox+2,952);
   }
  }
  texture.needsUpdate=true;
 }
 function position(){
  try{localStorage.setItem(chapterKey,JSON.stringify({id:entry.id,index}));}catch{}
 }
 function turns(){
  prev.disabled=index<2;
  next.disabled=index+2>=pages.length;
  count.textContent='Pages '+(index+1)+(index+1<pages.length?'–'+(index+2):'')+' / '+pages.length;
  draw();position();
 }
 function showEntry(item,start=0){
  entry=item;ctx.font='37px Georgia';pages=carnetPages(item.paragraphs,text=>ctx.measureText(text).width,417);
  index=Math.max(0,Math.min(Math.floor(start/2)*2,Math.floor((pages.length-1)/2)*2));
  select.value=item.id;
  const h=document.createElement('h2');h.textContent=item.scene;
  const ref=document.createElement('p');ref.textContent='Chapitre '+item.chapter+' · '+item.title;
  const paras=item.paragraphs.map(text=>{const p=document.createElement('p');p.textContent=text;return p;});
  const link=document.createElement('a');link.textContent='Ouvrir la page du récit ↗';link.href=item.url;link.target='_blank';link.rel='noopener';
  article.replaceChildren(h,ref,...paras,link);article.scrollTop=0;turns();
 }
 function populate(data){
  if(!Array.isArray(data)||!data.length)throw Error('Aucun extrait disponible.');
  items=data;const chapters=new Map();
  for(const item of items){
   if(!chapters.has(item.chapter)){
    const el=document.createElement('optgroup');el.label='Chapitre '+item.chapter+' · '+item.title;chapters.set(item.chapter,el);select.append(el);
   }
   chapters.get(item.chapter).append(new Option(item.scene,item.id));
  }
  let saved;try{saved=JSON.parse(localStorage.getItem(chapterKey));}catch{}
  const match=items.find(item=>item.id===saved?.id);
  showEntry(match||items[0],match&&Number.isInteger(saved.index)?saved.index:0);select.disabled=false;big.disabled=false;
 }
 function launch(){
  if(items||request)return;
  count.textContent='Ouverture du calepin…';
  request=fetch('/salon-lectures.json',{signal:AbortSignal.timeout(10000)})
   .then(r=>{if(!r.ok)throw Error();return r.json();}).then(populate)
   .catch(()=>{count.textContent='Le calepin n’a pas pu se charger. Referme-le pour réessayer.';})
   .finally(()=>{request=null;});
 }
 function display(source){
  if(open||!inside())return;
  clearInput();open=true;from=source;document.body.classList.add('salon-calepin-actif');wrap.hidden=false;article.hidden=true;big.setAttribute('aria-expanded','false');
  frameStart=performance.now();sourcePos=cam.position.clone();sourceRot=cam.quaternion.clone();sourceFov=cam.fov;
  wrap.querySelector('.calepin-close').focus({preventScroll:true});launch();
 }
 function close(restore=true){
  if(!open)return;
  open=false;document.body.classList.remove('salon-calepin-actif');wrap.hidden=true;article.hidden=true;
  if(restore)from?.focus({preventScroll:true});from=null;
 }
 function aim(now){
  const dist=Math.max(.52,.46/cam.aspect);
  destination.set(target.x,target.y+dist*.97,target.z+dist*.21);
  flightCam.position.copy(destination);flightCam.lookAt(target.x,target.y,target.z-(cam.aspect<.86?.057:.051));
  const t=Math.max(0,Math.min(1,(now-frameStart)/540)),e=t*t*(3-2*t);
  cam.position.copy(sourcePos).lerp(destination,e);cam.quaternion.copy(sourceRot).slerp(flightCam.quaternion,e);
  cam.fov=sourceFov+(36-sourceFov)*e;cam.updateProjectionMatrix();cam.updateMatrixWorld();
 }
 trigger.onclick=()=>display(trigger);
 wrap.querySelector('.calepin-close').onclick=()=>close();
 prev.onclick=()=>{if(index>=2){index-=2;turns();}};next.onclick=()=>{if(index+2<pages.length){index+=2;turns();}};
 big.disabled=prev.disabled=next.disabled=true;
 big.onclick=()=>{article.hidden=!article.hidden;big.setAttribute('aria-expanded',String(!article.hidden));if(!article.hidden)article.focus();};
 select.onchange=()=>{const item=items?.find(i=>i.id===select.value);if(item)showEntry(item);};
 wrap.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();}});
 draw();
 // The imported book also owns the rounded corners and the curled margin.
 return {matches(hit){const b=hit?.point;return hit?.object===paper||Boolean(b&&b.x>1.394&&b.x<1.646&&b.z>.684&&b.z<.954&&b.y>.638&&b.y<.682);},display,close,aim,active:()=>open,trigger};
}
