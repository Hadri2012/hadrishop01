import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import Stripe from 'stripe';
import { synchroniser } from '../liens-stripe.js';
import { analyserCatalogue, ecrireCatalogue, erreursCatalogue, identifiant } from '../admin/format.js';
import { versionner } from '../version.js';
import { creerServeur, lireCatalogue, preparerSession } from '../serveur.js';

const catalogue = lireCatalogue();
const bon = { panier: [{ id: 'fusee', couleur: 'noir', n: 2 }], livraison: 'main-propre', rue: 'Rue Test 1', codePostal: '1435', commune: 'Mont-Saint-Guibert', nom: 'Test', email: 'a@example.com' };
const ouvrir = s => new Promise(r => s.listen(0, '127.0.0.1', () => r(s.address().port)));

test('le prix vient du catalogue, pas du navigateur', () => {
  const s = preparerSession(catalogue, 'https://x.fr', { ...bon, panier: [{ ...bon.panier[0], prix: 0.01 }] });
  assert.equal(s.line_items[0].price_data.unit_amount, 1400);
  assert.equal(s.line_items[0].quantity, 2);
  assert.equal(s.shipping_address_collection, undefined);
});
test('les frais bpost suivent le poids du colis', () => {
  const c = lireCatalogue(), f = c.PRODUITS.find(p => p.id === 'fusee');
  const port = (poids, livraison, n = 1) => {
    f.poids = poids;
    return preparerSession(c, 'https://x.fr', { ...bon, panier: [{ id: 'fusee', couleur: 'noir', n }], livraison, ...(livraison !== 'main-propre' && { codePostal: '1000', commune: 'Bruxelles' }) });
  };
  const montant = (...a) => port(...a).shipping_options[0].shipping_rate_data.fixed_amount.amount;
  // emballage de 200 g compris
  assert.deepEqual([1800, 1801, 4800, 4801, 9800].map(g => montant(g, 'bpost-point')), [560, 580, 580, 620, 620]);
  assert.deepEqual([1800, 1801, 4800, 4801, 9800].map(g => montant(g, 'bpost-domicile')), [740, 820, 820, 900, 900]);
  assert.equal(montant(1000, 'bpost-domicile', 2), 820);
  assert.equal(montant(9000, 'main-propre', 20), 0);
  assert.throws(() => port(9801, 'bpost-point'), /à confirmer/);
  assert.throws(() => port(undefined, 'bpost-point'), /à confirmer/);
  assert.match(port(100, 'bpost-point').metadata.adresse, /^Rue Test 1, 1000 /);
});
test('les liens Stripe suivent le catalogue et refusent les exemples en réel', async () => {
  const c = lireCatalogue(), appels = [];
  let n = 0;
  const creer = type => async p => { appels.push([type, p]); n++; return { id: `${type}_${n}`, url: `https://buy.stripe.com/${n}` }; };
  const faux = livemode => ({ balance: { retrieve: async () => ({ livemode }) }, prices: { create: creer('prix') },
    shippingRates: { create: creer('tarif') }, paymentLinks: { create: creer('lien') } });
  await assert.rejects(synchroniser(faux(true), c, {}), /exemple/);
  assert.equal(appels.length, 0);
  const a = await synchroniser(faux(false), c, {});
  assert.equal(Object.keys(a.nouveaux).length, 9);
  assert.equal(appels.filter(x => x[0] === 'lien').length, 18);
  assert.deepEqual(appels.filter(x => x[0] === 'tarif').map(x => x[1].fixed_amount.amount), [560, 740, 0]);
  assert.ok(appels.filter(x => x[0] === 'lien').every(x => x[1].metadata.remise === 'envoi' ? x[1].shipping_address_collection.allowed_countries[0] === 'BE'
    : !x[1].shipping_address_collection && x[1].custom_fields.length === 3 && x[1].custom_fields[2].dropdown.options[0].label === '1435 Mont-Saint-Guibert'));
  const fusee = appels.find(x => x[0] === 'lien' && x[1].metadata.produit === 'fusee')[1];
  assert.equal(fusee.line_items[0].adjustable_quantity.maximum, 20);   // 20 × 90 g + 200 g = 2 kg
  appels.length = 0;
  c.PRODUITS.find(p => p.id === 'fusee').prix = 15;
  const b = await synchroniser(faux(false), c, a.nouveaux);
  assert.equal(appels.filter(x => x[0] === 'lien').length, 2);
  assert.deepEqual(b.perimes, a.nouveaux.fusee.ids);
});
test('la page de gestion relit ce qu’elle écrit et refuse les erreurs', () => {
  const { BOUTIQUE, FILAMENTS, PRODUITS } = lireCatalogue(), formes = PRODUITS.map(p => p.forme);
  const c = JSON.parse(JSON.stringify({ BOUTIQUE, FILAMENTS, PRODUITS }));
  c.PRODUITS[0].description = 'Piège : "; const CATALOGUE = ${1} </script> é\n\\';
  assert.deepEqual(analyserCatalogue(ecrireCatalogue(c)), c);
  assert.deepEqual(erreursCatalogue(c, formes), []);
  assert.equal(identifiant('Éléphant à bascule !', ['elephant-a-bascule']), 'elephant-a-bascule-2');
  for (const faux of [{ prix: 0 }, { prix: 1.999 }, { prix: null }, { poids: 1.5 }, { couleurs: [] }, { couleurs: ['x'] }, { photo: '../x.jpg' }, { nom: '' }, { id: 'toupie' }])
    assert.ok(erreursCatalogue({ ...c, PRODUITS: [{ ...c.PRODUITS[0], ...faux }, c.PRODUITS[1]] }, formes).length, JSON.stringify(faux));
});
test('les paniers invalides sont refusés', () => {
  const l = bon.panier[0], refuse = c => assert.throws(() => preparerSession(catalogue, '', c));
  for (const panier of [[], null, [{ ...l, n: 0 }], [{ ...l, n: -1 }], [{ ...l, n: 1.5 }], [{ ...l, n: 21 }], [{ ...l, id: 'x' }], [{ ...l, couleur: 'x' }], [null], [l, l]]) refuse({ ...bon, panier });
  refuse({ ...bon, livraison: 'x' });
  refuse({ ...bon, codePostal: '1000' });               // gratuit réservé à 1435
  refuse({ ...bon, commune: 'Bruxelles' });             // 1435 mais autre commune
  refuse({ ...bon, codePostal: '1000', livraison: 'bpost-domicile' });   // Mont-Saint-Guibert mais autre code
  assert.ok(preparerSession(lireCatalogue(), 'https://x.fr', { ...bon, commune: 'MONT SAINT GUIBERT' }));
  refuse({ ...bon, livraison: 'bpost-domicile' });      // 1435 : en main propre
  for (const faux of [{ rue: '' }, { commune: ' ' }, { codePostal: '' }, { codePostal: '14350' }, { codePostal: undefined }]) refuse({ ...bon, ...faux });
  refuse(null);
  const c = lireCatalogue(); c.PRODUITS.find(p => p.id === 'fusee').disponible = false;
  assert.throws(() => preparerSession(c, '', bon), /épuisé/);
});
test('serveur complet, avec un faux Stripe', async t => {
  const recus = [];
  const faux = createServer(async (req, res) => {
    let b = ''; for await (const x of req) b += x;
    recus.push([req.method, req.url, new URLSearchParams(b)]);
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ id: 'cs_test_1', url: 'https://checkout.stripe.com/c/x', payment_status: req.url.endsWith('cs_test_1') ? 'paid' : 'unpaid' }));
  });
  const stripe = new Stripe('sk_test_faux', { host: '127.0.0.1', port: await ouvrir(faux), protocol: 'http' });
  const app = creerServeur({ catalogue, site: 'https://x.fr', stripe }), sans = creerServeur({ catalogue, site: '', stripe: null });
  const u = `http://127.0.0.1:${await ouvrir(app)}`, v = `http://127.0.0.1:${await ouvrir(sans)}`;
  t.after(() => { for (const s of [faux, app, sans]) { s.close(); s.closeAllConnections(); } });
  const poster = (base, corps) => fetch(base + '/api/paiement', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps) });

  assert.deepEqual(await (await poster(u, bon)).json(), { url: 'https://checkout.stripe.com/c/x' });
  assert.equal(recus[0][1], '/v1/checkout/sessions');
  assert.equal(recus[0][2].get('line_items[0][price_data][unit_amount]'), '1400');
  assert.equal(recus[0][2].get('success_url'), 'https://x.fr/?paiement={CHECKOUT_SESSION_ID}');
  assert.equal((await poster(u, { ...bon, panier: [] })).status, 400);
  assert.equal((await poster(v, bon)).status, 503);
  assert.deepEqual(await (await fetch(u + '/api/paiement?id=cs_test_1')).json(), { paye: true });
  assert.deepEqual(await (await fetch(u + '/api/paiement?id=cs_test_2')).json(), { paye: false });
  assert.equal((await fetch(u + '/api/paiement?id=../x')).status, 400);
  assert.equal((await fetch(u + '/')).status, 200);
  assert.equal((await fetch(u + '/admin')).status, 200);
  for (const p of ['/.env', '/serveur.js', '/package.json', '/js/..%2f.env', '/js/%2e%2e/serveur.js', '/photos/x.jpg', '/%zz']) assert.equal((await fetch(u + p)).status, 404, p);
});
test('les pages demandent la bonne version des fichiers', () => {
  for (const [f, avant, apres] of versionner()) {
    assert.ok(avant === apres, `${f} : lancez « npm run version-site »`);
    assert.match(apres, /\?v=\w{10}/);
  }
});
