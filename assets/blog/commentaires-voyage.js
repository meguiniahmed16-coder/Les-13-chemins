(()=>{
const f=document.querySelector('#commenter'),list=document.querySelector('#liste-commentaires'),status=document.querySelector('#statut-commentaires');
const api='https://ahmed-marie-double.meguiniahmed16.workers.dev';
async function call(path,values={}){
 const response=await fetch(api+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({post_id:'ou-demarre-le-voyage',...values})});
 const data=await response.json();
 if(!response.ok)throw new Error(data.error||'Le service est momentanément indisponible.');
 return data;
}
async function load(){
 const {comments}=await call('/comments');list.replaceChildren();
 for(const entry of comments){const a=document.createElement('article'),name=document.createElement('strong'),p=document.createElement('p');name.textContent=entry.name;p.textContent=entry.body;a.append(name,p);list.append(a);}
}
load().catch(()=>{status.textContent='Les commentaires n’ont pas pu être chargés.'});
f.addEventListener('submit',async e=>{e.preventDefault();const button=f.querySelector('button');button.disabled=true;status.textContent='';
try{await call('/comment',Object.fromEntries(new FormData(f)));f.reset();status.textContent='Ton commentaire a été publié.';await load().catch(()=>{});}
catch(e){status.textContent=e.message||'Le commentaire n’a pas pu être envoyé.';}finally{button.disabled=false;}
});
})();
