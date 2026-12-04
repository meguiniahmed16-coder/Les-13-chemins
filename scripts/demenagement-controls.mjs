export function fixDemenagementControls(html) {
 const change=(old,next)=>{
  if(html.split(old).length!==2)throw new Error('Repère du joystick absent ou ambigu : '+old.slice(0,125));
  html=html.replace(old,()=>next);
 };
 change('t.append(doorCue);\nlet Fe=',`t.append(doorCue);
 // One shared door target in the original plate and in the rendered street.
 const doorTap=document.createElement("button");doorTap.id="doorTap22";doorTap.hidden=true;
 doorTap.type="button";doorTap.setAttribute("aria-label","Aller automatiquement à la porte du 22");t.append(doorTap);
 const autoButton=document.createElement("button");autoButton.id="goTo22";autoButton.type="button";e("#buttons").append(autoButton);
 window.gameIcon(autoButton,"droite","Aller automatiquement à la porte du 22");
 autoButton.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21h14M7 21V4h10v17M13.5 12h1"/></svg>';
 let autoPath=null, autoCamera=false, manualHeld=false;
 const manualHeading=new P(0,0,-1), cameraForward=new P();
 const playable=()=>Ge&&me&&!Q&&!y&&!pe&&!te&&!$&&!H&&!Pe&&!ze;
 function chooseDoor(){
  if(!playable()||autoPath)return;
  // Visibility graph around the real padded obstacle, not a straight-line teleport.
  const at=he.marianne.root.position;
  const nodes=[at.clone(),xe.clone(),new P(-.24,0,-.32),new P(5.10,0,-.32),new P(5.10,0,-4.15),new P(-.24,0,-4.15)];
  const length=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  const clear=(a,b)=>{
   const n=Math.max(2,Math.ceil(length(a,b)/.08));
   for(let i=1;i<n;i++){
    const u=i/n,x=a.x+(b.x-a.x)*u,z=a.z+(b.z-a.z)*u;
    if(x>-.01&&x<4.86&&z>-3.90&&z<-.50)return false;
   }
   return true;
  };
  if(at.x>-.01&&at.x<4.86&&at.z>-3.90&&at.z<-.50){
   // A manual player may be inside the safety buffer (never the truck).
   const exit=[new P(-.24,0,at.z),new P(5.10,0,at.z),new P(at.x,0,-.32),new P(at.x,0,-4.15)]
     .filter(b=>{for(let i=1;i<=12;i++){const u=i/12;if(!be(at.x+(b.x-at.x)*u,at.z+(b.z-at.z)*u))return false;}return true;})
     .sort((a,b)=>length(at,a)-length(at,b))[0];
   if(exit)nodes.push(exit);
  }
  const route=Array(nodes.length).fill(Infinity),prev=Array(nodes.length).fill(-1),done=new Set();
  route[0]=0;
  while(done.size<nodes.length){
   let keep=-1;for(let i=0;i<nodes.length;i++)if(!done.has(i)&&(keep<0||route[i]<route[keep]))keep=i;
   if(keep<0||!Number.isFinite(route[keep])||keep===1)break;
   done.add(keep);
   for(let i=1;i<nodes.length;i++){
    if(i===keep||done.has(i))continue;
    const escape=keep===0&&nodes.length===7&&i===6;
    if(!escape&&!clear(nodes[keep],nodes[i]))continue;
    const d=route[keep]+length(nodes[keep],nodes[i]);if(d<route[i]){route[i]=d;prev[i]=keep;}
   }
  }
  if(prev[1]===-1)return;
  const p=[];for(let k=1;k!==0;k=prev[k])p.unshift(nodes[k]);
  autoPath=p;autoButton.setAttribute("aria-pressed","true");ee=null;
 }
 function clearDoorRoute(){
  autoPath=null;autoButton.setAttribute("aria-pressed","false");
 }
 function interruptDoor(){
  if(!autoPath)return;
  clearDoorRoute();ee=null;if(On){Ss=true;fa(0);}
 }
 doorTap.onclick=chooseDoor;autoButton.onclick=()=>autoPath?interruptDoor():chooseDoor();
 function realDoorTarget(){
  return Y?{x:t.clientWidth*.824,y:t.clientHeight*.628,inView:true}:Sn(ln);
 }
 let Fe=`);
 change('st.textContent="Guide Marianne vers le point sur la porte du 22."','st.textContent="Guide Marianne au joystick ou touche la porte du 22."');
 change('function oi(){let D=Ge&&me&&!Q&&!y&&!pe&&!te&&!$;const point=Y?{x:t.clientWidth*.824,y:t.clientHeight*.628,inView:true}:Sn(ln);','function oi(){let D=Ge&&me&&!Q&&!y&&!pe&&!te&&!$;const point=realDoorTarget();\ndoorTap.hidden=!playable()||!point.inView;\nif(!doorTap.hidden){const a=Sn(new P(ye.x-.66,ye.base+ge*.86,ye.z+.028)),b=Sn(new P(ye.x+.66,ye.base+ge*.12,ye.z+.028));doorTap.style.left=point.x+"px";doorTap.style.top=point.y+"px";doorTap.style.width=Math.max(40,Y?t.clientWidth*.072:Math.min(t.clientWidth*.42,Math.abs(b.x-a.x)))+"px";doorTap.style.height=Math.max(44,Y?t.clientHeight*.33:Math.min(t.clientHeight*.78,Math.abs(b.y-a.y)))+"px";}');
 change('we.hidden=!D,st.hidden=doorCue.hidden','we.hidden=!D,st.hidden=doorCue.hidden||!!autoPath');
 change('if(oe&&!On&&!j){h.position.copy(m),Xt.copy(f),h.lookAt(Xt);return}', 'if(oe&&!On&&!j){h.position.copy(m),Xt.copy(f),h.lookAt(Xt);return}');
 change('!Fe&&!V&&On&&!Oe','!Fe&&!V&&!!autoPath&&On&&!Oe');
 change('let We=!Oe&&ee!==null&&ne-ee<1.5','let We=!Oe&&!!autoPath&&ee!==null&&ne-ee<1.5');
 change('else if(On){let je=Nn,Ft=-je.z,Nt=je.x','else if(On){let je=autoPath?Nn:manualHeading,Ft=-je.z,Nt=je.x');
 change('hn.set(mt+je.x*.9+Ft*.34,.9,wn+je.z*.9+Nt*.34)','hn.set(mt+je.x*.9+Ft*(autoPath?.34:.84),.9,wn+je.z*.9+Nt*(autoPath?.34:.84))');
 change('let ut=et!==ae||et==="rear"&&(Ss||da.dot(Nn)<.57);ae=et','let ut=et!==ae||autoCamera!==!!autoPath||et==="rear"&&(Ss||!!autoPath&&da.dot(Nn)<.57);autoCamera=!!autoPath,ae=et');
 change('function zt(){oe=!1','function zt(){clearDoorRoute();autoCamera=false;manualHeld=false;oe=!1');
 change('function vt(){!Pe||!me||$||Te||(we.hidden=!0','function vt(){!Pe||!me||$||Te||(clearDoorRoute(),we.hidden=!0');
 change('+pt.y,Oe=Math.hypot(Me,Ve),We=Oe>.08;We&&!me',`+pt.y;
   let Oe=Math.hypot(Me,Ve),We=Oe>.08;manualHeld=We;
   if(We){
    interruptDoor();
    // Map screen-right and screen-up to the current camera plane.
    h.getWorldDirection(cameraForward);const n=Math.hypot(cameraForward.x,cameraForward.z)||1,
     x=cameraForward.x/n,z=cameraForward.z/n,rawX=Me,rawY=Ve;
    Me=-z*rawX-x*rawY;Ve=x*rawX-z*rawY;
   }else if(autoPath){
    const p=se.root.position;while(autoPath.length>1&&Math.hypot(autoPath[0].x-p.x,autoPath[0].z-p.z)<.16)autoPath.shift();
    const next=autoPath[0];if(next){const dx=next.x-p.x,dz=next.z-p.z,dis=Math.hypot(dx,dz);
      if(dis>.075){Me=dx/dis;Ve=dz/dis;Oe=1;We=true;}}
   }
   We&&!me`);
 change('doorTapPoint:Sn(ln),routeHint','doorTapPoint:realDoorTarget(),autoWalk:!!autoPath,manualHeld,routeHint');
 change('</style></head>',`#doorTap22{position:absolute;z-index:4;transform:translate(-50%,-50%);background:transparent;border:0;padding:0;cursor:pointer;min-height:44px}
 #doorTap22:focus-visible{outline:2px solid #fff4d0;outline-offset:1px}
 #goTo22[aria-pressed="true"]{background:#f0d7a2;color:#23483c}
 </style></head>`);
 return html;
}
