import {pilotAction,googlePilot,configFromEnv,PilotError} from './writing-pilot.mjs';
import { createHash, randomBytes, timingSafeEqual, scryptSync } from 'node:crypto';
import { getStore } from '@netlify/blobs';

// This module is deployed as a server function, never copied into dist/.
// Documents and their catalogue live exclusively in private Netlify Blobs.
const legacyOrigin = 'https://tectonique-des-ames.netlify.app';
const canonicalOrigin = 'https://tectonique-des-ames.com';
const OWNER_EMAIL = 'meguiniahmed16@gmail.com';
const IDENTITY = legacyOrigin + '/.netlify/identity';
const COOKIE = '__Host-editor';
const ADMIN_COOKIE = '__Host-editor-admin';
const DAY = 86400000;
const SESSION_SECONDS = 4 * 60 * 60;
const PART_BYTES = 3 * 1024 * 1024;
const OWNER_UPLOAD_MAX_FILES = 7;
const OWNER_UPLOAD_MAX_BYTES = 400000000;
const HEX = /^[a-f0-9]{64}$/;
const ID = /^[a-f0-9]{32}$/;
const headers = {
  'Cache-Control': 'private, no-store, max-age=0',
  'Netlify-CDN-Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
  Vary: 'Cookie',
};
export const digest = value => createHash('sha256').update(value).digest('hex');
const matches = (value, expected) => typeof expected === 'string' && HEX.test(expected) && timingSafeEqual(Buffer.from(digest(value), 'hex'), Buffer.from(expected, 'hex'));
const json = (data, status = 200, extra = {}) => new Response(JSON.stringify(data), { status, headers: { ...headers, 'Content-Type': 'application/json; charset=utf-8', ...extra } });
const cookie = (value, age, name = COOKIE) => `${name}=${value}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${age}`;
const cookieToken = (request, name = COOKIE) => (request.headers.get('cookie') || '').split(';').map(s => s.trim()).find(s => s.startsWith(name + '='))?.slice(name.length + 1) || '';
const normalizeOwnerCode = code => typeof code === 'string' ? code.replace(/\s/g, '') : '';
function ownerCodeMatches(code, credential, fallbackHash) {
  if (!credential) return matches(normalizeOwnerCode(code), fallbackHash);
  if (!ID.test(credential.salt || '') || !HEX.test(credential.hash || '')) return false;
  return timingSafeEqual(scryptSync(normalizeOwnerCode(code), credential.salt, 32), Buffer.from(credential.hash, 'hex'));
}
async function claimAttempt(store, key, limit) {
  for (let slot = 0; slot < limit; slot++) {
    if ((await store.setJSON(key + '/' + slot, { used: true }, { onlyIfNew: true })).modified) return true;
  }
  return false;
}
async function smallJSON(request, limit = 150000) {
  if (Number(request.headers.get('content-length') || 0) > limit) throw new Error('body');
  const body = await request.text();
  if (Buffer.byteLength(body) > limit) throw new Error('body');
  return JSON.parse(body);
}
function cleanCatalog(value) {
  if (!value || !Array.isArray(value.files) || !value.files.length || value.files.length > 120) throw new Error('catalog');
  const seen = new Set();
  const files = value.files.map(f => {
    if (!ID.test(f.id) || seen.has(f.id) || !Number.isInteger(f.bytes) || f.bytes < 1 || f.bytes > 200000000 || !HEX.test(f.sha256)) throw new Error('file');
    seen.add(f.id);
    if (!Array.isArray(f.parts) || f.parts.length !== Math.ceil(f.bytes / PART_BYTES) || f.parts.some(s => !HEX.test(s))) throw new Error('parts');
    if (!['Manuscrits', 'Cartes et atlas', 'Présentation', 'Méthodes et révisions', 'Personnages et repères'].includes(f.category)) throw new Error('category');
    if (typeof f.name !== 'string' || f.name.length > 180 || /[\\/\x00-\x1f]/.test(f.name) || !/\.(pdf|docx|xlsx|txt)$/.test(f.name)) throw new Error('name');
    if (typeof f.title !== 'string' || !f.title || f.title.length > 180 || typeof f.mime !== 'string' || !/^[a-z0-9.+/-]+$/.test(f.mime)) throw new Error('title');
    return { id: f.id, name: f.name, title: f.title, mime: f.mime, category: f.category, bytes: f.bytes, parts: f.parts, sha256: f.sha256, updatedAt: String(f.updatedAt || '').slice(0, 35) };
  });
  return { updatedAt: new Date().toISOString(), files };
}

