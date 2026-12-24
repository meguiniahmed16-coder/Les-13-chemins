import {generateAppearance} from './starting-appearance.js?v=incarnations33';
import {referenceStudio,skinSteps} from './studio-look.js?v=incarnations33';
import {seats} from './salon-plan.js';
import {cameraProjection} from './salon-navigation.js?v=salon35';

// Ensembles appariés pour la visite (assis et debout), pas un tirage pièce
// par pièce. On garde la silhouette choisie, même pour les corps plus larges.
const chemisierAmple={outfit:{haut:'mh1158',bas:'mh1728',souliers:'mh1734'},hair:[2,4,9]};
const cotonAmple={outfit:{haut:'mh22',bas:'mh1728',souliers:'mh1738'},hair:[2,4,9]};
const chemisierJean={outfit:{haut:'mh1158',bas:'mh807',souliers:'mh1738'},hair:[2,3,4],denim:true};
const cotonJean={outfit:{haut:'mh22',bas:'mh807',souliers:'mh1734'},hair:[2,4,9]};
const poloJean={outfit:{haut:'mh2909',bas:'mh1655',souliers:'mh438'},hair:[7,1,9]};
const chemiseDroite={outfit:{haut:'mh1800',bas:'mh1796',souliers:'mh1732'},hair:[1,7,9]};
const cotonLaine={outfit:{haut:'mh1416',bas:'mh1194',souliers:'mh438'},hair:[7,1,9]};

function guestWardrobe(gender,{body,age}){
  if(gender==='femme'){
    if(body===2||body===4)return [cotonAmple,chemisierAmple];
    return age===5?[cotonAmple,cotonJean]:[chemisierAmple,chemisierJean,cotonJean];
  }
  if(age===5)return [poloJean,cotonLaine];
  return body===2||body===4?[chemiseDroite,cotonLaine]:[poloJean,chemiseDroite,cotonLaine];
}

