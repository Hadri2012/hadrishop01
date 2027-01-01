// Crée les liens de paiement Stripe des produits et les note dans js/liens.js.
// Relancez-le après tout changement de prix, de couleur ou de poids :
// seuls les liens dépassés sont remplacés, et les anciens sont désactivés.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import Stripe from 'stripe';
import { lireCatalogue } from './serveur.js';

const centimes = e => Math.round(e * 100);

export function parametresLien(offre, p, FILAMENTS, type, prixStripe, tarifs) {
  return {
    line_items: [{ price: prixStripe, quantity: 1, ...(offre.max > 1 && { adjustable_quantity: { enabled: true, minimum: 1, maximum: offre.max } }) }],
    custom_fields: [
      { key: 'couleur', label: { type: 'custom', custom: 'Couleur' }, type: 'dropdown',
        dropdown: { options: offre.couleurs.map(c => ({ value: c, label: FILAMENTS[c].nom })) } },
      ...(type === 'envoi' ? [{ key: 'pointbpost', label: { type: 'custom', custom: 'Point bpost souhaité (si point d’enlèvement)' }, type: 'text', optional: true }] : [
        { key: 'rue', label: { type: 'custom', custom: 'Rue et numéro' }, type: 'text', text: { maximum_length: 150 } },
        { key: 'commune', label: { type: 'custom', custom: 'Commune de livraison' }, type: 'dropdown',
          dropdown: { options: [{ value: 'locale', label: offre.retrait[0][2] }] } },
      ]),
    ],
    shipping_options: tarifs.map(shipping_rate => ({ shipping_rate })),
    // Stripe ne sait pas limiter un code postal. En livraison locale, la page ne demande donc que
    // la rue, et la seule commune possible est celle de la boutique.
    ...(type === 'envoi' ? { shipping_address_collection: { allowed_countries: ['BE'] } } : {
      custom_text: { submit: { message: `Livraison uniquement à ${offre.retrait[0][2]}. Le rendez-vous est fixé par e-mail.` } },
      phone_number_collection: { enabled: true },
    }),
    after_completion: { type: 'hosted_confirmation', hosted_confirmation: { custom_message: 'Merci, votre commande est enregistrée. Vous serez contacté par e-mail.' } },
    metadata: { produit: p.id, remise: type },
    payment_intent_data: { description: `${p.nom} (${type === 'envoi' ? 'envoi bpost' : offre.retrait[0][0]})`, metadata: { produit: p.id, remise: type } },
  };
}

export async function synchroniser(stripe, catalogue, anciens) {
  const { BOUTIQUE, FILAMENTS, PRODUITS, offreLien, signature } = catalogue;
  if (BOUTIQUE.exemple && (await stripe.balance.retrieve()).livemode !== false)
    throw Object.assign(new Error('Aucun lien créé : compte Stripe réel et catalogue d’exemple. Mettez vos vrais produits, puis cochez « vrais objets » dans les réglages de /admin/.'), { exemple: true });
  const nouveaux = {}, perimes = [], tarifs = new Map();
  const tarif = async ([nom, prix]) => {
    const cle = nom + prix;
    if (!tarifs.has(cle)) tarifs.set(cle, (await stripe.shippingRates.create({
      display_name: nom, type: 'fixed_amount', fixed_amount: { amount: centimes(prix), currency: 'eur' } })).id);
    return tarifs.get(cle);
  };
  for (const p of PRODUITS) {
    if (p.disponible === false) continue;
    const s = signature(BOUTIQUE, p), ancien = anciens[p.id];
    if (ancien?.signature === s) { nouveaux[p.id] = ancien; continue; }
    const offre = offreLien(BOUTIQUE, p), entree = { signature: s, ids: [] };
    const prix = (await stripe.prices.create({ currency: 'eur', unit_amount: centimes(p.prix), product_data: { name: p.nom } })).id;
    for (const type of ['envoi', 'retrait']) {
      const modes = type === 'envoi' ? offre.envois : offre.retrait;
      if (!modes.length) continue;
      const ids = [];
      for (const e of modes) ids.push(await tarif(e));
      const lien = await stripe.paymentLinks.create(parametresLien(offre, p, FILAMENTS, type, prix, ids));
      entree[type] = lien.url; entree.ids.push(lien.id);
    }
    nouveaux[p.id] = entree;
  }
  for (const [id, a] of Object.entries(anciens)) if (nouveaux[id] !== a) perimes.push(...a.ids);
  return { nouveaux, perimes };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const cle = process.env.STRIPE_SECRET_KEY;
    if (!cle) throw new Error('STRIPE_SECRET_KEY absente (voir .env.exemple).');
    const stripe = new Stripe(cle, { httpClient: Stripe.createFetchHttpClient() });
    const catalogue = lireCatalogue();
    const { nouveaux, perimes } = await synchroniser(stripe, catalogue, catalogue.LIENS);
    writeFileSync(join(import.meta.dirname, 'js/liens.js'),
      `// Fichier créé par « npm run liens ». Ne pas modifier à la main.\nconst LIENS = ${JSON.stringify(nouveaux, null, 2)};\n`);
    for (const id of perimes) await stripe.paymentLinks.update(id, { active: false });
    console.log(`${Object.keys(nouveaux).length} produits avec lien, ${perimes.length} anciens liens désactivés.`);
  } catch (e) { console.error(e.message); process.exit(e.exemple ? 0 : 1); }
}
