import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {seats,roomFree} from './salon-plan.js';
import {SalonMotion,newCamera,seatAt,cameraProjection,orbitCamera,moveCamera,zoomCamera} from './salon-navigation.js';

function until(motion,done) {
  for(let frame=0;frame<2500;frame++){motion.update(1/60);if(done())return;}
  assert.fail('Le personnage reste dans la phase '+motion.mode);
}
const newMotion=()=>new SalonMotion(undefined,newCamera());

test('Chaque assise du salon V27 est accessible depuis les neuf autres',()=>{
  for(const destination of seats){
    const motion=newMotion();
    for(const other of seats){
      for(const s of [other,destination]){
        motion.goToSeat(s);
        until(motion,()=>motion.mode==='seated'&&motion.seat===s);
        assert.equal(motion.sit,1);
        // The V27 skeleton sits back from the standing anchor onto the upholstery.
        assert.ok(Math.abs(100*motion.x+700-s.gap*Math.sin(s.yaw)-s.x)<.001);
        assert.ok(Math.abs(100*motion.z-800-s.gap*Math.cos(s.yaw)-s.z)<.001);
        assert.ok(Math.abs(Math.sin(motion.yaw-s.yaw))<.001);
        assert.ok(motion.bones().every(Number.isFinite));
      }
    }
  }
});
test('Depuis chaque siège, les deux personnages peuvent rejoindre la baie et y rester debout',()=>{
  for(const seat of seats){
    for(const offset of [-37,37]){
      const m=newMotion();
      m.goToSeat(seat);
      until(m,()=>m.mode==='seated');
      m.goToBay(offset);
      until(m,()=>m.mode==='idle');
      assert.ok(Math.abs(m.x-offset/100)<.001);
      assert.ok(Math.abs(m.z-2.23)<.001);
      assert.equal(m.seat,null);
      assert.equal(m.sit,0);
    }
  }
});
test('Le joystick interrompt le trajet ou relève le personnage avant de marcher',()=>{
  for(const phase of ['walk','sitDown','seated']){
    const m=newMotion();m.goToSeat(seats[8]);until(m,()=>m.mode===phase);
    m.stick(0,1);until(m,()=>m.mode==='steer');assert.equal(m.sit,0);
    for(let i=0;i<90;i++){m.update(1/30);assert.ok(roomFree(m.x*100+700,m.z*100-800));}
    m.stick(0,0);until(m,()=>m.mode==='idle');
  }
});
test('Les poignets suivent les avant-bras au repos et les paumes suivent le support en position assise',()=>{
  const m=newMotion(),bones=m.bones();
  for(const [hand,side] of [[4,-1],[7,1]]){
    const direction=(j,v)=>[0,1,2].map(row=>v.reduce((n,x,c)=>n+x*bones[16*j+4*c+row],0));
    const fingers=direction(hand,[side*.27,-.96,-.01]),arm=direction(hand-1,[side*12.06,-18.2,2.31]);
    const angle=Math.acos(fingers.reduce((n,x,i)=>n+x*arm[i],0)/(Math.hypot(...fingers)*Math.hypot(...arm)));
    assert.ok(angle<8*Math.PI/180);
  }
  for(const seat of seats){
    m.goToSeat(seat);until(m,()=>m.mode==='seated');const posed=m.bones();
    const rotate=(joint,v)=>[0,1,2].map(row=>v.reduce((sum,val,c)=>sum+posed[16*joint+row+4*c]*val,0));
    for(const [hand,side] of [[4,-1],[7,1]]){
      const fingers=rotate(hand,[side*.27,-.96,-.01]),arm=rotate(hand-1,[side*12.06,-18.2,2.31]);
      const cosine=fingers.reduce((sum,val,i)=>sum+val*arm[i],0)/(Math.hypot(...fingers)*Math.hypot(...arm));
      assert.ok(cosine>Math.cos(22*Math.PI/180),seat.id+' : flexion du poignet');
      assert.ok(rotate(hand,[-side*.86,-.27,-.42])[1]<-.70,seat.id+' : orientation de la paume');
    }
  }
});
test('Un toucher sur le coussin réel de chaque siège sélectionne la bonne place',()=>{
  const room=gunzipSync(readFileSync(new URL('../assets/membres/salon-v27.bin',import.meta.url)));
  const bytes=room.buffer.slice(room.byteOffset,room.byteOffset+room.byteLength);
  for(const s of seats){
    const c={x:(s.x-700)/100,y:s.height/100,z:(s.z+800)/100,angle:s.yaw,pitch:1.48,zoom:1};
    assert.equal(seatAt(bytes,c,840,440,420,220)?.id,s.id);
  }
});
test('La caméra peut pivoter, se déplacer et zoomer indépendamment du personnage',()=>{
  const m=newMotion(),c=m.camera,start=[m.x,m.z,m.yaw];
  orbitCamera(c,210,80);orbitCamera(c,65,-9000);
  assert.ok(c.pitch>0);assert.ok(cameraProjection(390,650,false,c).sp>0);
  const before={...c};moveCamera(c,80,55,390,650);assert.notEqual(c.x,before.x);assert.equal(c.follow,false);
  zoomCamera(c,1.5);assert.ok(c.zoom>before.zoom);assert.deepEqual([m.x,m.z,m.yaw],start);
});
test('Sur les trois coussins, les épaules restent de niveau, les mains reposent sur les cuisses et les pieds touchent le sol',()=>{
  for(const seat of seats.slice(0,3)){
    const m=new SalonMotion(undefined,newCamera(),undefined,()=>0);m.goToSeat(seat);until(m,()=>m.mode==='seated');
    const b=m.bones(),point=(j,v)=>[0,1,2].map(row=>100*b[j*16+12+row]+v.reduce((n,x,k)=>n+x*b[j*16+k*4+row],0));
    const shoulders=[-1,1].map(side=>point(14,[side*17.3,133.6,-5.3]));
    assert.ok(Math.abs(shoulders[0][1]-shoulders[1][1])<3);
    for(const side of [-1,1]){
      const foot=side<0?10:13,hand=side<0?4:7;
      const ankle=point(foot,[side*15.7455,7.8552,-1.8594]),knee=point(foot-1,[side*12.4664,47.2046,-2.4319]);
      const fingers=point(hand,[side*45.26,77.79,-1.07]);
      assert.ok(Math.abs(ankle[1]-7.85)<.2);
      assert.ok(knee[1]>seat.height+4);
      assert.ok(Math.abs(fingers[0]-knee[0])<8);
      assert.ok(fingers[1]-knee[1]>5 && fingers[1]-knee[1]<12);
      assert.ok(Math.abs(fingers[2]-knee[2])<11);
    }
  }
});

