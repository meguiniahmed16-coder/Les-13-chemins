import {ringShowcase} from './bagues-bois.js';
import {createJewelryPouch,pouchId} from './pochette-bois.js';
const euro=new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR'});
const idPattern=/^(?:[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}|santal-rose)$/;
export function availablePieces(pieces){
 return (Array.isArray(pieces)?pieces:[]).filter(p=>p&&idPattern.test(p.id)&&p.variants?.some(v=>v.stock>0)&&Number.isSafeInteger(p.price));
}
export function photoURL(value){
 if(/^\/media\/[a-f0-9-]+\.webp$/.test(value))return '/api/creations'+value;
 if(/^\/assets\/atelier\/[\w-]+\.(?:webp|jpe?g|png)$/.test(value))return value;
 return '';
}
export function checkoutURL(id){
 return idPattern.test(id)?'/l-odeur-du-bois.html?depuis=salon&piece='+encodeURIComponent(id)+'#commander-'+id:'';
}
export function trayDisplay(pieces){
 return {pouch:pieces.find(p=>p.id===pouchId),tray:pieces.filter(p=>p.id!==pouchId).slice(0,5)};
}
export function mountWoodTray({T,indoor,mesh,box,wood,canvas,clearInput,inside}){
 const tray=new T.Group();tray.position.set(1.307,.643,.663);indoor.add(tray);
 const timber=new T.MeshStandardMaterial({color:0x9f7753,map:wood,roughness:.79}), felt=new T.MeshStandardMaterial({color:0x3c5042,roughness:.98});
 box(tray,0,.009,0,.227,.018,.202,timber);
 box(tray,0,.018,0,.208,.006,.183,felt);
 for(const x of [-.110,.110])box(tray,x,.024,0,.009,.025,.202,timber);
 for(const z of [-.096,.096])box(tray,0,.024,z,.218,.025,.009,timber);
 const bands=new T.Group();tray.add(bands);
 const ring=ringShowcase(T);
 const beadGeo=new T.SphereGeometry(.0037,8,7);
 const beadMat=new T.MeshStandardMaterial({color:0x241e1a,roughness:.5}),roseMat=new T.MeshStandardMaterial({color:0x9b3735,roughness:.67});
 function rosary(p){
  const chain=new T.Group();chain.position.set(0,.026,-.008);chain.userData.woodPiece=p.id;bands.add(chain);
  const beadTransforms=new T.InstancedMesh(beadGeo,beadMat,35);
  const dummy=new T.Object3D();
  for(let i=0;i<35;i++){
   const a=i/35*Math.PI*2;
   dummy.position.set(.033*Math.cos(a) + .002*Math.cos(3*a),0,.053*Math.sin(a));
   dummy.updateMatrix();
   beadTransforms.setMatrixAt(i,dummy.matrix);
  }
  chain.add(beadTransforms);mesh(beadGeo,roseMat,chain,0,.001,.052);mesh(beadGeo,roseMat,chain,0,.001,-.052);
  box(chain,0,0,.068,.004,.004,.022,timber);box(chain,0,0,.066,.013,.004,.0038,timber);
 }
 let pouch;
 function stockMeshes(pieces){
  bands.clear();
  const {pouch:availablePouch,tray:present}=trayDisplay(pieces);
  if(availablePouch){
   if(!pouch){
    pouch=createJewelryPouch(T);
    pouch.name='Pochette fleurie · Au fil du bois';
    // The pouch sits on the tabletop beside the tray, not on top of a ring.
    pouch.position.set(.176,-.004,-.043);pouch.rotation.y=2.62;
    pouch.traverse(o=>{if(o.isMesh)o.userData.woodPiece=pouchId;});
    const stamp=document.createElement('canvas');stamp.width=stamp.height=64;
    const brush=stamp.getContext('2d'),fade=brush.createRadialGradient(32,32,1,32,32,31);
    fade.addColorStop(0,'rgba(39,29,25,.32)');fade.addColorStop(.58,'rgba(39,29,25,.21)');fade.addColorStop(1,'rgba(39,29,25,0)');
    brush.fillStyle=fade;brush.fillRect(0,0,64,64);
    const shadow=mesh(new T.PlaneGeometry(.108,.070),new T.MeshBasicMaterial({map:new T.CanvasTexture(stamp),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}),pouch,0,.0007,0);
    shadow.rotation.x=-Math.PI/2;shadow.userData.ignorePick=true;
   }
   if(!pouch.parent)tray.add(pouch);
  }else if(pouch?.parent)pouch.removeFromParent();
  const prayer=present.find(p=>/chapelet/i.test(p.category));
  if(prayer)rosary(prayer);
  present.filter(p=>p!==prayer).forEach((p,i)=>{
   const x=i===4?0:i%2===0?-.067:.067,z=i===4?0:i<2?-.054:.054;
   if(!/bague/i.test(p.category)){
    const item=box(bands,x,.029,z,.043,.012,.042,timber);item.userData.woodPiece=p.id;return;
   }
   const band=ring(p);bands.add(band);band.position.set(x,0,z);
   band.rotation.set(i===0?-.54:-.30,i===0?0:i*.76,(i%2===0?-.16:.18));
   const trayFloor=tray.getWorldPosition(new T.Vector3()).y+.022;
   const bounds=new T.Box3().setFromObject(band,true);band.position.y+=trayFloor-bounds.min.y;
   band.userData.woodPiece=p.id;
   band.traverse(o=>{if(o.isMesh)o.userData.woodPiece=p.id;});
  });
 }
 const trigger=document.getElementById('woodTrayButton');trigger.hidden=false;
 trigger.innerHTML='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><ellipse cx="12" cy="12" rx="8" ry="6" transform="rotate(-28 12 12)"/><ellipse cx="12" cy="12" rx="5.1" ry="3.6" transform="rotate(-28 12 12)"/></svg>';
 const dialog=document.createElement('dialog');dialog.id='woodTrayDialog';dialog.setAttribute('aria-labelledby','woodTrayTitle');
 dialog.innerHTML='<header><div><p>L’odeur du bois</p><h2 id="woodTrayTitle">Les créations du salon</h2></div><button type="button" aria-label="Fermer les créations">×</button></header><div class="wood-tray-content" aria-live="polite"></div>';
 document.body.append(dialog);
 const content=dialog.querySelector('.wood-tray-content');dialog.querySelector('button').onclick=()=>dialog.close();
 let pieces=[],status='loading',viewId='',from=null,request=null;
 function node(tag,value){const n=document.createElement(tag);if(value)n.textContent=value;return n;}
 function draw(){
  const p=pieces.find(p=>p.id===viewId);content.replaceChildren();
  if(p){
   const back=node('button','‹ Toutes les créations');back.type='button';back.onclick=()=>{viewId='';draw();content.querySelector('button')?.focus();};content.append(back);
   const img=photoURL(p.photos?.[0]?.src);if(img){const el=node('img');el.src=img;el.alt=p.photos[0].caption||p.title;el.className='wood-tray-photo';content.append(el);}
   content.append(node('h3',p.title),node('p',[p.material,p.variants.filter(v=>v.stock>0).map(v=>v.label).join(' · ')].filter(Boolean).join(' · ')));
   const buy=node('a','Acheter · '+euro.format(p.price/100));buy.href=checkoutURL(p.id);buy.target='_blank';buy.rel='noopener';buy.className='wood-buy';content.append(buy);
   content.append(node('small','La commande s’ouvre dans un autre onglet. Ton salon reste ouvert.'));
   return;
  }
  if(status!=='ready'||!pieces.length){content.append(node('p',status==='loading'?'Je vérifie les créations disponibles…':status==='error'?'Le catalogue ne répond pas. Réessaie dans un instant.':'Aucune création disponible en ce moment.'));return;}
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
   .then(r=>{if(!r.ok)throw Error();return r.json();}).then(data=>{pieces=availablePieces(data.pieces);status='ready';})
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
