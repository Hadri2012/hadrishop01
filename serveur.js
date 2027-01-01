// Sert le site et crée les paiements Stripe.
// Le navigateur n'envoie que des identifiants et des quantités :
// les prix viennent toujours de js/catalogue.js, lu ici.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import vm from 'node:vm';

const RACINE = import.meta.dirname;
const MAX = 20;
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp',
};

export const lireCatalogue = () =>
  vm.runInNewContext(['catalogue', 'livraison', 'liens'].map(f => readFileSync(join(RACINE, `js/${f}.js`), 'utf8')).join('\n')
    + ';({ BOUTIQUE, FILAMENTS, PRODUITS, LIENS, fraisEnvoi, modesPour, erreurAdresse, offreLien, signature })');

class Refus extends Error {}
const centimes = euros => Math.round(euros * 100);
const court = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : '');

// Transforme un panier reçu en paramètres de session Stripe Checkout.
export function preparerSession({ BOUTIQUE, FILAMENTS, PRODUITS, fraisEnvoi, modesPour, erreurAdresse }, site, corps) {
  if (!Array.isArray(corps?.panier) || !corps.panier.length || corps.panier.length > 100) throw new Refus('Panier vide ou invalide.');
  const vus = new Set(), articles = [];
  const line_items = corps.panier.map(l => {
    const p = PRODUITS.find(p => p.id === l?.id);
    if (!p || !p.couleurs.includes(l.couleur)) throw new Refus('Un article du panier n’existe plus.');
    if (p.disponible === false) throw new Refus(`${p.nom} est épuisé.`);
    if (!Number.isInteger(l.n) || l.n < 1 || l.n > MAX) throw new Refus('Quantité invalide.');
    const cle = `${p.id}/${l.couleur}`;
    if (vus.has(cle)) throw new Refus('Panier invalide.');
    vus.add(cle);
    articles.push({ produit: p, n: l.n });
    return {
      quantity: l.n,
      price_data: {
        currency: 'eur',
        unit_amount: centimes(p.prix),
        product_data: { name: `${p.nom}, ${FILAMENTS[l.couleur].nom}`, metadata: { produit: p.id, couleur: l.couleur } },
      },
    };
  });
  const rue = court(corps.rue, 150), commune = court(corps.commune, 80), codePostal = court(corps.codePostal, 10);
  if (!rue || !commune || !modesPour(BOUTIQUE, codePostal).length) throw new Refus('Indiquez une adresse complète en Belgique.');
  const erreur = erreurAdresse(BOUTIQUE, codePostal, commune);
  if (erreur) throw new Refus(erreur);
  const mode = modesPour(BOUTIQUE, codePostal).find(l => l.id === corps.livraison);
  if (!mode) throw new Refus('Ce mode de livraison n’est pas proposé à ce code postal.');
  const frais = fraisEnvoi(BOUTIQUE, mode, articles);
  if (frais === null) throw new Refus('Les frais de ce mode de remise sont à confirmer : commandez par e-mail.');

  const metadata = { remise: mode.nom, adresse: `${rue}, ${codePostal} ${commune}, Belgique` };
  const nom = court(corps.nom, 80), message = court(corps.message, 500), email = court(corps.email, 254);
  if (nom) metadata.nom = nom;
  if (message) metadata.message = message;
  const point = mode.bpost === 'point' && court(corps.point, 120);
  if (point) metadata.point = point;
  return {
    mode: 'payment',
    locale: 'fr',
    line_items,
    metadata,
    payment_intent_data: { metadata },   // visible aussi sur la page du paiement
    ...(email && { customer_email: email }),
    shipping_options: [{ shipping_rate_data: {
      type: 'fixed_amount', display_name: mode.nom, fixed_amount: { amount: centimes(frais), currency: 'eur' },
    } }],
    success_url: `${site}/?paiement={CHECKOUT_SESSION_ID}`,
    cancel_url: `${site}/?paiement=annule`,
  };
}

async function lireCorps(req) {
  let texte = '';
  for await (const bout of req.setEncoding('utf8')) {
    texte += bout;
    if (texte.length > 20000) throw new Refus('Demande trop longue.');
  }
  try { return JSON.parse(texte); } catch { throw new Refus('Demande illisible.'); }
}

export function creerServeur({ catalogue, site, stripe }) {
  return createServer(async (req, res) => {
    const json = (code, v) => {
      res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(v));
    };
    try {
      const { pathname, searchParams } = new URL(req.url, 'http://x');
      if (pathname === '/api/config') return json(200, { paiement: !!stripe });

      if (pathname === '/api/paiement') {
        if (!stripe) return json(503, { erreur: 'Le paiement en ligne n’est pas activé.' });
        if (req.method === 'POST') {
          if (!/^application\/json/.test(req.headers['content-type'] ?? '')) throw new Refus('Demande illisible.');
          const session = await stripe.checkout.sessions.create(preparerSession(catalogue, site, await lireCorps(req)));
          return json(200, { url: session.url });
        }
        // Au retour du client, on demande à Stripe si c'est vraiment payé.
        const id = searchParams.get('id') ?? '';
        if (!/^cs_\w{1,200}$/.test(id)) throw new Refus('Paiement inconnu.');
        const session = await stripe.checkout.sessions.retrieve(id);
        return json(200, { paye: session.payment_status === 'paid' });
      }

      if (pathname === '/admin') { res.writeHead(302, { Location: '/admin/' }); return res.end(); }
      const chemin = pathname.endsWith('/') ? pathname + 'index.html' : decodeURIComponent(pathname);
      const type = TYPES[extname(chemin).toLowerCase()];
      if (!type || !/^\/((admin\/)?index\.html|(admin|css|js|fonts|photos)\/[\w-][\w.-]*)$/.test(chemin)) return json(404, { erreur: 'Page introuvable.' });
      const contenu = await readFile(join(RACINE, chemin));
      res.writeHead(200, { 'Content-Type': type, 'X-Content-Type-Options': 'nosniff' });
      res.end(contenu);
    } catch (e) {
      if (e instanceof Refus) return json(400, { erreur: e.message });
      if (e.code === 'ENOENT' || e instanceof URIError) return json(404, { erreur: 'Page introuvable.' });
      console.error(e.type ?? '', e.message);
      json(502, { erreur: 'Le paiement est momentanément indisponible. Réessayez ou commandez par e-mail.' });
    }
  });
}
