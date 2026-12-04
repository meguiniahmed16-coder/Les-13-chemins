export function reframeDemenagementCarton(html) {
 // Keep the approved face and skeletally neutral jaw. Align the last view
 // with the character's own heading and avoid the oblique, shorter lens.
 const old='let u={p:c(1.73,1.46,2.45),t:c(-.44,1,.38)}';
 const next='let u={p:c(.92,1.55,2.78),t:c(-.44,1.07,.38)}';
 if(html.split(old).length!==2)throw new Error('Repère du cadrage du carton introuvable.');
 return html.replace(old,next);
}
