import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {DISQUES,mountTourneDisque} from './salon-tourne-disque.js';

class Element extends EventTarget{
 constructor(tag){super();this.tag=tag;this.children=[];this.attrs={};this.textContent='';this.value='0';this.open=false;this.paused=true;this.currentTime=0;this.playCount=0;}
 append(...nodes){this.children.push(...nodes);}
 setAttribute(name,value){this.attrs[name]=value;}
 removeAttribute(name){delete this.attrs[name];if(name==='src')this.src='';}
 focus(){this.focused=true;}
 showModal(){this.open=true;}
 close(){this.open=false;this.dispatchEvent(new Event('close'));}
 play(){this.playCount++;this.paused=false;this.dispatchEvent(new Event('playing'));return Promise.resolve();}
 pause(){this.paused=true;this.dispatchEvent(new Event('pause'));}
 load(){}
}
const fixture=()=>{const trigger=new Element('button'),doc={getElementById:()=>trigger,createElement:t=>new Element(t),createTextNode:t=>t,body:new Element('body')},win=new EventTarget();let isInside=true;const indoor=new T.Group();
 const unit=mountTourneDisque({T,indoor,inside:()=>isInside,clearInput(){},doc,win});
 const panel=doc.body.children[0],audio=panel.children[5];
 return {trigger,unit,indoor,panel,audio,win,controls:panel.children[2].children,select:panel.children[1].children[0],leave(){isInside=false;unit.sync();}};
};

test('a ray hits the 3D turntable, its audio waits for a separate gesture, and pause/stop work',()=>{
 const f=fixture(),ray=new T.Raycaster(new T.Vector3(2.84,2,-1.7),new T.Vector3(0,-1,0));f.indoor.updateMatrixWorld(true);
 const hits=ray.intersectObject(f.indoor,true);assert.ok(hits.length&&f.unit.has(hits[0].object));
 f.unit.open(new Element('canvas'));const [play,stop]=f.controls;
 assert.equal(f.audio.src,undefined);assert.equal(f.audio.playCount,0);
 play.onclick();assert.equal(f.audio.src,DISQUES[0].src);assert.equal(f.audio.playCount,1);
 play.onclick();assert.equal(f.audio.paused,true);
 play.onclick();f.audio.currentTime=20;stop.onclick();assert.equal(f.audio.currentTime,0);
 assert.equal(f.audio.paused,true);assert.equal(stop.disabled,true);
});
test('keyboard/touch alternative opens the same controls; changing discs never starts one, closing or exiting stops',()=>{
 const f=fixture(),[play]=f.controls;f.trigger.onclick();assert.ok(f.panel.open);
 play.onclick();f.select.value='1';f.select.dispatchEvent(new Event('change'));
 assert.equal(f.audio.playCount,1);assert.equal(f.audio.paused,true);
 play.onclick();assert.equal(f.audio.src,DISQUES[1].src);
 f.win.dispatchEvent(new Event('pagehide'));assert.equal(f.audio.paused,true);assert.equal(f.panel.open,false);
 f.trigger.onclick();play.onclick();f.leave();assert.equal(f.trigger.hidden,true);assert.equal(f.panel.open,false);assert.equal(f.audio.paused,true);
});

test('additional game music uses only published assets with performer, source and appropriate licence',()=>{
 const f=fixture(),licence=f.panel.children[4].children[2];
 for(const [src,credit,label] of [
  ['/assets/danse/funky-chunk-loop.mp3','Kevin MacLeod','CC BY 4.0'],
  ['/assets/stoppub/funk-v16.mp3','Kevin MacLeod','CC BY 4.0'],
  ['/assets/prison/bach-cello-prelude-16s.mp3','Chris (Fopseh)','CC0 1.0']
 ]){
  const n=DISQUES.findIndex(d=>d.src===src);assert.ok(n>=0);
  assert.ok(DISQUES[n].explain.includes(credit)&&DISQUES[n].page.startsWith('https://')&&DISQUES[n].licence);
  f.select.value=String(n);f.select.dispatchEvent(new Event('change'));
  assert.equal(licence.textContent,label);
 }
 assert.equal(f.audio.playCount,0);
});

test('Les Marmousets is available without the feed, uses the turntable and stops on close',()=>{
 const f=fixture(),[play]=f.controls;
 f.trigger.onclick();
 const groups=f.select.children;
 assert.equal(groups[0].label,'Musiques');
 assert.equal(groups[1].label,'Podcasts · La Voix des chemins');
 assert.equal(groups[1].children[0].textContent,'Les Marmousets');
 f.select.value=groups[1].children[0].value;
 f.select.dispatchEvent(new Event('change'));
 assert.equal(f.audio.playCount,0);
 play.onclick();
 assert.equal(f.audio.src,'/assets/podcast/les-marmousets.m4a');
 assert.match(f.panel.children[3].textContent,/En écoute : Les Marmousets/);
 f.unit.close();
 assert.equal(f.audio.paused,true);
});