const DOC_CATEGORIES = ['Manuscrits','Cartes et atlas','Présentation','Méthodes et révisions','Personnages et repères'];
const DOC_TYPES = {
  pdf:'application/pdf',
  docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  txt:'text/plain',
};
const documentError = (msg,status=400) => json({error:msg},status);
const changedDocument = () => documentError('Le document a changé. Recharge les documents avant de réessayer.',409);
const missingDocument = () => documentError('Document introuvable.',404);
const workCatalog = snapshot => structuredClone(snapshot?.data || {files:[]});
function management(catalog) {
  return catalog.management ||= {folders:[],trash:[],entries:{}};
}
function revisionOf(snapshot) {
  return snapshot?.data?.management?.revision || snapshot?.etag || 'empty';
}
function documentEntry(state,id) {
  return state?.entries?.[id] || {folderId:null,visibility:'editor',versions:[]};
}
function publicFile(catalog,file) {
  return documentEntry(catalog.management,file.id).visibility !== 'owner';
}
function documentView(snapshot) {
  const {files=[],management:state} = snapshot?.data || {};
  const view = (file,trashedAt) => {
    const {folderId,visibility,versions} = documentEntry(state,file.id);
    return {...file,folderId,visibility,trashedAt,versions};
  };
  return {revision:revisionOf(snapshot),folders:state?.folders||[],
    documents:[...files.map(file=>view(file,null)),...(state?.trash||[]).map(({file,trashedAt})=>view(file,trashedAt))]};
}
async function setDocumentCatalog(store,snapshot,catalog,now) {
  const state=management(catalog);
  state.revision=randomBytes(16).toString('hex');
  catalog.updatedAt=new Date(now()).toISOString();
  if (catalog.files.length>120 || catalog.files.length+state.trash.length>240
      || Buffer.byteLength(JSON.stringify(catalog))>4200000) return null;
  const result=await store.setJSON('catalog-v1',catalog,snapshot?{onlyIfMatch:snapshot.etag}:{onlyIfNew:true});
  if (!result.modified) return null;
  return {data:catalog};
}
const fileSuffix = name => typeof name==='string' ? name.match(/\.([a-z0-9]+)$/i)?.[1]?.toLowerCase() : undefined;
function insertVersion(state,previous,file) {
  const existing=documentEntry(state,previous.id);
  if(existing.versions.length>=50) return false;
  state.entries[file.id]={...existing,versions:[previous,...existing.versions]};
  delete state.entries[previous.id];
  return true;
}
function validDisplay(text,limit) {
  return typeof text==='string' && text.trim().length>0 && text.trim().length<=limit && !/[\x00-\x1f\x7f]/.test(text);
}
function catalogIds(catalog) {
  const state=catalog.management;
  return new Set([...catalog.files.map(f=>f.id),...(state?.trash||[]).map(x=>x.file.id),
    ...Object.values(state?.entries||{}).flatMap(entry=>entry.versions.map(file=>file.id))]);
}
async function sendDocumentPart(store,url,file) {
  const id=url.searchParams.get('id'), partText=url.searchParams.get('part');
  if (!file || file.id!==id || !/^(0|[1-9]\d{0,2})$/.test(partText||'') || Number(partText)>=file.parts.length) return missingDocument();
  const part=Number(partText), data=await store.get(`files/${id}/${part}`,{type:'arrayBuffer'});
  if (!data) return documentError('Document indisponible.',404);
  return new Response(data,{headers:{...headers,'Content-Type':'application/octet-stream','Content-Disposition':'attachment','X-Content-SHA256':file.parts[part]}});
}

