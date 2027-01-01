// Page de gestion. Aucun secret ici : sans le jeton GitHub du propriétaire, elle ne peut rien modifier.
import { analyserCatalogue, ecrireCatalogue, erreursCatalogue, identifiant } from './format.js';

const DEPOT = 'Hadri2012/hadrishop01', BRANCHE = 'claude/trusting-hypatia-c6efis', FICHIER = 'js/catalogue.js';
// Ces noms servent déjà d'ancres ou d'identifiants dans la page de la boutique.
const RESERVES = ['accueil', 'catalogue', 'commander', 'panier', 'fiche', 'admin'];

const $ = s => document.querySelector(s);
const ech = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const euros = n => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(n);
const copie = v => JSON.parse(JSON.stringify(v));
const session = {
  lire: k => { try { return sessionStorage.getItem(k) ?? ''; } catch { return ''; } },
  ecrire: (k, v) => { try { v ? sessionStorage.setItem(k, v) : sessionStorage.removeItem(k); } catch {} },
};

let jeton = '', sha = '', publie = null, c = null, liens = {};
const photos = new Map();      // chemin → { blob, url } des photos pas encore publiées
let occupe = false;

function avis(texte, erreur = false) {
  $('#avis').textContent = texte;
  $('#avis').className = erreur ? 'erreur' : '';
  $('#avis').hidden = !texte;
}

// ── GitHub ─────────────────────────────────────────────────
async function github(chemin, options = {}) {
  let r;
  try {
    r = await fetch(`https://api.github.com/repos/${DEPOT}${chemin}`, { cache: 'no-store', ...options,
      headers: { Authorization: `Bearer ${jeton}`, Accept: 'application/vnd.github+json', ...(options.body && { 'Content-Type': 'application/json' }) } });
  } catch { throw new Error('GitHub est injoignable. Vérifiez votre connexion.'); }
  if (r.ok) return r.json();
  throw Object.assign(new Error({
    401: 'Jeton GitHub refusé ou expiré.',
    403: 'Ce jeton n’a pas le droit de modifier la boutique (Contents : Read and write).',
    404: 'Dépôt introuvable avec ce jeton : vérifiez qu’il donne accès à hadrishop01.',
    409: 'La boutique a été modifiée ailleurs.', 422: 'La boutique a été modifiée ailleurs.',
  }[r.status] ?? `GitHub a répondu par une erreur (${r.status}).`), { code: r.status });
}
const versBase64 = octets => { let s = ''; for (let i = 0; i < octets.length; i += 32768) s += String.fromCharCode(...octets.subarray(i, i + 32768)); return btoa(s); };
const depuisBase64 = b => new TextDecoder().decode(Uint8Array.from(atob(b.replace(/\s/g, '')), x => x.charCodeAt(0)));
const lireFichier = async f => { const d = await github(`/contents/${f}?ref=${encodeURIComponent(BRANCHE)}`); return { texte: depuisBase64(d.content), sha: d.sha }; };
const ecrireFichier = (f, octets, message, ancien) => github(`/contents/${f}`, { method: 'PUT',
  body: JSON.stringify({ message, branch: BRANCHE, content: versBase64(octets), ...(ancien && { sha: ancien }) }) });

async function charger() {
  const f = await lireFichier(FICHIER);
  publie = analyserCatalogue(f.texte); sha = f.sha; c = copie(publie);
  for (const p of photos.values()) URL.revokeObjectURL(p.url);
  photos.clear();
  await chargerLiens();
}
async function chargerLiens() {
  try { liens = JSON.parse((await lireFichier('js/liens.js')).texte.match(/const LIENS = ([\s\S]*);/)[1]); } catch { liens = {}; }
}

async function connecter(valeur) {
  jeton = valeur.trim();
  try {
    if (!(await github('')).permissions?.push) throw new Error('Ce jeton ne permet pas de modifier la boutique.');
    await charger();
  } catch (e) { jeton = ''; session.ecrire('hadrishop-jeton', ''); avis(e.message, true); return; }
  session.ecrire('hadrishop-jeton', jeton);
  $('#jeton').value = '';
  avis('');
  $('#onglets').hidden = $('#quitter').hidden = false;
  montrer('objets');
  rafraichir();
}
$('#form-connexion').addEventListener('submit', async e => {
  e.preventDefault();
  const b = e.target.querySelector('button'); b.disabled = true;
  await connecter($('#jeton').value);
  b.disabled = false;
});
$('#quitter').addEventListener('click', () => {
  if (modifie() && !$('#quitter').dataset.sur) {
    $('#quitter').dataset.sur = 1; $('#quitter').textContent = 'Quitter sans publier ?'; return;
  }
  session.ecrire('hadrishop-jeton', ''); session.ecrire('hadrishop-cle', '');
  c = publie = null;
  location.reload();
});

