/** Surgical patch of the retained packed V15 runtime; scoped to Ahmed's street follower. */
export function fixDemenagementGait(html) {
 const changes=[
  // Sample the preceding path every ~2 cm rather than at intervals longer than two frames.
  ['Xe.at(-1).distanceToSquared(Ee)>.004&&Xe.push(Ee.clone())',
   'Xe.at(-1).distanceToSquared(Ee)>.00036&&Xe.push(Ee.clone())'],
  // The old follower advanced at 1.05 m/s until it hit a 7.5 cm dead zone.
  // This made gait repeatedly blend into idle and out again. Close the gap continuously.
  ['if(ct>.075){let je=Math.min(1,D*1.05/ct),Ft=Me.x+et*je,Nt=Me.z+ut*je;',
   'if(ct>.022){let je=Math.min(1,D*Math.min(1.05,4.25*ct)/ct),Ft=Me.x+et*je,Nt=Me.z+ut*je;'],
  // Keep Marianne's exact amplitudes. Ahmed's shoulders and elbows use a quieter arc,
  // with no independent wrist rotation added by the walk.
  ['H(re.front,ca,(l?.069:.108)*ne*Re-.015*Re),H(re.front,Lb,-ie*(l?.09:.21)*Re),H(re.forearm,ca,-(.065+.025*ne)*Re)',
   'H(re.front,ca,(l?.069:.076)*ne*Re-.015*Re),H(re.front,Lb,-ie*(l?.09:.105)*Re),H(re.forearm,ca,-(l?.065+.025*ne:.046+.017*ne)*Re)'],
 ];
 for(const [old,newer] of changes) {
  if(html.split(old).length!==2) throw new Error('Repère de la marche d’Ahmed introuvable.');
  html=html.replace(old,newer);
 }
 return html;
}
