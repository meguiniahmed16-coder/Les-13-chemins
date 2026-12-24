import {firstGiftId,displayGift} from './lib/don.mjs';
import {origin,page,seed,legacyId,legacyLink,legacyStripe,uuid,normalize,project,fail} from './model.mjs';
import {termsVersion} from './conditions.mjs';
import {receiveWithdrawal} from './retractation.mjs';
import {offersForCountry} from './livraison.mjs';
import {getKey,saveKey,stripe,verifiedEvent} from './stripe.mjs';
import {bundleDiscount,pouchId,jewelry,freeFrance} from './lib/vente-associee.mjs';
import {readImage} from '../double-backend/media.js';
const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
const now=()=>Math.floor(Date.now()/1000);
// A duo has one order and one payment. The snapshot claims its second item in the same INSERT.
const pouchPiece="json_extract(snapshot,'$.pouch.id')";
const pouchVariant="json_extract(snapshot,'$.pouch.variantId')";
const stockRows=`SELECT piece,variant,status FROM bois_orders UNION ALL SELECT ${pouchPiece} AS piece,${pouchVariant} AS variant,status FROM bois_orders WHERE ${pouchPiece} IS NOT NULL`;
const countsSQL=`SELECT piece,variant,SUM(status='paid') paid,SUM(status IN ('creating','open','waiting')) held FROM (${stockRows}) GROUP BY piece,variant`;
const availableSQL=`(SELECT COUNT(*) FROM bois_orders WHERE status IN ('creating','open','waiting','paid') AND ((piece=? AND variant=?) OR (${pouchPiece}=? AND ${pouchVariant}=?)))<?`;
const query=(env,sql,...args)=>env.DB.prepare(sql).bind(...args);
const change=(rs)=>rs.meta.changes>0;
async function jsonBody(req,max=55000){
 const reader=req.body?.getReader();if(!reader)fail(400,'Formulaire vide.');let size=0;const chunks=[];
 for(;;){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>max){await reader.cancel();fail(413,'Données trop volumineuses.');}chunks.push(value);}
 const bytes=new Uint8Array(size);let pos=0;for(const chunk of chunks){bytes.set(chunk,pos);pos+=chunk.length;}
 try{return JSON.parse(new TextDecoder().decode(bytes));}catch{fail(400,'Formulaire invalide.');}
}
async function authenticate(req,env){
 const cookie=req.headers.get('cookie')?.match(/(?:^|;\s*)(__Host-am_site_admin=[^;]+)/)?.[1];if(!cookie)fail(401,'Connecte-toi à ton espace auteur.');
 const r=await env.AUTH.fetch('https://ahmed-marie-double.meguiniahmed16.workers.dev/web-admin/auth/session',{headers:{cookie,origin},redirect:'manual'});
 if(!r.ok)fail(r.status===401?401:503,r.status===401?'Reconnecte-toi à ton espace auteur.':'Connexion temporairement indisponible.');
}
async function catalog(env,admin){
 const [rows,counts]=await env.DB.batch([env.DB.prepare('SELECT * FROM bois_pieces '+(admin?'':"WHERE state='published'")+' ORDER BY updated DESC,id'),env.DB.prepare(countsSQL)]);
 const result={bundleDiscount,pieces:rows.results.map(row=>{const p=project(row,counts.results,admin);return admin?p:displayGift(p);})};
 if(admin){result.connected=Boolean(await getKey(env));result.orders=(await env.DB.prepare("SELECT id,piece,snapshot,created,buyer,shipped FROM bois_orders WHERE status='paid' ORDER BY created DESC LIMIT 150").all()).results.map(o=>({...o,snapshot:JSON.parse(o.snapshot),buyer:JSON.parse(o.buyer||'{}')}));}
 return result;
}
async function save(env,input){
 if(!['draft','published','archived'].includes(input.state))fail(400,'État inconnu.');
 if(!(uuid.test(input.id)||input.id===legacyId)||!Number.isInteger(input.revision))fail(400,'Fiche inconnue.');
 const prev=await query(env,'SELECT * FROM bois_pieces WHERE id=?',input.id).first();
 if((prev?.revision||0)!==input.revision)fail(409,'Cette fiche a changé. Recharge la liste avant de la modifier.');
 const p=normalize(input,input.state);const old=prev&&JSON.parse(prev.data);
 if(old?.legacy){
   const commercial=v=>JSON.stringify([v.price,v.variants.map(x=>[x.id,x.label]),v.zones.filter(z=>!z.world)]);
   if(commercial(p)!==commercial(seed))fail(400,'Les conditions de cette vente existante sont gérées dans Stripe.');
   p.legacy=true;
 }else if(input.state==='published'&&!(await getKey(env)))fail(409,'Enregistre le brouillon puis relie Stripe pour publier.');
 const counts=(await query(env,countsSQL.replace('GROUP BY','WHERE piece=? GROUP BY'),input.id).all()).results;
 for(const c of counts){const v=p.variants.find(x=>x.id===c.variant);if(c.held&&(!v||v.stock<c.held))fail(409,'Une commande réserve cette taille. Conserve son stock jusqu’à la fin du paiement.');}
 if(p.legacy){p.variants[0].stock=1;}else for(const v of p.variants){v.stock+=counts.find(x=>x.variant===v.id)?.paid||0;}
 for(const img of p.photos.filter(x=>x.src.startsWith('/media/'))){
  if(!await query(env,'SELECT 1 FROM blog_media WHERE id=?',img.src.slice(7)).first())fail(400,'Une photo est introuvable.');
 }
 const sql=prev?'UPDATE bois_pieces SET revision=revision+1,state=?,data=?,updated=? WHERE id=? AND revision=?':'INSERT OR IGNORE INTO bois_pieces(state,data,updated,id,revision) VALUES(?,?,?,?,1)';
 const args=[input.state,JSON.stringify(p),now(),input.id];if(prev)args.push(input.revision);
 if(!change(await query(env,sql,...args).run()))fail(409,'La fiche a changé. Recharge-la.');
 return reply({id:input.id,revision:input.revision+1});
}
function sessionParams(order){
 const s=JSON.parse(order.snapshot),prefix='line_items[0]';
 const fields={mode:'payment',integration_identifier:'odeur_du_bois_jxomwqer',locale:'fr',success_url:page+'?commande=retour',cancel_url:page+'?piece='+order.piece,expires_at:String(order.created+3600),'metadata[bois_order]':order.id,
 [prefix+'[quantity]']:'1',[prefix+'[price_data][currency]']:'eur',[prefix+'[price_data][unit_amount]']:String(s.price),[prefix+'[price_data][product_data][name]']:s.title+' · '+s.variant};
 if(s.checkoutMode){
  fields.cancel_url=page+'#annuler='+order.id+'&piece='+order.piece;
  fields.success_url=page+'?commande=retour#commande='+order.id+'&piece='+order.piece;
  if(s.checkoutMode==='express'){
   fields['allowed_payment_method_types[0]']='card';
   fields['wallet_options[link][display]']='never';
  }
 }
 if(s.termsVersion)fields['metadata[conditions_vente]']=s.termsVersion;
 if(s.photo)fields[prefix+'[price_data][product_data][images][0]']=s.photo;
 if(s.pouch){
  const suffix='line_items[1]';
  fields[prefix+'[price_data][unit_amount]']=String(s.price-s.pouch.price);
  fields[prefix+'[price_data][product_data][name]']=s.jewelTitle+' · '+s.variant;
  fields[suffix+'[quantity]']='1';fields[suffix+'[price_data][currency]']='eur';
  fields[suffix+'[price_data][unit_amount]']=String(s.pouch.price);
  fields[suffix+'[price_data][product_data][name]']=s.pouch.title+' (remise duo incluse)';
  if(s.pouch.photo)fields[suffix+'[price_data][product_data][images][0]']=s.pouch.photo;
 }
 if(!s.pickup){
  s.countries.forEach((c,i)=>fields['shipping_address_collection[allowed_countries]['+i+']']=c);
  const rate='shipping_options[0][shipping_rate_data]';fields[rate+'[type]']='fixed_amount';fields[rate+'[display_name]']=s.delivery;fields[rate+'[fixed_amount][amount]']=String(s.fee);fields[rate+'[fixed_amount][currency]']='eur';
 }else fields['custom_text[submit][message]']=s.delivery;
 if(s.termsVersion){
  const notice='[Conditions de vente]('+origin+'/conditions-'+s.termsVersion+'.html) · [Rétractation]('+origin+'/retractation.html)';
  fields['custom_text[submit][message]']=[fields['custom_text[submit][message]'],notice].filter(Boolean).join(' — ');
 }
 return fields;
}
const absolutePhoto=img=>img?(img.startsWith('/media/')?origin+'/api/creations'+img:origin+img):'';
async function checkout(env,body){
 const {id,piece,variant,zone}=body;if(piece===firstGiftId)fail(409,'Cette pièce a été donnée.');if(!uuid.test(id)||!(uuid.test(piece)||piece===legacyId))fail(400,'Commande invalide.');
 const row=await query(env,"SELECT * FROM bois_pieces WHERE id=? AND state='published'",piece).first();
 if(!row)fail(404,'Cette pièce ne se vend plus.');const p=JSON.parse(row.data);
 const v=p.variants.find(x=>x.id===variant),z=p.zones.find(x=>x.id===zone);
 if(!v||!z)fail(400,'Choisis une taille et une livraison disponibles.');
 const country=body.country,pair=body.bundle===true;
 if(body.bundle!==undefined&&typeof body.bundle!=='boolean')fail(400,'Option de commande invalide.');
 if(pair&&(piece===pouchId||!jewelry.test(p.category||'')||p.legacy||country!=='FR'||!freeFrance(z)))fail(400,'Cette offre duo est disponible pour les bijoux livrés en France.');
 if(country!==undefined&&(typeof country!=='string'||!offersForCountry(p.zones,country).some(offer=>offer.id===zone)))fail(400,'Ce tarif ne correspond pas au pays de livraison.');
 if(z.world&&!country)fail(400,'Choisis le pays de livraison.');
 if(p.legacy){
  if(z.id!=='france')fail(409,'Contacte Ahmed pour commander cette bague à l’international.');
  const current=await catalog(env,false);
  if(!current.pieces.find(item=>item.id===piece)?.variants.some(item=>item.id===variant&&item.stock>0))fail(409,'Cette pièce est épuisée.');
  return reply({url:legacyLink});
 }
 const token=await getKey(env);if(!token)fail(503,'Le paiement est temporairement indisponible.');
 let o=await query(env,'SELECT * FROM bois_orders WHERE id=?',id).first();
 if(!o){
  if(body.termsVersion!==termsVersion)fail(409,'Consultez les conditions de vente puis actualisez la fiche pour commander.');
  if(body.revision!==row.revision)fail(409,'La fiche a changé. Actualise-la avant de commander.');
  const snap={termsVersion,checkoutMode:!pair&&body.checkoutMode==='express'?'express':'standard',title:p.title,variant:v.label,delivery:z.label,price:p.price,fee:z.fee,pickup:z.pickup,countries:z.pickup?[]:country?[country]:z.countries,photo:absolutePhoto(p.photos[0]?.src)};
  const second=[];
  if(pair){
   const pouchRow=await query(env,"SELECT * FROM bois_pieces WHERE id=? AND state='published'",pouchId).first();
   if(!pouchRow||body.pouchRevision!==pouchRow.revision)fail(409,'L’offre duo a changé. Actualise la collection.');
   const pouch=JSON.parse(pouchRow.data),pv=pouch.variants.find(item=>item.id==='unique');
   if(!pv||pouch.legacy||!pouch.zones.some(freeFrance)||pouch.price-bundleDiscount<50)fail(409,'L’offre duo n’est plus disponible.');
   snap.pouch={id:pouchId,variantId:pv.id,title:pouch.title,price:pouch.price-bundleDiscount,photo:absolutePhoto(pouch.photos[0]?.src)};
   snap.jewelTitle=p.title;snap.title=p.title+' + '+pouch.title;snap.price+=snap.pouch.price;
   second.push(pouchId,pouchRow.revision,pouchId,pv.id,pouchId,pv.id,pv.stock);
  }
  const currentPiece="EXISTS(SELECT 1 FROM bois_pieces WHERE id=? AND revision=? AND state='published')";
  const condition=`${currentPiece} AND ${availableSQL}`;
  const sql=`INSERT OR IGNORE INTO bois_orders(id,piece,variant,zone,status,snapshot,created) SELECT ?,?,?,?,'creating',?,? WHERE ${condition}${pair?' AND '+condition:''}`;
  await query(env,sql,id,piece,variant,zone,JSON.stringify(snap),now(),piece,row.revision,piece,variant,piece,variant,v.stock,...second).run();
  o=await query(env,'SELECT * FROM bois_orders WHERE id=?',id).first();
 }
 if(!o||o.piece!==piece||o.variant!==variant||o.zone!==zone)fail(409,'Cette option n’est plus disponible. Actualise la collection.');
 const saved=JSON.parse(o.snapshot);
 if(Boolean(saved.pouch)!==pair)fail(409,'Cette tentative correspond à une autre offre.');
 if(country&&!saved.pickup&&(saved.countries.length!==1||saved.countries[0]!==country))fail(409,'Une autre destination utilise déjà cette tentative.');
 if(o.status==='open'&&o.created+3600>now())return reply({url:o.url,expiresAt:o.created+3600});
 if(o.status!=='creating'||o.created+1800<=now())fail(409,'Cette tentative est terminée. Actualise la collection.');
 let session;try{session=await stripe(token,'/checkout/sessions',sessionParams(o),'bois-'+o.id);}catch(e){
  if(e.definitive)await query(env,"UPDATE bois_orders SET status='expired' WHERE id=? AND status='creating'",id).run();throw e;
 }
 await query(env,"UPDATE bois_orders SET status='open',session=?,url=? WHERE id=? AND status='creating'",session.id,session.url,id).run();
 return reply({url:session.url,expiresAt:o.created+3600});
}
async function resumeCheckout(env,{id,piece}){
 if(!uuid.test(id))fail(400,'Réservation invalide.');
 const order=await query(env,"SELECT url,created FROM bois_orders WHERE id=? AND piece=? AND status='open' AND created>?",id,piece,now()-3600).first();
 return reply(order?{url:order.url,expiresAt:order.created+3600}:{});
}
async function orderConfirmation(env,{id}){
 if(!uuid.test(id))fail(400,'Référence invalide.');
 let order=await query(env,'SELECT status,session,snapshot,created FROM bois_orders WHERE id=?',id).first();
 if(!order)fail(404,'Commande introuvable.');
 if(order.status!=='paid'&&order.session&&['open','waiting'].includes(order.status)){
  const session=await stripe(await getKey(env),'/checkout/sessions/'+order.session);
  if(session.metadata?.bois_order===id)await settle(env,session,'reconcile');
  order=await query(env,'SELECT status,session,snapshot,created FROM bois_orders WHERE id=?',id).first();
 }
 if(order.status!=='paid')return reply({paid:false});
 const s=JSON.parse(order.snapshot);
 return reply({paid:true,id,created:order.created,title:s.title,variant:s.variant,price:s.price,fee:s.fee,delivery:s.delivery,termsVersion:s.termsVersion||null});
}
async function cancelCheckout(env,{id}){
 if(!uuid.test(id))fail(400,'Réservation invalide.');
 const order=await query(env,'SELECT status,session FROM bois_orders WHERE id=?',id).first();
 if(!order||order.status==='expired')return reply({released:true});
 if(order.status!=='open'||!order.session)fail(409,'Le paiement a déjà été transmis ou est encore en cours.');
 const token=await getKey(env);
 const path='/checkout/sessions/'+order.session;
 let session=await stripe(token,path);
 if(session.id!==order.session||session.metadata?.bois_order!==id)fail(409,'Réservation introuvable.');
 if(session.status==='open'){
  try{session=await stripe(token,path+'/expire',{},'bois-annuler-'+id);}
  catch(error){session=await stripe(token,path);if(session.status==='open')throw error;}
 }
 await settle(env,session,'reconcile');
 if(session.status!=='expired')fail(409,'Le paiement a déjà été transmis.');
 return reply({released:true});
}
function deliveryInfo(s){
 const shipping=s.collected_information?.shipping_details||s.shipping_details||{};
 return {email:s.customer_details?.email||'',name:shipping.name||s.customer_details?.name||'',address:shipping.address||null};
}
async function settle(env,session,kind){
 const legacy=session.payment_link===legacyStripe,id=legacy?'legacy-'+session.id:session.metadata?.bois_order;
 if(!id||(!legacy&&!uuid.test(id)))return;
 const status=session.payment_status==='paid'?'paid':kind==='checkout.session.async_payment_failed'||session.status==='expired'?'expired':session.status==='complete'?'waiting':null;
 if(!status)return;
 if(legacy){
  if(status==='expired')return;
  const snap={title:seed.title,variant:'Pièce unique',delivery:seed.zones[0].label,price:seed.price,fee:0};
  await query(env,"INSERT OR IGNORE INTO bois_orders(id,piece,variant,zone,status,snapshot,created,session) VALUES(?,?,'unique','france','open',?,?,?)",id,legacyId,JSON.stringify(snap),session.created||now(),session.id).run();
 }
 const o=await query(env,'SELECT * FROM bois_orders WHERE id=?',id).first();if(!o||o.session&&o.session!==session.id)return;
 const s=JSON.parse(o.snapshot);if(status==='paid'&&(session.currency!=='eur'||session.amount_total!==s.price+s.fee))fail(409,'Montant de commande incohérent.');
 await query(env,"UPDATE bois_orders SET status=?,session=?,url=NULL,buyer=? WHERE id=? AND status NOT IN ('paid','expired')",status,session.id,status==='paid'?JSON.stringify(deliveryInfo(session)):null,id).run();
}
async function cleanup(env){
 await env.DB.batch([
  env.DB.prepare("DELETE FROM visits WHERE created_at < strftime('%Y-%m-%dT%H:%M:%fZ','now','-13 months')"),
  env.DB.prepare("DELETE FROM legal_withdrawals WHERE acknowledged IS NOT NULL AND acknowledged < strftime('%Y-%m-%dT%H:%M:%fZ','now','-5 years')")
 ]);
 const token=await getKey(env);if(!token)return;
 await query(env,"UPDATE bois_orders SET status='expired' WHERE status='creating' AND session IS NULL AND created<?",now()-3900).run();
 const {results}=await query(env,"SELECT session FROM bois_orders WHERE status IN ('open','waiting') AND session IS NOT NULL AND created<? ORDER BY created DESC LIMIT 25",now()-3600).all();
 for(const row of results){try{await settle(env,await stripe(token,'/checkout/sessions/'+row.session),'reconcile');}catch{console.error('bois_reconciliation_differee');}}
}
export default {
 async fetch(req,env){try{
  const url=new URL(req.url),path=url.pathname;
  if(path==='/webhook'&&req.method==='POST'){
   const event=await verifiedEvent(await req.text(),req.headers.get('stripe-signature'),env.STRIPE_WEBHOOK_SECRET);
   if(event.livemode&&['checkout.session.completed','checkout.session.async_payment_succeeded','checkout.session.async_payment_failed','checkout.session.expired'].includes(event.type))await settle(env,event.data.object,event.type);
   return reply({received:true});
  }
  if(req.method==='POST'&&req.headers.get('origin')!==origin)fail(403,'Origine refusée.');
  if(path==='/buy/santal-rose'&&req.method==='GET'){
   const list=await catalog(env,false);const ring=list.pieces.find(p=>p.id===legacyId);
   return Response.redirect(ring?.legacy&&ring.variants.some(v=>v.stock>0)?legacyLink:page,303);
  }
  if(path==='/retractation'&&req.method==='POST')return reply(await receiveWithdrawal(env.DB,await jsonBody(req,5500)));
  if(path==='/catalog'&&req.method==='GET')return reply(await catalog(env,false));
  if(path.startsWith('/media/')&&req.method==='GET'){
   const visible=await query(env,"SELECT 1 FROM bois_pieces p,json_each(p.data,'$.photos') photo WHERE p.state='published' AND json_extract(photo.value,'$.src')=? LIMIT 1",path).first();
   if(!visible)fail(404,'Photo introuvable.');return readImage(path.slice('/media/'.length),env,true);
  }
  if(path==='/confirmation'&&req.method==='POST')return await orderConfirmation(env,await jsonBody(req,256));
  if(path==='/checkout'&&req.method==='POST')return await checkout(env,await jsonBody(req,2048));
  if(path==='/reservation'&&req.method==='POST')return await resumeCheckout(env,await jsonBody(req,256));
  if(path==='/cancel'&&req.method==='POST')return await cancelCheckout(env,await jsonBody(req,256));
  if(!path.startsWith('/admin/'))fail(404,'Page inconnue.');await authenticate(req,env);
  if(path==='/admin/retractations'&&req.method==='GET'){
   const {results}=await env.DB.prepare('SELECT * FROM legal_withdrawals ORDER BY (acknowledged IS NULL) DESC,received DESC').all();return reply({items:results});
  }
  if(path==='/admin/catalog'&&req.method==='GET')return reply(await catalog(env,true));
  if(req.method!=='POST')fail(405,'Méthode refusée.');const body=await jsonBody(req);
  if(path==='/admin/accuse'){
   if(!uuid.test(body.id))fail(400,'Demande invalide.');
   await query(env,'UPDATE legal_withdrawals SET acknowledged=COALESCE(acknowledged,?) WHERE id=?',new Date().toISOString(),body.id).run();return reply({ok:true});
  }
  if(path==='/admin/save')return await save(env,body);
  if(path==='/admin/convert'){
   if(body.id!==legacyId)fail(400,'Fiche inconnue.');
   const row=await query(env,'SELECT * FROM bois_pieces WHERE id=?',legacyId).first();
   if(!row||!JSON.parse(row.data).legacy||row.revision!==body.revision)fail(409,'Actualise la fiche.');
   const token=await getKey(env);if(!token)fail(409,'Relie Stripe au catalogue.');
   const link=await stripe(token,'/payment_links/'+legacyStripe);
   if(link.active)fail(409,'Désactive d’abord le lien de cette bague dans Stripe, puis reprends sa gestion ici.');
   const pending=await stripe(token,'/checkout/sessions?payment_link='+legacyStripe+'&status=open&limit=1');
   if(pending.data.length)fail(409,'Un ancien paiement est encore ouvert. Réessaie lorsqu’il sera terminé.');
   const completed=await stripe(token,'/checkout/sessions?payment_link='+legacyStripe+'&status=complete&limit=10');
   for(const session of completed.data)await settle(env,session,'reconcile');
   const saved=await query(env,'SELECT * FROM bois_pieces WHERE id=?',legacyId).first();
   if(JSON.parse(saved.data).legacy&&saved.data===row.data){
    const d=JSON.parse(saved.data);delete d.legacy;
    if(change(await query(env,'UPDATE bois_pieces SET data=?,revision=revision+1 WHERE id=? AND revision=?',JSON.stringify(d),legacyId,saved.revision).run()))return reply({ok:true});
   }
   fail(409,'La fiche a changé. Actualise-la.');
  }
  if(path==='/admin/stripe'){await saveKey(env,String(body.key||''));return reply({connected:true});}
  if(path==='/admin/shipped'){
   if(!change(await query(env,"UPDATE bois_orders SET shipped=? WHERE id=? AND status='paid'",body.shipped?now():null,body.id).run()))fail(404,'Commande inconnue.');return reply({ok:true});
  }
  fail(404,'Page inconnue.');
 }catch(e){if(!e.status)console.error('bois_service_error',e.name);return reply({error:e.status?e.message:'Le service est momentanément indisponible.'},e.status||503);}},
 async scheduled(_,env,ctx){ctx.waitUntil(cleanup(env));}
};
