import {loadCinemaRehearsal,disposeRehearsal as dispose} from './atelier-duo-cinema.js';
import {prepareSpeech} from './atelier-repliques.js';
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {models} from './atelier-marche-modeles.js';

const base = '/api/intro-private/atelier-163/sauvegardes/';
const $ = id => document.getElementById(id);
const sha = async bytes => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), n => n.toString(16).padStart(2, '0')).join('');
async function read(url, signal) {
  const r = await fetch(url, {credentials:'same-origin', signal, cache:'no-store'});
  if (r.status===401 || r.status===403) throw new Error('Connexion auteur requise.');
  if (!r.ok) throw new Error('Chargement interrompu (HTTP '+r.status+').');
  return r;
}
export async function loadWorkshopModel(info, signal, progress) {
  const path = base+info.id;
  const m = await (await read(path+'?manifeste=1',signal)).json();
  if (m.id!==info.id || !Array.isArray(m.blocks) || m.bytes!==info.packedBytes || m.sha256!==info.packedSha) throw new Error('La version du modèle ne correspond pas à cet atelier.');
  const packed=new Uint8Array(m.bytes); let loaded=0, cursor=0;
  const pieces=m.blocks.map((block,i)=>{const at=cursor;cursor+=block.bytes;return {...block,at,i};});
  if(cursor!==packed.byteLength) throw new Error('Modèle incomplet.');
  let next=0;
  async function download() {
    while (next<pieces.length) {
      const part=pieces[next++]; let buffer;
      for(let attempt=0;attempt<3;attempt++) {
        try {
          buffer=await (await read(path+'?bloc='+part.i,signal)).arrayBuffer();
          if(buffer.byteLength!==part.bytes || await sha(buffer)!==part.hash) throw new Error('Fragment du modèle incomplet.');
          break;
        } catch(e) { if(signal.aborted || attempt===2 || e.message==='Connexion auteur requise.') throw e; }
      }
      packed.set(new Uint8Array(buffer),part.at); loaded+=part.bytes;progress(loaded/m.bytes);
    }
  }
  await Promise.all([download(),download(),download()]);
  if(await sha(packed)!==info.packedSha) throw new Error('Archive du modèle incomplète.');
  const segment=packed.subarray(info.offset,info.offset+info.compressed);
  const bytes=await new Response(new Blob([segment]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer();
  if(bytes.byteLength!==info.bytes || await sha(bytes)!==info.sha) throw new Error('Modèle 3D incomplet.');
  signal.throwIfAborted();
  return new GLTFLoader().parseAsync(bytes,'');
}
const style=`
body.marche{margin:0;color:#eaf0ec;background:#172825;font:16px system-ui,sans-serif;display:flex;flex-direction:column;height:100dvh;min-height:310px}
.marche header{display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px;align-items:center;padding:.45rem .75rem;background:#1e302b}.marche header strong{font-size:1rem}.marche a{color:#d7e5dc}.marche header a{font-size:.85rem}
.marche #cameraZone{flex:1;min-height:130px;position:relative;overflow:hidden;background:#dce3dc}.marche canvas{display:block;width:100%;height:100%;touch-action:none}
.marche #mobileTools{padding:.45rem max(.65rem,env(safe-area-inset-right)) max(.5rem,env(safe-area-inset-bottom));display:grid;grid-template-columns:minmax(0,1fr);gap:.4rem}
.marche .rangee{display:flex;gap:.4rem;flex-wrap:wrap;align-items:center}.marche button{min-height:40px;border:1px solid #678075;border-radius:8px;color:#f5f7f4;background:#2c4038;padding:.4rem .62rem;cursor:pointer;font:500 .94rem system-ui}
.marche button[aria-pressed=true]{color:#193529;background:#d6e9d9}.marche button:disabled{opacity:.53}.marche #jumpView{margin-left:auto}
.marche #stick{position:absolute;left:max(15px,env(safe-area-inset-left));bottom:14px;width:94px;height:94px;border-radius:50%;touch-action:none;user-select:none;background:rgba(29,52,43,.57);box-shadow:inset 0 0 0 1px #ffffffe0;display:grid;place-items:center;padding:0;z-index:2}
.marche #stick:before,.marche #stick:after{content:'';position:absolute;background:#ffffff85;pointer-events:none}.marche #stick:before{width:1px;height:80%}.marche #stick:after{height:1px;width:80%}
.marche #knob{width:38px;height:38px;background:#e2eee5;box-shadow:0 2px 5px #1533277d;border-radius:50%;pointer-events:none;z-index:1}
.marche #note{font-size:.84rem;color:#cbd9ce;min-height:1.1em;margin:0}
.marche .voices{flex-wrap:nowrap;min-width:0}.marche #takes{flex:1 1 0;width:0;min-width:0;max-width:29rem;min-height:40px;font:inherit}.marche .voices button{flex:none}.marche #loading{position:absolute;top:35%;left:50%;transform:translateX(-50%);text-align:center;background:#f3f5f1f0;color:#22352c;padding:.7rem;border-radius:10px;min-width:min(290px,86vw)}.marche #loading a{color:#234c35}.marche progress{width:90%;max-width:17rem;accent-color:#426d52}
@media(max-height:470px) and (orientation:landscape){.marche #mobileTools{display:flex;flex-wrap:wrap;align-items:center;padding:.25rem}.marche header{padding:.2rem .65rem}.marche button{min-height:32px}.marche #stick{width:76px;height:76px}.marche #note{display:none}}
`;
export function startMotionWorkshop() {
  const archived=new URLSearchParams(location.search).get('version')==='archive';
  document.body.className='marche';document.title='Marche, regard et voix · Atelier Ahmed et Marianne';
  const css=document.createElement('style');css.textContent=style;document.head.append(css);
  document.body.innerHTML=`<header><strong>Atelier · Marianne et Ahmed</strong><a href="/membres/atelier-163.html">Articulations et réglages</a></header>
    <div id="cameraZone"><button id="stick" aria-label="Joystick de marche" title="Marcher"><span id="knob"></span></button><div id="loading" role="status"><span id="message">Vérification de la session auteur…</span><br><progress id="progress"></progress><div id="recovery"></div></div></div>
    <section id="mobileTools" aria-label="Commandes de l’atelier"><div class="rangee"><button data-person="f">Marianne</button><button data-person="m">Ahmed</button><button id="jumpView">Recentrer</button></div>
    <div class="rangee" aria-label="Cadrage"><button data-shot="body">Corps</button><button data-shot="face">Visage</button>${archived?'':'<button data-shot="right">Profil droit</button><button data-shot="left">Profil gauche</button>'}<button data-shot="eyes">Yeux</button></div>
    <div class="rangee"><button id="blink">Cligner</button><button id="gaze">Tester le regard</button></div><div class="rangee voices"><select id="takes" aria-label="Réplique à écouter"></select><button id="speak" disabled>Écouter</button></div><p id="note" role="status">Joystick pour marcher · Glisser pour tourner · Pincer pour zoomer</p></section>`;
  const zone=$('cameraZone'),stick=$('stick'),knob=$('knob'),load=$('loading'),progress=$('progress'),note=$('note');
  let renderer,camera,scene,orbit,active,actorId='f',controller,serial=0,ready=false,frameId=0,shot='body',pointer=null;
  let vx=0,vy=0,walkWeight=0,faceMode=null,nextBlink=4,clock=0,last=0;
  const keys=new Set(),front=new THREE.Vector3(),right=new THREE.Vector3(),step=new THREE.Vector3(),anchor=new THREE.Vector3(),lastAnchor=new THREE.Vector3(),actualSize=new THREE.Vector3();
  const setControls=enabled=>{document.querySelectorAll('[data-shot],#blink,#gaze,#jumpView,#stick,#takes,#speak').forEach(b=>b.disabled=!enabled);};
  function stopStick(){vx=vy=0;pointer=null;keys.clear();knob.style.transform='';}
  function moveStick(e) {
    const b=stick.getBoundingClientRect(),x=(e.clientX-b.left-b.width/2)/(b.width*.43),y=(e.clientY-b.top-b.height/2)/(b.height*.43),d=Math.max(1,Math.hypot(x,y));
    vx=x/d;vy=y/d;const r=b.width*.28;knob.style.transform='translate('+vx*r+'px,'+vy*r+'px)';
  }
  stick.onpointerdown=e=>{if(!ready||pointer!==null)return;e.preventDefault();pointer=e.pointerId;stick.setPointerCapture(pointer);moveStick(e);};
  stick.onpointermove=e=>{if(e.pointerId===pointer)moveStick(e);};
  for(const evt of ['pointerup','pointercancel','lostpointercapture'])stick.addEventListener(evt,e=>{if(e.pointerId===pointer)stopStick();});
  const accepted=['arrowleft','arrowright','arrowup','arrowdown','w','a','s','d','q','z'];
  window.addEventListener('keydown',e=>{const key=e.key.toLowerCase();if(ready&&accepted.includes(key)){e.preventDefault();keys.add(key);}});
  window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));window.addEventListener('blur',stopStick);document.addEventListener('visibilitychange',()=>{if(document.hidden)stopStick();});
  function init() {
    if(renderer)return;
    renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.outputColorSpace=THREE.SRGBColorSpace;
    scene=new THREE.Scene();scene.background=new THREE.Color(0xe4e8e2);
    camera=new THREE.PerspectiveCamera(35,1,.007,160);orbit=new OrbitControls(camera,renderer.domElement);orbit.enableDamping=true;orbit.enablePan=false;orbit.minDistance=.055;orbit.maxDistance=8;
    const hemi=new THREE.HemisphereLight(0xfffaf2,0xd3d6d0,1.85);scene.add(hemi);const sun=new THREE.DirectionalLight(0xfff9f1,1.02);sun.position.set(-3,4,5);scene.add(sun);
    const fill=new THREE.DirectionalLight(0xf2f7ff,.32);fill.position.set(4,2,-2);scene.add(fill);
    const floor=new THREE.GridHelper(80,160,0x83988b,0xb5c3b7);floor.position.y=-.004;scene.add(floor);
    zone.prepend(renderer.domElement);
    const resize=()=>{const w=zone.clientWidth,h=zone.clientHeight;renderer.setSize(w,h,false);camera.aspect=w/Math.max(h,1);camera.updateProjectionMatrix();if(ready)frameShot(shot);};
    new ResizeObserver(resize).observe(zone);resize();
    renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();ready=false;setControls(false);load.hidden=false;progress.hidden=true;$('message').textContent='L’affichage 3D a été interrompu.';$('recovery').innerHTML='<button type="button">Relancer l’atelier</button>';$('recovery').firstChild.onclick=()=>location.reload();});
    frameId=requestAnimationFrame(loop);
  }
  function pivot() {
    if(active.facePoint&&shot!=='body')return active.facePoint(shot,anchor);
    return active.group.localToWorld(anchor.copy(active.anchors[shot]));
  }
  function frameShot(kind) {
    if(!active)return;shot=kind;active.group.updateMatrixWorld(true);
    const p=pivot();const h=kind==='body'?1.91:kind==='eyes'?active.eyeWidth*.49:active.eyeWidth*3.05;
    const width=kind==='body'?.95:kind==='eyes'?active.eyeWidth*1.18:active.eyeWidth*2.6;
    const d=Math.max(h,width/camera.aspect)/(2*Math.tan(THREE.MathUtils.degToRad(camera.fov/2)));
    const yaw=active.group.rotation.y;
    if(active.viewDirection&&kind!=='body')active.viewDirection(kind==='right'?-Math.PI/2:kind==='left'?Math.PI/2:0,front);
    else front.set(Math.sin(yaw),.012,Math.cos(yaw)).normalize();
    orbit.target.copy(p);camera.position.copy(p).addScaledVector(front,d);orbit.update();lastAnchor.copy(p);
    document.querySelectorAll('[data-shot]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.shot===kind)));
  }
  function face(which) {
    if(!active)return;
    if(active.animate){active.look(which,clock);return;}
    active.eyes.stop().reset();active.eyes.setLoop(THREE.LoopOnce,1);active.eyes.clampWhenFinished=false;
    active.eyes.time=which==='test'?0:5.4;active.eyes.play();faceMode=which;nextBlink=clock+4.0;
    if(which==='test')note.textContent='Regard gauche, droite, haut, bas, puis deux clignements.';
  }
  function loop(t) {
    frameId=requestAnimationFrame(loop);const dt=last?Math.min((t-last)/1000,.05):0;last=t;
    if(!ready||!active||document.hidden)return;clock+=dt;
    let x=vx+Number(keys.has('arrowright')||keys.has('d'))-Number(keys.has('arrowleft')||keys.has('a')||keys.has('q'));
    let y=vy+Number(keys.has('arrowdown')||keys.has('s'))-Number(keys.has('arrowup')||keys.has('w')||keys.has('z'));
    const amp=Math.hypot(x,y),speed=amp>.12?Math.min(amp,1):0;
    let travel=0;
    if(speed) {
      camera.getWorldDirection(front);front.y=0;front.normalize();right.crossVectors(front,THREE.Object3D.DEFAULT_UP).normalize();
      step.copy(right).multiplyScalar(x/amp).addScaledVector(front,-y/amp).normalize();
      const yaw=Math.atan2(step.x,step.z),turn=Math.atan2(Math.sin(yaw-active.group.rotation.y),Math.cos(yaw-active.group.rotation.y));
      active.group.rotation.y+=THREE.MathUtils.clamp(turn,-6.2*dt,6.2*dt);
      if(active.animate){
        travel=.79*speed*dt*Math.max(0,Math.cos(turn));
        const heading=active.group.rotation.y;
        active.group.position.x+=Math.sin(heading)*travel;
        active.group.position.z+=Math.cos(heading)*travel;
      }else active.group.position.addScaledVector(step,.84*speed*dt);
    }
    walkWeight=THREE.MathUtils.damp(walkWeight,speed?1:0,14,dt);
    if(active.animate)active.animate(clock,dt,travel,walkWeight);
    else {
      active.walk.enabled=true;active.walk.setEffectiveWeight(walkWeight<.002?0:walkWeight);active.walk.setEffectiveTimeScale(.6+.4*speed);
      if(!faceMode&&clock>nextBlink)face('blink');
      active.mixer.update(dt);active.speech.update();
      if((faceMode==='blink'&&active.eyes.time>=5.82)||(faceMode==='test'&&!active.eyes.isRunning())){active.eyes.stop();faceMode=null;nextBlink=clock+3.8;note.textContent='Joystick pour marcher · Glisser pour tourner · Pincer pour zoomer';}
    }
    const p=pivot();step.copy(p).sub(lastAnchor);
    if(active.animate&&shot==='body'){
      const distance=step.length();
      step.multiplyScalar(distance>.52?1-.52/distance:0);
    }
    orbit.target.add(step);camera.position.add(step);lastAnchor.add(step);
    orbit.update();renderer.render(scene,camera);
  }
  function release(){if(!active)return;active.speech.dispose();$('speak').textContent='Écouter';$('takes').replaceChildren();active.mixer?.stopAllAction();active.mixer?.uncacheRoot(active.model);scene.remove(active.group);dispose(active.model);active=null;renderer.renderLists.dispose();}
  async function select(id) {
    const run=++serial;controller?.abort();controller=new AbortController();const signal=controller.signal;
    actorId=id;stopStick();ready=false;faceMode=null;walkWeight=0;setControls(false);release();load.hidden=false;progress.hidden=false;progress.value=0;$('recovery').replaceChildren();
    document.querySelectorAll('[data-person]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.person===id)));
    try{
      init();const details=models[id];$('message').textContent='Chargement de '+details.name+'…';
      const updateProgress=v=>{if(run!==serial)return;progress.value=v;progress.max=1;$('message').textContent=v===1?'Préparation du personnage…':'Chargement de '+details.name+' · '+Math.round(v*100)+' %';};
      if(!archived){
        const live=await loadCinemaRehearsal(id,signal,updateProgress);
        if(run!==serial){live.speech.dispose();dispose(live.group);return;}
        active=live;
      }else{
        const gltf=await loadWorkshopModel(details,signal,updateProgress);
        if(run!==serial){dispose(gltf.scene);return;}
        const model=gltf.scene;model.updateMatrixWorld(true);const group=new THREE.Group(),fit=new THREE.Group();fit.add(model);group.add(fit);
        const box=new THREE.Box3().setFromObject(model,true),center=box.getCenter(new THREE.Vector3());box.getSize(actualSize);const scale=1.70/actualSize.y;
        fit.scale.setScalar(scale);fit.position.set(-center.x*scale,-box.min.y*scale,-center.z*scale);group.updateMatrixWorld(true);
        const eyeBox=new THREE.Box3();
        for(const index of [5,6]){const j=gltf.parser.json.nodes.findIndex(n=>n.mesh===index);const node=await gltf.parser.getDependency('node',j);eyeBox.union(new THREE.Box3().setFromObject(node,true));}
        if(run!==serial){dispose(model);return;}
        const eyes=eyeBox.getCenter(new THREE.Vector3());eyes.z=eyeBox.max.z;const head=eyes.clone();head.y-=.024;head.z-=.045;
        const mixer=new THREE.AnimationMixer(model),gait=gltf.animations.find(c=>c.name==='Marche atelier'),test=gltf.animations.find(c=>c.name.includes('regard et clignement'));
        if(!gait||!test)throw Error('Animations du personnage absentes.');
        const speech=await prepareSpeech(gltf);
        if(run!==serial){speech.dispose();dispose(model);return;}
        model.traverse(o=>{if(o.isSkinnedMesh)o.frustumCulled=false;});
        active={group,model,mixer,speech,eyeWidth:eyeBox.max.x-eyeBox.min.x,walk:mixer.clipAction(gait).play(),eyes:mixer.clipAction(test),anchors:{body:new THREE.Vector3(0,.85,0),eyes,face:head}};
        active.walk.setEffectiveWeight(0);
      }
      const speech=active.speech;scene.add(active.group);
      $('takes').replaceChildren(...speech.clips.map((c,i)=>new Option(c.text,i)));
      const updateSpeak=()=>{$('speak').textContent=speech.media.paused?'Écouter':'Arrêter';};
      speech.media.addEventListener('playing',updateSpeak);speech.media.addEventListener('pause',updateSpeak);
      ready=true;setControls(true);load.hidden=true;frameShot(shot);face('test');
    }catch(e){if(run!==serial||signal.aborted)return;release();progress.hidden=true;$('message').textContent=e.message||'Le modèle ne s’est pas chargé.';recovery(e);}
  }
  function recovery(e){const a=document.createElement(e.message?.includes('auteur')?'a':'button');if(a.tagName==='A'){a.href='/membre.html?auteur=atelier#avatar';a.textContent='Se connecter comme auteur';}else{a.textContent='Réessayer';a.onclick=start;}$('recovery').replaceChildren(a);}
  document.querySelectorAll('[data-shot]').forEach(b=>b.onclick=()=>frameShot(b.dataset.shot));document.querySelectorAll('[data-person]').forEach(b=>{b.disabled=true;b.onclick=()=>{if(!ready||actorId!==b.dataset.person)select(b.dataset.person);};});
  $('takes').onchange=()=>{active?.speech.stop();};
  $('speak').onclick=async()=>{
    if(!ready||!active)return;
    const speech=active.speech;
    if(!speech.media.paused){speech.stop();return;}
    if(shot==='body'||shot==='eyes')frameShot('face');
    try{await speech.play(Number($('takes').value));}
    catch(e){if(active?.speech===speech&&e.name!=='AbortError'){speech.stop();note.textContent='La lecture a été interrompue. Touche Écouter pour reprendre.';}}
  };
  document.addEventListener('visibilitychange',()=>{if(document.hidden)active?.speech.stop();});
  $('jumpView').onclick=()=>frameShot(shot);$('blink').onclick=()=>face('blink');$('gaze').onclick=()=>face('test');setControls(false);
  async function start(){try{progress.hidden=false;$('recovery').replaceChildren();const r=await read('/api/membres/me?auteur=1');if(!(await r.json()).author)throw Error('Connexion auteur requise.');document.querySelectorAll('[data-person]').forEach(b=>b.disabled=false);await select(actorId);}catch(e){progress.hidden=true;$('message').textContent=e.message;recovery(e);}}
  window.addEventListener('pagehide',()=>{controller?.abort();cancelAnimationFrame(frameId);stopStick();active?.speech.stop();},{once:true});window.addEventListener('pageshow',e=>{if(e.persisted)location.reload();});start();
}
