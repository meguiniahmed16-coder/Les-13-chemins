const pouchId = '2663c360-2b0a-472e-9e7c-c0b73e708212';
const jewelry = /^(bague|pendentif|boucles d[’']oreilles|bracelet|collier|chapelet)(?:\s|$)/i;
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