function montrer(vue) {
  for (const s of document.querySelectorAll('main > section')) s.hidden = s.id !== vue;
  for (const b of document.querySelectorAll('#onglets button')) b.dataset.vue === vue ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current');
  if (vue === 'commandes' && session.lire('hadrishop-cle') && $('#bloc-commandes').hidden) commandes(session.lire('hadrishop-cle'));
}
$('#onglets').addEventListener('click', e => { if (e.target.dataset.vue) montrer(e.target.dataset.vue); });

// ── Liste des objets ───────────────────────────────────────
const source = p => photos.get(p.photo)?.url ?? `../${p.photo}`;
function dessinerVue(div, p) {
  const f = c.FILAMENTS[p.couleurs[0]] ?? Object.values(c.FILAMENTS)[0];
  div.style.background = f.fond;
  div.innerHTML = p.photo ? `<img alt="" src="${ech(source(p))}">` : '<canvas width="300" height="300"></canvas>';
  if (!p.photo) vignette(div.firstChild, p.forme, f.teinte);
}
const modifie = () => !!c && JSON.stringify(c) !== JSON.stringify(publie);

function rafraichir() {
  $('#liste').innerHTML = c.PRODUITS.map((p, i) => `<li>
    <div class="vue"></div>
    <div><b>${ech(p.nom)}</b><span>${euros(p.prix)}${p.poids ? `, ${p.poids} g` : ''}${p.disponible === false ? ', épuisé' : ''}</span>
      ${p.poids ? '' : '<span class="manque">Poids manquant : envoi non calculé</span>'}</div>
    <div class="actions">
      <button type="button" data-a="haut" data-i="${i}" aria-label="Monter ${ech(p.nom)}" ${i ? '' : 'disabled'}>↑</button>
      <button type="button" data-a="bas" data-i="${i}" aria-label="Descendre ${ech(p.nom)}" ${i < c.PRODUITS.length - 1 ? '' : 'disabled'}>↓</button>
      <button type="button" data-a="modifier" data-i="${i}">Modifier</button>
      <button type="button" data-a="supprimer" data-i="${i}">Supprimer</button>
    </div></li>`).join('');
  $('#liste').querySelectorAll('.vue').forEach((d, i) => dessinerVue(d, c.PRODUITS[i]));

  const enVente = publie.PRODUITS.filter(p => p.disponible !== false);
  const actifs = enVente.filter(p => liens[p.id]?.signature === signature(publie.BOUTIQUE, p)).length;
  $('#etat-carte').textContent = `Paiement par carte actif pour ${actifs} objet${actifs > 1 ? 's' : ''} sur ${enVente.length}.`
    + (publie.BOUTIQUE.exemple ? ' Il reste bloqué tant que le catalogue est marqué comme exemple (voir Réglages).' : '');

  $('#email').value = c.BOUTIQUE.email;
  $('#emballage').value = c.BOUTIQUE.emballage;
  $('#dhl').value = dhl()?.prix ?? '';
  $('#vrais').checked = !c.BOUTIQUE.exemple;
  afficherCouleurs();
  barre();
}
function barre() {
  $('#barre').hidden = !modifie();
  $('#resume').textContent = 'Modifications non publiées';
  delete $('#quitter').dataset.sur; $('#quitter').textContent = 'Se déconnecter';
}
$('#liste').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b || occupe) return;
  const i = Number(b.dataset.i), P = c.PRODUITS, a = b.dataset.a;
  if (a === 'modifier') return ouvrir(i);
  if (a === 'supprimer') {
    if (!b.dataset.sur) { b.dataset.sur = 1; b.textContent = 'Confirmer ?'; return; }
    P.splice(i, 1);
  } else { const j = a === 'haut' ? i - 1 : i + 1; [P[i], P[j]] = [P[j], P[i]]; }
  rafraichir();
});

