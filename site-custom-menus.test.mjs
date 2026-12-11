import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeMenu, publicMenuHref } from './site-custom-menus.js';
const origin='https://tectonique-des-ames.com';
test('allow public links only, including chapter and in-page anchors',()=>{
  for(const href of ['/','/lecture.html?niveau=1&plateau=1','/podcast/#ecouter','/blog/salon-3d/'])assert.equal(publicMenuHref(href,origin),href);
  assert.equal(publicMenuHref(origin+'/films/#films-explore',origin),'/films/#films-explore');
  for(const href of ['javascript:alert(1)','data:text/html,x','//tectonique-des-ames.com/livre','https://espace.test/','https://x@tectonique-des-ames.com/','/admin-blog.html','/membres/archives','/api/menus','/salon-invite?token=xx','/%61dmin-blog.html','/blog%2f..%2fadmin','/a?invite_token=x','/a?%61uteur=atelier','/a\\b',' /voyage','/a%0Ab'])assert.equal(publicMenuHref(href,origin),'',href);
});
test('menu instances are bounded and sanitize destinations and icon choices',()=>{
  const data={id:'cadre',title:'Deux extraits',placement:'page',page:'/lecture.html',format:'accordion',icon:'book',items:[{title:'Les Marmousets',href:'/podcast/#ecouter',icon:'audio'},{title:'Privé',href:'/admin-blog.html'},{title:'Lettres',href:'/jeu',icon:'constructor'}]};
  const result=normalizeMenu(data,{origin});
  assert.equal(result.title,'Deux extraits');assert.equal(result.items.length,2);
  assert.equal(result.items[1].icon,'link');
  assert.equal(normalizeMenu({...data,page:'/membres'},{origin}),null);
  assert.equal(normalizeMenu({...data,format:'html'},{origin}),null);
  assert.equal(normalizeMenu({...data,items:Array(400).fill(data.items[0])},{origin}).items.length,60);
});
