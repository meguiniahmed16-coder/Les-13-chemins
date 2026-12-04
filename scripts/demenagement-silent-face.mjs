/** Ahmed does not speak during the silent carton reach. The original face and
 * bones stay intact; the speaking-only mouth-cavity surface is not drawn here
 * because it intersects the closed lip mesh as the head moves. */
export function fixDemenagementCartonFace(html) {
 const before='hc({ahmed:{obj:i,root:r}});let c=ge=>';
 const after='hc({ahmed:{obj:i,root:r}});i.traverse(mesh=>{if(mesh.isSkinnedMesh&&mesh.material?.name==="Bouche intérieure · terre d’ombre")mesh.visible=false});let c=ge=>';
 if(html.split(before).length!==2)throw new Error('Repère du visage du carton introuvable.');
 return html.replace(before,after);
}
