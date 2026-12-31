import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import Stripe from 'stripe';
import { creerServeur, lireCatalogue, preparerSession } from '../serveur.js';

const catalogue = lireCatalogue();
const bon = { panier: [{ id: 'fusee', couleur: 'noir', n: 2 }], livraison: 'main-propre', nom: 'Test', email: 'a@example.com' };
const ouvrir = s => new Promise(r => s.listen(0, '127.0.0.1', () => r(s.address().port)));

test('le prix vient du catalogue, pas du navigateur', () => {
  const s = preparerSession(catalogue, 'https://x.fr', { ...bon, panier: [{ ...bon.panier[0], prix: 0.01 }] });
  assert.equal(s.line_items[0].price_data.unit_amount, 1400);
  assert.equal(s.line_items[0].quantity, 2);
  assert.equal(s.shipping_address_collection, undefined);
});
test('un envoi tarifé ajoute les frais et demande l’adresse', () => {
  const c = lireCatalogue();
  c.BOUTIQUE.livraisons[1].prix = 4.99;
  const s = preparerSession(c, 'https://x.fr', { ...bon, livraison: 'envoi' });
  assert.equal(s.shipping_options[0].shipping_rate_data.fixed_amount.amount, 499);
  assert.deepEqual(s.shipping_address_collection.allowed_countries, ['FR']);
});
test('les paniers invalides sont refusés', () => {
  const l = bon.panier[0], refuse = c => assert.throws(() => preparerSession(catalogue, '', c));
  for (const panier of [[], null, [{ ...l, n: 0 }], [{ ...l, n: -1 }], [{ ...l, n: 1.5 }], [{ ...l, n: 21 }], [{ ...l, id: 'x' }], [{ ...l, couleur: 'x' }], [null], [l, l]]) refuse({ ...bon, panier });
  refuse({ ...bon, livraison: 'envoi' });   // frais à confirmer
  refuse({ ...bon, livraison: 'x' });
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
  for (const p of ['/.env', '/serveur.js', '/package.json', '/js/..%2f.env', '/js/%2e%2e/serveur.js', '/photos/x.jpg', '/%zz']) assert.equal((await fetch(u + p)).status, 404, p);
});
