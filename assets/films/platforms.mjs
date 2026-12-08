// Shared by the editor, public films page and server-side validation.
// Accept only known HTTPS video routes. Never fetch the URL passed here.
const ytId=/^[A-Za-z0-9_-]{11}$/;
const igId=/^[A-Za-z0-9_-]{5,32}$/;
const ttId=/^\d{15,24}$/;
const handle=/^[A-Za-z0-9_.]{1,24}$/;
const slugRx=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const filmSlug=value=>typeof value==='string'&&value.length<=95&&slugRx.test(value);
export function getFilmSource(value){
 if(typeof value!=='string'||value.length>1500)return null;
 let u;try{u=new URL(value.trim());}catch{return null;}
 if(u.protocol!=='https:'||u.port||u.username||u.password)return null;
 const host=u.hostname.toLowerCase(), p=u.pathname.split('/').filter(Boolean);
 if(host==='youtu.be'||['www.youtube.com','youtube.com','m.youtube.com'].includes(host)){
  const short=host!=='youtu.be'&&p[0]==='shorts';
  const id=host==='youtu.be'&&p.length===1?p[0]:p.length===1&&p[0]==='watch'?u.searchParams.get('v'):p.length===2&&['shorts','embed','live'].includes(p[0])?p[1]:'';
  if(!id||!ytId.test(id))return null;
  const url=short?'https://www.youtube.com/shorts/'+id:'https://www.youtube.com/watch?v='+id;
  return {id,network:'YouTube',url,embed:'https://www.youtube-nocookie.com/embed/'+id+'?rel=0',thumbnail:'https://i.ytimg.com/vi/'+id+'/hqdefault.jpg',vertical:short};
 }
 if(['instagram.com','www.instagram.com','m.instagram.com'].includes(host)){
  if(p.length!==2||!['reel','reels','p','tv'].includes(p[0])||!igId.test(p[1]))return null;
  const kind=p[0]==='reels'?'reel':p[0],id=p[1],url='https://www.instagram.com/'+kind+'/'+id+'/';
  return {id,network:'Instagram',url,embed:url+'embed/',vertical:true};
 }
 if(['tiktok.com','www.tiktok.com','m.tiktok.com'].includes(host)&&p.length===3&&p[0].startsWith('@')&&handle.test(p[0].slice(1))&&p[1]==='video'&&ttId.test(p[2])){
  const id=p[2];
  return {id,network:'TikTok',url:'https://www.tiktok.com/'+p[0]+'/video/'+id,embed:'https://www.tiktok.com/player/v1/'+id+'?autoplay=0&loop=0',vertical:true};
 }
 return null;
}
export function isShortTikTok(value){
 if(typeof value!=='string'||value.length>1500)return false;
 try{const u=new URL(value.trim());return u.protocol==='https:'&&!u.port&&!u.username&&!u.password&&['vm.tiktok.com','vt.tiktok.com'].includes(u.hostname)&&/^\/[A-Za-z0-9]{5,30}\/?$/.test(u.pathname);}
 catch{return false;}
}
