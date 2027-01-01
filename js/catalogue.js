// Catalogue de la boutique, géré depuis la page /admin/.
// La partie entre accolades doit rester du JSON valide.
const CATALOGUE = {
  "BOUTIQUE": {
    "email": "wolkhadrien@gmail.com",
    "exemple": true,
    "emballage": 200,
    "livraisons": [
      {
        "id": "main-propre",
        "nom": "Livraison en main propre à 1435",
        "prix": 0,
        "codePostal": "1435"
      },
      {
        "id": "bpost-point",
        "nom": "bpost, point d’enlèvement en Belgique",
        "bpost": "point",
        "pays": [
          "BE"
        ]
      },
      {
        "id": "bpost-domicile",
        "nom": "bpost, à domicile en Belgique",
        "bpost": "domicile",
        "pays": [
          "BE"
        ]
      },
      {
        "id": "dhl",
        "nom": "DHL, à domicile en Belgique",
        "prix": null,
        "pays": [
          "BE"
        ]
      }
    ]
  },
  "FILAMENTS": {
    "bleu": {
      "nom": "Bleu",
      "teinte": "#2747e0",
      "fond": "#ffc921"
    },
    "tomate": {
      "nom": "Tomate",
      "teinte": "#f2452d",
      "fond": "#a5dbff"
    },
    "jaune": {
      "nom": "Jaune",
      "teinte": "#ffc414",
      "fond": "#ff8a73"
    },
    "sapin": {
      "nom": "Sapin",
      "teinte": "#0f7a54",
      "fond": "#ffc3d9"
    },
    "blanc": {
      "nom": "Blanc",
      "teinte": "#f6f4ef",
      "fond": "#ff705a"
    },
    "noir": {
      "nom": "Noir",
      "teinte": "#30323d",
      "fond": "#8fe3c6"
    }
  },
  "PRODUITS": [
    {
      "id": "vase-onde",
      "nom": "Vase Onde",
      "categorie": "Maison",
      "prix": 24,
      "poids": 180,
      "forme": "onde",
      "couleurs": [
        "bleu",
        "tomate",
        "blanc",
        "noir"
      ],
      "dimensions": "12 × 12 × 20 cm",
      "matiere": "PLA",
      "description": "Un vase cannelé dont les vagues tournent en montant. Pour des fleurs séchées."
    },
    {
      "id": "toupie",
      "nom": "Toupie",
      "categorie": "Jeux",
      "prix": 5,
      "poids": 20,
      "forme": "toupie",
      "couleurs": [
        "tomate",
        "jaune",
        "bleu",
        "sapin"
      ],
      "dimensions": "5 × 5 × 6 cm",
      "matiere": "PLA",
      "description": "Une toupie à lancer entre deux doigts, imprimée d’une seule pièce."
    },
    {
      "id": "cache-pot-facette",
      "nom": "Cache-pot Facette",
      "categorie": "Maison",
      "prix": 16,
      "poids": 190,
      "forme": "facette",
      "couleurs": [
        "blanc",
        "sapin",
        "noir",
        "jaune"
      ],
      "dimensions": "14 × 14 × 12 cm",
      "matiere": "PETG",
      "description": "Huit pans vrillés autour d’un pot de plante."
    },
    {
      "id": "pot-hexa",
      "nom": "Pot à crayons Hexa",
      "categorie": "Bureau",
      "prix": 12,
      "poids": 110,
      "forme": "hexa",
      "couleurs": [
        "jaune",
        "bleu",
        "noir",
        "blanc"
      ],
      "dimensions": "9 × 9 × 11 cm",
      "matiere": "PLA",
      "description": "Un pot à six côtés. Posez-en plusieurs côte à côte, ils s’emboîtent en nid d’abeille."
    },
    {
      "id": "sapin",
      "nom": "Petit sapin",
      "categorie": "Maison",
      "prix": 9,
      "poids": 70,
      "forme": "sapin",
      "couleurs": [
        "sapin",
        "blanc",
        "jaune"
      ],
      "dimensions": "9 × 9 × 15 cm",
      "matiere": "PLA",
      "description": "Un sapin de table en étoile torsadée, qui se range sans perdre ses aiguilles."
    },
    {
      "id": "coupe-petale",
      "nom": "Coupe Pétale",
      "categorie": "Maison",
      "prix": 18,
      "poids": 160,
      "forme": "petale",
      "couleurs": [
        "tomate",
        "blanc",
        "sapin",
        "bleu"
      ],
      "dimensions": "20 × 20 × 8 cm",
      "matiere": "PLA",
      "description": "Une coupe décorative qui s’ouvre comme une fleur. Pas pour le contact alimentaire."
    },
    {
      "id": "fusee",
      "nom": "Fusée",
      "categorie": "Jeux",
      "prix": 14,
      "poids": 90,
      "forme": "fusee",
      "couleurs": [
        "noir",
        "tomate",
        "blanc",
        "jaune"
      ],
      "dimensions": "8 × 8 × 18 cm",
      "matiere": "PLA",
      "description": "Une fusée à quatre ailerons qui tient debout sur l’étagère."
    },
    {
      "id": "vase-torsade",
      "nom": "Vase Torsade",
      "categorie": "Maison",
      "prix": 22,
      "poids": 150,
      "forme": "torsade",
      "couleurs": [
        "sapin",
        "noir",
        "jaune",
        "bleu"
      ],
      "dimensions": "9 × 9 × 19 cm",
      "matiere": "PLA",
      "description": "Un carré qui fait un quart de tour entre la base et le col."
    },
    {
      "id": "vide-poche",
      "nom": "Vide-poche Galet",
      "categorie": "Bureau",
      "prix": 10,
      "poids": 80,
      "forme": "galet",
      "couleurs": [
        "bleu",
        "tomate",
        "blanc",
        "noir"
      ],
      "dimensions": "15 × 10 × 4 cm",
      "matiere": "PLA",
      "description": "Une coupelle ovale pour les clés, les écouteurs et les pièces."
    }
  ]
};

const { BOUTIQUE, FILAMENTS, PRODUITS } = CATALOGUE;
