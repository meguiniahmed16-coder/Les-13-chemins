// The packed build keeps the neutral wrist as its starting pose.
// Blend toward the reaching direction gradually, instead of forcing the
// full world-space palm rotation as the fingers cross the rim of the box.
export function retoucheGesteDemenagement(html) {
 const before='l.quaternion.copy(v).slerp(u.getWorldQuaternion(new it).invert().multiply($),ua(Be,.18,.65))';
 const after='l.quaternion.copy(v).slerp(u.getWorldQuaternion(new it).invert().multiply($),.20*ua(Be,.28,.81))';
 if (html.split(before).length !== 2) throw new Error('Repère du poignet du Déménagement introuvable.');
 const lift='f=m.clone().add(Rn(0,.15,0)),w=m.clone().add(Rn(0,-.038,0))';
 if (html.split(lift).length !== 2) throw new Error('Repère du geste dans le carton introuvable.');
 return html.replace(before,after).replace(lift,'f=m.clone().add(Rn(0,.115,0)),w=m.clone().add(Rn(0,-.038,0))');
}
