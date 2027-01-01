{
  const $ = s => document.querySelector(s);
  const ech = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const euros = n => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(n);
  const produit = id => PRODUITS.find(p => p.id === id);
  const calme = matchMedia('(prefers-reduced-motion: reduce)');
  const MAX = 20;

  // Mémoire du navigateur, facultative
  const lire = (cle, defaut) => { try { return JSON.parse(localStorage.getItem(cle)) ?? defaut; } catch { return defaut; } };
  const garder = (cle, v) => { try { localStorage.setItem(cle, JSON.stringify(v)); } catch {} };

  const bobines = (cles, nom, choisi) => cles.map(k => `
    <label class="bobine" style="--f:${FILAMENTS[k].teinte}">
      <input type="radio" name="${nom}" id="${nom}-${k}" value="${k}" ${k === choisi ? 'checked' : ''}>
      <i></i><span>${ech(FILAMENTS[k].nom)}</span>
    </label>`).join('');

  const visuel = (p, taille, attrs = '') => p.photo
    ? `<img src="${ech(p.photo)}" alt="${ech(p.nom)}" ${attrs}>`
    : `<canvas width="${taille}" height="${taille}" data-forme="${p.forme}" role="img" aria-label="${ech('Dessin : ' + p.nom)}" ${attrs}></canvas>`;

  // ── Impression de l'accueil ──────────────────────────────
  const scene = $('#impression'), ctx = scene.getContext('2d');
  const m = maille('onde', 0.35);
  let filament = 'bleu', faites = 0, boucle = 0, depart = 0;

  function peindre() {
    const L = scene.width, H = scene.height;
    const e = min(H / 3.95, L / 3.3), cx = L * 0.48, base = H - e * 0.62;
    const rect = (x, y, l, h, r, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.roundRect(x, y, l, h, r); ctx.fill(); };
    ctx.clearRect(0, 0, L, H);
    // plateau
    const pl = [[-1.25, -0.42], [1.25, -0.42], [1.55, 0.44], [-1.55, 0.44]].map(([x, y]) => [cx + x * e, base + y * e]);
    ctx.fillStyle = '#15193a'; ctx.beginPath();
    [pl[3], pl[2], [pl[2][0], pl[2][1] + e * 0.1], [pl[3][0], pl[3][1] + e * 0.1]].forEach((p, i) => i ? ctx.lineTo(...p) : ctx.moveTo(...p));
    ctx.fill();
    tracer(ctx, pl, '#343a68');
    ctx.save();
    ctx.beginPath(); pl.forEach((p, i) => i ? ctx.lineTo(...p) : ctx.moveTo(...p)); ctx.clip();
    ctx.strokeStyle = 'rgba(255,255,255,.16)'; ctx.lineWidth = e * 0.008; ctx.beginPath();
    for (let i = -5; i <= 5; i++) { ctx.moveTo(cx + i * 0.25 * e, pl[0][1]); ctx.lineTo(cx + i * 0.31 * e, pl[3][1]); }
    for (const y of [-0.24, -0.04, 0.18]) { ctx.moveTo(0, base + y * e); ctx.lineTo(L, base + y * e); }
    ctx.stroke();
    ombre(ctx, m, cx, base, e, faites);
    ctx.restore();
    dessiner(ctx, m, FILAMENTS[filament].teinte, cx, base, e, faites);
    // tête d'impression : la buse suit le bord de la couche en cours
    const fini = faites >= m.N, c = m.contours[faites];
    const pt = fini ? c[32] : c[(faites * 11) % 64];
    const bx = cx + pt[0] * e, by = base + pt[1] * e - (fini ? e * 0.34 : 0);
    const yr = by - e * 0.62;
    rect(-20, yr, L + 40, e * 0.13, 0, '#15193a');
    rect(-20, yr + e * 0.025, L + 40, e * 0.025, 0, '#6a71a8');
    rect(bx - e * 0.24, yr - e * 0.12, e * 0.48, e * 0.46, e * 0.06, '#fff');
    rect(bx + e * 0.12, yr - e * 0.12, e * 0.12, e * 0.46, [0, e * 0.06, e * 0.06, 0], '#d6d9ea');
    ctx.fillStyle = '#15193a'; ctx.beginPath(); ctx.arc(bx - e * 0.05, yr + e * 0.1, e * 0.13, 0, TOUR); ctx.fill();
    ctx.fillStyle = FILAMENTS[filament].teinte; ctx.beginPath(); ctx.arc(bx - e * 0.05, yr + e * 0.1, e * 0.055, 0, TOUR); ctx.fill();
    rect(bx - e * 0.09, yr + e * 0.34, e * 0.18, e * 0.14, 0, '#e0a44a');
    tracer(ctx, [[bx - e * 0.09, yr + e * 0.48], [bx + e * 0.09, yr + e * 0.48], [bx + e * 0.018, by], [bx - e * 0.018, by]], '#b97d28');
  }
  function imprimer() {
    cancelAnimationFrame(boucle);
    if (calme.matches) { faites = m.N; return peindre(); }
    depart = 0;
    const debut = 22;   // l'objet est déjà commencé à l'arrivée
    const pas = ts => {
      depart ||= ts;
      const n = min(m.N, debut + Math.floor((ts - depart) / 75));
      if (n !== faites) { faites = n; peindre(); }
      if (n < m.N) boucle = requestAnimationFrame(pas);
    };
    boucle = requestAnimationFrame(pas);
  }
  const taille = new ResizeObserver(() => {
    const d = min(2, devicePixelRatio || 1), b = scene.getBoundingClientRect();
    scene.width = b.width * d; scene.height = b.height * d;
    peindre();
  });
  $('#bobines').innerHTML = bobines(Object.keys(FILAMENTS), 'accueil', filament);
  const teindre = () => { $('#accueil').style.background = FILAMENTS[filament].fond; };
  $('#bobines').addEventListener('change', e => { filament = e.target.value; teindre(); imprimer(); });
  teindre();
  faites = calme.matches ? m.N : 22;
  taille.observe(scene);
  imprimer();

  // ── Catalogue ────────────────────────────────────────────
  $('#exemple').hidden = !BOUTIQUE.exemple;
  const categories = ['Tout', ...new Set(PRODUITS.map(p => p.categorie))];
  let filtre = 'Tout';
  $('#filtres').innerHTML = categories.map((c, i) => `
    <label><input type="radio" name="categorie" id="categorie-${i}" value="${ech(c)}" ${i ? '' : 'checked'}><span>${ech(c)}</span></label>`).join('');
  $('#filtres').addEventListener('change', e => { filtre = e.target.value; lister(); });

  function lister() {
    const liste = PRODUITS.filter(p => filtre === 'Tout' || p.categorie === filtre);
    $('#grille').className = filtre === 'Tout' ? 'vedette' : '';
    $('#grille').innerHTML = liste.map((p, i) => `
      <li><a href="#${p.id}">
        <div class="vue" style="background:${FILAMENTS[p.couleurs[0]].fond}">${visuel(p, i || filtre !== 'Tout' ? 560 : 1100)}</div>
        <h3>${ech(p.nom)}</h3>
        <p>${p.disponible === false ? 'Épuisé' : euros(p.prix)}</p>
      </a></li>`).join('');
    $('#grille').querySelectorAll('canvas').forEach((c, i) =>
      vignette(c, liste[i] && c.dataset.forme, FILAMENTS[produit(c.closest('a').hash.slice(1)).couleurs[0]].teinte));
  }
  lister();

  // ── Paiement direct d'un objet : le code postal choisit le lien Stripe ──
  let lienCourant = null;
  function lienDirect() {
    const cp = $('#direct-cp').value.trim(), local = modesPour(BOUTIQUE, cp).some(l => l.codePostal);
    const url = codeValide(cp) ? lienCourant?.[local ? 'retrait' : 'envoi'] : '';
    $('#direct-liens').innerHTML = url?.startsWith('https://buy.stripe.com/')
      ? `<a class="bouton second" href="${ech(url)}">${local ? 'Payer, livraison gratuite' : 'Payer, avec envoi bpost'}</a>`
      : codeValide(cp) ? 'Pas de paiement direct pour ce code postal : passez par le panier.' : '';
  }
  $('#direct-cp').addEventListener('input', lienDirect);

  // ── Fiche produit (adresse : #id-du-produit) ─────────────
  const fiche = $('#fiche');
  let courant = null, couleur = '', angle = 0.35, attente = 0;

  const redessiner = () => {
    const c = $('#fiche-vue canvas');
    if (c && !attente) attente = requestAnimationFrame(() => { attente = 0; vignette(c, courant.forme, FILAMENTS[couleur].teinte, angle); });
  };
  function colorer(k) {
    couleur = k;
    $('#fiche-vue').style.background = FILAMENTS[k].fond;
    redessiner();
  }
  function ouvrir(p) {
    courant = p; angle = 0.35;
    const epuise = p.disponible === false;
    $('#fiche-vue').innerHTML = visuel(p, 900, p.photo ? '' : 'tabindex="0"') + (p.photo ? '' : '<small>Glissez pour tourner l’objet</small>');
    $('#fiche-nom').textContent = p.nom;
    $('#fiche-prix').textContent = euros(p.prix);
    $('#fiche-texte').textContent = p.description;
    $('#fiche-details').innerHTML = [['Dimensions', p.dimensions], ['Matière', p.matiere]]
      .filter(d => d[1]).map(d => `<dt>${d[0]}</dt><dd>${ech(d[1])}</dd>`).join('');
    $('#fiche-couleurs').innerHTML = bobines(p.couleurs, 'couleur', p.couleurs[0]);
    $('#quantite').value = 1;
    $('#ajouter').disabled = epuise;
    $('#ajouter').textContent = epuise ? 'Épuisé' : 'Ajouter au panier';
    const lien = LIENS[p.id], valable = !epuise && lien?.signature === signature(BOUTIQUE, p);
    lienCourant = valable ? lien : null;
    $('#direct').hidden = !valable;
    lienDirect();
    colorer(p.couleurs[0]);
    if (!fiche.open) fiche.showModal();
  }
  const router = () => {
    const p = produit(location.hash.slice(1));
    if (p) { panneau.close(); ouvrir(p); } else if (fiche.open) fiche.close();
  };
  fiche.addEventListener('close', () => {
    if (produit(location.hash.slice(1))) {
      try { history.replaceState(null, '', '#catalogue'); } catch {}
    }
  });
  // recliquer sur le produit déjà présent dans l'adresse doit aussi l'ouvrir
  $('#grille').addEventListener('click', e => {
    const a = e.target.closest('a');
    if (a && a.hash === location.hash) { e.preventDefault(); ouvrir(produit(a.hash.slice(1))); }
  });
  $('#fiche-couleurs').addEventListener('change', e => { colorer(e.target.value); });
  let prise = null;
  $('#fiche-vue').addEventListener('pointerdown', e => {
    if (e.target.tagName !== 'CANVAS') return;
    prise = e.clientX; e.target.setPointerCapture(e.pointerId);
  });
  $('#fiche-vue').addEventListener('pointermove', e => {
    if (prise === null) return;
    angle += (e.clientX - prise) * 0.012; prise = e.clientX; redessiner();
  });
  for (const n of ['pointerup', 'pointercancel']) $('#fiche-vue').addEventListener(n, () => { prise = null; });
  $('#fiche-vue').addEventListener('keydown', e => {
    const s = { ArrowLeft: -0.15, ArrowRight: 0.15 }[e.key];
    if (s) { e.preventDefault(); angle += s; redessiner(); }
  });

  // ── Panier ───────────────────────────────────────────────
  const panneau = $('#panier');
  const borner = n => min(MAX, max(1, Math.floor(Number(n)) || 1));
  const brut = lire('hadrishop-panier', []);
  let panier = (Array.isArray(brut) ? brut : [])
    .filter(l => { const p = produit(l?.id); return p && p.disponible !== false && p.couleurs.includes(l.couleur); })
    .map(l => ({ id: l.id, couleur: l.couleur, n: borner(l.n) }));
  const sousTotal = () => panier.reduce((s, l) => s + produit(l.id).prix * l.n, 0);

  function afficherPanier() {
    garder('hadrishop-panier', panier);
    const nb = panier.reduce((s, l) => s + l.n, 0);
    $('#compte').textContent = nb;
    $('#ouvrir-panier').setAttribute('aria-label', `Panier, ${nb} article${nb > 1 ? 's' : ''}`);
    $('#vide').hidden = nb > 0;
    $('#commande').hidden = !nb;
    $('#recapitulatif').hidden = true;
    $('#lignes').innerHTML = panier.map((l, i) => {
      const p = produit(l.id), f = FILAMENTS[l.couleur];
      return `<li>
        <div class="vue" style="background:${f.fond}">${visuel(p, 200)}</div>
        <div><b>${ech(p.nom)}</b><span>${ech(f.nom)}</span>
          <div class="pas"><button type="button" data-i="${i}" data-d="-1" aria-label="Retirer un ${ech(p.nom)}">−</button><output>${l.n}</output>
          <button type="button" data-i="${i}" data-d="1" aria-label="Ajouter un ${ech(p.nom)}" ${l.n >= MAX ? 'disabled' : ''}>+</button></div></div>
        <b>${euros(p.prix * l.n)}</b></li>`;
    }).join('');
    $('#lignes').querySelectorAll('li').forEach((li, i) => {
      const c = li.querySelector('canvas');
      if (c) vignette(c, c.dataset.forme, FILAMENTS[panier[i].couleur].teinte);
    });
    totaliser();
  }
  let modeChoisi = '';
  const modes = () => modesPour(BOUTIQUE, $('#cp').value.trim());
  const livraison = () => modes().find(l => l.id === modeChoisi) ?? modes()[0];   // rien tant que le code postal manque
  const frais = mode => fraisEnvoi(BOUTIQUE, mode, panier.map(l => ({ produit: produit(l.id), n: l.n })));
  const totalTexte = () => {
    const l = livraison(), f = l ? frais(l) : null;
    return euros(sousTotal() + (f ?? 0)) + (!l ? ' + livraison' : f === null ? ' + frais d’envoi à confirmer' : '');
  };
  let carte = false;   // vrai quand le serveur annonce que Stripe est configuré
  function totaliser() {
    const local = modes().find(l => l.codePostal), commune = $('#commune');
    if (local) commune.value = local.commune;              // commune imposée par le code postal
    else if (commune.readOnly) commune.value = '';
    commune.readOnly = !!local;
    commune.setCustomValidity(codeValide($('#cp').value.trim()) ? erreurAdresse(BOUTIQUE, $('#cp').value.trim(), commune.value) : '');
    const choix = livraison(), ids = modes().map(l => l.id).join();
    if ($('#livraisons').dataset.ids !== ids) {   // ne redessine pas pendant une navigation au clavier
      $('#livraisons').dataset.ids = ids;
      $('#livraisons').innerHTML = modes().map(l => `
        <label class="choix"><input type="radio" name="livraison" id="livraison-${l.id}" value="${l.id}" ${l === choix ? 'checked' : ''}>
        <span>${ech(l.nom)}</span><span data-frais="${l.id}"></span></label>`).join('')
        || 'Indiquez votre code postal pour connaître les frais. ' + BOUTIQUE.livraisons.filter(l => l.codePostal && l.prix === 0).map(l => `Livraison gratuite à ${ech(l.codePostal)}.`).join(' ');
    }
    for (const l of modes()) {
      const f = frais(l);
      $(`[data-frais="${l.id}"]`).textContent = f === null ? 'à confirmer' : f ? euros(f) : 'gratuit';
    }
    $('#bloc-point').hidden = choix?.bpost !== 'point';
    $('#total').textContent = totalTexte();
    $('#recapitulatif').hidden = true;
    $('#etat').textContent = '';
    const payable = carte && !!choix && frais(choix) !== null;
    $('#payer').hidden = !payable;
    $('#preparer').classList.toggle('second', payable);
    $('#preparer').textContent = payable ? 'Commander par e-mail' : 'Préparer ma commande';
  }

  $('#lignes').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    const { i, d } = b.dataset;
    panier[i].n += Number(d);
    if (panier[i].n < 1) panier.splice(i, 1);
    afficherPanier();
    ($(`#lignes [data-i="${i}"][data-d="${d}"]:not(:disabled)`) ?? $('#panier .fermer')).focus();
  });
  $('#achat').addEventListener('submit', e => {
    e.preventDefault();
    const n = borner($('#quantite').value), l = panier.find(l => l.id === courant.id && l.couleur === couleur);
    if (l) l.n = min(MAX, l.n + n); else panier.push({ id: courant.id, couleur, n });
    afficherPanier();
    fiche.close();
    panneau.showModal();
  });
  $('#ouvrir-panier').addEventListener('click', () => panneau.showModal());
  for (const d of [fiche, panneau]) d.addEventListener('click', e => {
    if (e.target === d || e.target.closest('.fermer')) d.close();
  });

  // ── Commande : prépare un e-mail, n'envoie rien toute seule ──
  $('#commande').addEventListener('change', e => {
    if (e.target.name === 'livraison') modeChoisi = e.target.value;
    totaliser();
  });
  for (const id of ['#cp', '#commune']) $(id).addEventListener('input', totaliser);
  $('#commande').addEventListener('submit', e => {
    e.preventDefault();
    if (e.submitter ? e.submitter.id === 'payer' : !$('#payer').hidden) return payer();
    const v = id => $(id).value.trim();
    const texte = [
      'Bonjour, je souhaite commander :', '',
      ...panier.map(l => `- ${l.n} × ${produit(l.id).nom}, ${FILAMENTS[l.couleur].nom} : ${euros(produit(l.id).prix * l.n)}`), '',
      `Mode : ${livraison().nom}${frais(livraison()) ? `, ${euros(frais(livraison()))}` : ''}`, `Total : ${totalTexte()}`, '',
      `Nom : ${v('#nom')}`, `E-mail : ${v('#courriel')}`,
      `Adresse : ${v('#rue')}, ${v('#cp')} ${v('#commune')}, Belgique`,
      ...(livraison().bpost === 'point' && v('#point') ? [`Point bpost souhaité : ${v('#point')}`] : []),
      ...(v('#message') ? ['', v('#message')] : []),
    ].join('\n');
    $('#texte').value = texte;
    $('#copie').textContent = '';
    $('#envoi').hidden = !BOUTIQUE.email;
    $('#envoi').href = `mailto:${BOUTIQUE.email}?subject=${encodeURIComponent('Commande Hadrishop')}&body=${encodeURIComponent(texte.replace(/\n/g, '\r\n'))}`;
    $('#consigne').textContent = BOUTIQUE.email
      ? `Envoyez ce message à ${BOUTIQUE.email}. Votre commande n’est transmise qu’une fois l’e-mail parti.`
      : 'L’adresse de commande de la boutique n’est pas encore renseignée : rien n’a été transmis.';
    $('#recapitulatif').hidden = false;
    $('#recapitulatif').scrollIntoView({ block: 'nearest' });
    $('#consigne').focus();
  });
  $('#copier').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText($('#texte').value); $('#copie').textContent = 'Copié'; }
    catch { $('#texte').select(); $('#copie').textContent = 'Sélectionné : copiez avec Ctrl+C'; }
  });

  // ── Paiement par carte (Stripe Checkout, via serveur.js) ──
  async function payer() {
    const b = $('#payer');
    b.disabled = true; b.textContent = 'Ouverture du paiement…'; $('#etat').textContent = '';
    try {
      const r = await fetch('api/paiement', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ panier, livraison: livraison().id, nom: $('#nom').value, email: $('#courriel').value, message: $('#message').value, rue: $('#rue').value, codePostal: $('#cp').value, commune: $('#commune').value, point: $('#point').value }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.erreur);
      location.assign(d.url);
    } catch (e) {
      $('#etat').textContent = e instanceof TypeError || e instanceof SyntaxError || !e.message
        ? 'Connexion impossible. Rien n’a été débité, réessayez.' : e.message;
      b.disabled = false; b.textContent = 'Payer par carte';
    }
  }
  // Le bouton « Précédent » depuis Stripe peut réafficher la page telle quelle.
  addEventListener('pageshow', () => { $('#payer').disabled = false; $('#payer').textContent = 'Payer par carte'; });

  async function retourStripe() {
    const id = new URLSearchParams(location.search).get('paiement');
    if (!id) return;
    let texte = 'Paiement annulé. Rien n’a été débité et votre panier est intact.';
    if (id !== 'annule') {
      texte = 'Votre paiement n’est pas encore confirmé. Ne payez pas une seconde fois : rechargez cette page dans un instant.';
      try {
        const r = await fetch('api/paiement?id=' + encodeURIComponent(id));
        if (r.ok && (await r.json()).paye) {
          texte = 'Merci, votre paiement est confirmé. Votre commande est enregistrée.';
          panier = []; afficherPanier();
          history.replaceState(null, '', location.pathname);
        }
      } catch {}
    } else history.replaceState(null, '', location.pathname);
    $('#retour').textContent = texte;
    $('#retour').hidden = false;
    $('#retour').focus();
  }
  async function activerCarte() {
    try { carte = (await (await fetch('api/config')).json()).paiement === true; } catch {}   // hébergement sans serveur
    if (!carte) return;
    $('#titre-2').textContent = 'Payez ou écrivez';
    $('#etape-2').textContent = 'Payez par carte sur la page sécurisée de Stripe, ou envoyez votre commande par e-mail.';
    $('#titre-3').textContent = 'Recevez votre objet';
    $('#etape-3').textContent = 'En main propre et gratuitement à 1435, par bpost ailleurs en Belgique.';
    totaliser();
  }

  if (BOUTIQUE.email) {
    $('#contact').innerHTML = `Une question ? <a href="mailto:${ech(BOUTIQUE.email)}">${ech(BOUTIQUE.email)}</a>`;
  }
  afficherPanier();
  activerCarte();
  retourStripe();
  addEventListener('hashchange', router);
  router();
}
