(() => {
  const panel = document.querySelector('#journal-inscription');
  const launch = document.querySelector('[data-journal-inscription]');
  if (!panel || !launch || typeof panel.showModal !== 'function') return;
  const frame = panel.querySelector('iframe');
  launch.setAttribute('aria-haspopup', 'dialog');
  launch.setAttribute('aria-controls', panel.id);
  launch.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    if (!frame.hasAttribute('src')) frame.src = launch.href;
    if (!panel.open) panel.showModal();
  });
  panel.addEventListener('close', () => launch.focus());
})();

// The weekly public web editions are independent of EmailOctopus and the subscription dialog.
(async()=>{
 const list=document.querySelector('#journal-des-chemins .tda-journal-links');if(!list)return;
 const lang=document.documentElement.lang?.split('-')[0];
 const labels={fr:['Feuilleter le numéro ','Tous les numéros'],en:['Read issue ','All issues'],es:['Leer el número ','Todos los números']}[lang]||['Feuilleter le numéro ','Tous les numéros'];
 try{
  const response=await fetch('/api/journal/numeros',{credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(6000)});
  if(!response.ok)return;
  const {issues}=await response.json();if(!Array.isArray(issues))return;
  for(const old of list.querySelectorAll('[data-journal-number]'))old.remove();
  for(const n of issues){if(!Number.isInteger(n.number)||n.number<2||n.path!=='/journal/numeros/'+n.number+'/')continue;
   const a=document.createElement('a');a.className='tda-journal-edition';a.href=n.path;a.dataset.journalNumber=String(n.number);const icon=document.createElement('span'),label=document.createElement('span'),arrow=document.createElement('span');icon.textContent='▤';icon.setAttribute('aria-hidden','true');label.textContent=labels[0]+n.number;arrow.textContent='→';arrow.setAttribute('aria-hidden','true');a.append(icon,label,arrow);a.hreflang='fr';list.insertBefore(a,list.querySelector('[data-journal-archives]'));
  }
  if(!list.querySelector('[data-journal-archives]')){const a=document.createElement('a');a.className='tda-journal-edition';a.href='/journal/archives/';a.dataset.journalArchives='';a.textContent=labels[1]+' →';list.append(a);}
 }catch{}
})();
