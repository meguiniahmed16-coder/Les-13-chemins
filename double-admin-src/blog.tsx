import ContentAudience from './content-audience';
'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import './blog-backoffice.css';
import NotificationSettings from './notification-settings';
import BlogPlacements from './blog-placements';
import {EditorialLinks} from './editorial-links';
import {normalizeDisplayDate,parisLocalDateTime,parisDateTimeToUTC,parisPublicationLabel,publicationState,visibleDateLabel} from '../double-backend/publication-date.js';
import RichEditor from './rich-editor';
import {blogArticlePath,defaultBlogDescription,normalizeBlogSEO,readBlogSEO,suggestBlogSlug,FEATURE_POST_ID} from '../double-backend/blog-seo.js';
import {BannerPicker,PostPreview} from './banner-preview';
import ShareCardEditor from './share-card';
import {plainDoc,parseStored,docText,normalizeDoc,normalizeCover,mediaIds} from '../blog-content.js';

type PostStatus = 'draft' | 'published';
type PublicationState=PostStatus|'scheduled';
type SEO = { title:string;description:string;slug:string };
type Post = { content:any;cover:any;seo:SEO; id: string; title: string; body: string; status: PostStatus; created_at: string; updated_at: string; published_at: string | null; display_date: string | null };
type Invite = { id: string; label: string; token: string; active: boolean };
type Comment = { id: string; post_id: string; name: string; body: string; created_at: string; hidden: boolean };
type BlogData = { posts: Post[]; invites: Invite[]; comments: Comment[] };
type Editor = { content:any;cover:any;seo:SEO; id?: string; title: string; body: string; status: PostStatus; display_date:string; scheduleAt:string };
type View = 'write' | 'drafts' | 'invites' | 'comments' | 'visits';
type VisitStats = { total24h: number; total1h: number; unusual: boolean; mailConfigured: boolean; pending: number; visits: {id:string;page:string;created_at:string;mail_state:string}[] };
type CountChannel = { views:number; shareStarts:number };
type VoyageSource = 'facebook'|'linkedin'|'whatsapp'|'instagram'|'x';
type VoyageStats = { since:string; views:number; copied:number; sources:Record<VoyageSource,CountChannel> };
const VOYAGE_STATS_URL = '/api/statistiques-billet/voyage';
const VOYAGE_SOCIAL = [['facebook','Facebook',true],['linkedin','LinkedIn',true],['whatsapp','WhatsApp',true],['instagram','Instagram',false],['x','X',true]] as const;
const COUNT = new Intl.NumberFormat('fr-FR');
const COUNT_DAY = new Intl.DateTimeFormat('fr-FR',{dateStyle:'long',timeZone:'Europe/Paris'});
const knownCount = (value:unknown):value is number => typeof value==='number' && Number.isSafeInteger(value) && value>=0;

function readVoyageStats(value:unknown):VoyageStats {
  if(!isRecord(value) || typeof value.since!=='string' || !Number.isFinite(Date.parse(value.since)) || !knownCount(value.views) || !knownCount(value.copied) || !isRecord(value.sources)) throw new Error('Données de fréquentation indisponibles.');
  const sources = {} as VoyageStats['sources'];
  for (const [source,,hasShareButton] of VOYAGE_SOCIAL) {
    const row=value.sources[source];
    if(row===undefined && !hasShareButton){sources[source]={views:0,shareStarts:0};continue;}
    if(!isRecord(row) || !knownCount(row.views) || !knownCount(row.shareStarts)) throw new Error('Données de fréquentation indisponibles.');
    sources[source]={views:row.views,shareStarts:row.shareStarts};
  }
  return {since:value.since,views:value.views,copied:value.copied,sources};
}


const PUBLIC_URL = new URL('/ahmed-marie.html', window.location.origin).href;
const BLANK: Editor = { content:plainDoc(''),cover:null,seo:{title:'',description:'',slug:''},title: '', body: '', status: 'draft', display_date:'', scheduleAt:'' };
const EMPTY: BlogData = { posts: [], invites: [], comments: [] };
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const text = (v: unknown): string => typeof v === 'string' ? v : '';
const id = (v: unknown): string => typeof v === 'string' || typeof v === 'number' ? String(v) : '';
const flag = (v: unknown): boolean => v === true || v === 1;

function decodeBlog(value: unknown): BlogData {
  if (!isRecord(value) || !Array.isArray(value.posts) || !Array.isArray(value.invites) || !Array.isArray(value.comments)) throw new Error('La réponse du service est incomplète. Réessaie de charger le carnet.');
  const posts = value.posts.map((v: unknown): Post => {
    if (!isRecord(v) || !id(v.id) || typeof v.title !== 'string' || typeof v.body !== 'string' || (v.status !== 'draft' && v.status !== 'published')) throw new Error('Un billet reçu est incomplet. Le carnet n’a pas été mis à jour.');
    const parsed=parseStored(v.content_json)||plainDoc(v.body);
    const {seo:_seo,...content}=parsed;
    return { content,seo:readBlogSEO(parsed),cover:parseStored(v.cover_json),id: id(v.id), title: v.title, body: v.body, status: v.status, created_at: text(v.created_at), updated_at: text(v.updated_at), published_at: typeof v.published_at === 'string' ? v.published_at : null, display_date: normalizeDisplayDate(v.display_date)||null };
  });
  const invites = value.invites.map((v: unknown): Invite => {
    if (!isRecord(v) || !id(v.id) || typeof v.token !== 'string') throw new Error('Une invitation reçue est incomplète. Réessaie de charger le carnet.');
    return { id: id(v.id), label: text(v.label) || 'Invitation', token: v.token, active: flag(v.active) };
  });
  const comments = value.comments.map((v: unknown): Comment => {
    if (!isRecord(v) || !id(v.id) || !id(v.post_id) || typeof v.body !== 'string') throw new Error('Un commentaire reçu est incomplet. Réessaie de charger le carnet.');
    return { id: id(v.id), post_id: id(v.post_id), name: text(v.name) || 'Sans nom', body: v.body, created_at: text(v.created_at), hidden: flag(v.hidden) };
  });
  return { posts, invites, comments };
}

