export const ownerGreetingClip='/assets/louise-guide/bonjour-pere.mp3?v=1';
const ownerSession='/api/atelier/auth/session?passive=1';
// The site's own verified connection chooses a prerecorded greeting only.
// The server separately authorizes private settings and every personalized response.
export async function confirmedGreetingOwner(send,signal){
 try{
  const response=await send(ownerSession,{method:'GET',credentials:'same-origin',cache:'no-store',signal});
  if(!response.ok||!response.headers.get('content-type')?.includes('application/json'))return false;
  const data=await response.json();
  return data?.ok===true&&data.username==='admin';
 }catch{return false;}
}
