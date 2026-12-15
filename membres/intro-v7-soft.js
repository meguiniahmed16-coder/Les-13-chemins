// Isolated revision 5, in V7 rest coordinates. Both the additional skin
// patch and the textured sweater share a boundary on Marianne's model.
export function softenNeck(mesh,id){
 mesh.traverse(o=>{
  if(!o.isSkinnedMesh||!(o.material?.map||o.material?.name==='peau_cou'))return;
  const mat=o.material,previous=mat.onBeforeCompile,key=mat.customProgramCacheKey();
  mat.customProgramCacheKey=()=>key+'-collar-5-'+id;
  mat.onBeforeCompile=function(shader,renderer){
   previous.call(this,shader,renderer);
   const decl='#include <common>\nvarying vec3 vSalonRest;';
   shader.vertexShader=shader.vertexShader.replace('#include <common>',decl)
    .replace('#include <begin_vertex>','#include <begin_vertex>\nvSalonRest=position;');
   shader.fragmentShader=shader.fragmentShader.replace('#include <common>',decl)
    .replace('#include <color_fragment>',`#include <color_fragment>
float collarSoftness=0.0;
{
 vec3 rest=vSalonRest,c=diffuseColor.rgb;
 const bool female=${id==='f'?'true':'false'};
float softZone=0.0;
if(rest.y>.766 && rest.y<.869 && abs(rest.x)<.058 && rest.z>-.036){
 float x=abs(rest.x),y=rest.y,z=rest.z;
 float neck=0.0;
 if(female){
  // Neckline follows the scoop of the cream knit. Leave the red hood intact.
  float seam=y-(.7752+15.0*x*x);
  float inset=(1.-smoothstep(.029,.035,x))*smoothstep(.020,.030,z)*(1.-smoothstep(.050,.055,z));
  float rib=inset*(1.-smoothstep(.002,.006,abs(seam)));
  float warmth=smoothstep(.15,.31,c.g/max(.02,c.r));
  vec3 rim=mix(vec3(.79,.62,.40),vec3(.696,.414,.261),smoothstep(.0001,.0017,seam));
  rim*=1.-.145*(1.-smoothstep(.0001,.0011,abs(seam-.00065)));
  c=mix(c,rim,.95*rib*warmth);
  softZone=rib;
  neck=smoothstep(.813,.829,y)*(1.-smoothstep(.844,.855,y-.012*smoothstep(.014,.028,x)))*(1.-smoothstep(.028,.032,x))*smoothstep(-.012,.004,z)*(1.-smoothstep(.042,.057,z));
 }else{
  neck=smoothstep(.794,.798,y)*(1.-smoothstep(.830,.841,y-.007*smoothstep(.012,.026,x)))*(1.-smoothstep(.030,.036,x))*smoothstep(-.022,-.005,z)*(1.-smoothstep(.035,.050,z));
  float jaw=smoothstep(.818,.823,y)*(1.-smoothstep(.829,.839,y-.006*smoothstep(.012,.026,x)))*smoothstep(.025,.038,z)*(1.-smoothstep(.033,.039,x));
  neck=max(neck,.93*jaw);
 }
 float skinGate=smoothstep(.047,.13,c.r);
 float amount=neck*skinGate;
 float shadow=1.-.19*smoothstep(female?.817:.804,female?.837:.822,y);
 vec3 target=(female?vec3(.725,.447,.295):vec3(.693,.408,.241))*shadow;
 c=mix(c,target,amount*.79);
 softZone=max(softZone,amount);
}
 diffuseColor.rgb=c;
 collarSoftness=softZone;
}`)
    .replace('#include <normal_fragment_maps>',`vec3 baseCollarNormal=normal;
#include <normal_fragment_maps>
normal=normalize(mix(normal,baseCollarNormal,0.65*collarSoftness));`);
  };
  mat.needsUpdate=true;
 });
}

const clamp=x=>Math.min(1,Math.max(0,x));
const ease=t=>{t=clamp(t);return t*t*(3-2*t)};
const delta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
// The distance to the two armchairs is only 69–73 cm. Four weight transfers
// including a closing step. Keep the two planted soles on fixed floor marks.
export function approach(t,startYaw,heading,endYaw,distance,scale){
 const first=t<2050,last=t>4170,turn=first||last;
 const u=clamp(first?(t-1200)/850:last?(t-4170)/1180:(t-2050)/2120);
 const start=first?startYaw:heading,angle=turn?delta(start,first?heading:endYaw):0;
 const count=turn?(first?2:3):4;
 const q=count*u,step=Math.min(count-1,Math.floor(q)),local=q-step;
 const firstSide=turn?Math.sign(angle)||1:-1;
 const swingSide=firstSide*(step%2?-1:1);
 const phase=clamp((local-.055)/.89),lift=Math.sin(Math.PI*phase)**2;
 const travel=ease(phase),activity=ease(q)*ease(count-q);
 // A short acceleration and braking interval keeps middle steps even.
 const ramp=.23;
 const progress=turn?(first?0:1):(u<ramp?u*u/(2*ramp):u>1-ramp?1-ramp-(1-u)**2/(2*ramp):u-ramp*.5)/(1-ramp);
 const yaw=start+angle*ease(u),stride=distance*100/scale;
 const feet=[-1,1].map(side=>{
  const moving=side===swingSide,n=moving?step:step-1;
  const landing=i=>clamp((i+1)/(count-1));
  const a=landing(n-2),b=landing(n),swing=moving?travel:1;
  const at=a+(b-a)*swing,rel=start+angle*at-yaw;
  const width=side*(8.65+(moving?lift*(turn?1.4:.75):0));
  const reach=turn?0:(at-progress)*stride;
  const height=moving?lift*(turn?2.45:4.15):0;
  const roll=moving?(turn?.065:.20)*Math.sin(2*Math.PI*phase)*Math.sin(Math.PI*phase):0;
  return {side,point:[Math.cos(rel)*width-Math.sin(rel),7.85+height,reach-Math.sin(rel)*width-Math.cos(rel)],
   yaw:rel+side*.043,roll,weight:0,planted:!moving||phase===0||phase===1};
 });
 const wave=Math.cos(Math.PI*q),balance=-firstSide*Math.sin(Math.PI*q)*activity;
 const force=activity*(turn?.37:1);
 const footwork={kind:turn?'pivot':'walk',phase:q*.5,direction:1,activity:0,feet,
  hipShift:[balance*(turn?1.7:2.55),force*(-2.05-1.10*Math.cos(2*Math.PI*q)),0]};
 return {progress,yaw,phase:q*.5,strength:force,footwork,
  flow:{drive:force,rotation:firstSide*wave*force,balance,turn:angle*4*u*(1-u),phase:q*Math.PI,firstSide}};
}
