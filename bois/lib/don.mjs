// A gift uses the existing stock-save transaction; no payment/order is created.
// A public, readable note survives the existing catalogue normalizer without a schema migration.
export const firstGiftId='11408b3b-908d-41fd-87b3-a4e26ac47644';
export const giftStatusNote='Cette pièce a été offerte. Elle n’est plus disponible à la vente.';
const countPattern=/^Pièces offertes : (\d+)\.$/;
const paragraphs=p=>String(p?.description||'').trim().split(/\n\s*\n/).filter(Boolean);
export function giftCount(p){return Number(paragraphs(p).map(s=>s.match(countPattern)?.[1]).find(Boolean)||0);}
export function descriptionWithoutGift(p){return paragraphs(p).filter(s=>!countPattern.test(s)&&s!==giftStatusNote).join('\n\n');}
const inventoryEmpty=p=>Array.isArray(p?.variants)&&p.variants.length>0&&p.variants.every(v=>v.stock===0&&!v.reserved&&!v.held);
export function isGifted(p){return !!p&&(p.id===firstGiftId||p.gifted===true||(inventoryEmpty(p)&&paragraphs(p).includes(giftStatusNote)));}
export function displayGift(p){
 if(!isGifted(p))return p;
 const description=p.id===firstGiftId?descriptionWithoutGift(p).split(/\n\s*\n/)[0]:descriptionWithoutGift(p);
 return {...p,gifted:true,description,variants:p.variants.map(v=>({...v,stock:0,reserved:false}))};
}
export function giftOne(p,id){
 if(p.legacy||p.revision<1)throw Error('Enregistre cette création et reprends sa gestion ici avant de déclarer un don.');
 const v=p.variants.find(v=>v.id===id);
 if(!v||!Number.isSafeInteger(v.stock)||v.stock<=(v.held||0))throw Error('Aucune pièce libre dans ce format.');
 const variants=p.variants.map(v=>v.id===id?{...v,stock:v.stock-1}:v);
 const desc=p.id===firstGiftId?descriptionWithoutGift(p).split(/\n\s*\n/)[0]:descriptionWithoutGift(p);
 const description=[desc,`Pièces offertes : ${giftCount(p)+1}.`,...(variants.every(v=>v.stock===0)?[giftStatusNote]:[])].filter(Boolean).join('\n\n');
 if(description.length>2500)throw Error('La description est trop longue : raccourcis-la avant de déclarer le don.');
 return {...p,variants,description};
}
// Explicit, one-time owner-authorized reconciliation when the private catalogue next opens.
export function initialGiftPending(p){return p?.id===firstGiftId&&p.revision===1&&p.state==='published'&&p.variants.length===1&&p.variants[0].stock===1&&!p.variants[0].held&&!giftCount(p);}
export const giftStamp='<span class="bois-gift-stamp" aria-label="Donné">DONNÉ</span>';