async function api(path: string, body?: unknown, signal?: AbortSignal): Promise<unknown> {
  const controller = new AbortController();
  const abort = () => controller.abort();
  signal?.addEventListener('abort', abort, { once: true });
  if (signal?.aborted) controller.abort();
  const timer = setTimeout(abort, 25_000);
  try {
    const response = await fetch(`/api/atelier/double/admin/${path}`, {
      method: body === undefined ? 'GET' : 'POST', credentials: 'same-origin', cache: 'no-store',
      headers: body === undefined ? { Accept: 'application/json' } : { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body), signal: controller.signal,
    });
    const result: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      if (response.status === 401 || response.status === 403) throw new Error('Ta session a expiré. Recharge cette page pour te reconnecter.');
      const detail = isRecord(result) ? text(result.message) || text(result.error) : '';
      throw new Error(detail && detail.length < 300 ? detail : 'Le service n’a pas pu terminer cette demande. Réessaie dans un instant.');
    }
    return result;
  } catch (error) {
    if (signal?.aborted) throw error;
    if (controller.signal.aborted) throw new Error('Le service met trop de temps à répondre. Recharge pour vérifier avant de recommencer.');
    if (error instanceof TypeError) throw new Error('La connexion au carnet a été interrompue. Vérifie ta connexion puis réessaie.');
    throw error;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', abort);
  }
}

const readBlog = async (signal?: AbortSignal): Promise<BlogData> => decodeBlog(await api('blog', undefined, signal));
const message = (error: unknown): string => error instanceof Error ? error.message : 'Une erreur est survenue. Réessaie.';
const asEditor = (post: Post): Editor => ({ id: post.id, title: post.title, body: post.body, status: post.status,seo:post.seo,content:post.content,cover:post.cover,display_date:post.display_date||'',scheduleAt:publicationState(post)==='scheduled'?parisLocalDateTime(post.published_at):'' });
const stateOf=(post:Post|undefined,now:number)=>publicationState(post,now) as PublicationState;
const STATE_LABEL:Record<PublicationState,string>={draft:'Brouillon',published:'Publié',scheduled:'Programmé'};
function PublicationBadge({state}:{state:PublicationState}){
  return <span className={`amb-badge amb-badge-${state}`}>{STATE_LABEL[state]}</span>;
}

const inviteLink = (invite: Invite): string => `${PUBLIC_URL}#invitation=${encodeURIComponent(invite.token)}`;
function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Date non disponible' : new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(date);
}
function newest<T>(items: T[], getDate: (item: T) => string): T[] {
  return [...items].sort((a, b) => (Date.parse(getDate(b)) || 0) - (Date.parse(getDate(a)) || 0));
}

const mailStates:Record<string,string> = {
  blocked:'Service non configuré',pending:'En attente',sending:'Envoi demandé',
  accepted:'Accepté par le service',failed:'Échec ou résultat inconnu',
  daily_pending:'Dans le prochain résumé',digest_sending:'Résumé demandé',
  digest_accepted:'Résumé accepté par le service',disabled:'Mails désactivés',
  skipped:'Fréquence modifiée',
};
const dateVisit=new Intl.DateTimeFormat('fr-FR',{dateStyle:'medium',timeStyle:'short',timeZone:'Europe/Paris'});
function visitTime(value:string){
  const date=new Date(value);
  return Number.isNaN(date.getTime())?'Date non disponible':dateVisit.format(date);
}
type RecordRow={id:string;head:ReactNode;values:ReactNode[]};
function ResponsiveRecords({label,columns,mobileLabels,rows}:{label:string;columns:string[];mobileLabels:string[];rows:RecordRow[]}){
  return <>
    <table className="amb-record-table" aria-label={label}>
      <thead><tr>{columns.map(column=><th key={column} scope="col">{column}</th>)}</tr></thead>
      <tbody>{rows.map(row=><tr key={row.id}><th scope="row">{row.head}</th>{row.values.map((value,i)=><td key={columns[i+1]}>{value}</td>)}</tr>)}</tbody>
    </table>
    <ul className="amb-record-list" aria-label={label} role="list">
      {rows.map(row=><li key={row.id} className="amb-record">
        <p className="amb-record-heading">{row.head}</p>
        <dl>{row.values.map((value,i)=><div key={mobileLabels[i]}><dt>{mobileLabels[i]}</dt><dd>{value}</dd></div>)}</dl>
      </li>)}
    </ul>
  </>;
}

function PublicLinkCard(){
  const [copied,setCopied]=useState(false);
  const [copyError,setCopyError]=useState(false);
  const details=useRef<HTMLDetailsElement>(null);
  const address=useRef<HTMLInputElement>(null);
  async function copy(){
    setCopied(false);setCopyError(false);
    try{await navigator.clipboard.writeText(PUBLIC_URL);setCopied(true);}
    catch{setCopyError(true);if(details.current)details.current.open=true;address.current?.focus();address.current?.select();}
  }
  return <section className="amb-card amb-panel amb-public-card" aria-labelledby="amb-public-title">
    <p className="amb-eyebrow">Partager le carnet</p>
    <h2 id="amb-public-title">Un seul lien, ouvert à tous.</h2>
    <p>Les lecteurs peuvent ouvrir le blog et converser avec Ahmed Numérique sans compte ni code.</p>
    <EditorialLinks label="Ouvrir le carnet public" links={[{href:PUBLIC_URL,label:'Ouvrir le blog',icon:'external',external:true}]}/>
    <div className="amb-public-actions">
      <button className="amb-button amb-button-secondary" type="button" onClick={()=>void copy()}>
        <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M8 8V5a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-3M5 8h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z"/></svg>
        <span>Copier le lien public</span>
      </button>
      {copied&&<p role="status">Lien copié.</p>}
    </div>
    <details ref={details} className="amb-public-address">
      <summary>Afficher l’adresse du blog</summary>
      {copyError&&<p role="status">La copie automatique est indisponible. L’adresse est sélectionnée pour la copier à la main.</p>}
      <input ref={address} className="amb-invite-link" aria-label="Adresse publique du blog" value={PUBLIC_URL} readOnly onFocus={event=>event.target.select()}/>
    </details>
  </section>;
}

