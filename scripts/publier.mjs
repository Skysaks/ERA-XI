// Prépare une page autonome pour GitHub Pages : ajoute la politique de sécurité (CSP) et refuse toute page qui n'en a pas.
//   node publier.mjs <page source> <page publiée> [<source> <publiée> …]
// La page publiée ne charge rien et n'envoie rien : même en cas d'injection, aucune donnée locale ne peut partir.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

const CSP = [
  "default-src 'none'", "script-src 'unsafe-inline'", "style-src 'unsafe-inline'",
  'img-src data: blob:', 'media-src data: blob:', 'font-src data:', 'worker-src blob:',
  'connect-src data: blob:', "base-uri 'none'", "form-action 'none'",
].join('; ');

const args = process.argv.slice(2);
if (!args.length || args.length % 2) throw new Error('usage : node publier.mjs <source> <publiée> …');
for (let i = 0; i < args.length; i += 2) {
  const [source, sortie] = [args[i], args[i + 1]];
  let html = readFileSync(source, 'utf8');
  if (!/http-equiv="Content-Security-Policy"/i.test(html.slice(0, 5000))) {
    const avec = html.replace(/<meta charset="?utf-8"?\s*\/?>/i, (m) => `${m}\n<meta http-equiv="Content-Security-Policy" content="${CSP}">`);
    if (avec === html) throw new Error(`${source} : balise <meta charset> introuvable, politique de sécurité non posée`);
    html = avec;
  }
  if (!/^\s*<!doctype html>/i.test(html)) html = `<!doctype html>\n${html}`;
  mkdirSync(dirname(sortie), { recursive: true });
  writeFileSync(sortie, html);
  console.log(`✓ ${source} → ${sortie}`);
}
