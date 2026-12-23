(() => {
 'use strict';
 const languages=['fr','en','es'], data=window.TDATraceContent;
 const W=[
  {name:'La trace',kicker:'Après le jeu',by:'Ahmed Marie · Extrait du récit',read:'Retrouver le passage',atlas:'Dans l’Atlas',note:'Rien n’est envoyé. C’est ton carnet.',keep:'Garder dans mon carnet',saved:'Trace gardée dans ce navigateur.',noStorage:'Ce navigateur ne permet pas de garder cette trace. Tu peux la télécharger.',empty:'Tu peux poursuivre sans écrire.',skip:'Continuer',download:'Télécharger ma trace',your:'Une phrase suffit. Tu peux aussi passer.',board:'Poursuivre le Voyage',still:'Image du jeu', art:'Illustration de la scène'},
  {name:'Your Trace',kicker:'After the game',by:'Ahmed Marie · Translated excerpt',read:'Read the passage',atlas:'In the Atlas',note:'Nothing is sent. This notebook is yours.',keep:'Keep in my notebook',saved:'Your trace is saved in this browser.',noStorage:'This browser couldn’t save your trace. You can download it instead.',empty:'You can continue without writing.',skip:'Continue',download:'Download my trace',your:'One line is enough. You can also skip this.',board:'Continue the Journey',still:'Image from the game', art:'Scene illustration'},
  {name:'Tu huella',kicker:'Después del juego',by:'Ahmed Marie · Fragmento traducido',read:'Volver al pasaje',atlas:'En el atlas',note:'No se envía nada. Este cuaderno es tuyo.',keep:'Guardar en mi cuaderno',saved:'Tu huella se ha guardado en este navegador.',noStorage:'Este navegador no ha podido guardar tu huella. Puedes descargarla.',empty:'Puedes continuar sin escribir.',skip:'Continuar',download:'Descargar mi huella',your:'Basta con una frase. También puedes continuar sin escribir.',board:'Seguir el Viaje',still:'Imagen del juego', art:'Ilustración de la escena'}
 ];
 const aliases={'catalogne-3d':'catalogne','sarajevo':'bosnie','sarajevo-v31':'bosnie','cyrano-bd':'cyrano','stoppub':'stoppub'};
 const sessionKey='tda-game-language-v1';
 function locale(){
  if(languages.includes(window.TDAGameI18n?.lang))return window.TDAGameI18n.lang;
  const url=new URL(location.href), explicit=url.searchParams.get('playlang'), path=url.pathname.split('/')[1];
  if(languages.includes(explicit))return explicit;
  if(languages.includes(path))return path;
  try {const lang=sessionStorage.getItem(sessionKey);if(languages.includes(lang))return lang;} catch {}
  return 'fr';
 }
 const storage=id=>'tda-private-trace-v1:'+id;
 let active=null;
 const make=(tag,text,cls)=>{const a=document.createElement(tag);if(text)a.textContent=text;if(cls)a.className=cls;return a;};
 const pick=(group,n)=>group?.[n]||group?.[0]||'';
 function safeImage(value){
  if(typeof value!=='string')return '';
  if(value.length>2_000_000)return '';
  if(/^data:image\/(?:png|jpe?g|webp);base64,[a-z0-9+/=]+$/i.test(value))return value;
  if(!value.startsWith('/')||value.startsWith('//'))return '';
  const src=new URL(value,location.origin);
  return src.origin===location.origin&&(src.pathname.startsWith('/assets/')||/^\/trace\/stills\/[a-z0-9-]+\.webp$/.test(src.pathname))&&!src.search&&!src.hash ? src.href : '';
 }
 function canvasImage(canvas){
  if(!canvas||!canvas.width||!canvas.height)return '';
  try{
   const c=document.createElement('canvas'),ratio=Math.min(1,768/canvas.width,500/canvas.height);
   c.width=Math.floor(canvas.width*ratio);c.height=Math.floor(canvas.height*ratio);if(!c.width||!c.height)return '';
   const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(canvas,0,0,c.width,c.height);
   const p=ctx.getImageData(0,0,c.width,c.height).data;
   let diversity=false;for(let i=4;i<p.length;i+=Math.max(4,4*Math.floor(p.length/2048))){if(p[i]!==p[0]||p[i+1]!==p[1]||p[i+2]!==p[2]||p[i+3]!==p[3]){diversity=true;break;}}
   return diversity ? c.toDataURL('image/webp',.81) : '';
  }catch{return '';}
 }
 function visibleCanvas(root,depth=0){
  if(depth>2||!root?.querySelectorAll)return null;
  try {
   // Game frames retain their existing same-origin contract; skip all others.
   const frames=[...root.querySelectorAll(depth===0?'dialog[open] iframe, #game iframe, .embedded-game iframe':'iframe')];
   for(const f of frames.reverse()){ if(!f.getClientRects().length)continue;const match=visibleCanvas(f.contentDocument,depth+1);if(match)return match; }
   return [...root.querySelectorAll('canvas')].filter(c=>c.clientWidth>150&&c.clientHeight>100&&c.getClientRects().length).sort((a,b)=>b.clientWidth*b.clientHeight-a.clientWidth*a.clientHeight)[0]||null;
  }catch{return null;}
 }
 function urlWithLanguage(url,lang){const u=new URL(url,location.origin);u.searchParams.set('playlang',lang);return u.pathname+u.search+u.hash;}
 function link(href,label,external=false){const a=make('a',label);a.href=href;if(external){a.target='_blank';a.rel='noopener noreferrer';}return a;}
 function finish(options={}){
  const id=Object.hasOwn(aliases,options.game)?aliases[options.game]:options.game;
  const scene=data&&Object.hasOwn(data,id)?data[id]:null;
  if(!scene||active||!document.body||!('HTMLDialogElement' in window))return false;
  const lang=locale(),idx=languages.indexOf(lang),words=W[idx];
  const d=make('dialog','', 'tda-trace');d.lang=lang;d.setAttribute('aria-labelledby','tda-trace-title');d.dataset.tdaNoGameI18n='';
  const shell=make('div','', 'tda-trace-shell');d.append(shell);
  const title=make('h2',pick(scene.title,idx));title.id='tda-trace-title';title.tabIndex=-1;
  shell.append(make('p',words.kicker+' · '+words.name,'tda-trace-kicker'),title);
  const image=safeImage(options.still)||canvasImage(options.canvas||visibleCanvas(document));
  const illustration=!image&&location.protocol!=='file:' ? safeImage('/trace/stills/'+id+'.webp'):'';
  if(image||illustration){
   const pic=make('img');pic.alt=(image&&!options.art?words.still:words.art)+' : '+pick(scene.title,idx);
   pic.src=image||illustration;pic.addEventListener('error',()=>pic.remove(),{once:true});shell.append(pic);
  }
  if(scene.quote){shell.append(make('blockquote',pick(scene.quote,idx)),make('cite',words.by));}
  const label=make('label',pick(scene.prompt,idx)); label.htmlFor='tda-trace-entry';
  const field=make('textarea');field.id='tda-trace-entry';field.rows=3;field.maxLength=4000;field.placeholder=words.your;
  try{field.value=localStorage.getItem(storage(id))||'';}catch{}
  const note=make('p',words.note,'tda-trace-note');note.setAttribute('role','status');
  shell.append(label,field,note);
  const actions=make('menu');const btn= (label,fn)=>{const b=make('button',label);b.type='button';b.addEventListener('click',fn);actions.append(b);return b;};
  const download=btn(words.download,()=>{
   const value=field.value.trim();if(!value)return;
   const uri=URL.createObjectURL(new Blob([pick(scene.title,idx)+'\n\n'+value+'\n'],{type:'text/plain;charset=utf-8'}));
   const a=make('a');a.href=uri;a.download='trace-'+id+'.txt';a.click();setTimeout(()=>URL.revokeObjectURL(uri),1500);
  });
  const keep=btn(words.keep,()=>{
   const value=field.value.trim();if(!value){note.textContent=words.empty;return;}
   try{localStorage.setItem(storage(id),value);note.textContent=words.saved;}catch{note.textContent=words.noStorage;}
  });
  actions.insertBefore(keep,download);download.hidden=!field.value.trim();
  field.addEventListener('input',()=>{note.textContent=words.note;download.hidden=!field.value.trim();});
  const go=btn(words.skip,()=>d.close());go.className='tda-trace-primary';
  shell.append(actions);
  const level=scene.level, suffix=level?'?niveau='+level+(scene.plateau?'&plateau='+scene.plateau:''):'';
  // A single, real navigation link, including on in-app mobile browsers and
  // same-origin embedded games. No expandable summary or new popup required.
  const atlasPath='/carte/'; // The localized /en/carte/ and /es/carte/ are static.
  const atlasLabel=['Ouvrir dans l’Atlas','Open in the Atlas','Abrir en el atlas'][idx]+' · '+pick(scene.place,idx);
  const atlas=link(atlasPath+'?jeu='+encodeURIComponent(id)+'&playlang='+lang,atlasLabel);
  atlas.className='tda-trace-button';
  atlas.target='_top';
  const atlasRow=make('p');atlasRow.append(atlas);shell.append(atlasRow);
  const read=scene.read||(level?'/lecture'+(suffix+(suffix.includes('plateau=')?'':'&plateau=1')):'');
  if(read)shell.append(link(read,words.read,true));
  if(typeof options.resume!=='function'){
   if(read)shell.append(document.createTextNode(' · '));
   shell.append(link(urlWithLanguage('/jeu'+(scene.next?'?niveau='+scene.next:''),lang),words.board,true));
  }
  const previous=document.activeElement;
  d.addEventListener('close',()=>{
   d.remove();active=null;
   if(typeof options.resume==='function'){options.resume();}
   else if(previous?.isConnected){previous.focus({preventScroll:true});}
  },{once:true});
  document.body.append(d);
  try{d.showModal();}catch{d.remove();return false;}
  active=d;title.focus({preventScroll:true});
  return true;
 }
 window.TDATrace=Object.freeze({finish,locale});
})();
