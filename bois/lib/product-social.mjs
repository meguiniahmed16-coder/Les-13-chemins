import {pieceHref} from './piece-href.mjs';
const origin='https://tectonique-des-ames.com';
export function productImagePath(photo){
 const src=photo?.src;
 if(typeof src!=='string') return '';
 if(/^\/media\/[a-f0-9-]+\.webp$/i.test(src)) return '/api/creations'+src;
 return /^\/assets\/atelier\/[\w.-]+\.(?:webp|jpe?g|png)$/i.test(src)?src:'';
}
export function productSocial(piece){
 const title=String(piece?.title||'').trim();
 const text=String(piece?.description||'').trim().replace(/\s+/gu,' ');
 const description=text.length>160?text.slice(0,157).replace(/\s+\S*$/u,'')+'…':text;
 const href=pieceHref(piece?.id),cover=piece?.photos?.[0],image=productImagePath(cover);
 return {title,description,href,image,alt:cover?.caption?.trim()||title,
  url:href?origin+href:'',imageUrl:image?origin+image:''};
}