// ── Fiche d'un objet ───────────────────────────────────────
const fenetre = $('#edition');
let index = -1, brouillon = null;
$('#forme').innerHTML = Object.keys(FORMES).map(f => `<option value="${f}">${f[0].toUpperCase() + f.slice(1)}</option>`).join('');

function ouvrir(i) {
  index = i;
  brouillon = i < 0 ? { id: '', nom: '', categorie: '', prix: null, poids: null, forme: 'onde', couleurs: [Object.keys(c.FILAMENTS)[0]], dimensions: '', matiere: 'PLA', description: '' } : copie(c.PRODUITS[i]);
  const b = brouillon;
  $('#titre-edition').textContent = i < 0 ? 'Nouvel objet' : b.nom;
  for (const [s, v] of [['#o-nom', b.nom], ['#categorie', b.categorie], ['#prix', b.prix], ['#poids', b.poids], ['#dimensions', b.dimensions], ['#matiere', b.matiere], ['#description', b.description], ['#forme', b.forme]]) $(s).value = v ?? '';
  $('#categories').innerHTML = [...new Set(c.PRODUITS.map(p => p.categorie))].map(x => `<option value="${ech(x)}">`).join('');
  $('#disponible').checked = b.disponible !== false;
  $('#o-couleurs').innerHTML = Object.entries(c.FILAMENTS).map(([k, f]) => `<label class="bobine" style="--f:${ech(f.teinte)}">
    <input type="checkbox" value="${ech(k)}" ${b.couleurs.includes(k) ? 'checked' : ''}><i></i><span>${ech(f.nom)}</span></label>`).join('');
  $('#erreur-objet').textContent = '';
  $('#photo').value = '';
  apercu();
  fenetre.showModal();
}
function apercu() { dessinerVue($('#apercu'), brouillon); $('#sans-photo').hidden = !brouillon.photo; }
$('#nouveau').addEventListener('click', () => ouvrir(-1));
fenetre.addEventListener('click', e => { if (e.target.closest('.fermer')) fenetre.close(); });
$('#forme').addEventListener('change', e => { brouillon.forme = e.target.value; apercu(); });
$('#o-couleurs').addEventListener('change', e => {
  const k = e.target.value;
  brouillon.couleurs = e.target.checked ? [...brouillon.couleurs, k] : brouillon.couleurs.filter(x => x !== k);
  if (brouillon.couleurs.length) apercu();
});
$('#sans-photo').addEventListener('click', () => { delete brouillon.photo; apercu(); });
$('#photo').addEventListener('change', async e => {
  const f = e.target.files[0];
  if (!f) return;
  try {
    // Recadrée en carré et réduite ; les données cachées (lieu, appareil) disparaissent au passage.
    const im = await createImageBitmap(f), l = Math.min(im.width, im.height), t = Math.min(1200, l);
    const k = Object.assign(document.createElement('canvas'), { width: t, height: t }), x = k.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, t, t);
    x.drawImage(im, (im.width - l) / 2, (im.height - l) / 2, l, l, 0, 0, t, t);
    const blob = await new Promise(r => k.toBlob(r, 'image/jpeg', 0.85));
    const chemin = `photos/${crypto.randomUUID()}.jpg`;
    photos.set(chemin, { blob, url: URL.createObjectURL(blob) });
    brouillon.photo = chemin;
    $('#erreur-objet').textContent = '';
    apercu();
  } catch { $('#erreur-objet').textContent = 'Cette photo ne peut pas être lue. Essayez en JPEG ou en PNG.'; }
});
$('#form-objet').addEventListener('submit', e => {
  e.preventDefault();
  const b = brouillon, v = s => $(s).value.trim();
  Object.assign(b, { nom: v('#o-nom'), categorie: v('#categorie'), prix: Number(v('#prix')), poids: v('#poids') ? Number(v('#poids')) : null, dimensions: v('#dimensions'), matiere: v('#matiere'), description: v('#description') });
  if ($('#disponible').checked) delete b.disponible; else b.disponible = false;
  if (!b.id) b.id = identifiant(b.nom, [...RESERVES, ...c.PRODUITS.map(p => p.id)]);
  const P = [...c.PRODUITS];
  if (index < 0) P.push(b); else P[index] = b;
  const err = erreursCatalogue({ ...c, PRODUITS: [b] }, Object.keys(FORMES));
  if (err.length) { if (index < 0) b.id = ''; $('#erreur-objet').textContent = err[0]; return; }
  c.PRODUITS = P;
  fenetre.close();
  rafraichir();
});

