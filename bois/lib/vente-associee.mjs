export const bundleDiscount = 400;
export const pouchId = '2663c360-2b0a-472e-9e7c-c0b73e708212';
export const jewelry = /^(bague|pendentif|boucles d[’']oreilles|bracelet|collier|chapelet)(?:\s|$)/i;
const inStock = piece => piece?.state === 'published' && piece.variants?.some(variant => variant.stock > 0 && !variant.reserved);
const money = cents => new Intl.NumberFormat('fr-FR', {style:'currency',currency:'EUR',minimumFractionDigits:cents % 100 ? 2 : 0}).format(cents / 100);
const escape = text => String(text).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

export function pouchOffer(piece, pieces) {
  if (!inStock(piece) || piece.id === pouchId || !jewelry.test(piece.category || '')) return null;
  const pouch = pieces.find(item => item.id === pouchId);
  if (!inStock(pouch) || !Number.isInteger(pouch.price) || pouch.price <= 0) return null;
  const src = pouch.photos?.[0]?.src;
  return {
    href: '/l-odeur-du-bois.html?vue=piece&piece=' + pouchId,
    price: money(pouch.price),
    // Restrict the optional thumbnail to images served by the shop.
    photo: typeof src === 'string' && /^\/(?:media|assets\/atelier)\/[\w.-]+\.(?:webp|jpe?g|png)$/i.test(src)
      ? (src.startsWith('/media/') ? '/api/creations' : '') + src : null,
  };
}

export function renderPouchOffer(offer) {
  if (!offer) return '';
  const {href, price, photo} = offer;
  return `<a class="bois-pochette" href="${escape(href)}">${photo ? `<img src="${escape(photo)}" alt="" width="58" height="58" loading="lazy">` : ''}<span><small>En complément, vendue séparément</small><strong>Pochette à bijoux fleurie</strong></span><b>${escape(price)} <span aria-hidden="true">›</span></b></a>`;
}

export const freeFrance = zone => zone && !zone.pickup && !zone.world && zone.fee === 0 && zone.countries?.includes('FR');

export function pairOffer(piece, pieces, discount) {
  const pouch = pieces.find(item => item.id === pouchId);
  const related = pouchOffer(piece,pieces);
  if (!related?.photo || piece.legacy || pouch?.legacy ||
      !Number.isInteger(discount) || discount <= 0 ||
      !Number.isInteger(piece.price) || piece.price < 50 || pouch.price - discount < 50 ||
      !piece.zones?.some(freeFrance) || !pouch.zones?.some(freeFrance)) return null;
  const image = piece.photos?.[0]?.src;
  if (typeof image !== 'string' || !/^\/(?:media|assets\/atelier)\/[\w.-]+\.(?:webp|jpe?g|png)$/i.test(image)) return null;
  const retail = piece.price + pouch.price;
  return { href: '/l-odeur-du-bois.html?vue=piece&piece=' + encodeURIComponent(piece.id) + '#commander-' + encodeURIComponent(piece.id),
    photos: [(image.startsWith('/media/') ? '/api/creations' : '') + image, related.photo],
    compare: money(retail), total: money(retail - discount), saving: money(discount), revision: pouch.revision };
}

export function renderPairOffer(offer) {
  if (!offer) return '';
  const {href,photos,compare,total,saving}=offer;
  return `<div class="bois-duo"><div class="bois-duo-photos"><img src="${escape(photos[0])}" alt="" width="58" height="58" loading="lazy"><span aria-hidden="true">+</span><img src="${escape(photos[1])}" alt="" width="58" height="58" loading="lazy"></div><div class="bois-duo-copy"><strong>Le bijou et sa pochette</strong><small class="bois-duo-gain">Économisez ${escape(saving)}</small><p><strong>${escape(total)}</strong> au lieu de <s>${escape(compare)}</s> à l’unité</p><a class="action" href="${escape(href)}">Acheter ensemble</a><small>Envoi suivi inclus en France</small></div></div>`;
}
