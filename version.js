// Ajoute « ?v=… » aux fichiers chargés par les pages. Sans cela, un navigateur peut mélanger
// pendant 10 minutes des fichiers de deux versions du site. À lancer après toute modification
// de code (npm run version-site) ; npm test échoue si c'est oublié.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const PAGES = ['index.html', 'admin/index.html', 'admin/admin.js'];
// catalogue.js et liens.js changent sans passer par ici : ils n'entrent pas dans le calcul.
const CODE = [...PAGES, 'css/style.css', 'admin/admin.css', 'admin/format.js', 'js/livraison.js', 'js/formes.js', 'js/boutique.js'];
const lire = f => readFileSync(join(import.meta.dirname, f), 'utf8');

export function versionner() {
  const nu = f => lire(f).replace(/(\.(?:js|css))\?v=\w+/g, '$1');
  const v = createHash('sha256').update(CODE.map(nu).join('\0')).digest('hex').slice(0, 10);
  return PAGES.map(f => [f, lire(f), nu(f).replace(/((?:src|href)="(?!https?:)[^"?]+\.(?:js|css)|from '\.\/[^'?]+\.js)(?=["'])/g, `$1?v=${v}`)]);
}
if (import.meta.url === pathToFileURL(process.argv[1]).href)
  for (const [f, avant, apres] of versionner()) if (avant !== apres) writeFileSync(join(import.meta.dirname, f), apres);