test('Les 400 invités du livre gardent leur identité et les traits présents dans leur fiche',async()=>{
  const {characterDirectory}=await import('../atlas-dialogues-data.mjs');
  const {salonDirectory}=await import('../salon-directory.mjs');
  const {guestAppearance,searchName}=await import('./salon-encounter.js');
  const people=salonDirectory(await characterDirectory());
  assert.equal(people.length,400);assert.equal(new Set(people.map(p=>p.id)).size,400);
  const michels=people.filter(p=>p.name==='Michel');
  assert.equal(michels.length,3);assert.equal(new Set(michels.map(p=>p.role)).size,3);
  assert.equal(searchName('  ÉLISE '),'elise');
  for(const p of people){
    const look=guestAppearance(p),again=guestAppearance(p);
    assert.deepEqual(again,look);
    if(p.gender)assert.equal(look.gender,p.gender);
    if(p.age!==null)assert.equal(look.studio.face.age,p.age);
  }
  assert.equal(people.find(p=>p.id==='229').age,0);
  assert.equal(guestAppearance(people.find(p=>p.name==='Élise')).studio.face.iris,0);
  const {referenceStudio}=await import('./studio-look.js');
  assert.deepEqual(guestAppearance(people.find(p=>p.name==='Marianne')).studio,referenceStudio('femme'));
  const palette=people.filter(p=>p.skinLevel==null&&p.name!=='Marianne').map(p=>guestAppearance(p).studio.skinLevel);
  assert.ok(palette.includes(0)&&palette.includes(100));
  assert.ok(palette.filter(t=>t>=74).length<palette.length/4);

});
test('Le hasard conserve la diversité mais choisit des tenues coordonnées adaptées aux assises',async()=>{
  const {characterDirectory}=await import('../atlas-dialogues-data.mjs');
  const {salonDirectory}=await import('../salon-directory.mjs');
  const {guestAppearance}=await import('./salon-encounter.js');
  const {byId,slots}=await import('./studio-look.js');
  const people=salonDirectory(await characterDirectory());
  const monique=guestAppearance(people.find(p=>p.id==='284'));
  assert.equal(monique.gender,'femme');
  assert.equal(monique.studio.face.body,2,'Ne pas modifier la silhouette pour sauver une tenue');
  assert.notEqual(monique.studio.face.hair,1,'Ne pas reprendre la coupe de l’ancien essai');
  assert.deepEqual(monique.studio.outfit,{haut:'mh22',bas:'mh1728',souliers:'mh1738'});
  const looks={femme:[],homme:[]};
  for(const person of people.filter(p=>!p.clerical&&p.id!=='258'&&p.id!=='1')){
    const {gender,studio}=guestAppearance(person);
    const {outfit,face}=studio;
    looks[gender].push(studio);
    assert.ok(!outfit.robe,'Les robes non contrôlées restent dans le vestiaire, pas dans le tirage');
    for(const slot of ['haut','bas','souliers'])assert.equal(slots[byId.get(outfit[slot])?.group],slot);
    if(gender==='femme'&&[2,4].includes(face.body))assert.equal(outfit.bas,'mh1728');
    if(person.face.hair!==undefined)assert.equal(face.hair,person.face.hair);
  }
  for(const studioList of Object.values(looks)){
    assert.equal(new Set(studioList.map(s=>s.face.body)).size,5);
    assert.ok(new Set(studioList.map(s=>s.face.hair)).size>=4);
    assert.ok(new Set(studioList.map(({outfit:o})=>[o.haut,o.bas,o.souliers].join('/'))).size>=3);
  }
});

