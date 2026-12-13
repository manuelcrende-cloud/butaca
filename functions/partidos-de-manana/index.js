import { onRequest as hoy } from '../partidos-de-hoy/[[pais]].js';
// "Partidos de mañana" (hora argentina): misma página que la de hoy, un día después.
export const onRequest = ctx => hoy({ ...ctx, params: { pais: 'manana' } });
