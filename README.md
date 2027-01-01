# Hadrishop

Boutique d'impressions 3D : catalogue, choix de la couleur, panier, paiement par carte (Stripe) et commande par e-mail.

```bash
npm install
```

```bash
npm start
```

Puis ouvrez http://localhost:3000. Sans clé Stripe, ou sur un hébergement sans serveur,
le site fonctionne avec la commande par e-mail seule.

## Gérer la boutique

Tout se passe dans `js/catalogue.js` :

- `BOUTIQUE.email` : l'adresse qui reçoit les commandes (elle est publique) ;
- `BOUTIQUE.livraisons` : les modes de remise et leurs prix ;
- `FILAMENTS` : vos couleurs ;
- `PRODUITS` : vos objets, prix, descriptions et photos ;
- `BOUTIQUE.exemple` : passez-le à `false` quand le catalogue est le vôtre.

Les produits, prix, dimensions et modes de remise fournis sont **des exemples**.

## Activer le paiement

1. Copiez `.env.exemple` en `.env` et mettez-y votre clé secrète **de test** (`sk_test_…`).
2. Indiquez le `poids` réel de chaque produit, sinon les frais bpost restent « à confirmer ».
3. En ligne, définissez `STRIPE_SECRET_KEY` et `URL_SITE` dans les variables de l'hébergeur.
4. **À faire avant d'ouvrir la boutique :** un achat complet avec la clé de test. L'intégration n'a été
   vérifiée qu'avec un Stripe simulé et le schéma officiel de l'API, jamais avec un vrai paiement de test.
   Contrôlez le montant, le retour sur le site, le panier vidé et la commande dans le tableau de bord.
5. Passez à la clé réelle en dernier. Tant que `BOUTIQUE.exemple` vaut `true`, le serveur l'ignore et le paiement reste désactivé.

La clé secrète ne doit jamais apparaître dans le code ni sur GitHub.
Chaque paiement porte le nom, le mode de remise et le message du client dans ses métadonnées,
et les articles avec leur couleur dans le détail de la session.

## Modifier le code

Après toute modification du HTML, du CSS ou du JavaScript : `npm run version-site`, puis `npm test`. Les fichiers reçoivent un numéro de version, sinon les navigateurs mélangent anciens et nouveaux fichiers pendant 10 minutes. Inutile pour une publication depuis `/admin/`.

## Page de gestion `/admin/`

Objets, photos, prix, poids, couleurs, réglages et commandes payées, sans toucher au code.

- Connexion avec un jeton GitHub limité à ce dépôt (Contents : Read and write). La page est publique, mais ne peut rien modifier sans lui.
- Chaque publication est un commit ; GitHub Pages met ensuite le site à jour.
- Les commandes sont lues dans Stripe avec une clé limitée en lecture seule (`rk_`). Aucune donnée de client n'est enregistrée dans ce dépôt public.
- Le jeton et la clé restent dans l'onglet et disparaissent à sa fermeture.

À chaque publication, `.github/workflows/liens.yml` recrée les liens de paiement si le secret de dépôt `STRIPE_SECRET_KEY` existe.

## Livraison

L'adresse est toujours demandée. Le code postal décide : 1435 (`codePostal` dans `js/catalogue.js`) donne la livraison gratuite en main propre, tout autre code belge donne bpost.

Le code 1435 et la commune Mont-Saint-Guibert doivent aller ensemble, sinon la commande est bloquée. Stripe ne sait pas limiter un code postal : pour la livraison gratuite, sa page demande donc seulement la rue, avec « 1435 Mont-Saint-Guibert » comme seule commune possible.

### Envoi bpost

Les frais sont calculés selon le poids total (objets + `BOUTIQUE.emballage`), en supposant un seul colis.
Les tarifs sont dans `js/livraison.js` : Belgique, étiquette achetée en ligne, offre Standard, 2027.
bpost les change en général chaque 1er janvier. Le volume du colis n'est pas contrôlé.

## Liens de paiement (site sans serveur, comme GitHub Pages)

```bash
npm run liens
```

La commande crée deux liens Stripe par produit (envoi bpost, livraison à 1435) et les écrit dans `js/liens.js`.
À relancer après tout changement de prix, de couleur, de poids ou de tarif bpost : un lien dépassé n'est plus affiché.
Elle refuse un compte réel tant que `BOUTIQUE.exemple` vaut `true`.

Pour recevoir un e-mail à chaque paiement réussi : Stripe, réglages personnels, notifications par e-mail
(https://dashboard.stripe.com/settings/user).

## Ce que le site ne fait pas

- Pas d'e-mail envoyé par le site : les commandes payées se consultent dans le tableau de bord Stripe.
- Pas de suivi de stock : `disponible: false` marque un produit épuisé à la main.
- Pas de mentions légales ni de conditions de vente : à ajouter avant de vendre.

## Fichiers

- `serveur.js`, `lancer.js` : serveur du site et création des paiements (`npm test` pour les tests)
- `js/formes.js` : dessin des objets couche par couche (remplacé par vos photos)
- `js/boutique.js` : catalogue, fiche produit, panier, commande
- `fonts/` : M PLUS Rounded 1c, licence dans `fonts/LICENSE`
