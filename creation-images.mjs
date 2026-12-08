// Renditions of known public originals. New photographs keep using their live URLs.
const known=new Set(['2f5c9508-6a55-41eb-892d-b96887c44abd', '314ec18f-2869-4aea-93c8-088f10771028', '4acce3e2-b074-4a98-bbee-0dd58272549d', '5e36c05b-f0ef-4932-9bde-c2288c406dd6', '6c9ec8a5-486e-4e5e-8351-57aa1985421e', 'bague-profil', 'bague-sur-le-bloc', 'bague-sur-le-support', 'bague-sur-letabli', 'd8a4a29c-637e-4b0a-9ce8-4be1e98f12dd', 'ec03ae72-e8d5-497f-8faa-f7c8dbf67285', 'pochette-fleurie-tissu']);
export function creationImages(src,archive){
 const stem=/^\/(?:api\/creations\/)?(?:media|assets\/atelier)\/([a-z0-9-]+)\.webp$/.exec(src||'')?.[1];
 if(archive||!known.has(stem))return null;
 const image=width=>'/assets/perf/creations/'+stem+'-'+width+'.webp';
 return {tiny:image(256),src:image(640),srcset:[256,640,1024].map(w=>image(w)+' '+w+'w').join(', ')};
}