export default function BlogBackoffice() {
  const [preview,setPreview]=useState(false);
  const [mediaBusy,setMediaBusy]=useState(false);
  const [visits, setVisits] = useState<VisitStats | null>(null);
  const [visitsError, setVisitsError] = useState('');
  const [olderVisits,setOlderVisits]=useState(false);
  const [voyageStats, setVoyageStats] = useState<VoyageStats | null>(null);
  const [voyageStatsError, setVoyageStatsError] = useState(false);
  const [data, setData] = useState<BlogData>(EMPTY);
  const [editor, setEditor] = useState<Editor>(BLANK);
  const [baseline, setBaseline] = useState<Editor>(BLANK);
  const [view, setView] = useState<View>(()=>location.hash==='#brouillons'?'drafts':location.hash==='#visites'?'visits':'write');
  const [draftOpen, setDraftOpen] = useState(false);
  const [draftSearch, setDraftSearch] = useState('');
  const editorHeading = useRef<HTMLHeadingElement>(null);
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [rotating, setRotating] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [showHidden, setShowHidden] = useState(false);
  const [postFilter, setPostFilter] = useState<'all' | PublicationState>('all');
  const [clock,setClock]=useState(Date.now);
  useEffect(()=>{
    const tick=()=>setClock(Date.now());
    const timer=window.setInterval(tick,10_000);
    window.addEventListener('focus',tick);
    return ()=>{window.clearInterval(timer);window.removeEventListener('focus',tick);};
  },[]);
  const [postSearch, setPostSearch] = useState('');
  const requestedPost = useRef(new URLSearchParams(location.search).get('post'));
  const openedRequestedPost = useRef(false);
  const titleRef = useRef<HTMLInputElement>(null);
  const dirty = editor.title !== baseline.title || editor.body !== baseline.body || editor.status !== baseline.status || editor.display_date!==baseline.display_date || editor.scheduleAt!==baseline.scheduleAt || JSON.stringify(editor.seo)!==JSON.stringify(baseline.seo) || JSON.stringify(editor.content)!==JSON.stringify(baseline.content) || JSON.stringify(editor.cover)!==JSON.stringify(baseline.cover);
  const disabled = busy || loading || mediaBusy;
  const hasContent=Boolean(editor.body.trim()||mediaIds(editor.content,editor.cover).length);

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true); setError('');
    try { const result = await readBlog(signal); if (!signal?.aborted) { setData(result); setLoaded(true); } }
    catch (e) { if (!signal?.aborted) setError(message(e)); }
    finally { if (!signal?.aborted) setLoading(false); }
  }, []);

  useEffect(() => { let live=true; async function refresh(){try{const v=await api('visits');if(live){setVisits(v as VisitStats);setVisitsError('');}}catch(e){if(live)setVisitsError(message(e));}} void refresh();const timer=setInterval(refresh,30000);return()=>{live=false;clearInterval(timer);}; }, []);
  useEffect(() => {
    const controller=new AbortController();
    async function refreshVoyage() {
      try {
        const response=await fetch(VOYAGE_STATS_URL,{cache:'no-store',credentials:'omit',signal:controller.signal});
        if(!response.ok) throw new Error('Compteur indisponible.');
        const snapshot=readVoyageStats(await response.json());
        if(!controller.signal.aborted){setVoyageStats(snapshot);setVoyageStatsError(false);}
      } catch { if(!controller.signal.aborted)setVoyageStatsError(true); }
    }
    void refreshVoyage();
    const timer=setInterval(refreshVoyage,30000);
    return()=>{clearInterval(timer);controller.abort();};
  },[]);
  useEffect(() => { const controller = new AbortController(); void load(controller.signal); return () => controller.abort(); }, [load]);
  useEffect(() => {
    const id=requestedPost.current;
    if(!loaded||openedRequestedPost.current)return;
    if(!id){
      if(new URLSearchParams(location.search).get('new')==='1'){openedRequestedPost.current=true;requestAnimationFrame(()=>{titleRef.current?.scrollIntoView({block:'center'});if(matchMedia('(pointer:fine)').matches)titleRef.current?.focus({preventScroll:true});});}
      return;
    }
    openedRequestedPost.current=true;
    const post=data.posts.find(item=>item.id===id);
    if(!post){setError('Ce billet n’existe plus dans l’éditeur. Sélectionne un autre billet dans la liste.');return;}
    const next=asEditor(post);
    setEditor(next);setBaseline(next);setView('write');
    requestAnimationFrame(()=>titleRef.current?.focus());
  },[data.posts,loaded]);

  useEffect(() => {
    if (!dirty) return;
    const protect = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', protect);
    return () => window.removeEventListener('beforeunload', protect);
  }, [dirty]);

  function choosePost(post?: Post, destination: View = 'write') {
    if (disabled) return;
    if (!post || post.id !== editor.id) {
      if (dirty && !window.confirm('Ce texte contient des modifications non enregistrées. Les abandonner pour ouvrir un autre billet ?')) return;
      const next = post ? asEditor(post) : { ...BLANK };
      setEditor(next); setBaseline(next); setNotice(''); setError('');
    }
    setView(destination);
    setDraftOpen(destination === 'drafts');
    requestAnimationFrame(() => { if(post) editorHeading.current?.focus(); else titleRef.current?.focus(); });
  }

  async function save(action: PublicationState) {
    if (disabled) return;
    let candidate: Omit<Editor,'scheduleAt'> & {schedule_for:string|null};
    try {
      const shown=editor.display_date?normalizeDisplayDate(editor.display_date):'';
      if(editor.display_date&&!shown)throw new Error('Choisis une date visible valide.');
      let schedule_for:string|null=null;
      if(action==='scheduled'){
        schedule_for=parisDateTimeToUTC(editor.scheduleAt);
        if(Date.parse(schedule_for)<=Date.now())throw new Error('Choisis un horaire futur, heure de Paris.');
      }
      const {scheduleAt: _scheduleAt,...draft}=editor;
      const seo=normalizeBlogSEO(editor.seo);
      if(action!=='draft'&&!slugLocked&&!seo.slug)seo.slug=suggestBlogSlug(editor.title);
      candidate={...draft,seo,display_date:shown,title:editor.title.trim(),body:docText(editor.content),content:normalizeDoc(editor.content),cover:normalizeCover(editor.cover),status:action==='draft'?'draft':'published',schedule_for};
    }
    catch (e) { setError(message(e)); return; }
    if (!candidate.title || !hasContent) { setError('Ajoute un titre et un texte avant d’enregistrer ton billet.'); return; }
    setBusy(true); setError(''); setNotice('');
    let accepted = false;
    try {
      const result = await api('blog', candidate);
      if (!isRecord(result) || !isRecord(result.post) || !id(result.post.id)) throw new Error('L’enregistrement n’a pas pu être confirmé. Recharge le carnet pour vérifier avant de recommencer.');
      accepted = true;
      const savedId = id(result.post.id);
      const refreshed = await readBlog();
      const verified = refreshed.posts.find(post => post.id === savedId);
      const exactSchedule=action!=='scheduled'||verified?.published_at===candidate.schedule_for;
      if (!verified || !exactSchedule || (verified.display_date||'')!==candidate.display_date || verified.title !== candidate.title || verified.body !== candidate.body || verified.status !== candidate.status || JSON.stringify(verified.content)!==JSON.stringify(candidate.content) || JSON.stringify(verified.cover)!==JSON.stringify(candidate.cover) || JSON.stringify(verified.seo)!==JSON.stringify(candidate.seo)) throw new Error('Le texte ou la date relue ne correspond pas à ta demande. Ton texte reste dans l’éditeur ; recharge le carnet pour vérifier.');
      setData(refreshed);setClock(Date.now());
      const next = asEditor(verified); setEditor(next); setBaseline(next);
      setNotice(action==='scheduled'?`Programmation enregistrée : ${parisPublicationLabel(verified.published_at)} (Paris).`:action==='published'?'Billet publié. Le texte et la date ont été vérifiés. Tu peux créer sa vignette depuis Carte et SEO.':editState==='scheduled'?'Programmation annulée. Le billet reste dans les brouillons.':editState==='published'?'Billet dépublié. Il est conservé dans les brouillons.':'Brouillon enregistré. Tu peux le reprendre quand tu veux.');
    } catch (e) {
      setError(`${accepted ? 'La demande a été reçue, mais sa vérification n’a pas abouti. ' : ''}${message(e)}`);
    } finally { setBusy(false); }
  }

  async function changeInvite(invite: Invite, action: 'toggle' | 'rotate') {
    if (disabled) return;
    setBusy(true); setError(''); setNotice('');
    let accepted = false;
    try {
      const result = await api('invite', action === 'rotate' ? { id: invite.id, rotate: true } : { id: invite.id, active: !invite.active });
      if (!isRecord(result) || result.ok !== true) throw new Error('La modification de l’invitation n’a pas été confirmée.');
      accepted = true;
      const refreshed = await readBlog();
      const verified = refreshed.invites.find(item => item.id === invite.id);
      if (!verified || (action === 'rotate' ? !verified.token || verified.token === invite.token : verified.active !== !invite.active)) throw new Error('La relecture ne confirme pas la modification. Recharge pour vérifier avant de recommencer.');
      setData(refreshed); setRotating(null); setCopied(null);
      setNotice(action === 'rotate' ? 'Nouveau lien créé. L’ancien lien ne fonctionne plus.' : verified.active ? 'Invitation réactivée.' : 'Invitation suspendue. Son lien ne donne plus accès à l’espace invité.');
    } catch (e) { setError(`${accepted ? 'La demande a été reçue, mais sa vérification n’a pas abouti. ' : ''}${message(e)}`); }
    finally { setBusy(false); }
  }

  async function moderate(comment: Comment) {
    if (disabled) return;
    setBusy(true); setError(''); setNotice('');
    let accepted = false;
    try {
      const result = await api('comment', { id: comment.id, hidden: !comment.hidden });
      if (!isRecord(result) || result.ok !== true) throw new Error('La modification du commentaire n’a pas été confirmée.');
      accepted = true;
      const refreshed = await readBlog();
      const verified = refreshed.comments.find(item => item.id === comment.id);
      if (!verified || verified.hidden !== !comment.hidden) throw new Error('La relecture ne confirme pas la modification. Recharge pour vérifier avant de recommencer.');
      setData(refreshed); setNotice(verified.hidden ? 'Commentaire masqué. Tu peux le rétablir à tout moment.' : 'Commentaire rétabli.');
    } catch (e) { setError(`${accepted ? 'La demande a été reçue, mais sa vérification n’a pas abouti. ' : ''}${message(e)}`); }
    finally { setBusy(false); }
  }

  async function copyInvite(invite: Invite) {
    setError(''); setNotice('');
    try {
      if (!navigator.clipboard?.writeText) throw new Error('La copie automatique n’est pas disponible ici. Sélectionne le lien ci-dessous et copie-le.');
      await navigator.clipboard.writeText(inviteLink(invite));
      setCopied(invite.id); setNotice(`Lien de « ${invite.label} » copié.`);
    } catch (e) { setError(e instanceof Error && e.message.startsWith('La copie') ? e.message : 'Le navigateur n’a pas autorisé la copie. Sélectionne le lien affiché et copie-le manuellement.'); }
  }

  const posts = newest(data.posts, post => post.updated_at).filter(post => (postFilter === 'all' || stateOf(post,clock) === postFilter) && post.title.toLocaleLowerCase('fr').includes(postSearch.toLocaleLowerCase('fr')));
  const comments = newest(data.comments, comment => comment.created_at).filter(comment => showHidden || !comment.hidden);
  const drafts = newest(data.posts.filter(post=>stateOf(post,clock)==='draft'),post=>post.updated_at);
  const filteredDrafts = drafts.filter(post=>post.title.toLocaleLowerCase('fr').includes(draftSearch.trim().toLocaleLowerCase('fr')));
  const publishedCount = data.posts.filter(post => stateOf(post,clock)==='published').length;
  const visibleComments = data.comments.filter(comment => !comment.hidden).length;
  const selected = editor.id ? data.posts.find(post => post.id === editor.id) : undefined;
  const editState=stateOf(selected,clock);
  const slugLocked=selected?.id===FEATURE_POST_ID||editState==='published'||(editState==='draft'&&Boolean(selected?.published_at));
  const suggestedSlug=suggestBlogSlug(editor.title);
  const displayedPath=blogArticlePath(selected||{id:'adresse-du-billet'},{...editor.seo,slug:editor.seo.slug||(!slugLocked?suggestedSlug:'')});
  const seoTitle=editor.seo.title||(editor.title?editor.title+' — Le blog d’Ahmed Marie':'Ton titre');
  const seoDescription=editor.seo.description||defaultBlogDescription(editor.body)||'Un extrait du début du billet s’affichera ici.';
  const canSave=!disabled&&!!editor.title.trim()&&hasContent;
  const displayedDay=visibleDateLabel(editor.display_date,editState==='published'?selected?.published_at||selected?.created_at:undefined);
  const words = editor.body.trim() ? editor.body.trim().split(/\s+/u).length : 0;

  return (
    <main className="amb-app">
      <div className="amb-content">
        <section className="amb-heading" aria-labelledby="amb-page-title">
          <div><p className="amb-eyebrow">Le carnet · Espace d’auteur</p><h1 id="amb-page-title">Écrire. <em>Faire circuler.</em></h1><p className="amb-lead">Des textes en cours, des billets à partager, quelques lecteurs invités. Le carnet se construit ici.</p></div>
          <div className="amb-private"><span aria-hidden="true">●</span> Atelier privé</div>
        </section>

        <div className="amb-overview" aria-label="État du carnet"><span><strong>{publishedCount}</strong> {publishedCount === 1 ? 'billet publié' : 'billets publiés'}</span><span><strong>{visits?.total24h ?? '—'}</strong> visites sur 24 h</span><span><strong>{voyageStats ? COUNT.format(voyageStats.views) : '—'}</strong> {voyageStats?.views === 1 ? 'vue mesurée' : 'vues mesurées'} pour « Où démarre le voyage ? »</span><span><strong>{visibleComments}</strong> {visibleComments === 1 ? 'commentaire visible' : 'commentaires visibles'}</span></div>

        <div className="amb-toolbar"><nav className="amb-tabs" aria-label="Rubriques du carnet">{([{ id: 'write', name: 'Les billets' }, { id: 'drafts', name: 'Mes brouillons' }, { id: 'invites', name: 'Le lien public' }, { id: 'visits', name: 'Les visites et mails' }, { id: 'comments', name: 'Les commentaires' }] as const).map(tab => <button key={tab.id} type="button" aria-pressed={view === tab.id} onClick={() => {setView(tab.id); if(tab.id==='drafts')setDraftOpen(false);}}>{tab.name}</button>)}</nav><button className="amb-refresh" type="button" onClick={() => { setNotice(''); void load(); }} disabled={disabled}>{loading ? 'Chargement…' : 'Actualiser ↻'}</button></div>

        {error && <div className="amb-feedback amb-error" role="alert"><strong>Un point à vérifier</strong><p>{error}</p></div>}
        {notice && <div className="amb-feedback amb-success" role="status">{notice}</div>}
        {!loaded && <div className="amb-empty" aria-live="polite"><span className="amb-empty-symbol" aria-hidden="true">✎</span><h2>{loading ? 'Le carnet s’ouvre…' : 'Le carnet n’a pas pu s’ouvrir.'}</h2><p>{loading ? 'Les billets et les invitations arrivent.' : 'Ton travail reste privé. Utilise « Actualiser » pour réessayer.'}</p></div>}

        {loaded && view === 'drafts' && !draftOpen && <section className="amb-card amb-history amb-drafts" aria-labelledby="amb-drafts-title">
          <div className="amb-card-heading">
            <div><p className="amb-eyebrow">Le carnet · Atelier privé</p><h2 id="amb-drafts-title">Mes brouillons <span>{drafts.length}</span></h2></div>
            <button type="button" className="amb-button amb-button-secondary" onClick={()=>choosePost(undefined,'drafts')} disabled={disabled}>Nouveau billet</button>
          </div>
          {drafts.length > 0 && <>
            <label className="amb-sr-only" htmlFor="amb-draft-search">Chercher un brouillon par titre</label>
            <input id="amb-draft-search" className="amb-search" type="search" placeholder="Chercher un brouillon…" value={draftSearch} onChange={event=>setDraftSearch(event.target.value)} />
          </>}
          {filteredDrafts.length ? <ul className="amb-draft-list">{filteredDrafts.map(post => <li key={post.id}>
            <button type="button" className="amb-post" onClick={()=>choosePost(post,'drafts')} disabled={disabled}>
              <strong>{post.title}</strong>
              {post.body && <span className="amb-post-excerpt">{post.body.slice(0,125)}{post.body.length > 125?'…':''}</span>}
              <time dateTime={post.updated_at}>Modifié le {formatDate(post.updated_at)}</time>
            </button>
          </li>)}</ul> : <p className="amb-small-empty">{drafts.length?'Aucun brouillon ne correspond à cette recherche.':'Aucun brouillon pour le moment.'}</p>}
        </section>}

        {loaded && (view === 'write' || (view === 'drafts' && draftOpen)) && <div className="amb-writing-layout">
          <section className="amb-editor amb-card" aria-labelledby="amb-editor-title" aria-busy={busy}>
            {view==='drafts'&&<button type="button" className="amb-button amb-button-secondary amb-drafts-back" onClick={()=>setDraftOpen(false)}>← Mes brouillons</button>}
            <div className="amb-card-heading amb-editor-heading">
              <div><p className="amb-eyebrow">À la table de travail</p><h2 id="amb-editor-title" tabIndex={-1} ref={editorHeading}>{editor.id ? 'Reprendre le fil' : 'Un nouveau billet'}</h2></div>
              <div className="amb-editor-heading-actions">
                <PublicationBadge state={editState}/>{editState==='published'&&<button type="button" className="amb-button amb-button-secondary" onClick={()=>{const panel=document.getElementById('amb-seo-panel') as HTMLDetailsElement|null;if(panel){panel.open=true;panel.scrollIntoView({block:'start',behavior:'smooth'});}}}>Carte et SEO</button>}
                <button className="amb-button amb-button-secondary amb-preview-button" type="button" disabled={disabled||(!editor.title.trim()&&!hasContent)} onClick={()=>setPreview(true)}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M2 12s3.7-6 10-6 10 6 10 6-3.7 6-10 6-10-6-10-6Z"/><circle cx="12" cy="12" r="2.5"/></svg>Aperçu
                </button>
              </div>
            </div>
            <form onSubmit={event => { event.preventDefault(); void save(editState); }}>
              <label className="amb-field-label" htmlFor="amb-title">Le titre</label>
              <input ref={titleRef} className="amb-title-input" id="amb-title" value={editor.title} onChange={event => setEditor(current => ({ ...current, title: event.target.value }))} placeholder="Quelques mots pour commencer…" disabled={disabled} required />
              <BannerPicker value={editor.cover} onChange={cover=>setEditor(current=>({...current,cover}))} disabled={disabled} onBusy={setMediaBusy}/>
              <p className="amb-editor-meta">La photo du dernier billet publié apparaît automatiquement sur la carte de l’accueil.</p>
              <label className="amb-field-label">Le texte</label>
              <RichEditor value={editor.content} onChange={(content,body)=>setEditor(current=>({...current,content,body}))} disabled={disabled} onBusy={setMediaBusy}/>
              <div className="amb-editor-meta"><span id="amb-writing-hint">Sélectionne du texte pour le mettre en forme ou une photo pour l’organiser.</span><span>{words} {words === 1 ? 'mot' : 'mots'}</span></div>
              <details className="amb-seo-panel" id="amb-seo-panel">
                <summary>Référencement et partage <span>{editState==='published'?'atelier de carte':'aperçu & réglages'}</span></summary>
                <div className="amb-seo-content">
                  {editState==='published'&&selected?<ShareCardEditor key={selected.id} post={selected} disabled={disabled} onBusy={setMediaBusy}/>:<>
                  <div className="amb-seo-preview" aria-label="Aperçu de recherche indicatif">
                    <p className="amb-seo-url">{window.location.hostname}{displayedPath}</p>
                    <strong>{seoTitle}</strong><p>{seoDescription}</p>
                  </div>
                  <label htmlFor="amb-seo-title">Titre SEO <small>{editor.seo.title.length || seoTitle.length} caractères</small></label>
                  <input id="amb-seo-title" maxLength={120} value={editor.seo.title} placeholder="Par défaut : le titre du billet" disabled={disabled} onChange={event=>setEditor(current=>({...current,seo:{...current.seo,title:event.target.value}}))}/>
                  <label htmlFor="amb-seo-description">Meta-description <small>{editor.seo.description.length || seoDescription.length} caractères</small></label>
                  <textarea id="amb-seo-description" rows={3} maxLength={250} value={editor.seo.description} placeholder="Par défaut : les premières lignes du billet" disabled={disabled} onChange={event=>setEditor(current=>({...current,seo:{...current.seo,description:event.target.value}}))}/>
                  </>}
                  <label htmlFor="amb-seo-slug">Dernière partie de l’adresse</label>
                  <input id="amb-seo-slug" maxLength={90} autoCapitalize="none" spellCheck={false} aria-describedby="amb-seo-hint" value={editor.seo.slug} placeholder={slugLocked?'Adresse définie à la publication':suggestedSlug||'adresse-du-billet'} disabled={disabled||slugLocked} onChange={event=>setEditor(current=>({...current,seo:{...current.seo,slug:event.target.value}}))}/>
                  <p id="amb-seo-hint">{slugLocked?'L’adresse reste fixe après la mise en ligne.':'Si tu la laisses vide, l’adresse est créée à partir du titre lors de la publication.'}</p>
                  <p>{editState==='published'?'La carte de partage est indépendante du bandeau. Sans carte enregistrée, le bandeau reste l’aperçu par défaut.':'Le titre SEO et la description seront actifs à la publication. Tu pourras ensuite composer une carte indépendante du bandeau et gérer les mots-clés dans cet atelier.'}</p>
                  {editor.cover&&!editor.cover.alt.trim()&&<p className="amb-seo-warning">Pense à décrire la photo dans le champ « Texte alternatif » du bandeau.</p>}
                </div>
              </details>
              <fieldset className="amb-date-panel" disabled={disabled}>
                <legend>Dates du billet</legend>
                <div className="amb-date-grid">
                  <div>
                    <label className="amb-field-label" htmlFor="amb-public-day">Date affichée aux lecteurs</label>
                    <input id="amb-public-day" type="date" min="1900-01-01" max="2199-12-31" value={editor.display_date} onChange={event=>setEditor(current=>({...current,display_date:event.target.value}))} aria-describedby="amb-visible-date-hint"/>
                    <p id="amb-visible-date-hint">{displayedDay?`Sur le billet : ${displayedDay.label}.`:'Facultative. Si tu la laisses vide, le billet portera la date de sa publication.'} Cette date ne déclenche pas la mise en ligne.</p>
                  </div>
                  <div>
                    {editState==='published'?
                      <><p className="amb-field-label">Mise en ligne · heure de Paris</p><p className="amb-online-at">{parisPublicationLabel(selected?.published_at||selected?.created_at)}</p><p>Pour retenir un nouvel horaire, dépublie d’abord ce billet.</p></>:
                      <><label className="amb-field-label" htmlFor="amb-schedule-at">Programmer · heure de Paris</label>
                      <input id="amb-schedule-at" type="datetime-local" step="60" min={parisLocalDateTime(clock)} max="2199-12-31T23:59" value={editor.scheduleAt} onChange={event=>setEditor(current=>({...current,scheduleAt:event.target.value}))} aria-describedby="amb-schedule-hint"/>
                      <p id="amb-schedule-hint">{editState==='scheduled'?`Horaire enregistré : ${parisPublicationLabel(selected?.published_at)}. Le billet reste privé jusqu’à cet horaire.`:'Facultatif. Le billet reste privé jusqu’à l’horaire programmé.'}</p></>}
                  </div>
                </div>
              </fieldset>
              <div className="amb-save-row">
                <div className="amb-actions">
                  {editState==='published'?
                    <><button className="amb-button" type="submit" disabled={!canSave}>Enregistrer les modifications</button>
                    <button className="amb-button amb-button-quiet" type="button" onClick={()=>void save('draft')} disabled={disabled}>Dépublier</button></>:
                    <><button className={`amb-button ${editState==='draft'?'amb-button-secondary':''}`} type="submit" disabled={!canSave||(editState==='scheduled'&&!editor.scheduleAt)}>{editState==='scheduled'?'Enregistrer la programmation':'Enregistrer le brouillon'}</button>
                    {editState==='draft'&&editor.scheduleAt&&<button className="amb-button" type="button" disabled={!canSave} onClick={()=>void save('scheduled')}>Programmer le billet</button>}
                    <button className={`amb-button ${editState==='scheduled'||editor.scheduleAt?'amb-button-secondary':''}`} type="button" disabled={!canSave} onClick={()=>void save('published')}>Publier maintenant</button>
                    {editState==='scheduled'&&<button className="amb-button amb-button-quiet" type="button" onClick={()=>void save('draft')} disabled={disabled}>Annuler la programmation</button>}</>}
                </div>
                <p className={`amb-save-state ${dirty ? 'amb-save-state-dirty' : ''}`} aria-live="polite">{busy?'Vérification…':dirty?'Modifications non enregistrées':selected?`Enregistré le ${formatDate(selected.updated_at)}`:'Ce texte est encore dans l’éditeur.'}</p>
              </div>
              {editState==='published'&&<p className="amb-publishing-note">Enregistrer les modifications met aussi à jour le billet public. Le dépublier le retire du carnet et le conserve dans les brouillons.</p>}
            </form>
            {selected&&<BlogPlacements key={selected.id} post={selected.id} published={editState==='published'} disabled={disabled}/>}
          </section>

          {view === 'write' && <aside className="amb-history amb-card" aria-labelledby="amb-history-title"><div className="amb-card-heading"><div><p className="amb-eyebrow">Les pages du carnet</p><h2 id="amb-history-title">Les billets <span>{data.posts.length}</span></h2></div></div><button type="button" className="amb-button amb-button-secondary amb-new" onClick={() => choosePost()} disabled={disabled}>＋ Nouveau billet</button><label className="amb-sr-only" htmlFor="amb-search">Chercher un billet par titre</label><input id="amb-search" className="amb-search" type="search" placeholder="Chercher un titre…" value={postSearch} onChange={event => setPostSearch(event.target.value)} /><label className="amb-sr-only" htmlFor="amb-post-filter">État des billets</label><select id="amb-post-filter" className="amb-select" value={postFilter} onChange={event => setPostFilter(event.target.value as 'all' | PublicationState)}><option value="all">Tous les billets</option><option value="draft">Brouillons</option><option value="published">Publiés</option><option value="scheduled">Programmés</option></select><div className="amb-post-list">{posts.length ? posts.map(post => <button type="button" className={`amb-post ${editor.id === post.id ? 'is-selected' : ''}`} key={post.id} onClick={() => choosePost(post)} disabled={disabled} aria-current={editor.id === post.id ? 'true' : undefined}><PublicationBadge state={stateOf(post,clock)}/><strong>{post.title}</strong><span className="amb-post-excerpt">{post.body.slice(0, 105)}{post.body.length > 105 ? '…' : ''}</span>{stateOf(post,clock)==='scheduled'&&<time dateTime={post.published_at||undefined}>En ligne le {parisPublicationLabel(post.published_at)} (Paris)</time>}<time dateTime={post.updated_at}>{formatDate(post.updated_at)}</time></button>) : <p className="amb-small-empty">{data.posts.length ? 'Aucun billet ne correspond à cette recherche.' : 'Le premier billet attend ses premiers mots.'}</p>}</div></aside>}
        </div>}

        {loaded && view === 'invites' && <PublicLinkCard/>}
         {view === 'visits' && <><ContentAudience postsOnly/><div className="amb-visits-layout">
          <section className="amb-card amb-panel" aria-labelledby="amb-visits-title">
            <p className="amb-eyebrow">Fréquentation du site</p>
            <h2 id="amb-visits-title">Les visites et les mails</h2>
            {visitsError && <p className="amb-feedback amb-error" role="alert">{visitsError}</p>}
            {visits && <>
              <dl className="amb-visit-counts">
                <div><dt>Visites sur une heure</dt><dd>{COUNT.format(visits.total1h)}</dd></div>
                <div><dt>Visites sur 24 heures</dt><dd>{COUNT.format(visits.total24h)}</dd></div>
              </dl>
              {visits.unusual && <p role="alert" className="amb-feedback amb-error">Fréquentation inhabituelle : plus de 10 visites en une heure ou de 20 en 24 heures.</p>}
            </>}
            <NotificationSettings api={api}/>
            {visits && <>
              <p className="amb-feedback amb-mail-state">{visits.mailConfigured ? 'Service mail configuré. Le réglage ci-dessus s’applique aux prochaines visites.' : 'Les visites sont enregistrées, mais le service d’envoi de mails n’est pas encore configuré.'}</p>
              <h3>Dernières visites</h3>
              <p className="amb-muted">Les ouvertures d’un même navigateur à moins de 30 minutes d’intervalle comptent pour une visite. Le compteur n’identifie pas les personnes et se met à jour toutes les 30 secondes.</p>
              {visits.visits.length ? <ResponsiveRecords label="Dernières visites et état du mail"
                columns={['Date (Paris)','Page d’arrivée','État du mail']} mobileLabels={['Page d’arrivée','État du mail']}
                rows={(olderVisits?visits.visits:visits.visits.slice(0,6)).map(v=>({id:v.id,head:<time dateTime={v.created_at}>{visitTime(v.created_at)}</time>,values:[<span className="amb-arrival-page">{v.page}</span>,<span className="amb-mail-result">{mailStates[v.mail_state]||v.mail_state}</span>]}))}/>
                : <p>Aucune visite enregistrée pour le moment.</p>}
              {visits.visits.length>6&&<button type="button" className="amb-button amb-button-secondary" aria-expanded={olderVisits} onClick={()=>setOlderVisits(shown=>!shown)}>{olderVisits?'Replier les visites précédentes':'Voir aussi les visites précédentes'}</button>}
            </>}
          </section>
          <section className="amb-card amb-panel" aria-labelledby="amb-voyage-stats">
            <p className="amb-eyebrow">Sur le billet</p>
            <h2 id="amb-voyage-stats">Où démarre le voyage ?</h2>
            {voyageStatsError && <p role="status">{voyageStats ? 'L’actualisation est momentanément indisponible.' : 'Le compteur du billet est momentanément indisponible.'}</p>}
            {!voyageStats && !voyageStatsError && <p>Le compteur s’ouvre…</p>}
            {voyageStats && <>
              <p><strong>{COUNT.format(voyageStats.views)}</strong> {voyageStats.views === 1 ? 'vue mesurée' : 'vues mesurées'} depuis le {COUNT_DAY.format(new Date(voyageStats.since))}.</p>
              <p className="amb-muted">Seules les ouvertures et les actions faites sur le site après accord de mesure d’audience sont comptées. Ce ne sont ni des personnes uniques ni les chiffres des plateformes.</p>
              <ResponsiveRecords label="Arrivées et clics de partage par plateforme"
                columns={['Plateforme','Arrivées sur le billet','Clics de partage']} mobileLabels={['Arrivées sur le billet','Clics de partage']}
                rows={VOYAGE_SOCIAL.map(([source,label,hasShareButton])=>({id:source,head:label,values:[COUNT.format(voyageStats.sources[source].views),hasShareButton?COUNT.format(voyageStats.sources[source].shareStarts):'Pas de bouton']}))}/>
              <p><strong>{COUNT.format(voyageStats.copied)}</strong> {voyageStats.copied===1?'copie du lien':'copies du lien'}. Un clic ne confirme pas la publication d’un partage.</p>
            </>}
          </section>
        </div></>}

        {loaded && view === 'comments' && <section aria-labelledby="amb-comments-title"><div className="amb-section-intro"><p className="amb-eyebrow">Les voix en retour</p><h2 id="amb-comments-title">Ce que les lecteurs déposent.</h2><p>Les commentaires masqués restent accessibles ici. Tu peux les remettre en ligne quand tu le souhaites.</p></div><label className="amb-checkbox"><input type="checkbox" checked={showHidden} onChange={event => setShowHidden(event.target.checked)} /> Afficher aussi les commentaires masqués <span>({data.comments.filter(comment => comment.hidden).length})</span></label><div className="amb-comment-list">{comments.map(comment => <article key={comment.id} className={`amb-comment amb-card ${comment.hidden ? 'is-hidden' : ''}`}><div className="amb-comment-top"><div><strong>{comment.name}</strong><time dateTime={comment.created_at}>{formatDate(comment.created_at)}</time></div><span className={`amb-badge ${comment.hidden ? '' : 'amb-badge-published'}`}>{comment.hidden ? 'Masqué' : 'Visible'}</span></div><p className="amb-comment-post">Sur « {data.posts.find(post => post.id === comment.post_id)?.title || 'Billet non disponible'} »</p><p className="amb-comment-body">{comment.body}</p><button className="amb-button amb-button-secondary" type="button" onClick={() => void moderate(comment)} disabled={disabled}>{comment.hidden ? 'Rétablir le commentaire' : 'Masquer le commentaire'}</button></article>)}</div>{!comments.length && <div className="amb-empty"><span className="amb-empty-symbol" aria-hidden="true">“</span><h3>Le silence, pour le moment.</h3><p>{data.comments.length ? 'Aucun commentaire visible. Active le filtre pour retrouver les commentaires masqués.' : 'Les premières réactions des lecteurs apparaîtront ici.'}</p></div>}</section>}
        {preview&&<PostPreview literary={(editor.seo.slug||suggestedSlug)==='creer-son-double-numerique-ia-ecriture'} title={editor.title} content={editor.content} cover={editor.cover} post={{id:editor.id||'',published_at:selected?.published_at||null}} publishedPosts={data.posts.filter(p=>stateOf(p,clock)==='published').map(p=>({...p,content_json:{seo:p.seo}}))} onClose={()=>setPreview(false)}/>}
        <footer className="amb-footer"><span>Ahmed Marie · Le carnet de La tectonique des âmes</span><span>Les brouillons restent dans l’atelier.</span></footer>
      </div>
    </main>
  );
}