test('Les deux invités rejoignent des assises opposées et le joueur reste libre de repartir',async()=>{
  const {conversationSeats,frameConversation,actorHead,headSide}=await import('./salon-encounter.js');
  for(const r of [[.1,.1],[.1,.8],[.8,.1,.8],[.8,.5,.1],[.8,.99,.1]]){
    const [a,b]=conversationSeats(()=>r.shift());
    assert.ok(Math.cos(a.yaw-b.yaw)<-.99);
    const player=newMotion(),guest=new SalonMotion(undefined,newCamera(),{x:722,z:-992,yaw:.3});
    player.goToSeat(a);guest.goToSeat(b);
    until(player,()=>player.mode==='seated');until(guest,()=>guest.mode==='seated');
    for(const [w,h] of [[360,360],[740,340]]){
      const heads=[actorHead(player),actorHead(guest)],cam=player.camera;
      const wideAngle=Math.abs(a.x-b.x)>Math.abs(a.z-b.z)?-.09:1.48;
      frameConversation(cam,'wide','guest',...heads,w,h,wideAngle);
      const wideZoom=cam.zoom;
      for(const head of heads)assert.ok(Math.abs(headSide(head,cam,w,h))*cameraProjection(w,h,false,cam).factor*h<w);
      const sides=[];
      for(const who of ['player','guest']){
        frameConversation(cam,'reverse',who,...heads,w,h,wideAngle);
        const speaker=who==='guest'?guest:player,listener=who==='guest'?player:guest;
        assert.ok(cam.zoom>wideZoom&&cam.perspective>0);
        assert.ok(Math.cos(cam.angle-speaker.yaw)>.65);
        assert.ok(Math.cos(cam.angle-listener.yaw)<-.65);
        const projected=heads.map(head=>headSide(head,cam,w,h)*cameraProjection(w,h,false,cam).factor*h/2);
        assert.ok(Math.abs(projected[0]-projected[1])>.20*w);
        sides.push(Math.sign(projected[0]-projected[1]));
      }
      // Both cuts preserve the player's screen direction.
      assert.equal(sides[0],sides[1]);
    }
    const different=seats.find(s=>s!==a&&s!==b);
    player.goToSeat(different);until(player,()=>player.mode==='seated'&&player.seat===different);
    assert.equal(guest.seat,b);
  }
});