// ── Réglages ───────────────────────────────────────────────
const dhl = () => c.BOUTIQUE.livraisons.find(l => l.id === 'dhl');
$('#form-reglages').addEventListener('submit', e => e.preventDefault());
$('#form-reglages').addEventListener('input', () => {
  c.BOUTIQUE.email = $('#email').value.trim();
  c.BOUTIQUE.emballage = $('#emballage').value === '' ? null : Number($('#emballage').value);
  if (dhl()) dhl().prix = $('#dhl').value === '' ? null : Number($('#dhl').value);
  c.BOUTIQUE.exemple = !$('#vrais').checked;
  barre();
});
function afficherCouleurs() {
  $('#couleurs').innerHTML = Object.entries(c.FILAMENTS).map(([k, f]) => {
    const n = c.PRODUITS.filter(p => p.couleurs.includes(k)).length;
    return `<li data-k="${ech(k)}"><input type="text" data-c="nom" value="${ech(f.nom)}" maxlength="30" aria-label="Nom de la couleur">
      <label>Filament <input type="color" data-c="teinte" value="${ech(f.teinte)}"></label>
      <label>Fond <input type="color" data-c="fond" value="${ech(f.fond)}"></label>
      <span class="actions"><button type="button" ${n ? 'disabled' : ''}>${n ? `Utilisée par ${n} objet${n > 1 ? 's' : ''}` : 'Supprimer'}</button></span></li>`;
  }).join('');
}
$('#couleurs').addEventListener('input', e => { c.FILAMENTS[e.target.closest('li').dataset.k][e.target.dataset.c] = e.target.value; barre(); });
$('#couleurs').addEventListener('click', e => { if (e.target.tagName === 'BUTTON') { delete c.FILAMENTS[e.target.closest('li').dataset.k]; rafraichir(); } });
$('#nouvelle-couleur').addEventListener('click', () => {
  let n = 1; while (c.FILAMENTS[`couleur${n}`]) n++;
  c.FILAMENTS[`couleur${n}`] = { nom: 'Nouvelle couleur', teinte: '#8844cc', fond: '#ffe08a' };
  rafraichir();
});

// ── Publication ────────────────────────────────────────────
$('#annuler').addEventListener('click', () => { if (!occupe) { c = copie(publie); rafraichir(); } });
$('#publier').addEventListener('click', async () => {
  const err = erreursCatalogue(c, Object.keys(FORMES));
  if (err.length) return avis(err[0], true);
  occupe = true; $('#publier').disabled = $('#annuler').disabled = true;
  document.querySelector('main').inert = true;
  avis('Publication en cours…');
  try {
    if ((await lireFichier(FICHIER)).sha !== sha) throw Object.assign(new Error(), { code: 409 });
    for (const p of c.PRODUITS) {
      const ph = photos.get(p.photo);
      if (!ph || ph.envoyee) continue;
      await ecrireFichier(p.photo, new Uint8Array(await ph.blob.arrayBuffer()), `Photo : ${p.nom}`);
      ph.envoyee = true;
    }
    const r = await ecrireFichier(FICHIER, new TextEncoder().encode(ecrireCatalogue(c)), 'Catalogue modifié depuis la page de gestion', sha);
    sha = r.content.sha; publie = copie(c);
    avis('Publié. La boutique se met à jour dans quelques minutes.');
  } catch (e) {
    avis([409, 422].includes(e.code) ? 'La boutique a été modifiée ailleurs entre-temps. Rien n’a été remplacé : rechargez cette page, puis refaites vos changements.' : e.message, true);
  }
  occupe = false; $('#publier').disabled = $('#annuler').disabled = false;
  document.querySelector('main').inert = false;
  rafraichir();
});
addEventListener('beforeunload', e => { if (modifie()) e.preventDefault(); });

