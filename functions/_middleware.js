// Un solo dominio para Google: www.butacadeportes.com → butacadeportes.com (redirección permanente)
export async function onRequest({ request, next }) {
  const u = new URL(request.url);
  if (u.hostname === 'www.butacadeportes.com') { u.hostname = 'butacadeportes.com'; u.protocol = 'https:'; return Response.redirect(u.toString(), 301); }
  return next();
}
