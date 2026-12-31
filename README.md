# Hadrishop

Boutique d'impressions 3D : catalogue, choix de la couleur, panier et commande par e-mail.
Site statique, sans dépendance ni compilation. Ouvrez `index.html` dans un navigateur.

## Gérer la boutique

Tout se passe dans `js/catalogue.js` :

- `BOUTIQUE.email` : l'adresse qui reçoit les commandes (elle est publique) ;
- `BOUTIQUE.livraisons` : les modes de remise et leurs prix ;
- `FILAMENTS` : vos couleurs ;
- `PRODUITS` : vos objets, prix, descriptions et photos ;
- `BOUTIQUE.exemple` : passez-le à `false` quand le catalogue est le vôtre.

Les produits, prix, dimensions et modes de remise fournis sont **des exemples**.

## Ce que le site ne fait pas

- Pas de paiement en ligne : le client envoie sa commande par e-mail, le règlement se convient ensuite.
- Pas de suivi de stock : `disponible: false` marque un produit épuisé à la main.
- Pas de mentions légales ni de conditions de vente : à ajouter avant de vendre.

## Fichiers

- `js/formes.js` : dessin des objets couche par couche (remplacé par vos photos)
- `js/boutique.js` : catalogue, fiche produit, panier, commande
- `fonts/` : M PLUS Rounded 1c, licence dans `fonts/LICENSE`
