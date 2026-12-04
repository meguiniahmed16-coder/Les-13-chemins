const hex = /^[a-f0-9]{64}$/;
export const giftStatus = async (db, memberId) => Boolean(await db.prepare(
  'SELECT 1 AS granted FROM member_companion_gifts WHERE claimed_member=? AND revoked_at IS NULL LIMIT 1'
).bind(memberId).first());
export async function giftHash(token) {
  const bytes = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token));
  return Array.from(new Uint8Array(bytes), x => x.toString(16).padStart(2,'0')).join('');
}
function fail(status, message){throw Object.assign(new Error(message), {status});}
export async function claimCompanionGift(db, member, input, at = Math.floor(Date.now()/1000)){
  if(input?.confirmed!==true)fail(400,'Après connexion, clique sur « Confirmer mon inscription ».');
  const token=input?.token;
  if(typeof token!=='string'||!hex.test(token))fail(400,'Ce lien d’invitation est incomplet.');
  if(!member?.id||!member.email||member.provider==='author')fail(403,'Ouvre ton compte personnel pour utiliser cette invitation.');
  const hash=await giftHash(token);
  const row=await db.prepare(`UPDATE member_companion_gifts
    SET claimed_member=?, claimed_at=coalesce(claimed_at,?)
    WHERE token_hash=? AND lower(recipient_email)=lower(?) AND revoked_at IS NULL
      AND ((claimed_member IS NULL AND expires_at>?) OR claimed_member=?)
    RETURNING claimed_member`).bind(member.id,at,hash,member.email,at,member.id).first();
  if(!row)fail(403,'Ce lien n’est pas utilisable sur ce compte. Connecte-toi avec l’adresse qui a reçu l’invitation, ou demande un nouveau lien à Ahmed.');
  return {ok:true,companion:true};
}
