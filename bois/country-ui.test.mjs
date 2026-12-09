import assert from 'node:assert/strict';
import test from 'node:test';
import {build} from 'esbuild';
import {countries,worldZone} from './livraison.mjs';

const origin='http://localhost:8235';
const countriesPicker='details[name="bois-destination"]';
const france={id:'france',label:'Envoi suivi en France',countries:['FR'],fee:0,pickup:false};
const pickup={id:'pickup',label:'Retrait à l’atelier',countries:[],fee:0,pickup:true};
const pieces=['a','b'].map(id=>({
 id, revision:1, title:'Bague '+id, price:4200, variants:[{id:'unique',label:'Pièce unique',stock:1}],
 photos:[{src:'/ring.webp',caption:'Une bague posée sur l’établi.'}], zones:[france,worldZone(),pickup]
}));

test('on-demand destination lists preserve France, international and pickup options',async()=>{
 const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright-core');
 const {outputFiles:[source]}=await build({entryPoints:[new URL('./public.tsx',import.meta.url).pathname],bundle:true,format:'esm',write:false,define:{'process.env.NODE_ENV':'"production"'}});
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  const page=await browser.newPage({viewport:{width:390,height:820},hasTouch:true,isMobile:true});
  page.setDefaultTimeout(5000);
  const requests=[];
  await page.route('**/*',async route=>{
   const request=route.request(), url=new URL(request.url());
   requests.push([request.method(),url.pathname]);
   if(url.origin!==origin) return route.abort();
   if(url.pathname==='/l-odeur-du-bois')return route.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width"><div id="bois-collection"></div><script type="module" src="/bois-public.js"></script>'});
   if(url.pathname==='/bois-public.js')return route.fulfill({contentType:'text/javascript',body:source.text});
   if(url.pathname==='/api/creations/catalog'&&request.method()==='GET')return route.fulfill({json:{pieces,bundleDiscount:400}});
   return route.abort();
  });
  await page.goto(origin+'/l-odeur-du-bois');
  const first=page.locator('#piece-a'),second=page.locator('#piece-b');
  const firstDetails=first.locator(countriesPicker),secondDetails=second.locator(countriesPicker);
  await firstDetails.waitFor();
  assert.equal(await page.locator(countriesPicker+' option').count(),0);
  assert.equal(await firstDetails.locator('summary').innerText(),'Destination : France');
  assert.match(await first.locator('.livraison').innerText(),/Envoi suivi en France · port inclus/);
  assert.equal(await first.locator('figcaption').count(),0);
  assert.equal(await first.locator('.piece-photo').getAttribute('alt'),'Une bague posée sur l’établi.');

  await firstDetails.locator('summary').tap();
  const select=firstDetails.getByRole('combobox',{name:'Destination',exact:true});
  await select.waitFor();
  assert.equal(await select.inputValue(),'FR');
  assert.deepEqual((await select.locator('option').evaluateAll(options=>options.map(option=>option.value))).sort(),[...countries,'pickup'].sort());
  await select.selectOption('CA');
  assert.match(await firstDetails.locator('summary').innerText(),/Canada/);
  assert.match(await first.locator('.livraison').innerText(),/Envoi suivi international.+8,50/);
  assert.match(await first.getByRole('button',{name:/Paiement express/}).innerText(),/50,50/);
  await select.selectOption('pickup');
  assert.equal(await first.locator('.livraison').innerText(),'Retrait à l’atelier');
  await select.selectOption('FR');

  await secondDetails.locator('summary').tap();
  await secondDetails.locator('select').waitFor();
  await firstDetails.locator('select').waitFor({state:'detached'});
  assert.equal(await secondDetails.locator('select').inputValue(),'FR');
  await secondDetails.locator('summary').tap();
  await secondDetails.locator('select').waitFor({state:'detached'});
  assert.equal(await page.locator(countriesPicker+' option').count(),0);
  assert.deepEqual(requests.filter(([method,path])=>method!=='GET'||path.startsWith('/api/')),[['GET','/api/creations/catalog']]);
 }finally{await browser.close();}
});
