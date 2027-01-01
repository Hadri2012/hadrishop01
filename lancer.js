import Stripe from 'stripe';
import { creerServeur, lireCatalogue } from './serveur.js';

const { STRIPE_SECRET_KEY: cle, URL_SITE, RAILWAY_PUBLIC_DOMAIN, PORT = 3000 } = process.env;
const catalogue = lireCatalogue();

// Pas de vrai argent pour des produits d'exemple : le site s'ouvre, mais sans paiement.
const refusee = /^[sr]k_live_/.test(cle ?? '') && catalogue.BOUTIQUE.exemple;
if (refusee) console.error('Clé Stripe réelle ignorée : le catalogue est encore celui d’exemple (BOUTIQUE.exemple dans js/catalogue.js).');
const actif = !!cle && !refusee;
const site = (URL_SITE || (RAILWAY_PUBLIC_DOMAIN && `https://${RAILWAY_PUBLIC_DOMAIN}`) || `http://localhost:${PORT}`).replace(/\/+$/, '');

creerServeur({ catalogue, site, stripe: actif ? new Stripe(cle) : null }).listen(PORT, () =>
  console.log(`Hadrishop : ${site}, paiement ${actif ? 'activé' : 'désactivé'}`));