test('Un double toucher en contrechamp suit le rayon de la caméra et ignore le mobilier hors champ',()=>{
  const c={x:0,y:0,z:0,angle:0,pitch:0,zoom:2,perspective:.35,nearDepth:1.65};
  const triangles=new ArrayBuffer(3*42),data=new DataView(triangles);
  // Three chair cushions align on the same perspective ray. The nearest is behind the camera's clipping plane.
  for(const [i,part] of [92,83,94].entries()){
    const z=i,center=.60*(1-z*c.perspective);
    for(const [v,[dx,y]] of [[-.07,-.07],[.07,-.07],[0,.07]].entries()){
      const k=i*42+v*14;
      data.setInt16(k,Math.round((center+dx)*1800),true);data.setInt16(k+2,Math.round(y*1800),true);
      data.setInt16(k+4,z*1800,true);data.setUint8(k+13,part);
    }
  }
  const w=380,h=280,x=w/2+.60*cameraProjection(w,h,false,c).factor*h/2;
  assert.equal(seatAt(triangles,c,w,h,x,h/2)?.id,'east1');
  assert.equal(seatAt(triangles,{...c,perspective:0},w,h,x,h/2)?.id,'west1');
});

test('Le rythme des lèvres distingue les voyelles, les fermetures et les pauses',async()=>{
  const {scoreLine,articulation}=await import('./salon-performance.js');
  const line=scoreLine('Mmm, ou i !');
  const center=i=>articulation(line,(line.words[i].start+line.words[i].end)/2);
  assert.equal(center(0).jaw,0);
  assert.ok(center(1).round>.7&&center(1).spread===0);
  assert.ok(center(2).spread>.7&&center(2).round===0);
  assert.equal(articulation(line,line.words[0].end+.03).jaw,0);
  assert.ok(line.words[1].start-line.words[0].end>.10);
});

test('Les mouvements varient entre personnages et conservent les appuis assis',async()=>{
  const {createPerformer}=await import('./salon-performance.js');
  const seat=seats.find(seat=>seat.id==='sofa2'),actor=newMotion();
  actor.goToSeat(seat);until(actor,()=>actor.mode==='seated');
  const resting=actor.bones().slice();
  function sequence(id,role){
    let n=30;
    const performer=createPerformer(id,()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;});
    return Array.from({length:450},(_,i)=>performer.sample(i/25,.04,role,'Une phrase'));
  }
  const speaking=sequence('nora','speak'),listening=sequence('nora','listen');
  assert.notDeepEqual(speaking,sequence('michel','speak'));
  assert.ok(speaking.some(p=>p.pitch>.03)&&speaking.some(p=>p.pitch<-.02));
  assert.ok(listening.some(p=>Math.abs(p.nod)>.03));
  for(const gesture of speaking){
    actor.expression={gesture,look:.2};
    const bones=actor.bones();
    assert.ok(bones.every(Number.isFinite));
    for(const foot of [10,13]){
      for(const offset of [12,13,14])assert.ok(Math.abs(bones[foot*16+offset]-resting[foot*16+offset])<.002);
    }
  }
  assert.ok(speaking.some(p=>Math.max(p.left,p.right)>.4));
});

test('ElevenLabs synchronise les lèvres et libère la réplique suivante uniquement après la fin du vrai son',async()=>{
 const {createDialogue}=await import('./salon-dialogue.js');
 const original=globalThis.SpeechSynthesisUtterance;
 globalThis.SpeechSynthesisUtterance=class {constructor(){throw Error('La voix Android ne doit pas être utilisée.')}};
 try{
  let fraction=.4,energy=.08,resolveAudio,requests=[],started=[],rested=[],unlocks=0,stopCount=0;
  const remote={unlock(){unlocks++;return true;},stop(){stopCount++;},dispose(){},position(){return {fraction,energy}},play(){return new Promise(resolve=>{resolveAudio=resolve;})}};
  const requestVoice=async(path,{body})=>{
   assert.equal(path,'speech');assert.equal(body.strict,true);requests.push(body);
   const blob=new Blob(['test'],{type:'audio/mpeg'});blob.voiceProvider='elevenlabs';return blob;
  };
  const d=createDialogue({now:()=>0,gender:()=> 'homme',start:who=>started.push(who),
   word(){},rest:who=>rested.push(who),wake(){},requestVoice,remoteFactory:()=>remote});
  d.voice(true);d.play('player','Bonjour.',1);d.play('guest','Merci.',1,true);
  for(let i=0;i<8;i++)await Promise.resolve();
  assert.deepEqual(started,['player']);assert.equal(requests.length,1);
  assert.equal(requests[0].gender,'homme');assert.ok(d.frame().jaw>0);
  energy=0;assert.equal(d.frame().jaw,0,'La bouche se ferme pendant le silence');
  resolveAudio();for(let i=0;i<12;i++)await Promise.resolve();
  assert.deepEqual(started,['player','guest']);assert.deepEqual(rested,['player']);assert.equal(requests.length,2);
  d.clear();assert.equal(d.busy,false);d.dispose();assert.equal(unlocks,1);assert.ok(stopCount>=1);
 }finally{if(original)globalThis.SpeechSynthesisUtterance=original;else delete globalThis.SpeechSynthesisUtterance;}
});