export function guestAppearance(person){
  if(String(person.id)==='258')return {gender:'femme',studio:referenceStudio('femme')};
  let seed=Math.imul(Number(person.id)+1279,2654435761)>>>0;
  function random(){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  }
  // Unspecified features belong to the illustration, not the character's biography.
  const gender=person.clerical?'homme':person.gender||(random()<.5?'femme':'homme');
  const ageDraw=person.age==null?random():0;
  // The actual age band from the continuity always wins. Adult characters
  // without a stated age get a varied illustrative age, not a fictional birth date.
  const age=person.age??(String(person.id)==='44'?3:String(person.id)==='59'?2:ageDraw<.10?0:ageDraw<.40?1:ageDraw<.72?2:ageDraw<.94?3:4);
  const {studio}=generateAppearance(gender,age,true,random);
  Object.assign(studio.face,person.face);
  // The documented portrait always takes precedence over the style draw.
  const ensembles=guestWardrobe(gender,studio.face);
  const ensemble=ensembles[Math.floor(random()*ensembles.length)];
  studio.outfit={...ensemble.outfit};
  studio.denim=Boolean(ensemble.denim);
  if(person.face?.hair===undefined)studio.face.hair=ensemble.hair[Math.floor(random()*ensemble.hair.length)];
  // Retain a fourth short style for variety without the heavily side-swept cut.
  if(gender==='homme'&&person.face?.hair===undefined&&studio.face.hair===1&&Number(person.id)%4===0)studio.face.hair=6;
  // Avoid makeup extremes without suppressing differences between portraits.
  if(gender==='femme'&&person.face?.makeup===undefined)studio.face.makeup=Math.min(studio.face.makeup,1);
  // Abdelouahab is documented as Ahmed's father. Keep a sober, mature look
  // without invented long hair, dark glasses or elaborate costumes.
  if(String(person.id)==='1'){
    studio.face.hair=1;
    studio.face.beard=0;
    studio.face.age=age; // Preserve the documented age at the time of the scene.
    studio.outfit={haut:'mh1800',bas:'mh1796',souliers:'mh438'};
  }
  if(person.skinLevel!=null){
    studio.skinLevel=person.skinLevel;
    studio.face.skin=skinSteps.reduce((closest,tone,i)=>Math.abs(tone-person.skinLevel)<Math.abs(skinSteps[closest]-person.skinLevel)?i:closest,0);
  }
  if(person.clerical){
    studio.clerical=person.clerical;
    const garments=person.clerical==='soutane-vert-canard'?{robe:'mh225',col:'roman-collar'}:{haut:'clergy-shirt',bas:'mh1796'};
    studio.outfit={...garments,souliers:'mh620'};
  }
  // Stable, sober guest portraits. Unspecified details are illustrative.
  // Respect documented facial hair and colour, including the named reference portraits.
  if(gender==='homme'&&person.face?.beard===undefined&&!['1','7','258'].includes(String(person.id))){
    let h=Math.imul(Number(person.id)+4781,0x45d9f3b)>>>0;
    h=Math.imul(h^(h>>>16),0x45d9f3b)>>>0;h=(h^(h>>>16))>>>0;
    const r=h/4294967296;
    studio.face.beard=studio.face.age===5?0:r<.60?0:r<.78?1:r<.86?2:r<.91?3:r<.98?4:9;
  }
  if(person.face?.hairTone===undefined&&studio.skinLevel>=45&&[3,5,6,7,8].includes(studio.face.hairTone)){
    studio.face.hairTone=(Number(person.id)%3===0?0:1);
  }
  // Two adult school staff members are distinguished without inventing exact ages.
  if(String(person.id)==='44'){
    if(person.face?.hair===undefined)studio.face.hair=1;
    if(person.face?.hairTone===undefined)studio.face.hairTone=11;
    if(person.face?.jawline===undefined)studio.face.jawline=2;
    studio.outfit={haut:'mh1800',bas:'mh1796',souliers:'mh1732'};
  }
  if(String(person.id)==='59'){
    if(person.face?.hair===undefined)studio.face.hair=7;
    if(person.face?.hairTone===undefined)studio.face.hairTone=0;
    if(person.face?.jawline===undefined)studio.face.jawline=2;
    if(person.face?.face===undefined)studio.face.face=1;
    studio.outfit={haut:'mh1800',bas:'mh1796',souliers:'mh1732'};
  }
  // These public continuity fiches explicitly give a birthplace in Morocco,
  // Algeria or Senegal. The colour choices are varied illustrations, not
  // claims about ancestry or a single regional face shape. Authored traits win.
  const illustratedComplexions={1:40,8:48,63:35,130:44,131:34,174:52,216:46,288:82,290:40,305:38,307:54,325:32,395:57};
  const complexion=illustratedComplexions[Number(person.id)];
  if(complexion!==undefined){
    if(person.skinLevel==null){studio.skinLevel=complexion;studio.face.skin=skinSteps.reduce((closest,tone,i)=>Math.abs(tone-complexion)<Math.abs(skinSteps[closest]-complexion)?i:closest,0);}
    if(person.face?.hairTone===undefined)studio.face.hairTone=studio.face.age>=3&&studio.face.age!==5&&Number(person.id)%3===0?11:Number(person.id)%3;
  }
  // These two contours come from the character's own continuity, not origin.
  if(String(person.id)==='216'&&person.face?.face===undefined)studio.face.face=2;
  if(String(person.id)==='130'&&person.face?.mouth===undefined)studio.face.mouth=2;
  // Make head silhouettes recognisably different rather than relying on random
  // independent sliders. All explicit continuity settings remain authoritative.
  const protectedPortrait=['1','7','44','59','258','284'].includes(String(person.id));
  if(!protectedPortrait){
    let h=Math.imul(Number(person.id)+8559,0x45d9f3b)>>>0;h=Math.imul(h^(h>>>16),0x45d9f3b)>>>0;h=(h^(h>>>16))>>>0;
    const silhouettes=[
      {face:4,jawline:1,chin:1,forehead:2}, // round
      {face:2,jawline:2,chin:2,forehead:1}, // elongated
      {face:3,jawline:2,chin:1,forehead:0}, // broad, strong jaw
      {face:1,jawline:1,chin:3,forehead:1}, // fine oval
      {face:0,jawline:3,chin:1,forehead:3}, // soft, receding jaw
      {face:2,jawline:4,chin:4,forehead:4}, // angular
      {face:3,jawline:0,chin:3,forehead:2}, // full cheeks, narrow chin
      {face:1,jawline:2,chin:0,forehead:0}  // balanced angular
    ];
    const shape=silhouettes[h%silhouettes.length];
    for(const [key,value] of Object.entries(shape))if(person.face?.[key]===undefined&&!(key==='face'&&String(person.id)==='216'))studio.face[key]=value;
    if(!person.clerical){
      // These tops use existing fitted wardrobe assets; broad bodies and
      // children keep the previously verified silhouettes.
      if([0,1,3].includes(studio.face.body)&&studio.face.age!==5){
        if(gender==='homme'&&h%5===0)studio.outfit.haut='mh1203';
        if(gender==='homme'&&h%5===1)studio.outfit.haut='mh1416';
        if(gender==='femme'&&h%4===0)studio.outfit.haut='mh1338';
      }
      // A restrained but differentiated textile palette, independent of the
      // person's skin, gender, nationality, or biography.
      const cloth=[[52,83,115],[121,64,55],[61,101,83],[183,160,119],[112,96,134],[213,205,186],[69,69,76],[155,107,64],[49,111,118],[94,105,123],[116,121,70],[172,125,133]];
      studio.guestFabric=cloth[(h>>>6)%cloth.length];
    }
  }
  if(gender==="homme"&&!person.clerical){
    if(person.face?.hair===undefined&&String(person.id)!=="1"&&![6,7,8,9].includes(studio.face.hair))studio.face.hair=Number(person.id)%2?8:6;
    if(["mh1416","mh1203"].includes(studio.outfit.haut))studio.outfit.haut=studio.face.age===5||Number(person.id)%2?"mh2909":"mh1800";
  }
  // No random eyewear or accessories on the guest portrait.
  delete studio.outfit.lunettes;
  return {gender,studio};
}
const pairIds=[['sofa2','chair'],['west1','east1'],['west2','east2'],['end1','end2']];
export function conversationSeats(random=Math.random){
  const i=random()<.5?0:1+Math.floor(random()*3);
  const pair=pairIds[i].map(id=>seats.find(s=>s.id===id));
  return random()<.5?pair:pair.reverse();
}
// Use the rig's head joint so the framing follows both sitting and standing poses.
export function actorHead(m){
  const b=m.bones(),x=b[28]+b[20]*1.68,y=b[29]+b[21]*1.68,z=b[30]+b[22]*1.68;
  const c=Math.cos(m.yaw),s=Math.sin(m.yaw);
  return {x:m.x+c*x+s*z,y,z:m.z-s*x+c*z};
}
export function frameConversation(camera,mode,who,player,guest,w,h,wideAngle){
  if(!w||!h)return;
  const baseScale=Math.min(2/3.8,2*w/(h*4.7)),aspect=w/h;
  const dx=guest.x-player.x,dz=guest.z-player.z,distance=Math.hypot(dx,dz);
  camera.follow=false;
  if(mode==='wide'||distance<.65){
    const lateral=Math.abs(Math.cos(wideAngle)*dx-Math.sin(wideAngle)*dz);
    Object.assign(camera,{x:(player.x+guest.x)/2,y:Math.max(player.y,guest.y)*.56,z:(player.z+guest.z)/2,
      angle:wideAngle,pitch:.24,zoom:Math.min(.78,1.55*aspect/(lateral+1.15))/baseScale,perspective:0,nearDepth:0});
    return;
  }
  const speaker=who==='guest'?guest:player,listener=who==='guest'?player:guest;
  // Both cameras stay on the same side of the line between the actors.
  const direction=Math.atan2(listener.x-speaker.x,listener.z-speaker.z);
  const sign=who==='guest'?1:-1;
  const scale=mode==='close'?Math.min(4.4,6.6*aspect):Math.min(1.93,2.9*aspect),eyeDistance=distance+1.32;
  const lean=Math.asin(Math.min(.62,Math.max(.11,.60*aspect/(scale*distance))));
  const angle=direction+sign*lean,pitch=.09;
  const offset=-sign*.31*aspect/scale;
  const nearDepth=distance*Math.cos(lean)*Math.cos(pitch)+.42;
  const belowHead=Math.max(.04,Math.min(.36,(1-2*59/h)/scale));
  Object.assign(camera,{angle,pitch,x:speaker.x+offset*Math.cos(angle),y:speaker.y-belowHead,
    z:speaker.z-offset*Math.sin(angle),zoom:scale/baseScale,perspective:1/eyeDistance,nearDepth});
}
export function headSide(head,camera,w,h){
  const p=cameraProjection(w,h,false,camera),dx=head.x-p.x,dz=head.z-p.z;
  const depth=p.cp*(p.sy*dx+p.cy*dz)+p.sp*(head.y-p.y);
  return (p.cy*dx-p.sy*dz)/Math.max(.05,1-depth*p.perspective);
}
export const searchName=value=>value.normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('fr').trim();
