export default function redirectLegacyVoyage(request) {
  const url = new URL(request.url);
  if (url.pathname !== '/jeu.html') return;
  url.pathname = '/jeu/';
  return Response.redirect(url, 301);
}