test('Une erreur ElevenLabs conserve le texte mais aucune voix Android ni fausse animation des lèvres',async()=>{
 const {createDialogue}=await import('./salon-dialogue.js');
 const notes=[],starts=[];
 const d=createDialogue({now:()=>0,gender:()=> 'femme',start:id=>starts.push(id),
  word(){},rest(){},wake(){},voiceStatus:msg=>notes.push(msg),
  requestVoice:async()=>{throw Error('Synthèse refusée par ElevenLabs.');},
  remoteFactory:()=>({unlock:()=>true,stop(){},dispose(){},play(){throw Error('Audio non autorisé');}})});
 d.voice(true);d.play('guest','Bonjour.',1);
 for(let i=0;i<8;i++)await Promise.resolve();
 assert.deepEqual(starts,['guest']);assert.match(notes.at(-1),/ElevenLabs/);
 assert.equal(d.frame().jaw,0);d.dispose();
});

test('Les prêtres du livre ont une tenue et un col romain, y compris en cas de genre absent',async()=>{
  const {salonDirectory}=await import('../salon-directory.mjs');
  const {characterDirectory}=await import('../atlas-dialogues-data.mjs');
  const {guestAppearance}=await import('./salon-encounter.js');
  const people=salonDirectory(await characterDirectory()),priests=people.filter(p=>p.clerical);
  assert.deepEqual(priests.map(p=>p.name),['Adelphe','Ambroise','Anselme','Barnabé','Bérenger','Cyprien','Guillaume-Marie','Hippolyte','Louis','Matthieu','Théophile','Timothée','Xavier']);
  for(const priest of priests){
    const {gender,studio}=guestAppearance({...priest,gender:null});
    assert.equal(priest.gender,'homme');assert.equal(gender,'homme');
    assert.equal(studio.outfit.souliers,'mh620');
    if(priest.name==='Ambroise'){
      assert.equal(studio.outfit.col,'roman-collar');assert.equal(studio.clerical,'soutane-vert-canard');assert.equal(studio.outfit.robe,'mh225');
    }else{
      assert.equal(studio.outfit.haut,'clergy-shirt');assert.equal(studio.outfit.col,undefined);assert.equal(studio.outfit.bas,'mh1796');
    }
  }
  for(const name of ['Benoît Arnaud','Ghislain','José Luis','Arielle','Melchior']){
    const person=people.find(p=>p.name===name);
    assert.ok(!person.clerical);assert.ok(!guestAppearance(person).studio.outfit.col);
  }
});

