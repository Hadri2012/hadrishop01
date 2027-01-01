// Lecture et écriture de js/catalogue.js, et contrôle de son contenu.
const DEBUT = 'const CATALOGUE = ', FIN = ';\n\nconst { BOUTIQUE, FILAMENTS, PRODUITS } = CATALOGUE;\n';

export const ecrireCatalogue = c =>
  `// Catalogue de la boutique, géré depuis la page /admin/.\n// La partie entre accolades doit rester du JSON valide.\n${DEBUT}${JSON.stringify(c, null, 2)}${FIN}`;

export function analyserCatalogue(texte) {
  const i = texte.indexOf(DEBUT), j = texte.lastIndexOf(FIN);
  if (i < 0 || j < 0) throw new Error('Le fichier js/catalogue.js n’a pas le format attendu.');
  return JSON.parse(texte.slice(i + DEBUT.length, j));
}

export const identifiant = (nom, pris) => {
  const base = nom.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/g, 'oe').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50) || 'objet';
  let id = base;
  for (let n = 2; pris.includes(id); n++) id = `${base}-${n}`;
  return id;
};

const centimesExacts = v => Number.isFinite(v) && Math.abs(v * 100 - Math.round(v * 100)) < 1e-6;
export function erreursCatalogue({ BOUTIQUE, FILAMENTS, PRODUITS }, formes) {
  const e = [], ids = new Set();
  if (BOUTIQUE.email && !/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(BOUTIQUE.email)) e.push('L’adresse e-mail n’est pas valide.');
  if (!Number.isInteger(BOUTIQUE.emballage) || BOUTIQUE.emballage < 0) e.push('Le poids de l’emballage doit être un nombre entier de grammes.');
  for (const l of BOUTIQUE.livraisons) if (l.prix != null && !(centimesExacts(l.prix) && l.prix >= 0)) e.push(`${l.nom} : prix invalide.`);
  for (const [k, f] of Object.entries(FILAMENTS)) {
    if (!/^[a-z0-9]+$/.test(k) || !f.nom) e.push(`Couleur « ${k} » : nom manquant.`);
    if (![f.teinte, f.fond].every(c => /^#[0-9a-f]{6}$/i.test(c))) e.push(`Couleur « ${f.nom} » : teinte invalide.`);
  }
  if (!PRODUITS.length) e.push('Il faut au moins un objet.');
  for (const p of PRODUITS) {
    const n = p.nom || p.id;
    if (!/^[a-z0-9-]+$/.test(p.id) || ids.has(p.id)) e.push(`${n} : identifiant invalide ou en double.`);
    ids.add(p.id);
    if (!p.nom) e.push('Un objet n’a pas de nom.');
    if (!p.categorie) e.push(`${n} : catégorie manquante.`);
    if (!centimesExacts(p.prix) || p.prix < 0.5) e.push(`${n} : le prix doit être d’au moins 0,50 €, avec deux décimales au plus.`);
    if (p.poids != null && !(Number.isInteger(p.poids) && p.poids > 0)) e.push(`${n} : le poids doit être un nombre entier de grammes.`);
    if (!p.couleurs?.length || p.couleurs.some(c => !FILAMENTS[c])) e.push(`${n} : choisissez au moins une couleur existante.`);
    if (!formes.includes(p.forme)) e.push(`${n} : dessin inconnu.`);
    if (p.photo && !/^photos\/[\w-][\w.-]*\.(jpe?g|png|webp)$/i.test(p.photo)) e.push(`${n} : photo invalide.`);
  }
  return e;
}
