// Experimental r4: movement of the visible lip surface on the original V7
// GLBs. The mesh contains a mouth slit, but the teeth remain baked in its
// texture. No additional mesh, facial rig, recording or timing is generated.
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,Number.isFinite(v)?v:0));
const smooth=v=>{v=clamp(v);return v*v*(3-2*v);};
const lips={
 // From the front-projected V7 base-colour geometry. Relative to faceWeights
 // (x,y) origins, the actual seam is below the face-zone centre, differently
 // for each actor. The upper and lower boundaries meet toward both corners.
 m:{centre:-.00355,halfWidth:.016,cornerRise:.00225,tilt:.00020},
 f:{centre:-.00065,halfWidth:.0157,cornerRise:.00140,tilt:.00012}
};
export function visibleMouthSeam(id,dx){
 const l=lips[id];
 if(!l)return 0;
 const x=clamp(dx/l.halfWidth,-1,1);
 return l.centre+l.cornerRise*x*x+l.tilt*x;
}

// One set of offsets for the same four morph channels already used in r3.
// Avoid a discontinuity at the lip line, the cheeks or duplicated UV vertices.
export function refinedMouthShape(id,w){
 const l=lips[id];
 if(!l||!w?.mouth)return {round:[0,0,0],spread:[0,0,0],contact:[0,0,0],seal:[0,0,0]};
 const x=w.dx,dy=w.dy-visibleMouthSeam(id,x);
 const side=smooth((l.halfWidth+.004-Math.abs(x))/.007);
 const vertical=smooth((.010-Math.abs(dy))/.0065);
 const area=w.mouth*side*vertical;
 const corner=smooth(Math.abs(x)/l.halfWidth),middle=1-corner;
 const lower=smooth(-dy/.0032),upper=smooth(dy/.0035);
 const sealArea=smooth((l.halfWidth+.0008-Math.abs(x))/.006)*vertical;
 const pinch=clamp(dy,-.0046,.0046)*(dy<0?.94:.73)*w.mouth*sealArea;
 // Round vowels pucker toward the centre with vertical fullness; spread
 // vowels draw corners laterally without raising the entire upper lip.
 return {
  round:[-.32*x*area,clamp(dy,-.007,.007)*.20*area,.0038*area*(.55+.45*middle)],
  spread:[.24*x*area,-clamp(dy,-.007,.007)*.17*area,.0008*area*corner],
  contact:[-.035*x*area*lower,.0039*area*lower*(.6+.4*middle)-.0002*area*upper,-.00095*area*lower],
  seal:[-.030*x*w.mouth*sealArea,-pinch,.0007*w.mouth*sealArea*lower]
 };
}
export function refinedSpeechPose(open,wide,blink,mouth,id){
 const closure=clamp(mouth?.seal);
 const voiced=clamp(mouth?.jaw??open),rounded=clamp(mouth?.round),spread=clamp(mouth?.spread??wide);
 const contact=clamp(mouth?.contact),tongue=clamp(mouth?.tongue),teeth=clamp(mouth?.teeth);
 // Across silence, relax into a partial seal rather than holding a smile.
 // Full audible bilabial closures still follow the recording, unretimed.
 const quiet=1-smooth(Math.max(voiced,rounded,spread,contact,tongue,teeth)/.10);
 const seal=Math.max(closure,.50*quiet);
 const free=1-smooth((closure-.62)/.30);
 const labio=contact*(1-smooth((closure-.22)/.67));
 const jaw=clamp(Math.max(voiced,.067*tongue)*(1-.22*labio))*free;
 return {
  jaw,round:rounded*free,
  spread:spread*free*(1-.18*rounded),seal,contact:labio,blink:clamp(blink),
  jawAngle:(id==='f'?.161:.175)*jaw-.026-.004*seal
 };
}

// Foreign-language dubbing uses a distinct facial performance. Keep the
// validated French values and morphs above byte-for-byte unchanged.
export function dubbedMouthShape(id,w){
 const base=refinedMouthShape(id,w),l=lips[id];
 if(!l||!w?.mouth)return {...base,open:[0,0,0]};
 const dx=w.dx,dy=w.dy-visibleMouthSeam(id,dx);
 const side=smooth((l.halfWidth-Math.abs(dx))/.006);
 const edge=smooth((.010-Math.abs(dy))/.006);
 const centre=w.mouth*side*edge;
 // Use the physical slit and its genuine teeth/cavity. A vowel lifts the
 // upper lip and lowers the lower lip locally; the jaw moves independently.
 const upper=smooth(dy/.0025),lower=smooth(-dy/.0025);
 return {
  round:[base.round[0]*1.55,base.round[1]*1.1+centre*(.0013*upper-.0009*lower),base.round[2]*1.4],
  spread:[base.spread[0]*1.45,base.spread[1]*1.12,base.spread[2]],
  contact:base.contact,
  seal:base.seal,
  open:[0,centre*(.0017*upper-.0010*lower),-.0007*centre*upper]
 };
}
export function dubbedSpeechPose(open,wide,blink,mouth,id){
 const base=refinedSpeechPose(open,wide,blink,mouth,id);
 const closure=clamp(mouth?.seal);
 const free=1-smooth((closure-.62)/.30);
 const activity=clamp(mouth?.jaw??open),round=clamp(mouth?.round),contact=clamp(mouth?.contact);
 // The actual mouth slit is tiny at phone-scale. Open vowels need a genuine
 // aperture, not simply longer lip morphs, whereas /p b m/ remain sealed.
 // Rounded vowels retain a narrower aperture even at similar sound energy.
 const aperture=clamp(activity*(1-.46*round)*(1-.66*contact))*free;
 const jaw=clamp(Math.max(base.jaw,aperture*.9));
 return {...base,jaw,aperture,
  jawAngle:(id==='f'?.218:.230)*jaw-.026-.004*base.seal};
}