test('Une nouvelle assise tire une posture adaptée et garde les deux types de croisement distincts',async()=>{
  const {choosePosture}=await import('./seated-postures.js');
  const chair=seats.find(s=>s.id==='west1');
  const draw=(s,i)=>choosePosture(s,null,()=>(i+.1)/6);
  assert.equal(new Set(Array.from({length:6},(_,i)=>draw(chair,i).kind)).size,6);
  for(let i=0;i<6;i++)assert.notEqual(choosePosture(chair,draw(chair,i),()=>.3).kind,draw(chair,i).kind);
  assert.notEqual(draw(seats.find(s=>s.id==='end2'),5).kind,'appui');
  const point=(b,j,v)=>[0,1,2].map(r=>100*b[j*16+12+r]+v.reduce((n,d,i)=>n+d*b[j*16+4*i+r],0));
  for(const seat of seats.filter(s=>/^(east|west|end1)/.test(s.id))){
    for(const scale of [1.04,1.075]){
      const m=new SalonMotion(undefined,newCamera(),undefined,()=>.95);
      const b=m.sampleSalonPose(seat,1,.3,null,scale);
      for(const [hand,side] of [[4,-1],[7,1]]){
        const finger=point(b,hand,[side*45.26,77.79,-1.07]);assert.ok(Math.abs(finger[1]*scale-65.1)<1.1,seat.id+' : appui des doigts');
      }
    }
  }
  const m=new SalonMotion(undefined,newCamera(),undefined,()=>.44);
  const b=m.sampleSalonPose(seats[1],1,1,null);
  const knees=[-1,1].map(side=>point(b,side<0?9:12,[side*12.4664,47.2046,-2.4319]));
  assert.ok(Math.abs(knees[0][0]-knees[1][0])<4&&Math.abs(knees[0][1]-knees[1][1])>9);
});

test('Les invités aux épaules larges gardent deux coudes et deux mains distincts en position assise',async()=>{
  const {SalonMotion}=await import('./salon-v27-motion.js');
  const point=(b,j,v)=>[0,1,2].map(r=>100*b[j*16+12+r]+v.reduce((n,d,i)=>n+d*b[j*16+4*i+r],0));
  for(const seat of seats){
    const actor=new SalonMotion(undefined,newCamera(),undefined,()=>.45);
    actor.femaleHands=true;
    actor.preferGuestArmrest=true;
    actor.guestWideSeating=true;
    const b=actor.sampleSalonPose(seat,1,.3,null,1.04);
    for(const side of [-1,1]){
      const elbow=point(b,side<0?3:6,[side*28.61,112.31,-3.21]);
      const wrist=point(b,side<0?4:7,[side*40.67,94.11,-.90]);
      assert.ok(side*elbow[0]>15,seat.id+': coude écarté du buste');
      assert.ok(side*wrist[0]>12,seat.id+': poignet du côté de sa cuisse');
    }
  }
});

test('Le visage réagit dans la pause de parole et la voix laisse un seul rire se terminer',async()=>{
  const {createDialogue}=await import('./salon-dialogue.js');
  const {reactionAfter}=await import('./conversation-reactions.js');let t=0;const started=[];
  const dialogue=createDialogue({now:()=>t,synth:null,gender:()=> 'femme',start:(id)=>started.push(id),word(){},rest(){},wake(){}});
  dialogue.play('guest','Oh, tu te moques de moi ?',1);
  assert.equal(dialogue.frame().recordingTime,6.48);
  dialogue.play('player','Oui.',1,true);t=2.1;dialogue.frame();t=2.3;
  assert.equal(dialogue.frame().reaction.name,'Rire gêné');assert.deepEqual(started,['guest']);
  t=3.4;dialogue.frame();assert.deepEqual(started,['guest','player']);
  assert.equal(reactionAfter('Ça me fait tellement de peine, depuis son décès.'),null);
  assert.equal(reactionAfter('Tu me fais rire !').name,'Rire de bon cœur');
  assert.equal(reactionAfter('Je t’aime.').name,'Sourire amoureux');
});

test('Les plans suivent les répliques et gardent un temps de lecture',async()=>{
  const {createShotSequence}=await import('./salon-shots.js');
  const shots=createShotSequence();
  shots.reset(10);
  shots.turn('guest');
  assert.equal(shots.frame(11).size,'wide');
  assert.deepEqual(shots.frame(12),{size:'medium',speaker:'guest'});
  shots.turn('player');
  assert.equal(shots.frame(12.4).speaker,'guest');
  assert.deepEqual(shots.frame(14),{size:'close',speaker:'player'});
  assert.deepEqual(shots.frame(23),{size:'close',speaker:'player'});
  assert.equal(shots.frame(24,false).size,'wide');
});

