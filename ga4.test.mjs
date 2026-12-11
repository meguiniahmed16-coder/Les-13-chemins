import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {generateKeyPairSync} from 'node:crypto';
import vm from 'node:vm';
import {ga4Config,ga4Tag} from './ga4-config.mjs';
import {injectLegal} from './legal-build.mjs';
import {articleHTML} from './public-editorial.mjs';
import {createGA4Report} from './ga4-report.mjs';
const id='G-TEST12345';
test('the build inserts GA only on intentional public pages, only when configured',()=>{
 const config=ga4Config({GA4_MEASUREMENT_ID:id,GA4_PROPERTY_ID:'123456789'});
 assert.throws(()=>ga4Config({GA4_MEASUREMENT_ID:'AW-TEST12345'}));
 assert.match(ga4Tag('index.html',config),/data-ga4-path="\/"/);
 assert.match(ga4Tag('films/portrait/index.html',config),/data-ga4-path="\/films\/portrait\/"/);
 assert.match(ga4Tag('blog/ou-demarre-le-voyage/index.html',config),/data-ga4-path="\/blog\/ou-demarre-le-voyage\/"/);
 assert.match(ga4Tag('salon-3d/index.html',config),/data-ga4-path="\/salon-3d\/"/);
 assert.match(ga4Tag('salon-invite.html',config),/data-ga4-path="\/salon-invite\.html"/);
 for(const file of ['membres/v27/salon.html','admin.html','admin-blog.html','membre.html','membres/private/atelier.html','contact.html','editeurs.html','retractation.html'])assert.equal(ga4Tag(file,config),'');
 assert.equal(ga4Tag('index.html',{}),'');
 const html='<head></head><body></body>';
 assert.match(injectLegal(html,'index.html',config),/data-google-analytics[\s\S]*Google Analytics/);
 assert.doesNotMatch(injectLegal(html,'index.html',{}),/data-google-analytics|site-ga4/);
});
test('canonical article uses its public slug instead of the shared analytics template',()=>{
 const template=injectLegal('<head><title>Carnet</title></head><body><!-- billet-public --></body>','blog/billets/article.html',{measurementId:id});
 const html=articleHTML(template,{id:'internal-id',title:'Un billet',body:'Texte',content_json:JSON.stringify({seo:{slug:'adresse-publique'}})});
 assert.match(html,/data-ga4-path="\/blog\/billets\/adresse-publique\/"/);
 assert.doesNotMatch(html,/data-ga4-path="\/blog\/billets\/article\.html"/);
 assert.equal((html.match(/data-ga4=/g)||[]).length,1);
});
function client({old=false,frame=false,host='tectonique-des-ames.com'}={}){
 const values=new Map(old?[['tda-audience-v1',JSON.stringify({allow:true,until:Date.now()+10000})]]:[]);
 const events={},nodes={};const appended=[],cookies=[];let reloads=0;
 const node=()=>({textContent:'',focus(){},hidden:true,addEventListener(type,cb){this['on'+type]=cb;}});
 const panel={...node(),hasAttribute:k=>k==='data-google-analytics',querySelector(k){return nodes[k]??=node();}};
 const document={readyState:'complete',getElementById:()=>panel,querySelector:()=>appended[0],querySelectorAll:()=>[],addEventListener(){},documentElement:{classList:{add(){}}},
  currentScript:{dataset:{ga4:id,ga4Path:'/journal/'}},referrer:'https://example.test/private?email=x#token',createElement(){return {dataset:{}};},head:{appendChild(n){appended.push(n);}},get cookie(){return old?'_ga_TEST12345=previous':'';},set cookie(v){cookies.push(v);}};
 const window={addEventListener(k,cb){(events[k]??=[]).push(cb);},dispatchEvent(e){for(const cb of events[e.type]||[])cb(e);}};window.self=window;window.top=frame?{}:window;
 const ctx=vm.createContext({window,document,localStorage:{getItem:k=>values.get(k)||null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)},location:{hostname:host,href:'https://tectonique-des-ames.com/journal/?email=secret#secret',protocol:'https:',reload(){reloads++;}},Date,Event,URL});
 for(const name of ['site-consent.js','site-ga4.js'])vm.runInContext(readFileSync(new URL(name,import.meta.url),'utf8'),ctx);
 return {window,appended,nodes,cookies,values,reloads:()=>reloads};
}
test('legacy consent does not start Google; new grant sends one sanitized pageview and revoke kills tracking',()=>{
 const {window,appended,nodes,cookies,reloads}=client({old:true});
 assert.equal(window.tdaGoogleAnalyticsAllowed(),false);
 assert.equal(appended.length,0);assert.ok(cookies.some(c=>c.includes('Max-Age=0')));
 nodes['[data-refuse]'].onclick();assert.equal(appended.length,0);
 nodes['[data-accept]'].onclick();assert.equal(appended.length,1);
 assert.equal(appended[0].referrerPolicy,'no-referrer');
 assert.match(appended[0].src,/googletagmanager\.com\/gtag\/js/);
 nodes['[data-accept]'].onclick();assert.equal(appended.length,1);
 const items=window.dataLayer.map(args=>[...args]);
 assert.equal(items.filter(x=>x[0]==='event').length,1);
 const view=items.find(x=>x[0]==='event')[2];
 assert.equal(view.page_location,'https://tectonique-des-ames.com/journal/');
 assert.equal(view.page_referrer,'https://example.test/');
 nodes['[data-refuse]'].onclick();
 assert.equal(window['ga-disable-'+id],true);assert.equal(reloads(),1);assert.equal(window.tdaGoogleAnalyticsAllowed(),false);
});
test('off-domain and embedded copies never start Google',()=>{
 const frame=client({frame:true});assert.equal(frame.appended.length,0);
 const preview=client({host:'some-preview.netlify.app'});preview.nodes['[data-accept]'].onclick();assert.equal(preview.appended.length,0);
});
test('report cannot reach Google without an owner session and keeps response private',async()=>{
 const calls=[];const handler=createGA4Report({},async(...a)=>{calls.push(a);return new Response('{}',{status:401});});
 assert.equal((await handler(new Request('https://tectonique-des-ames.com/api/ga4-report'))).status,401);assert.equal(calls.length,0);
 const res=await handler(new Request('https://tectonique-des-ames.com/api/ga4-report',{headers:{cookie:'__Host-am_site_admin=invalid'}}));
 assert.equal(res.status,401);assert.equal(calls.length,1);assert.match(res.headers.get('cache-control'),/no-store/);
});
test('authenticated report obtains least-privilege token and only returns aggregate metrics',async()=>{
 const {privateKey}=generateKeyPairSync('rsa',{modulusLength:2048,privateKeyEncoding:{format:'pem',type:'pkcs8'}});
 const calls=[];
 const handler=createGA4Report({GA4_PROPERTY_ID:'123456789',GA4_SERVICE_ACCOUNT_EMAIL:'ga@sample.iam.gserviceaccount.com',GA4_SERVICE_ACCOUNT_PRIVATE_KEY:privateKey},async (url,options)=>{
   calls.push(url);
   if(url.includes('workers.dev')){assert.equal(options.headers.cookie,'__Host-am_site_admin=authorized');return Response.json({ok:true});}
   if(url.includes('oauth2.googleapis.com')){
     const jwt=options.body.get('assertion');
     const claims=JSON.parse(Buffer.from(jwt.split('.')[1],'base64url'));
     assert.equal(claims.scope,'https://www.googleapis.com/auth/analytics.readonly');
     return Response.json({access_token:'test-secret'});
   }
   assert.equal(options.headers.authorization,'Bearer test-secret');
   const body=JSON.parse(options.body);assert.deepEqual(body.dateRanges,[{startDate:'7daysAgo',endDate:'yesterday'}]);assert.equal(body.dimensions,undefined);
   return Response.json({rows:[{metricValues:[{value:'12'},{value:'13'},{value:'14'}]}]});
 });
 const res=await handler(new Request('https://tectonique-des-ames.com/api/ga4-report',{headers:{cookie:'other=private; __Host-am_site_admin=authorized'}}));
 assert.equal(res.status,200);assert.deepEqual(await res.json(),{state:'ready',visitors:12,sessions:13,views:14});assert.equal(calls.length,3);
});