export function createHandler({ openStore, configuration, now = Date.now, identityFetch = fetch, writingBridge } = {}) {
  const pilot=writingBridge??googlePilot(configFromEnv());
  return async (request, context = {}) => {
    try {
      const url = new URL(request.url);
      if (url.origin !== canonicalOrigin && url.origin !== legacyOrigin) return json({ error: 'Accès indisponible sur cette adresse.' }, 403);
      const cfg = configuration ? configuration() : JSON.parse(process.env.EDITOR_CONFIG || '{}');
      if (!HEX.test(cfg.accessHash || '') || !HEX.test(cfg.adminHash || '')) return json({ error: 'L’espace éditeur est en cours de préparation.' }, 503);
      const action = url.searchParams.get('action') || 'list';
      const origin = request.headers.get('origin');
      if (origin && origin !== url.origin) return json({ error: 'Requête refusée.' }, 403);
      const store = openStore ? openStore() : getStore({ name: 'editorial-private-v1', consistency: 'strong' });
      const admin = matches(request.headers.get('x-editor-admin') || '', cfg.adminHash);
      const identityRequest = (path, options = {}) => identityFetch(IDENTITY + path, { ...options, redirect: 'error', signal: AbortSignal.timeout(12000) });
      const identityReady = async () => {
        try { const response = await identityRequest('/settings'); if (!response.ok) return false; const settings = await response.json(); return settings.disable_signup === true && settings.autoconfirm === false; } catch { return false; }
      };
      if (action === 'recovery-status') {
        if (request.method !== 'GET') return json({ error: 'Méthode refusée.' }, 405);
        return json({ enabled: await identityReady() });
      }
      if (action === 'request-owner-reset' || action === 'recover-owner-code') {
        if (request.method !== 'POST' || origin !== url.origin) return json({ error: 'Requête refusée.' }, 403);
        let body;
        try { body = await smallJSON(request, 4000); } catch { return json({ error: 'Demande invalide.' }, 400); }
        const window = Math.floor(now() / 900000), ip = digest(context.ip || 'unknown');
        if (!(await claimAttempt(store, `recovery-attempts/${action}/${ip}/${window}`, action === 'request-owner-reset' ? 3 : 10))) return json({ error: 'Trop de demandes. Réessaie dans quinze minutes.' }, 429);
        if (!(await identityReady())) return json({ error: 'La récupération par mail n’est pas encore disponible.' }, 503);
        if (action === 'request-owner-reset') {
          const message = { ok: true, message: 'Si cette adresse correspond à ton espace auteur, tu recevras un lien. Vérifie aussi les courriers indésirables.' };
          if (typeof body?.email !== 'string' || body.email.trim().toLowerCase() !== OWNER_EMAIL) return json(message);
          if (!(await claimAttempt(store, `recovery-mail/${cfg.adminHash}/${window}`, 5))) return json({ error: 'Un lien a déjà été demandé. Vérifie tes mails ou réessaie dans quinze minutes.' }, 429);
          const response = await identityRequest('/recover', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: OWNER_EMAIL }) });
          if (!response.ok) return json({ error: response.status === 429 ? 'Un lien vient déjà d’être envoyé. Vérifie tes mails.' : 'Le mail n’a pas pu être envoyé. Réessaie dans quelques instants.' }, response.status === 429 ? 429 : 502);
          return json(message);
        }
        if (!body || !['recovery','signup'].includes(body.type) || typeof body.token !== 'string' || !/^[A-Za-z0-9._~-]{16,2048}$/.test(body.token) || typeof body.newCode !== 'string' || !/^\d{10}$/.test(body.newCode) || body.newCode !== body.confirmCode) return json({ error: 'Saisis deux fois le même nouveau code de 10 chiffres.' }, 400);
        const key = 'owner-credential/' + cfg.adminHash, previous = await store.getWithMetadata(key, { type: 'json' });
        const invalid = () => json({ error: 'Ce lien est expiré, déjà utilisé ou invalide. Demande un nouveau lien.' }, 400);
        const usedKey = 'owner-recovery-used/' + digest(body.token);
        if (await store.get(usedKey, { type: 'json' })) return invalid();
        const verified = await identityRequest('/verify', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: body.type, token: body.token, password: randomBytes(32).toString('hex') }) });
        if (!verified.ok) return invalid();
        const session = await verified.json();
        if (typeof session.access_token !== 'string') return invalid();
        const userResponse = await identityRequest('/user', { headers: { Authorization: 'Bearer ' + session.access_token } });
        if (!userResponse.ok) return invalid();
        const user = await userResponse.json();
        if (user.email?.toLowerCase() !== OWNER_EMAIL || !user.confirmed_at) return invalid();
        if (!(await store.setJSON(usedKey, { at: now() }, { onlyIfNew: true })).modified) return invalid();
        const salt = randomBytes(16).toString('hex'), revision = randomBytes(32).toString('hex');
        const credential = { salt, hash: scryptSync(body.newCode, salt, 32).toString('hex'), revision, updatedAt: now() };
        const changed = await store.setJSON(key, credential, previous ? { onlyIfMatch: previous.etag } : { onlyIfNew: true });
        if (!changed.modified) return json({ error: 'Le code vient déjà d’être modifié. Demande un nouveau lien si nécessaire.' }, 409);
        // Email proves ownership; Identity tokens never reach the browser or logs.
        try { await identityRequest('/logout', { method: 'POST', headers: { Authorization: 'Bearer ' + session.access_token } }); } catch {}
        const token = randomBytes(32).toString('hex');
        await store.setJSON('owner-sessions/' + digest(token), { expires: now() + SESSION_SECONDS * 1000, revision });
        return json({ ok: true }, 200, { 'Set-Cookie': cookie(token, SESSION_SECONDS, ADMIN_COOKIE) });
      }


      if (action === 'upload' || action === 'publish') {
        if (!admin || request.method !== 'POST') return json({ error: 'Accès refusé.' }, 403);
        if (action === 'upload') {
          const id = url.searchParams.get('id'), part = url.searchParams.get('part');
          if (!ID.test(id || '') || !/^(0|[1-9]\d{0,2})$/.test(part || '') || Number(part) > 64) return json({ error: 'Référence invalide.' }, 400);
          if (Number(request.headers.get('content-length') || 0) > PART_BYTES) return json({ error: 'Fichier trop volumineux.' }, 413);
          const bytes = await request.arrayBuffer();
          if (!bytes.byteLength || bytes.byteLength > PART_BYTES) return json({ error: 'Taille invalide.' }, 413);
          const sha256 = digest(Buffer.from(bytes));
          if (!matches(Buffer.from(bytes), request.headers.get('x-content-sha256'))) return json({ error: 'Contrôle d’intégrité échoué.' }, 400);
          const key=`files/${id}/${part}`;
          const saved=await store.set(key,bytes,{onlyIfNew:true,metadata:{sha256,bytes:bytes.byteLength}});
          if(!saved.modified){
            const existing=await store.getMetadata(key);
            if(existing?.metadata?.sha256!==sha256||existing?.metadata?.bytes!==bytes.byteLength) return documentError('Cette partie ne peut pas être remplacée.',409);
          }
          return json({ ok: true, sha256 });
        }
        const catalog = cleanCatalog(await smallJSON(request));
        const parts = catalog.files.flatMap(f => f.parts.map((sha256, part) => ({ key: `files/${f.id}/${part}`, sha256, bytes: Math.min(PART_BYTES, f.bytes - part * PART_BYTES) })));
        for (let i = 0; i < parts.length; i += 12) {
          const checks = await Promise.all(parts.slice(i, i + 12).map(async p => {
            const meta = await store.getMetadata(p.key);
            return meta?.metadata?.sha256 === p.sha256 && meta?.metadata?.bytes === p.bytes;
          }));
          if (checks.some(x => !x)) return json({ error: 'Un document est incomplet.' }, 409);
        }
        const snapshot=await store.getWithMetadata('catalog-v1',{type:'json'});
        const current=workCatalog(snapshot),state=management(current),managedIds=catalogIds(current);
        const incoming=new Map();
        for (const file of catalog.files) {
          if (incoming.has(file.name)) return documentError('Le lot contient un nom en double.',409);
          const active=current.files.find(old=>old.id===file.id);
          const named=current.files.find(old=>old.name===file.name);
          if (
            (managedIds.has(file.id)&&!active)
            || (active&&!publicFile(current,active))
            || (named&&!publicFile(current,named))
            || (active&&named&&active.id!==named.id)
            || state.trash.some(row=>row.file.name===file.name)
          ) return documentError('Une référence correspond à un document protégé ou à la corbeille.',409);
          incoming.set(file.name,file);
        }
        const combined=[];
        for (const [index,old] of current.files.entries()) {
          if (!publicFile(current,old)) { combined.push(old);continue; }
          const next=incoming.get(old.name);
          if (!next) {
            state.trash.unshift({file:old,index,trashedAt:new Date(now()).toISOString()});
            continue;
          }
          if (next.id!==old.id&&!insertVersion(state,old,next)) return documentError('Limite de versions atteinte ; aucune modification effectuée.',409);
          combined.push(next);incoming.delete(old.name);
        }
        if ([...incoming.values()].some(file=>combined.some(old=>old.id===file.id)||state.trash.some(row=>row.file.id===file.id))) return documentError('Une référence de document est déjà utilisée.',409);
        const saved=await setDocumentCatalog(store,snapshot,{...current,files:[...combined,...incoming.values()]},now);
        if (!saved) return changedDocument();
        return json({ ok: true, count: catalog.files.length });
      }

      // The owner gets a separate server-side session. An editor code can never
      // create codes, revoke access, upload documents or become an administrator.
      const ownerToken = cookieToken(request, ADMIN_COOKIE);
      const credentialKey = 'owner-credential/' + cfg.adminHash;
      const credentialSnapshot = (HEX.test(ownerToken) || action === 'admin-login' || action === 'unified-login') ? await store.getWithMetadata(credentialKey, { type: 'json' }) : null;
      const credential = credentialSnapshot?.data || null;
      const ownerRevision = credential?.revision || cfg.adminHash;
      const ownerSession = HEX.test(ownerToken) ? await store.get('owner-sessions/' + digest(ownerToken), { type: 'json' }) : null;
      const owner = !!ownerSession && ownerSession.expires > now() && ownerSession.revision === ownerRevision;
      // A valid primary author login opens the document vault without a second password.
      // This creates the same short-lived private session used by the original editor.
      if (action === 'unified-login') {
        if (request.method !== 'POST' || origin !== url.origin) return json({ error: 'Requête refusée.' }, 403);
        const mainCookie = cookieToken(request, '__Host-am_site_admin');
        if (!/^[A-Za-z0-9.-]{1,200}$/.test(mainCookie)) return json({ error: 'Connecte-toi à ton administration principale.' }, 401);
        const verify = await fetch(canonicalOrigin + '/api/atelier/auth/session', {
          method: 'GET', headers: { cookie: '__Host-am_site_admin=' + mainCookie },
          cache: 'no-store', signal: AbortSignal.timeout(12000)
        });
        if (!verify.ok || (await verify.json().catch(() => ({}))).ok !== true)
          return json({ error: 'Session auteur non confirmée.' }, 401);
        const token = randomBytes(32).toString('hex');
        await store.setJSON('owner-sessions/' + digest(token), {
          expires: now() + SESSION_SECONDS * 1000, revision: ownerRevision
        });
        return json({ ok: true }, 200, { 'Set-Cookie': cookie(token, SESSION_SECONDS, ADMIN_COOKIE) });
      }
      if (action === 'owner-session') {
        if (request.method !== 'GET') return json({ error: 'Méthode refusée.' }, 405);
        return json({ ok: owner }, owner ? 200 : 401);
      }
      if (['owner-writing-load','owner-writing-local','owner-writing-drive','owner-writing-retry','owner-writing-copy'].includes(action)) {
        if (!owner) return documentError('Connecte-toi à l’espace administrateur.',401);
        const write=!['owner-writing-load','owner-writing-copy'].includes(action);
        if (request.method!==(write?'POST':'GET')) return documentError('Méthode refusée.',405);
        if (write && origin!==url.origin) return documentError('Requête refusée.',403);
        let body;
        if(write)try {body=await smallJSON(request, 280000);} catch {return documentError('Le texte est trop volumineux ou illisible.',400);}
        try {
          const outcome=await pilotAction({action,store,body,bridge:pilot,now});
          if(outcome.file) return new Response(outcome.file,{headers:{...headers,'Content-Type':outcome.mime,'Content-Disposition':'attachment; filename="Methode-editoriale-essai.docx"'}});
          return json(outcome.payload,outcome.status);
        } catch(e) {
          if(e instanceof PilotError)return documentError(e.message,e.status);
          return documentError('L’opération n’a pas été confirmée. Recharge le brouillon avant de réessayer.',503);
        }
      }
      if (['owner-documents','owner-document-change','owner-document-part'].includes(action)) {
        if (!owner) return documentError('Connecte-toi à l’espace administrateur.',401);
        const mutation = action==='owner-document-change';
        if (request.method!==(mutation?'POST':'GET')) return documentError('Méthode refusée.',405);
        if (mutation && origin!==url.origin) return documentError('Requête refusée.',403);
        const snapshot=await store.getWithMetadata('catalog-v1',{type:'json'});
        if (action==='owner-documents') return json(documentView(snapshot));
        const catalog=workCatalog(snapshot), state=management(catalog);
        if (action==='owner-document-part') {
          const id=url.searchParams.get('id');
          if (!ID.test(id||'')) return missingDocument();
          const files=[...catalog.files,...state.trash.map(row=>row.file),...Object.values(state.entries).flatMap(row=>row.versions)];
          return sendDocumentPart(store,url,files.find(file=>file.id===id));
        }
        let body;
        try { body=await smallJSON(request,25000); } catch { return documentError('Demande invalide.'); }
        if (!body||typeof body.operation!=='string') return documentError('Demande invalide.');
        if (body.revision!==revisionOf(snapshot)) return changedDocument();
        const {id,operation}=body;
        if (['create-folder','rename-folder'].includes(operation)) {
          if (!validDisplay(body.name,80)||/[\\/]/.test(body.name)) return documentError('Indique un nom de dossier valide.');
          const name=body.name.trim();
          if (state.folders.some(folder=>(operation!=='rename-folder'||folder.id!==id) && folder.name.toLocaleLowerCase('fr')===name.toLocaleLowerCase('fr'))) return documentError('Ce dossier existe déjà.',409);
          if (operation==='create-folder') {
            if (state.folders.length>=80) return documentError('Limite de dossiers atteinte.',409);
            state.folders.push({id:randomBytes(16).toString('hex'),name});
          } else {
            const folder=state.folders.find(row=>row.id===id);
            if (!folder) return documentError('Dossier introuvable.',404);
            folder.name=name;
          }
        } else if (operation==='reorder') {
          if (!Array.isArray(body.ids)||body.ids.length!==catalog.files.length||new Set(body.ids).size!==body.ids.length) return documentError('Ordre invalide.');
          const byId=new Map(catalog.files.map(file=>[file.id,file]));
          if (!body.ids.every(id=>byId.has(id))) return documentError('Ordre invalide.');
          catalog.files=body.ids.map(id=>byId.get(id));
        } else {
          if (!ID.test(id||'')) return missingDocument();
          const index=catalog.files.findIndex(file=>file.id===id);
          const trashIndex=state.trash.findIndex(row=>row.file.id===id);
          const entry=documentEntry(state,id);
          if (operation==='restore') {
            if (trashIndex<0) return missingDocument();
            if (catalog.files.length>=120) return documentError('La liste des documents est pleine.',409);
            const {file,index:originalIndex}=state.trash[trashIndex];
            if (catalog.files.some(current=>current.name===file.name)) return documentError('Un document porte déjà ce nom.',409);
            catalog.files.splice(Math.max(0,Math.min(originalIndex,catalog.files.length)),0,file);
            state.trash.splice(trashIndex,1);
          } else {
            if (index<0) return missingDocument();
            const file=catalog.files[index];
            if (operation==='edit') {
              if (!validDisplay(body.title,180)||!DOC_CATEGORIES.includes(body.category??file.category)) return documentError('Indique un titre et une catégorie valides.');
              catalog.files[index]={...file,title:body.title.trim(),category:body.category??file.category,updatedAt:new Date(now()).toISOString()};
            } else if (operation==='move') {
              if (body.folderId!==null&&!state.folders.some(folder=>folder.id===body.folderId)) return documentError('Dossier introuvable.',404);
              state.entries[id]={...entry,folderId:body.folderId};
            } else if (operation==='trash') {
              state.trash.unshift({file,index,trashedAt:new Date(now()).toISOString()});
              catalog.files.splice(index,1);
            } else if (operation==='restore-version') {
              const selected=entry.versions.find(version=>version.id===body.versionId);
              if (!selected) return missingDocument();
              if ([...catalog.files,...state.trash.map(row=>row.file)].some(other=>other.id!==id&&other.name===selected.name)) return documentError('Un document porte déjà ce nom.',409);
              const restored={...selected,category:file.category,updatedAt:new Date(now()).toISOString()};
              state.entries[restored.id]={...entry,versions:[file,...entry.versions.filter(version=>version.id!==restored.id)]};
              delete state.entries[id];
              catalog.files[index]=restored;
            } else return documentError('Action inconnue.');
          }
        }
        const saved=await setDocumentCatalog(store,snapshot,catalog,now);
        return saved ? json(documentView(saved)) : changedDocument();
      }

      // The owner's existing private-document permission also supports large
      // replacements. Immutable new parts remain invisible until one catalogue CAS.
      if (['owner-begin-upload', 'owner-upload-part', 'owner-publish-upload'].includes(action)) {
        if (!owner) return json({ error: 'Connecte-toi à l’espace administrateur.' }, 401);
        if (request.method !== 'POST' || origin !== url.origin) return json({ error: 'Requête refusée.' }, 403);
        const sessionHash = digest(ownerToken);
        if (action === 'owner-begin-upload') {
          let body;
          try { body = await smallJSON(request); } catch { return json({ error: 'Lot invalide.' }, 400); }
          if (!Array.isArray(body?.files) || !body.files.length || body.files.length > OWNER_UPLOAD_MAX_FILES) return json({ error: 'Lot invalide.' }, 400);
          const snapshot=await store.getWithMetadata('catalog-v1',{type:'json'});
          const catalog=workCatalog(snapshot), state=management(catalog);
          if (body.revision!==undefined&&body.revision!==revisionOf(snapshot)) return changedDocument();
          const names=new Set(),ids=catalogIds(catalog),files=[];
          let total=0;
          for (const item of body.files) {
            if (!item || typeof item.name !== 'string' || names.has(item.name)) return documentError('Référence du document invalide.');
            names.add(item.name);
            const hasPrevious=item.id!==undefined||item.expectedSha256!==undefined;
            let previous=null;
            if (hasPrevious) {
              if ((item.id!==undefined&&!ID.test(item.id))||!HEX.test(item.expectedSha256||'')) return documentError('Référence du document invalide.');
              const matches=catalog.files.filter(file=>item.id ? file.id===item.id : file.name===item.name);
              if (matches.length!==1||matches[0].sha256!==item.expectedSha256 || (item.id && fileSuffix(item.name)!==fileSuffix(matches[0].name))) return changedDocument();
              previous=matches[0];
            }
            const folderId=item.folderId??null;
            if (!previous && folderId!==null&&!state.folders.some(folder=>folder.id===folderId)) return documentError('Dossier introuvable.',404);
            if ([...catalog.files,...state.trash.map(row=>row.file)].some(file=>file.id!==previous?.id&&file.name===item.name)) return documentError('Un document porte déjà ce nom.',409);
            const mime=Object.hasOwn(DOC_TYPES,fileSuffix(item.name))?DOC_TYPES[fileSuffix(item.name)]:null;
            if (!previous && (!mime||(item.mime&&item.mime!==mime))) return documentError('Type de fichier non pris en charge.');
            let id;
            do { id = randomBytes(16).toString('hex'); } while (ids.has(id));
            ids.add(id);
            let file;
            try {
              const details=previous?{...previous,name:item.name}:{name:item.name,title:item.title,category:item.category,mime};
              file=cleanCatalog({files:[{...details,id,bytes:item.bytes,parts:item.parts,sha256:item.sha256}]}).files[0];
            } catch { return documentError('Document invalide.'); }
            total += file.bytes;
            if (total > OWNER_UPLOAD_MAX_BYTES) return documentError('Lot trop volumineux.',413);
            files.push({file,previousId:previous?.id??null,previousEntryHash:previous?digest(JSON.stringify(previous)):null,folderId});
          }
          const uploadId = randomBytes(16).toString('hex');
          const draft = { sessionHash, revision: ownerRevision, expires: Math.min(ownerSession.expires, now() + 2 * 60 * 60 * 1000), files };
          const saved = await store.setJSON('owner-uploads/' + uploadId, draft, { onlyIfNew: true });
          if (!saved.modified) return json({ error: 'Réessaie de préparer le lot.' }, 409);
          return json({ ok: true, uploadId, files: files.map(({ file }) => ({ id: file.id, name: file.name, bytes: file.bytes, parts: file.parts.length })) }, 201);
        }
        let uploadId;
        if (action === 'owner-upload-part') uploadId = url.searchParams.get('upload');
        else {
          let body;
          try { body = await smallJSON(request, 1000); } catch { return json({ error: 'Lot invalide.' }, 400); }
          uploadId = body?.uploadId;
        }
        if (!ID.test(uploadId || '')) return json({ error: 'Lot invalide.' }, 400);
        const draft = await store.get('owner-uploads/' + uploadId, { type: 'json' });
        if (!draft || draft.sessionHash !== sessionHash || draft.revision !== ownerRevision || draft.expires <= now()) return json({ error: 'Ce lot a expiré. Prépare-le à nouveau.' }, 409);
        if (action === 'owner-upload-part') {
          const file = draft.files.find(({ file }) => file.id === url.searchParams.get('id'))?.file;
          const partText = url.searchParams.get('part');
          if (!file || !/^(0|[1-9]\d{0,2})$/.test(partText || '') || Number(partText) >= file.parts.length) return json({ error: 'Référence invalide.' }, 400);
          const part = Number(partText), expectedBytes = Math.min(PART_BYTES, file.bytes - part * PART_BYTES);
          if (Number(request.headers.get('content-length') || 0) > PART_BYTES) return json({ error: 'Fichier trop volumineux.' }, 413);
          const bytes = Buffer.from(await request.arrayBuffer()), sha256 = digest(bytes);
          if (bytes.length !== expectedBytes || sha256 !== file.parts[part] || request.headers.get('x-content-sha256') !== sha256) return json({ error: 'Contrôle d’intégrité échoué.' }, 400);
          const key = `files/${file.id}/${part}`;
          const saved = await store.set(key, bytes, { onlyIfNew: true, metadata: { sha256, bytes: bytes.length } });
          if (!saved.modified) {
            const existing = await store.getMetadata(key);
            if (existing?.metadata?.sha256 !== sha256 || existing?.metadata?.bytes !== bytes.length) return json({ error: 'Cette partie ne peut pas être remplacée.' }, 409);
          }
          return json({ ok: true, sha256 });
        }
        // Recompute the complete digests in order using bounded groups of parts.
        // This also detects a wrong whole-file digest despite valid part hashes.
        for (const { file } of draft.files) {
          const hash = createHash('sha256');
          for (let first = 0; first < file.parts.length; first += 4) {
            const chunks = await Promise.all(file.parts.slice(first, first + 4).map((_, i) => store.get(`files/${file.id}/${first + i}`, { type: 'arrayBuffer' })));
            for (let i = 0; i < chunks.length; i++) {
              if (!chunks[i]) return json({ error: 'Un document est incomplet.' }, 409);
              const bytes = Buffer.from(chunks[i]), part = first + i;
              if (bytes.length !== Math.min(PART_BYTES, file.bytes - part * PART_BYTES) || digest(bytes) !== file.parts[part]) return json({ error: 'Contrôle d’intégrité échoué.' }, 409);
              hash.update(bytes);
            }
          }
          if (hash.digest('hex') !== file.sha256) return json({ error: 'Contrôle du document échoué.' }, 409);
        }
        const snapshot=await store.getWithMetadata('catalog-v1',{type:'json'});
        const catalog=workCatalog(snapshot), state=management(catalog), replacements=[];
        for (const row of draft.files) {
          const {file,previousEntryHash,folderId=null}=row;
          // Old upload sessions prepared just before deployment remain usable.
          const index=previousEntryHash?catalog.files.findIndex(old=>row.previousId?old.id===row.previousId:old.name===file.name):-1;
          const previous=catalog.files[index];
          const next={...file,updatedAt:new Date(now()).toISOString()};
          if (previousEntryHash) {
            if (!previous || digest(JSON.stringify(previous))!==previousEntryHash) return changedDocument();
            if (!insertVersion(state,previous,next)) return documentError('Limite de versions atteinte ; aucune modification effectuée.',409);
            catalog.files[index]=next;
          } else {
            if (folderId!==null&&!state.folders.some(folder=>folder.id===folderId)) return documentError('Dossier introuvable.',404);
            if ([...catalog.files,...state.trash.map(row=>row.file)].some(old=>old.name===file.name)) return changedDocument();
            catalog.files.push(next);
            state.entries[next.id]={folderId,visibility:'owner',versions:[]};
          }
          replacements.push(next);
        }
        const saved=await setDocumentCatalog(store,snapshot,catalog,now);
        if (!saved) return documentError('Le catalogue a changé ou atteint sa taille limite. Recharge la page.',409);
        // Do not delete file parts on a failed or concurrent publication.
        // They may already belong to the active catalogue.
        try { await store.delete('owner-uploads/' + uploadId); } catch {}
        return json({ ok: true, count: catalog.files.length, updated: replacements.map(({ id, name, sha256 }) => ({ id, name, sha256 })) });
      }
      // Owner-authenticated updates append or replace one small private document.
      // The catalogue is updated atomically; unrelated documents are preserved.
      if (action === 'owner-save-document') {
        if (!owner) return json({ error: 'Connecte-toi à l’espace administrateur.' }, 401);
        if (request.method !== 'POST' || origin !== url.origin) return json({ error: 'Requête refusée.' }, 403);
        let body;
        try { body = await smallJSON(request, 1500000); } catch { return json({ error: 'Document invalide.' }, 400); }
        if (!body || typeof body.base64 !== 'string' || !/^[A-Za-z0-9+/]+={0,2}$/.test(body.base64)) return json({ error: 'Document invalide.' }, 400);
        const bytes = Buffer.from(body.base64, 'base64');
        if (!bytes.length || bytes.length > 1048576 || bytes.toString('base64') !== body.base64) return json({ error: 'Document trop volumineux ou invalide.' }, 400);
        const snapshot = await store.getWithMetadata('catalog-v1', { type: 'json' });
        if (!snapshot?.data?.files) return json({ error: 'Catalogue indisponible.' }, 409);
        const previous = snapshot.data.files.find(f => f.name === body.name);
        if (previous && body.expectedSha256 !== previous.sha256 || !previous && body.expectedSha256) return json({ error: 'Le document a changé. Recharge sa version actuelle.' }, 409);
        const sha256 = digest(bytes), id = randomBytes(16).toString('hex');
        const catalog=workCatalog(snapshot),state=management(catalog);
        let file;
        try {
          file=cleanCatalog({files:[{id,name:body.name,title:body.title,category:body.category,mime:body.mime,bytes:bytes.length,parts:[sha256],sha256,updatedAt:new Date(now()).toISOString()}]}).files[0];
        } catch { return documentError('Référence du document invalide.'); }
        if (previous) {
          if (!insertVersion(state,previous,file)) return documentError('Limite de versions atteinte ; aucune modification effectuée.',409);
          catalog.files=catalog.files.map(entry=>entry.id===previous.id?file:entry);
        } else {
          if (state.trash.some(row=>row.file.name===file.name)) return documentError('Un document porte déjà ce nom dans la corbeille.',409);
          catalog.files.push(file);
          // Keep the pre-existing separate writer contract; the new manager uses the private multipart route.
          state.entries[id]={folderId:null,visibility:body.ownerOnly===true?'owner':'editor',versions:[]};
        }
        const part=await store.set(`files/${id}/0`,bytes,{onlyIfNew:true,metadata:{sha256,bytes:bytes.length}});
        if (!part.modified) return changedDocument();
        const saved=await setDocumentCatalog(store,snapshot,catalog,now);
        if (!saved) return changedDocument();
        return json({ ok: true, id, sha256, count: catalog.files.length });
      }
      const grantActive = async id => {
        if (!HEX.test(id || '')) return null;
        const [grant, revoked] = await Promise.all([store.get('grants/' + id, { type: 'json' }), store.get('revocations/' + id, { type: 'json' })]);
        return grant && grant.issuedBy === cfg.adminHash && grant.expiresAt > now() && !revoked ? grant : null;
      };
      const legacyDisabled = () => store.get('legacy-disabled/' + cfg.accessHash, { type: 'json' });

      if (action === 'login' || action === 'admin-login') {
        if (request.method !== 'POST' || origin !== url.origin) return json({ error: 'Requête refusée.' }, 403);
        // Claim twelve independent slots instead of updating a shared counter.
        // Both logins share the limit, across instances and simultaneous requests.
        const key = `attempt-slots/${digest(cfg.adminHash + (context.ip || 'unknown'))}/${Math.floor(now() / 900000)}`;
        let allowed = false;
        for (let slot = 0; slot < 12; slot++) {
          const result = await store.setJSON(key + '/' + slot, { at: now() }, { onlyIfNew: true });
          if (result.modified) { allowed = true; break; }
        }
        if (!allowed) return json({ error: 'Trop de tentatives. Réessaie dans quinze minutes.' }, 429, { 'Retry-After': '900' });
        let payload;
        try { payload = await smallJSON(request, 1000); } catch { return json({ error: 'Code incorrect.' }, 400); }
        const code = payload?.code;
        if (typeof code !== 'string' || code.length > 100) return json({ error: 'Code incorrect.' }, 401);
        const isOwner = action === 'admin-login';
        let grant = null, legacy = false;
        if (isOwner) {
          if (!(await claimAttempt(store, `owner-attempts/${cfg.adminHash}/${Math.floor(now() / 900000)}`, 30))) return json({ error: 'Trop de tentatives. Réessaie dans quinze minutes.' }, 429);
          if (!ownerCodeMatches(code, credential, cfg.adminHash)) return json({ error: 'Code administrateur incorrect.' }, 401);
        } else {
          const normalized = code.replace(/[\s-]/g, '').toUpperCase();
          legacy = matches(normalized, cfg.accessHash) && !(await legacyDisabled());
          if (!legacy) grant = await grantActive(digest(normalized));
          if (!legacy && !grant) return json({ error: 'Code incorrect, expiré ou révoqué.' }, 401);
        }
        const token = randomBytes(32).toString('hex');
        const expires = Math.min(now() + SESSION_SECONDS * 1000, grant?.expiresAt ?? Infinity);
        const session = isOwner ? { expires, revision: ownerRevision } : grant ? { expires, grantId: grant.id, revision: cfg.adminHash } : { expires, revision: cfg.accessHash };
        await store.setJSON((isOwner ? 'owner-sessions/' : 'sessions/') + digest(token), session);
        return json({ ok: true }, 200, { 'Set-Cookie': cookie(token, Math.floor((expires - now()) / 1000), isOwner ? ADMIN_COOKIE : COOKIE) });
      }

      if (['admin-state', 'create-code', 'revoke-code', 'disable-legacy', 'change-owner-code'].includes(action)) {
        if (!owner) return json({ error: 'Connecte-toi à l’espace administrateur.' }, 401);
        if (action === 'admin-state') {
          if (request.method !== 'GET') return json({ error: 'Méthode refusée.' }, 405);
          const [{ blobs }, catalog, disabled] = await Promise.all([store.list({ prefix: 'grants/' }), store.get('catalog-v1', { type: 'json' }), legacyDisabled()]);
          const codes = [];
          for (let i = 0; i < blobs.length; i += 12) {
            const batch = await Promise.all(blobs.slice(i, i + 12).map(async b => {
              const g = await store.get(b.key, { type: 'json' });
              if (!g || g.issuedBy !== cfg.adminHash) return null;
              const revoked = await store.get('revocations/' + g.id, { type: 'json' });
              return { id: g.id, label: g.label, createdAt: g.createdAt, expiresAt: g.expiresAt, status: revoked ? 'revoked' : g.expiresAt <= now() ? 'expired' : 'active' };
            }));
            codes.push(...batch.filter(Boolean));
          }
          codes.sort((a,b) => b.createdAt - a.createdAt);
          return json({ codes, legacyEnabled: !disabled, documents: catalog?.files?.length || 0, updatedAt: catalog?.updatedAt || null });
        }
        if (request.method !== 'POST' || origin !== url.origin) return json({ error: 'Requête refusée.' }, 403);
        if (action === 'disable-legacy') {
          await store.setJSON('legacy-disabled/' + cfg.accessHash, { at: now() });
          return json({ ok: true });
        }
        let body;
        try { body = await smallJSON(request, 1000); } catch { return json({ error: 'Demande invalide.' }, 400); }
        if (action === 'change-owner-code') {
          if (typeof body?.currentCode !== 'string' || body.currentCode.length > 100 || typeof body.newCode !== 'string' || !/^\d{10}$/.test(normalizeOwnerCode(body.newCode)) || body.newCode !== body.confirmCode) return json({ error: 'Choisis un code de 10 chiffres et saisis-le deux fois à l’identique.' }, 400);
          if (!(await claimAttempt(store, `owner-attempts/${cfg.adminHash}/${Math.floor(now() / 900000)}`, 30))) return json({ error: 'Trop de tentatives. Réessaie dans quinze minutes.' }, 429);
          if (!ownerCodeMatches(body.currentCode, credential, cfg.adminHash)) return json({ error: 'Le code actuel est incorrect.' }, 400);
          if (normalizeOwnerCode(body.currentCode) === normalizeOwnerCode(body.newCode)) return json({ error: 'Choisis un code différent du code actuel.' }, 400);
          const salt = randomBytes(16).toString('hex'), revision = randomBytes(32).toString('hex');
          const next = { salt, hash: scryptSync(normalizeOwnerCode(body.newCode), salt, 32).toString('hex'), revision, updatedAt: now() };
          const changed = await store.setJSON(credentialKey, next, credentialSnapshot ? { onlyIfMatch: credentialSnapshot.etag } : { onlyIfNew: true });
          if (!changed.modified) return json({ error: 'Ton code vient déjà d’être modifié. Reconnecte-toi avec le nouveau code.' }, 409);
          // Rotating the owner's login never changes the separately issued editor grants.
          const token = randomBytes(32).toString('hex');
          await store.setJSON('owner-sessions/' + digest(token), { expires: now() + SESSION_SECONDS * 1000, revision });
          await store.delete('owner-sessions/' + digest(ownerToken));
          return json({ ok: true }, 200, { 'Set-Cookie': cookie(token, SESSION_SECONDS, ADMIN_COOKIE) });
        }
        if (action === 'create-code') {
          if (typeof body?.label !== 'string' || !body.label.trim() || body.label.trim().length > 80 || /[\x00-\x1f]/.test(body.label) || ![7,30,90,180].includes(body.days)) return json({ error: 'Indique un destinataire et une durée proposée.' }, 400);
          const raw = randomBytes(16).toString('hex').toUpperCase(), id = digest(raw);
          const grant = { id, label: body.label.trim(), createdAt: now(), expiresAt: now() + body.days * DAY, issuedBy: cfg.adminHash };
          const result = await store.setJSON('grants/' + id, grant, { onlyIfNew: true });
          if (!result.modified) return json({ error: 'Réessaie de générer le code.' }, 409);
          // No plaintext code is stored. Independent grant and revocation records
          // prevent concurrent issuance/revocation from resurrecting an old code.
          return json({ id, code: raw.match(/.{1,4}/g).join('-'), label: grant.label, expiresAt: grant.expiresAt }, 201);
        }
        if (!HEX.test(body?.id || '') || !(await store.get('grants/' + body.id, { type: 'json' }))) return json({ error: 'Code introuvable.' }, 404);
        await store.setJSON('revocations/' + body.id, { at: now() });
        return json({ ok: true });
      }

      const token = cookieToken(request);
      const session = HEX.test(token) ? await store.get('sessions/' + digest(token), { type: 'json' }) : null;
      let authenticated = owner;
      if (!authenticated && session?.expires > now()) {
        authenticated = session.grantId ? session.revision === cfg.adminHash && !!(await grantActive(session.grantId)) : session.revision === cfg.accessHash && !(await legacyDisabled());
      }
      if (action === 'logout') {
        if (request.method !== 'POST' || origin !== url.origin) return json({ error: 'Requête refusée.' }, 403);
        if (HEX.test(token)) await store.delete('sessions/' + digest(token));
        if (HEX.test(ownerToken)) await store.delete('owner-sessions/' + digest(ownerToken));
        const response = json({ ok: true }, 200, { 'Set-Cookie': cookie('', 0) });
        response.headers.append('Set-Cookie', cookie('', 0, ADMIN_COOKIE));
        return response;
      }
      if (!authenticated) return json({ error: 'Connecte-toi avec le code transmis par l’auteur.' }, 401);
      if (request.method !== 'GET') return json({ error: 'Méthode refusée.' }, 405);
      const catalog = await store.get('catalog-v1', { type: 'json' });
      if (!catalog) return json({ error: 'Les documents sont en cours de préparation.' }, 503);
      const files=owner?catalog.files:catalog.files.filter(file=>publicFile(catalog,file));
      if (action === 'list') return json({updatedAt:catalog.updatedAt||null,files});
      if (action === 'part') return sendDocumentPart(store,url,files.find(file=>file.id===url.searchParams.get('id')));
      return json({ error: 'Page introuvable.' }, 404);
    } catch (error) {
      // Never log request bodies, codes, tokens, document content or provider URLs.
      console.error('Editor request failed', error?.name || 'Error');
      return json({ error: 'Impossible de terminer la demande. Réessaie dans quelques instants.' }, 500);
    }
  };
}
export default createHandler();
