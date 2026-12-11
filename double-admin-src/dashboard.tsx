import './dashboard.css';
import Analytics from './analytics';
import ContentAudience from './content-audience';
export function Statistics(){
 return <main className="am-unified-home"><p className="am-eyebrow">Administration · Suivi du site</p><h1>Statistiques du site</h1><p><a className="am-button am-button-secondary" href="/admin-blog.html?view=dashboard#google-analytics">Retour au tableau de bord</a></p><ContentAudience/><Analytics/></main>;
}