test('Les deux yeux restent cadrés au plan large et le contrechamp respecte la ligne des regards',async()=>{
  const {composeDialogue}=await import('./v27/conversation-camera.js');
  const {PerspectiveCamera,Vector3}=await import('three');
  const a=new Vector3(-1,1.04,.1),b=new Vector3(.9,1.17,-.08);
  const direction=b.clone().sub(a),side=new Vector3(direction.z,0,-direction.x);
  for(const aspect of [.65,1.7]){
    const cam=new PerspectiveCamera(48,aspect,.07,85);
    const inside=p=>{const v=p.clone().project(cam);assert.ok(Math.abs(v.x)<1&&Math.abs(v.y)<1&&v.z<1);};
    assert.equal(composeDialogue(cam,a,b,'wide','player',.24).blur,0);inside(a);inside(b);
    for(const [who,eyes] of [['guest',b],['player',a]]){
      const shot=composeDialogue(cam,a,b,'close',who,.24);
      assert.ok(cam.position.clone().sub(a).dot(side)>0);inside(eyes);
      assert.ok(Math.abs(shot.distance+eyes.clone().applyMatrix4(cam.matrixWorldInverse).z)<1e-7);
    }
  }
});

test('Le travelling garde son cadre, tourne sur place et freine au relâchement',async()=>{
  const {PerspectiveCamera,Vector3}=await import('three');
  const {createTravelCamera}=await import('./v27/travel-camera.js');
  const camera=new PerspectiveCamera(48,1,.07,180);
  camera.position.set(0,1.55,1.3);camera.lookAt(0,1.55,0);
  const travel=createTravelCamera(camera,.087,{matches:false});
  travel.capture();travel.motion.input(0,1);
  const frames=count=>{for(let i=0;i<count;i++)travel.apply(1/60);};
  frames(60);assert.ok(camera.position.z<.2);
  travel.motion.input(0,0);const release=camera.position.z;
  frames(60);assert.ok(release-camera.position.z>.04&&release-camera.position.z<.16);
  const parked=camera.position.clone();travel.look(65,12);frames(120);
  assert.ok(parked.distanceTo(camera.position)<.00001);
  assert.ok(Math.abs(camera.getWorldDirection(new Vector3()).x)>.15);
  travel.motion.input(1,1);frames(1200);
  assert.ok(Math.abs(camera.position.x)<=3.16&&camera.position.y<=2.75&&camera.position.z>=-2.52);
  travel.motion.stop();const fixed=camera.position.clone(),orientation=camera.quaternion.clone();
  travel.motion.nudge(-1);frames(120);assert.ok(Math.abs((fixed.y-camera.position.y)-.12)<.0001);
  travel.motion.rise(1);frames(300);assert.equal(camera.position.y,2.75);
  travel.motion.rise(-1);frames(450);assert.equal(camera.position.y,.055);
  travel.motion.rise(0);frames(90);assert.equal(camera.position.x,fixed.x);assert.equal(camera.position.z,fixed.z);assert.ok(camera.quaternion.angleTo(orientation)<1e-6);
  travel.reset();assert.equal(camera.near,.07);assert.equal(travel.active,false);
});

test('Les invités disposent de silhouettes du visage et de couleurs textiles distinctes',async()=>{
  const {characterDirectory}=await import('../atlas-dialogues-data.mjs');
  const {salonDirectory}=await import('../salon-directory.mjs');
  const {guestAppearance}=await import('./salon-encounter.js');
  const people=salonDirectory(await characterDirectory());
  const looks=people.map(person=>({person,...guestAppearance(person)}));
  const palette=new Set(looks.filter(x=>x.studio.guestFabric).map(x=>x.studio.guestFabric.join(',')));
  assert.equal(palette.size,12);
  for(const {person,studio} of looks){
    if(person.clerical)assert.equal(studio.guestFabric,undefined);
    if(person.age!=null)assert.equal(studio.face.age,person.age);
    if(person.skinLevel!=null&&person.id!=='258')assert.equal(studio.skinLevel,person.skinLevel);
    if(!['1','258'].includes(person.id))for(const [key,value] of Object.entries(person.face||{}))assert.equal(studio.face[key],value,person.id+' '+key);
  }
  assert.ok(new Set(looks.map(x=>['face','jawline','chin','nose','gaze'].map(key=>x.studio.face[key]).join('/'))).size>=175);
  assert.ok(new Set(looks.map(x=>['face','jawline','chin','forehead'].map(key=>x.studio.face[key]).join('/'))).size>=8);
});
