const euro=new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR'});
const idPattern=/^(?:[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}|santal-rose)$/;
export function availableRings(pieces){
 return (Array.isArray(pieces)?pieces:[]).filter(p=>p&&idPattern.test(p.id)&&String(p.category).trim().toLowerCase()==='bague'&&p.variants?.some(v=>v.stock>0)&&Number.isSafeInteger(p.price));
}
export function photoURL(value){
 if(/^\/media\/[a-f0-9-]+\.webp$/.test(value))return '/api/creations'+value;
 if(/^\/assets\/atelier\/[\w-]+\.(?:webp|jpe?g|png)$/.test(value))return value;
 return '';
}
export function checkoutURL(id){
 return idPattern.test(id)?'/l-odeur-du-bois.html?depuis=salon&piece='+encodeURIComponent(id)+'#commander-'+id:'';
}
export function mountWoodTray({T,indoor,mesh,box,wood,canvas,clearInput,inside}){
 const tray=new T.Group();tray.position.set(1.307,.643,.663);indoor.add(tray);
 const timber=new T.MeshStandardMaterial({color:0x9f7753,map:wood,roughness:.79}), felt=new T.MeshStandardMaterial({color:0x3c5042,roughness:.98});
 box(tray,0,.009,0,.227,.018,.202,timber);
 box(tray,0,.018,0,.208,.006,.183,felt);
 for(const x of [-.110,.110])box(tray,x,.024,0,.009,.025,.202,timber);
 for(const z of [-.096,.096])box(tray,0,.024,z,.218,.025,.009,timber);
 const bands=new T.Group();tray.add(bands);
 const geo=new T.LatheGeometry([
   [.012,-.005],[.013,-.009],[.023,-.010],[.025,-.006],[.026,0],[.025,.006],[.023,.010],[.013,.009],[.012,.005],[.012,-.005]
 ].map(([x,y])=>new T.Vector2(x,y)),28);
 const materials=new Map(),rimGeo=new T.TorusGeometry(.026,.0011,6,26),rimMat=new T.MeshStandardMaterial({color:0xb99148,roughness:.27,metalness:.65});
 function wantedColor(p){return /noyer/i.test(p.material)?0x693e30:/santal/i.test(p.material)?0x9e563f:0xc9a875;}
 function stockMeshes(pieces){
  bands.clear();
  pieces.slice(0,4).forEach((p,i)=>{
   const tone=wantedColor(p);
   if(!materials.has(tone))materials.set(tone,new T.MeshStandardMaterial({map:wood,color:tone,roughness:.62}));
   const x=i%2===0?-.052:.052,z=i<2?-.048:.048;
   const band=mesh(geo,materials.get(tone),bands,x,.041,z);band.rotation.z=(i%2===0?-1:1)*.34;
   band.userData.woodPiece=p.id;
   if(/laiton/i.test(p.material)){
    const rim=mesh(rimGeo,rimMat,band,0,.002,0);rim.rotation.x=Math.PI/2;
   }
  });
 }
 const trigger=document.getElementById('woodTrayButton');trigger.hidden=false;
 trigger.innerHTML='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><ellipse cx="12" cy="12" rx="8" ry="6" transform="rotate(-28 12 12)"/><ellipse cx="12" cy="12" rx="5.1" ry="3.6" transform="rotate(-28 12 12)"/></svg>';
 const dialog=document.createElement('dialog');dialog.id='woodTrayDialog';dialog.setAttribute('aria-labelledby','woodTrayTitle');
 dialog.innerHTML='<header><div><p>L’odeur du bois</p><h2 id="woodTrayTitle">Les bagues du salon</h2></div><button type="button" aria-label="Fermer les bagues">×</button></header><div class="wood-tray-content" aria-live="polite"></div>';
 document.body.append(dialog);
 const content=dialog.querySelector('.wood-tray-content');dialog.querySelector('button').onclick=()=>dialog.close();
 let pieces=[],status='loading',viewId='',from=null,request=null;
 function node(tag,value){const n=document.createElement(tag);if(value)n.textContent=value;return n;}
 function draw(){
  const p=pieces.find(p=>p.id===viewId);content.replaceChildren();
  if(p){
   const back=node('button','‹ Toutes les bagues');back.type='button';back.onclick=()=>{viewId='';draw();content.querySelector('button')?.focus();};content.append(back);
   const img=photoURL(p.photos?.[0]?.src);if(img){const el=node('img');el.src=img;el.alt=p.photos[0].caption||p.title;el.className='wood-tray-photo';content.append(el);}
   content.append(node('h3',p.title),node('p',[p.material,p.variants.filter(v=>v.stock>0).map(v=>v.label).join(' · ')].filter(Boolean).join(' · ')));
   const buy=node('a','Acheter · '+euro.format(p.price/100));buy.href=checkoutURL(p.id);buy.target='_blank';buy.rel='noopener';buy.className='wood-buy';content.append(buy);
   content.append(node('small','La commande s’ouvre dans un autre onglet. Ton salon reste ouvert.'));
   return;
  }
  if(status!=='ready'||!pieces.length){content.append(node('p',status==='loading'?'Je regarde quelles bagues sont disponibles…':status==='error'?'Le catalogue ne répond pas. Réessaie dans un instant.':'Aucune bague disponible en ce moment.'));return;}
  const grid=node('div');grid.className='wood-tray-grid';
  pieces.forEach(p=>{
   const button=node('button');button.type='button';
   const image=photoURL(p.photos?.[0]?.src);if(image){const im=node('img');im.src=image;im.alt='';button.append(im);}
   button.append(node('strong',p.title),node('small',p.variants.filter(v=>v.stock>0).map(v=>v.label).join(' · ')+' · '+euro.format(p.price/100)));
   button.onclick=()=>{viewId=p.id;draw();content.querySelector('button')?.focus();};
   grid.append(button);
  });
  content.append(grid);
 }
 function refresh(){
  if(request)return request;
  request=fetch('/api/creations/catalog',{cache:'no-store',signal:AbortSignal.timeout(10000)})
   .then(r=>{if(!r.ok)throw Error();return r.json();}).then(data=>{pieces=availableRings(data.pieces);status='ready';})
   .catch(()=>{pieces=[];status='error';}).finally(()=>{request=null;stockMeshes(pieces);if(dialog.open)draw();});
  return request;
 }
 function open(id,source){
  if(!inside()||dialog.open)return;
  clearInput();from=source;viewId=id||'';status='loading';pieces=[];draw();dialog.showModal();void refresh();
 }
 trigger.onclick=()=>open('',trigger);dialog.addEventListener('close',()=>from?.focus());
 window.addEventListener('focus',()=>void refresh());
 void refresh();
 return {has:t=>{for(let o=t;o;o=o.parent)if(o===tray)return true;return false;},open,trigger,canvas};
}
