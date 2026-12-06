import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
export const jeuxPublics=[
 ['Les Marmousets','arcade-marmousets'],['Le départ du lycée','arcade-a410'],
 ['Barcelone','arcade-catalogne-3d'],['Sarajevo','jeu-bosnie'],['Le danseur','jeu-danse'],
 ['Camarades !','jeu-manifestation'],['La prison','jeu-yoyo'],['Cyrano','jeu-cyrano-bd'],
 ['Tu veux bien t’occuper de moi ?','jeu-rencontre'],['À vos marqueurs !','jeu-stoppub'],
 ['D’un trottoir à l’autre','jeu-demenagement']
];
export function mountArcade({T,indoor,inside,clearInput}){
 const rig=new T.Group();rig.name='Borne arcade · Les Treize Chemins';rig.position.set(2.69,0,-1.03);rig.rotation.y=-Math.PI/2;rig.scale.setScalar(1.75);let loaded=false;indoor.add(rig);
 const trigger=document.getElementById('salonArcadeButton');
 function screen(){
  const ink=document.createElement('canvas');ink.width=512;ink.height=320;const ctx=ink.getContext('2d');
  ctx.fillStyle='#182f28';ctx.fillRect(0,0,512,320);
  ctx.strokeStyle='#bc9b61';ctx.lineWidth=3;ctx.strokeRect(17,17,478,286);
  ctx.textAlign='center';ctx.fillStyle='#dfc381';ctx.font='bold 24px system-ui';ctx.fillText('LES TREIZE CHEMINS',256,86);
  ctx.fillStyle='#fff0cc';ctx.font='bold 46px Georgia';ctx.fillText('Les jeux du salon',256,161);
  ctx.fillStyle='#e7d4a9';ctx.font='25px system-ui';ctx.fillText('Touchez pour choisir',256,225);
  const texture=new T.CanvasTexture(ink);texture.colorSpace=T.SRGBColorSpace;
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute([-.147,.334,.119,.147,.334,.119,-.147,.507,.061,.147,.507,.061],3));
  g.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,0,1,1,1],2));
  g.setIndex([0,1,2,2,1,3]);g.computeVertexNormals();
  return new T.Mesh(g,new T.MeshBasicMaterial({map:texture,side:T.DoubleSide}));
 }
 new GLTFLoader().load('/assets/salon-arcade/arcade-machine.glb',g=>{rig.add(g.scene,screen());loaded=true;trigger.hidden=!inside();},undefined,()=>{});
 const panel=document.createElement('dialog');panel.className='salon-arcade';panel.setAttribute('aria-labelledby','salon-arcade-title');
 const title=document.createElement('h2');title.id='salon-arcade-title';title.textContent='Les jeux du salon';
 const close=document.createElement('button');close.type='button';close.textContent='×';close.setAttribute('aria-label','Fermer la borne');close.addEventListener('click',()=>panel.close());
 const head=document.createElement('header');head.append(title,close);
 const list=document.createElement('ol');
 for(const [name,path] of jeuxPublics){
  const li=document.createElement('li'),a=document.createElement('a');a.textContent=name;a.href='/'+path+'.html';a.target='_blank';a.rel='noopener';li.append(a);list.append(li);
 }
 const route=document.createElement('a');route.textContent='Retrouver le parcours des Treize Chemins ↗';route.href='/jeu.html';route.target='_blank';route.rel='noopener';
 panel.append(head,list,route);document.body.append(panel);let origin=null;panel.addEventListener('click',ev=>{if(ev.target===panel)panel.close();});panel.addEventListener('close',()=>{clearInput();origin?.focus?.({preventScroll:true});origin=null;});
 function open(source){if(!inside()||panel.open||!loaded)return;origin=source;clearInput();panel.showModal();close.focus();}
 trigger.onclick=()=>open(trigger);
 return {has(o){if(!loaded||!inside())return false;for(;o;o=o.parent)if(o===rig)return true;return false;},open,close(){if(panel.open)panel.close();},sync(){trigger.hidden=!loaded||!inside();},active:()=>panel.open,blocks:(x,z)=>loaded&&x>2.05&&z> -1.49&&z<-.57};
}
