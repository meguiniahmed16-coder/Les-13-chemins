const known = {
  'santal-rose':'/boutique/santal-rose',
  '9d49e9e3-3506-439f-a2c8-409e9cf35d9a':'/boutique/bague-chene-vert-laiton',
  '74e03ca2-0548-48c1-bb16-bbb1ffad4d40':'/boutique/bague-noyer-noir',
  '7cac210e-723f-4bae-a901-1106556a0143':'/boutique/bague-chene-vert',
  '11408b3b-908d-41fd-87b3-a4e26ac47644':'/boutique/chapelet-aux-roses-rouges',
};
export function pieceHref(id) {
  if(typeof id!=='string') return '';
  if(Object.hasOwn(known,id)) return known[id];
  return /^[a-f0-9-]{36}$/.test(id) ? '/l-odeur-du-bois.html?vue=piece&piece='+encodeURIComponent(id) : '';
}

export function publicPiecePath(piece){
 if(piece?.id==='c7c5f57c-39ac-4f8e-97b7-6576266238c4')return '/l-odeur-du-bois/bague-santal-rose-laiton/';
 if(piece?.id==='2663c360-2b0a-472e-9e7c-c0b73e708212')return '/l-odeur-du-bois/pochette-bijoux-cousue-main/';
 const old=pieceHref(piece?.id);
 if(!old.includes('?'))return old;
 const slug=String(piece.title||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()
   .replace(/[^a-z0-9]+/g,'-').slice(0,80).replace(/^-|-$/g,'')||'creation';
 return '/l-odeur-du-bois/'+slug+'-'+piece.id+'/';
}
