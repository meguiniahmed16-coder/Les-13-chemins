import {useEffect,useState} from 'react';
declare const TDA_GA4: {measurementId:string,propertyId:string};
const fmt=new Intl.NumberFormat('fr-FR');
type Report={state:'ready',visitors:number,sessions:number,views:number}|{state:'not_connected'};
export default function Analytics(){
  const [report,setReport]=useState<Report>();
  const [error,setError]=useState('');
  const [attempt,setAttempt]=useState(0);
  const configured=Boolean(TDA_GA4.measurementId);
  useEffect(()=>{
    if(!configured)return;
    const controller=new AbortController();
    fetch('/api/ga4-report',{credentials:'same-origin',cache:'no-store',signal:AbortSignal.any([controller.signal,AbortSignal.timeout(24000)])})
      .then(async r=>{const data=await r.json();if(!r.ok)throw Error(data.error||'Rapport indisponible.');if(!controller.signal.aborted)setReport(data);})
      .catch(e=>{if(!controller.signal.aborted)setError(e.message||'Rapport indisponible.');});
    return ()=>controller.abort();
  },[configured,attempt]);
  return <section id="google-analytics" className="am-unified-group am-analytics">
    <h2>Google Analytics</h2>
    <p>{configured?'Le site est configuré pour mesurer les visites des pages publiques après accord.':'La mesure Google Analytics est désactivée : aucun flux Web n’a encore été relié au site.'}</p>
    {configured&&!report&&!error&&<p role="status">Ouverture du rapport Google Analytics…</p>}
    {error&&<div role="alert"><p>{error}</p><button className="am-button am-button-secondary" onClick={()=>{setError('');setAttempt(attempt+1);}}>Réessayer</button></div>}
    {report?.state==='not_connected'&&<p>Les chiffres dans cette page ne sont pas connectés. Tes rapports restent accessibles sur Google Analytics.</p>}
    {report?.state==='ready'&&<><h3>Les 7 derniers jours complets</h3><div className="am-unified-cards">{[['Visiteurs actifs',report.visitors],['Sessions',report.sessions],['Pages vues',report.views]].map(([label,value])=><div className="am-unified-card" key={label}><strong>{fmt.format(Number(value))}</strong><span>{label}</span></div>)}</div><p>Les visites sans accord ne sont pas comptées ici. Les chiffres peuvent différer du compteur du blog.</p></>}
    <a className="am-button am-button-secondary" href={TDA_GA4.propertyId?'https://analytics.google.com/analytics/web/#/p'+TDA_GA4.propertyId+'/reports/intelligenthome':'https://analytics.google.com/analytics/web/'} target="_blank" rel="noopener noreferrer">Ouvrir Google Analytics ↗</a>
    {' '}<a className="am-button am-button-secondary" href="/admin-blog.html?view=blog#visites">Voir le compteur du blog</a>
  </section>;
}
