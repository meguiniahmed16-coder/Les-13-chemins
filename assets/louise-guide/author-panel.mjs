async function authorRequest(authorAction,fields={},signal=AbortSignal.timeout(6000)){
 const response=await fetch('/api/louise-guide',{method:'POST',credentials:'same-origin',cache:'no-store',
  headers:{'Content-Type':'application/json'},body:JSON.stringify({authorAction,...fields}),signal});
 const data=await response.json();
 if(!response.ok)throw Error(data.error||'Le serveur ne répond pas.');
 return data;
}
export async function louiseRecognizeAuthor(signal){
 try{return (await authorRequest('status',{},signal))?.author===true;}catch{return false;}
}
export async function louiseOpenAuthorCall(signal){
 try{return await authorRequest('voice-session',{},signal);}catch{return {author:false};}
}
const node=(tag,text='')=>{const el=document.createElement(tag);el.textContent=text;return el;};

export function louiseAuthorPanel(){
 const panel=node('details');panel.className='louise-author-panel';panel.hidden=true;
 const summary=node('summary','Corriger Louise');panel.append(summary);
 const form=node('form');
 const info=node('p','Ces consignes servent aux réponses publiques. N’y mets ni mot de passe, ni note privée.');
 const toneLabel=node('label','Ton et conversation');
 const continuityLabel=node('label','Corrections à mon histoire de personnage');
 const tone=node('textarea'),continuity=node('textarea');
 tone.rows=3;continuity.rows=4;tone.maxLength=1200;continuity.maxLength=1600;
 tone.placeholder='Par exemple : réponds avant de poser une question.';
 continuity.placeholder='Par exemple : précise un souvenir ou corrige un détail de mon enfance.';
 toneLabel.append(tone);continuityLabel.append(continuity);
 const save=node('button','Enregistrer et appliquer');save.type='submit';save.disabled=true;
 const feedback=node('p');feedback.setAttribute('role','status');
 form.append(info,toneLabel,continuityLabel,save,feedback);panel.append(form);
 let version=null;
 const set=value=>{ version=value.version;tone.value=value.tone;continuity.value=value.continuity;save.disabled=false; };
 panel.addEventListener('toggle',async()=>{
   if(!panel.open||version!==null)return;
   try{set(await authorRequest('profile'));feedback.textContent='';}
   catch(e){feedback.textContent=e.message;save.disabled=true;}
 });
 form.addEventListener('submit',async e=>{
   e.preventDefault();if(!Number.isInteger(version))return;
   save.disabled=true;
   try{set(await authorRequest('save',{version,tone:tone.value,continuity:continuity.value}));feedback.textContent='C’est enregistré, père. Tes consignes seront utilisées dans les prochains échanges.';}
   catch(e){feedback.textContent=e.message;save.disabled=false;}
 });
 return panel;
}
