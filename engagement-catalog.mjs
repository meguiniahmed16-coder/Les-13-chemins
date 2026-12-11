import {films} from './films-data.mjs';
import {games as originalGames,scenes,videos} from './membres/journey.js';

export const games=[...originalGames,
 {id:'demenagement',title:'D’un trottoir à l’autre',url:'/jeu-demenagement.html'},
 {id:'frontiere',title:'La frontière',url:'/jeu-frontiere.html'},
 {id:'rire',title:'La faire rire',url:'/jeu-faire-rire.html'},
 {id:'traitre',title:'Le traître',url:'/jeu-le-traitre.html'},
 {id:'peguy',title:'Le chemin de Péguy',url:'/jeu-chemin-peguy.html'}
];
export const gameAliases={
 '/arcade-catalogne':'barcelone','/sarajevo-v31':'sarajevo','/jeu-cyrano':'cyrano','/prison-3d-prototype':'prison'
};
export const controls={
 marmousets:'#startGame,#takeControl,#play,#again,#gallop,#yellow,#red',
 a410:'[data-action="start"],#tap,#special',
 barcelone:'#start,#dodge,#sell,#retry',
 sarajevo:'#joystick,#crouch,#observe',
 danse:'#start,#resume,#retry,#replay',
 camarades:'#start,#replay,#freeWalk,#yellow,#red',
 prison:'#start,#action,#skip-tour',
 cyrano:'#start,#begin,#playPause',
 rencontre:'#choices button,#standaloneStart,#nextMovie,#replayScene',
 stoppub:'#start,#approach,#poster-action,#stick,#marker,#spray'
};
const voiceLabels={
 alchimiste:'L’alchimiste',amitie:'L’amitié retrouvée',barcelone:'Barcelone',camarades:'Camarades !',
 cyrano:'Cyrano',frontiere:'La frontière','le-ciel':'Le ciel s’est refermé',lycee:'Le départ du lycée',
 marmousets:'Les Marmousets',papillons:'Les fruits des papillons',prison:'La prison',
 rencontre:'Tu veux bien t’occuper de moi ?','rue-vaneau':'Rue Vaneau','san-salvador':'San Salvador',
 stoppub:'À vos marqueurs !',traitre:'Le traître'
};
export const audioByFile=Object.fromEntries(Object.keys(voiceLabels).map(id=>[id+(['rue-vaneau','san-salvador'].includes(id)?'-louise-v1.mp3':'-marianne-v1.mp3'),id]));
export const standalones={
 '/extrait-chemin-de-compostelle':{id:'extrait-compostelle',title:'Extrait du chemin de Compostelle',href:'/extrait-chemin-de-compostelle.html'},
 '/extrait-sarajevo':{id:'extrait-sarajevo',title:'Le ciel s’est refermé',href:'/extrait-sarajevo.html'}
};
export const stageTexts={
 '1:1':['marmousets','Les Marmousets, le cheval et mon petit frère'],
 '2:1':['a410','Le départ du lycée et le baladeur'],
 '3:1':['michel-policiers','Michel, le matériel et les policiers'],
 '4:1':['sarajevo','Le ciel s’est refermé'],
 '5:1':['amitie','L’amitié retrouvée'],
 '5:2':['prison','Un fil entre les barreaux'],
 '6:1':['rire','L’alchimiste'],
 '7:1':['peguy','Les fruits des papillons'],
 '8:1':['main-tendue','La main tendue'],
 '9:1':['contis','Les pages de Contis'],
 '10:1':['medailles','Les médailles'],
 '11:1':['priere','La prière à deux voix'],
 '12:1':['bague-bois-mort','La bague du bois mort'],
 '13:1':['marucca','Les clés du Marucca']
};
const byStage=mapStage=>{
 const [stage,plateau]=mapStage.split(':');
 return '/lecture.html?niveau='+stage+'&plateau='+plateau;
};
export const filmItems=films.map(f=>({id:f.slug,title:f.title,href:'/films/'+f.slug+'/'}));
export {scenes,videos};
export const pathOf=pathname=>pathname.replace(/\/index\.html$/,'/').replace(/\/+$/,'').replace(/\.html$/,'')||'/';
export const gameFor=pathname=>games.find(g=>pathOf(g.url)===pathOf(pathname))?.id||gameAliases[pathOf(pathname)]||'';
const map=list=>Object.fromEntries(list.map(x=>[x.id,{title:x.title,href:x.href||x.url||null}]));
const sceneLabels=map(scenes.map(x=>({...x,href:'/jeu?scene='+encodeURIComponent(x.id)+'&vue=text'})));
export const rows=Object.freeze({
 post_view:{'ou-demarre-le-voyage':{title:'Où démarre le voyage ?',href:'/blog/ou-demarre-le-voyage/'}},
 film_view:map(filmItems),
 video_play:map([...videos.map(v=>({...v,href:games.find(g=>g.id===v.game)?.url})),...filmItems]),
 video_open:map(filmItems),
 text_view:{...sceneLabels,...Object.fromEntries(Object.entries(stageTexts).map(([stage,[id,title]])=>[id,{title,href:byStage(stage)}])),...map(Object.values(standalones))},
 game_view:map(games),
 game_start:map(games.filter(g=>Object.hasOwn(controls,g.id))),
 audio_play:Object.fromEntries(Object.entries(voiceLabels).map(([id,title])=>[id,{title,href:null}])),
 salon_info:{'presentation':{title:'Le Salon en 3D · présentation',href:'/salon-3d/'}},
 salon_visit:{'invite':{title:'Le Salon en 3D · visite invitée',href:'/salon-invite.html'}}
});
