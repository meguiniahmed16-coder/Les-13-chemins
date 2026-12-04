/** Contralateral shoulder/elbow swing, with no edit to foot support or route. */
export function addDemenagementArmSwing(html) {
 const before='let ne=Math.cos(Fd*de);H(re.front,ca,(l?.069:.076)*ne*Re-.015*Re),H(re.front,Lb,-ie*(l?.09:.105)*Re),H(re.forearm,ca,-(l?.065+.025*ne:.046+.017*ne)*Re),H(re.coat,ca,.036*ne*Re)';
 const after='let ne=Math.cos(Fd*de),secondary=Math.cos(2*Fd*de),swing=l?(ie<0?.195:.163):.276,flex=l?.090:.115;H(re.front,ca,(swing*ne+.024*secondary-.015)*Re),H(re.front,Lb,-ie*(l?.080:.092)*Re),H(re.forearm,ca,-(flex-(l?.044:.056)*ne)*Re),H(re.coat,ca,.036*ne*Re)';
 if(html.split(before).length!==2)throw new Error('Repère du balancier introuvable.');
 return html.replace(before,after);
}
