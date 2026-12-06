export const PROGRESS_KEY='tda-dernier-passage-v1';
export const PACK_CACHE='tda-lectures-poche-v1';
export const PACK='/extraits-a-emporter.html';
export const OFFLINE='/hors-connexion.html';
const games={
 '/jeu-bosnie':'Sarajevo',
 '/jeu-demenagement':'D’un trottoir à l’autre',
 '/jeu-stoppub':'À vos marqueurs !',
 '/jeu-rencontre':'La rencontre',
 '/jeu-frontiere':'La frontière',
 '/jeu-le-traitre':'Le traître',
 '/jeu-faire-rire':'Faire rire',
 '/jeu-cyrano':'Cyrano',
 '/jeu-cyrano-bd':'Cyrano',
 '/jeu-manifestation':'Camarades !',
 '/arcade-a410':'A410',
 '/arcade-catalogne':'Barcelone'
};
export const gamesToTrack=Object.keys(games);
const levels=(v)=>/^(?:[1-9]|1[0-3])$/.test(v||'')?v:'';
const plateaux=(v)=>/^[1-3]$/.test(v||'')?v:'';
const slug=(v)=>/^(?:stoppub|demenagement|frontiere|rire|traitre)$/.test(v||'')?v:'';
const neat=(s)=>String(s||'').replace(/\s+/g,' ').trim().slice(0,100);
const pathOf=(v)=>v.replace(/\.html$/,'').replace(/\/$/,'');
export function safeProgress(input, origin, title=''){
 if(typeof input!=='string'||input.length>512)return null;
 try{
  const u=new URL(input,origin);if(u.origin!==origin||u.username||u.password)return null;
  const path=pathOf(u.pathname);
  if(games[path])return {url:path+'.html',label:games[path]};
  if(path!=='/jeu'&&path!=='/lecture')return null;
  const n=levels(u.searchParams.get('niveau')),p=plateaux(u.searchParams.get('plateau'));
  const scene=path==='/jeu'?slug(u.searchParams.get('scene')):'';
  const params=new URLSearchParams();
  if(n)params.set('niveau',n);
  if(n&&p)params.set('plateau',p);
  if(scene){params.set('scene',scene);const vue=u.searchParams.get('vue');if(vue==='text'||vue==='jeu')params.set('vue',vue)}
  if(path==='/jeu'&&!n&&!scene)return null;
  const label=neat(title)||(path==='/lecture'?'Le livre des passages':scene==='demenagement'?'D’un trottoir à l’autre':n?'Niveau '+n:'Le voyage');
  return {url:path+'.html'+(params.size?'?'+params:''),label};
 }catch{return null}
}
