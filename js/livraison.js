// Calcul des frais d'envoi, partagé par le site, le serveur et les liens Stripe.
//
// Tarifs bpost 2027, colis en Belgique, étiquette achetée en ligne, offre Standard.
// Source : https://www.bpost.be/fr/tarifs-particuliers (relevé le 1er janvier 2027).
// bpost change ses prix en général chaque 1er janvier : mettez ce tableau à jour.
const BPOST = [
  { max: 2000, point: 5.60, domicile: 7.40 },    // poids maximal en grammes, prix en euros
  { max: 5000, point: 5.80, domicile: 8.20 },
  { max: 10000, point: 6.20, domicile: 9.00 },
];

const codeValide = cp => /^[1-9]\d{3}$/.test(cp);   // code postal belge
// Le code postal décide : la livraison locale si elle existe, sinon bpost.
function modesPour(boutique, cp) {
  if (!codeValide(cp)) return [];
  const local = boutique.livraisons.filter(l => l.codePostal === cp);
  return local.length ? local : boutique.livraisons.filter(l => !l.codePostal);
}

// La livraison locale n'existe que si le code postal ET la commune correspondent.
const lettres = t => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]/g, '');
function erreurAdresse(boutique, cp, commune) {
  const l = boutique.livraisons.find(l => l.codePostal && (l.codePostal === cp) !== (lettres(l.commune) === lettres(commune)));
  return l ? `Le code postal ${l.codePostal} et la commune de ${l.commune} vont ensemble : vérifiez votre adresse.` : '';
}

// Poids du colis en grammes, emballage compris ; null si un poids manque.
const poidsColis = (boutique, articles) => articles.every(a => a.produit.poids > 0)
  ? articles.reduce((s, a) => s + a.produit.poids * a.n, boutique.emballage) : null;

// Frais en euros, ou null s'ils sont à confirmer (poids inconnu ou plus de 10 kg).
function fraisEnvoi(boutique, mode, articles) {
  if (!mode.bpost) return mode.prix ?? null;
  const g = poidsColis(boutique, articles);
  return (g !== null && BPOST.find(t => g <= t.max)?.[mode.bpost]) || null;
}

// Ce que contient le lien de paiement Stripe d'un produit. Le port y est fixe :
// la quantité est donc limitée à ce qui tient dans la même tranche de poids.
function offreLien(boutique, p) {
  const un = poidsColis(boutique, [{ produit: p, n: 1 }]);
  const tranche = un !== null && BPOST.find(t => un <= t.max);
  return {
    nom: p.nom, prix: p.prix, couleurs: [...p.couleurs],
    max: tranche ? Math.min(20, Math.floor((tranche.max - boutique.emballage) / p.poids)) : 20,
    envois: tranche ? boutique.livraisons.filter(l => l.bpost).map(l => [l.nom, tranche[l.bpost]]) : [],
    retrait: boutique.livraisons.filter(l => l.codePostal).map(l => [l.nom, l.prix, `${l.codePostal} ${l.commune}`]),
  };
}
// Un lien n'est affiché que s'il correspond encore au catalogue.
const signature = (boutique, p) => JSON.stringify(offreLien(boutique, p));
