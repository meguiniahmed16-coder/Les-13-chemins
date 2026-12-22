export default function(request){
 const u=new URL(request.url);
 if(['fr','original'].includes(u.searchParams.get('lang'))){
  u.searchParams.delete('lang');
  return Response.redirect(u,301);
 }
}
