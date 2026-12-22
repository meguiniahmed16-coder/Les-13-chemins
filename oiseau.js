// A soft, varied whistle with frequency sweeps and short trills. No network audio.
const phrases=[
 [[0,.23,1850,2600,2160],[.28,.13,2600,2910,2080],[.46,.21,1600,2200,2460],[.78,.09,3240,2650,2040],[.89,.09,3190,2540,2010],[1,.09,3050,2480,1980],[1.14,.18,2240,3070,2840]],
 [[0,.17,2060,1680,1480],[.22,.25,1630,2410,2280],[.52,.12,2800,3410,2120],[.66,.1,2670,3320,2090],[.81,.16,2020,2920,3150]],
 [[0,.13,3150,2440,1820],[.15,.12,3060,2330,1750],[.34,.26,1510,1910,2050],[.71,.14,2060,3010,2740],[.87,.11,2150,3150,2640],[1.04,.23,2430,1880,1530]]
];
function whistle(ctx,bus,t,d,a,b,c,pitch){
 const tone=ctx.createOscillator(),gain=ctx.createGain();
 const curve=new Float32Array(96);
 for(let i=0;i<curve.length;i++){
  const u=i/(curve.length-1),v=1-u;
  curve[i]=pitch*(a*v*v+2*b*u*v+c*u*u+Math.sin(2*Math.PI*29*d*u)*38*u);
 }
 tone.frequency.setValueCurveAtTime(curve,t,d);
 const amp=.075+Math.random()*.04;
 gain.gain.setValueAtTime(0,t);
 gain.gain.linearRampToValueAtTime(amp,t+.014);
 gain.gain.exponentialRampToValueAtTime(amp*.65,t+d*.65);
 gain.gain.exponentialRampToValueAtTime(.0001,t+d);
 tone.connect(gain);gain.connect(bus);
 tone.start(t);tone.stop(t+d+.005);
 tone.onended=()=>{tone.disconnect();gain.disconnect()};
}
function depart(button,bird){
 const m=bird.getScreenCTM();
 button.remove();
 if(!m)return;
 // Move to a viewport overlay so no ancestor clips the flight.
 const layer=document.createElementNS('http://www.w3.org/2000/svg','svg');
 layer.setAttribute('viewBox','-48 -60 96 90');
 layer.setAttribute('aria-hidden','true');
 const s=Math.hypot(m.a,m.b);
 Object.assign(layer.style,{position:'fixed',left:(m.e-48*s)+'px',top:(m.f-60*s)+'px',width:96*s+'px',height:90*s+'px',pointerEvents:'none',zIndex:'2147483647',overflow:'visible',transformOrigin:'50% 50%'});
 bird.removeAttribute('transform');
 bird.querySelectorAll('.arb-song,.arb-feet').forEach(el=>el.remove());
 layer.append(bird);document.body.append(layer);
 if(!layer.animate){layer.remove();return}
 const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const dx=innerWidth-m.e+110,up=Math.min(Math.max(60,m.f*.56),290);
 const duration=reduce?240:1800;
 if(!reduce){
  const wing=bird.querySelector('.arb-wing');
  wing.style.transformBox='fill-box';wing.style.transformOrigin='right center';
  wing.animate([{transform:'rotate(60deg) scale(1.55,1.3)'},{transform:'rotate(-49deg) scale(1.2,.72)'},{transform:'rotate(60deg) scale(1.55,1.3)'}],{duration:154,iterations:Infinity,easing:'ease-in-out'});
 }
 const frames=reduce?[{opacity:1},{opacity:0}]:Array.from({length:61},(_,i)=>{
  const t=i/60,x=dx*(.38*t+.62*t*t),y=-up*(.9*t+.28*Math.sin(Math.PI*t))+6*Math.sin(5*Math.PI*t);
  return {transform:'translate('+x+'px,'+y+'px) rotate('+(-22+28*t+4*Math.sin(5*Math.PI*t))+'deg) scale('+(1-.42*t)+')'};
 });
 const flight=layer.animate(frames,{duration,fill:'forwards'});
 flight.onfinish=flight.oncancel=()=>layer.remove();
}
for(const button of document.querySelectorAll('[data-arb-bird]')){
 const bird=button.querySelector('.arb-perch'),beak=bird.querySelector('.arb-beak');
 const notes=[...bird.querySelectorAll('.arb-song')];
 const name=button.getAttribute('aria-label');
 let audio=null,timer,sequence=0;
 function stop(){
  clearTimeout(timer);
  const old=audio;audio=null;
  if(old){
   old.bus.gain.cancelScheduledValues(old.ctx.currentTime);
   old.bus.gain.setTargetAtTime(0,old.ctx.currentTime,.008);
   setTimeout(()=>old.ctx.close().catch(()=>{}),60);
  }
  for(const node of [beak,...notes])node.getAnimations?.().forEach(a=>a.cancel());
  button.setAttribute('aria-label',name);
  button.setAttribute('aria-pressed','false');
 }
 function sing(){
  if(!audio)return;
  const {ctx,bus}=audio,phrase=phrases[sequence++%phrases.length];
  const pitch=.94+.12*Math.random(),pace=.93+.14*Math.random();
  const start=ctx.currentTime+.035;
  const move=!matchMedia('(prefers-reduced-motion: reduce)').matches;
  for(const [offset,d,a,b,c] of phrase){
   whistle(ctx,bus,start+offset*pace,d*pace,a,b,c,pitch);
   if(move)beak.animate?.([{transform:'rotate(0)'},{transform:'rotate(38deg)',offset:.22},{transform:'rotate(0)'}],{duration:d*pace*1000,delay:35+offset*pace*1000});
  }
  if(move)notes.forEach((note,i)=>note.animate?.([{opacity:0},{opacity:1,offset:.25},{opacity:0,transform:'translate(8px,-8px)'}],{duration:900,delay:80+i*420}));
  timer=setTimeout(sing,2800+Math.random()*1900);
 }
 async function toggle(){
  if(audio){stop();depart(button,bird);return}
  try{
   const ctx=new (window.AudioContext||window.webkitAudioContext)();
   const bus=ctx.createGain();bus.connect(ctx.destination);
   audio={ctx,bus};
   button.setAttribute('aria-pressed','true');
   button.setAttribute('aria-label',button.dataset.arbBird);
   await ctx.resume();
   if(audio?.ctx===ctx)sing();
  }catch{stop()}
 }
 button.addEventListener('click',event=>{
  if(event.detail>0)button.blur();
  toggle();
 });
 button.addEventListener('keydown',e=>{
  if(e.key==='Enter'||e.key===' '){e.preventDefault();if(!e.repeat)toggle()}
 });
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&audio)stop()});
 window.addEventListener('pagehide',()=>{if(audio)stop()});
}
