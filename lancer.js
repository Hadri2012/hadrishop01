import Stripe from 'stripe';
import { creerServeur, lireCatalogue } from './serveur.js';

const { STRIPE_SECRET_KEY: cle, URL_SITE, RAILWAY_PUBLIC_DOMAIN, PORT = 3000 } = process.env;
const catalogue = lireCatalogue();

if (/^[sr]k_live_/.test(cle ?? '') && catalogue.BOUTIQUE.exemple) {
  console.error('Clé Stripe réelle refusée : le catalogue est encore celui d’exemple (BOUTIQUE.exemple dans js/catalogue.js).');
  process.exit(1);
}
const site = (URL_SITE || (RAILWAY_PUBLIC_DOMAIN && `https://${RAILWAY_PUBLIC_DOMAIN}`) || `http://localhost:${PORT}`).replace(/\/+$/, '');

creerServeur({ catalogue, site, stripe: cle ? new Stripe(cle) : null }).listen(PORT, () =>
  console.log(`Hadrishop : ${site}, paiement ${cle ? 'activé' : 'désactivé (STRIPE_SECRET_KEY absente)'}`));