// ── Commandes payées, lues dans Stripe et jamais enregistrées ──
let dernier = '';
async function commandes(cle, suite = false) {
  if (!/^rk_(live|test)_\w+$/.test(cle)) return avis('Utilisez une clé limitée, qui commence par rk_.', true);
  const q = new URLSearchParams({ limit: 50, status: 'complete' });
  for (const x of ['data.line_items', 'data.shipping_cost.shipping_rate']) q.append('expand[]', x);
  if (suite) q.set('starting_after', dernier);
  let d;
  try {
    const r = await fetch(`https://api.stripe.com/v1/checkout/sessions?${q}`, { cache: 'no-store', headers: { Authorization: `Bearer ${cle}` } });
    d = await r.json();
    if (!r.ok) throw new Error(`Stripe refuse : ${d.error?.message ?? r.status}`);
  } catch (e) {
    session.ecrire('hadrishop-cle', '');
    $('#form-stripe').hidden = false; $('#bloc-commandes').hidden = true;
    return avis(e instanceof TypeError ? 'Stripe est injoignable. Vérifiez votre connexion.' : e.message, true);
  }
  session.ecrire('hadrishop-cle', cle);
  $('#cle').value = '';
  avis('');
  $('#form-stripe').hidden = true; $('#bloc-commandes').hidden = false;
  const html = d.data.filter(s => s.payment_status === 'paid').map(carteCommande).join('');
  if (suite) $('#liste-commandes').insertAdjacentHTML('beforeend', html);
  else $('#liste-commandes').innerHTML = html || '<li>Aucune commande payée pour l’instant.</li>';
  dernier = d.data.at(-1)?.id ?? '';
  $('#suite').hidden = !d.has_more;
}
function carteCommande(s) {
  const champ = k => { const f = s.custom_fields?.find(f => f.key === k); return f?.dropdown?.value ?? f?.text?.value ?? ''; };
  const couleur = champ('couleur'), l = s.collected_information?.shipping_details, a = l?.address, cl = s.customer_details ?? {};
  const remise = s.shipping_cost?.shipping_rate?.display_name ?? s.metadata?.remise;
  const lignes = [
    ['Remise', remise],
    ['Point bpost souhaité', champ('pointbpost') || s.metadata?.point],
    ['Adresse', a && [l.name, a.line1, a.line2, `${a.postal_code ?? ''} ${a.city ?? ''}`.trim(), a.country].filter(Boolean).join(', ')],
    [a ? 'Indications' : 'Adresse', s.metadata?.adresse], ['Client', cl.name ?? s.metadata?.nom], ['E-mail', cl.email], ['Téléphone', cl.phone], ['Message', s.metadata?.message],
  ].filter(x => x[1]);
  // La page Stripe ne sait pas refuser un code postal : on signale une livraison gratuite hors zone.
  const local = c.BOUTIQUE.livraisons.find(l => l.codePostal), horsZone = local && s.metadata?.remise === 'retrait' && a?.postal_code?.trim() !== local.codePostal;
  return `<li><h2><span>${new Date(s.created * 1000).toLocaleString('fr-BE', { dateStyle: 'long', timeStyle: 'short' })}</span><span>${euros(s.amount_total / 100)}</span></h2>
    ${s.livemode ? '' : '<p class="essai"><b>Paiement de test</b></p>'}
    ${horsZone ? `<p class="essai"><b>Attention : livraison gratuite payée pour une adresse hors de ${ech(local.codePostal)}. Contactez le client avant de livrer.</b></p>` : ''}
    <p><strong>${(s.line_items?.data ?? []).map(i => `${i.quantity} × ${ech(i.description)}${couleur ? `, ${ech(c.FILAMENTS[couleur]?.nom ?? couleur)}` : ''}`).join('<br>')}</strong></p>
    <dl>${lignes.map(([k, v]) => `<dt>${k}</dt><dd>${ech(v)}</dd>`).join('')}</dl>
    ${s.payment_intent ? `<p><a href="https://dashboard.stripe.com/${s.livemode ? '' : 'test/'}payments/${ech(s.payment_intent)}" target="_blank" rel="noopener">Voir dans Stripe</a></p>` : ''}</li>`;
}
$('#form-stripe').addEventListener('submit', async e => {
  e.preventDefault();
  const b = e.target.querySelector('button'); b.disabled = true;
  await commandes($('#cle').value.trim());
  b.disabled = false;
});
$('#actualiser').addEventListener('click', () => commandes(session.lire('hadrishop-cle')));
$('#suite').addEventListener('click', () => commandes(session.lire('hadrishop-cle'), true));

if (session.lire('hadrishop-jeton')) connecter(session.lire('hadrishop-jeton'));
