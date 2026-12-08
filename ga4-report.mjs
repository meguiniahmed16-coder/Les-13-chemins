import {createSign} from 'node:crypto';

const headers={'cache-control':'private, no-store','cdn-cache-control':'no-store','netlify-cdn-cache-control':'no-store','x-content-type-options':'nosniff'};
const SESSION='https://ahmed-marie-double.meguiniahmed16.workers.dev/web-admin/auth/session';
const SITE='https://tectonique-des-ames.com';
const OWNER_COOKIE=/^__Host-am_site_admin=[a-zA-Z0-9.\-]{1,200}$/;
const TOKEN='https://oauth2.googleapis.com/token';
const reply=(body,status=200)=>Response.json(body,{status,headers});
function setupAssertion(email,key,now){
  const encode=data=>Buffer.from(JSON.stringify(data)).toString('base64url');
  const message=encode({alg:'RS256',typ:'JWT'})+'.'+encode({iss:email,scope:'https://www.googleapis.com/auth/analytics.readonly',aud:TOKEN,iat:now,exp:now+300});
  return message+'.'+createSign('RSA-SHA256').update(message).sign(key,'base64url');
}
export function createGA4Report(env=process.env,requestFetch=fetch) {
  return async request=>{
    if(request.method!=='GET')return reply({error:'Méthode non autorisée.'},405);
    if(request.headers.get('sec-fetch-site')==='cross-site')return reply({error:'Origine non autorisée.'},403);
    if(new URL(request.url).origin!==SITE)return reply({error:'Origine non autorisée.'},403);
    const cookies=(request.headers.get('cookie')||'').split(';').map(s=>s.trim()).filter(s=>OWNER_COOKIE.test(s));
    if(cookies.length!==1)return reply({error:'Reconnecte-toi à ton administration.'},401);
    try {
      const session=await requestFetch(SESSION,{headers:{cookie:cookies[0],origin:SITE},redirect:'manual',signal:AbortSignal.timeout(6000)});
      if(session.status!==200)return reply({error:session.status===401?'Reconnecte-toi à ton administration.':'Vérification de la session indisponible.'},session.status===401?401:502);
      if((await session.json()).ok!==true)return reply({error:'Reconnecte-toi à ton administration.'},401);
      const id=env.GA4_PROPERTY_ID;
      const email=env.GA4_SERVICE_ACCOUNT_EMAIL;
      const key=env.GA4_SERVICE_ACCOUNT_PRIVATE_KEY;
      if(!/^\d{6,16}$/.test(id||'')||!email||!key)return reply({state:'not_connected'});
      const assertion=setupAssertion(email,key.replace(/\\n/g,'\n'),Math.floor(Date.now()/1000));
      const token=await requestFetch(TOKEN,{method:'POST',body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion}),redirect:'error',signal:AbortSignal.timeout(7000)});
      if(!token.ok)throw Error('Token unavailable');
      const access=(await token.json()).access_token;
      if(typeof access!=='string'||!access)throw Error('No token');
      const response=await requestFetch('https://analyticsdata.googleapis.com/v1beta/properties/'+id+':runReport',{
        method:'POST',redirect:'error',headers:{authorization:'Bearer '+access,'content-type':'application/json'},
        body:JSON.stringify({dateRanges:[{startDate:'7daysAgo',endDate:'yesterday'}],metrics:['activeUsers','sessions','screenPageViews'].map(name=>({name}))}),signal:AbortSignal.timeout(7000)
      });
      if(!response.ok)throw Error('Report unavailable');
      const values=(await response.json()).rows?.[0]?.metricValues || [];
      return reply({state:'ready',visitors:Number(values[0]?.value)||0,sessions:Number(values[1]?.value)||0,views:Number(values[2]?.value)||0});
    } catch {return reply({error:'Le rapport Google Analytics ne répond pas. Réessaie ou ouvre Google Analytics.'},502);}
  };
}
export default createGA4Report();
export const config={path:'/api/ga4-report'};
