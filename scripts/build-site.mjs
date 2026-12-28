// Builds dist/site/: the game as an installable, offline web app, ready to be put at any address, in any folder.
//   node scripts/build-site.mjs        (after the standalone build)
// Also carries embed.js (the game as a tag for other sites) and exemple.html. See docs/INTEGRATION.md.
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const GAME = { game: 'era-xi', tag: 'era-xi', name: 'ERA XI', color: '#d9ff43', ink: '#080a09', source: 'dist/era-xi.html', out: 'dist/site',
  description: 'Toutes les époques. Un seul XI. Une draft de onze choix, une saison de football.' };
const fill = (s, hash = '') => s.replaceAll('__GAME__', GAME.game).replaceAll('__TAG__', GAME.tag).replaceAll('__NAME__', GAME.name).replaceAll('__COLOR__', GAME.color).replaceAll('__INK__', GAME.ink).replaceAll('__HASH__', hash);

let html = readFileSync(GAME.source, 'utf8');
if (!/^\s*<!doctype html>/i.test(html)) html = `<!doctype html>\n${html}`;
// The page still loads nothing from elsewhere and sends nothing: only its own manifest, icons and service worker are allowed in.
const csp = ["default-src 'none'", "script-src 'unsafe-inline'", "style-src 'unsafe-inline'", "img-src 'self' data: blob:", 'media-src data: blob:', 'font-src data:', "manifest-src 'self'", "worker-src 'self' blob:", 'connect-src data: blob:', "base-uri 'none'", "form-action 'none'", "object-src 'none'"].join('; ');
html = html.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>\s*/i, '');
const head = `<meta http-equiv="Content-Security-Policy" content="${csp}">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" href="icons/icon-192.png">
<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="${GAME.name}">`;
const page = html.replace(/<meta charset="?utf-8"?\s*\/?>/i, (m) => `${m}\n${head}`);
if (page === html) throw new Error('balise <meta charset> introuvable');

mkdirSync(GAME.out, { recursive: true });
const write = (name, text) => writeFileSync(`${GAME.out}/${name}`, text);
write('index.html', page);
write('.nojekyll', '');
write('sw.js', fill(readFileSync('web/sw.js', 'utf8'), createHash('sha256').update(page).digest('hex').slice(0, 12)));
write('embed.js', fill(readFileSync('web/embed.js', 'utf8')));
write('exemple.html', fill(readFileSync('web/exemple.html', 'utf8')));
write('manifest.webmanifest', JSON.stringify({
  id: './', name: GAME.name, short_name: GAME.name, description: GAME.description, start_url: './', scope: './', display: 'standalone', orientation: 'any',
  background_color: GAME.ink, theme_color: GAME.ink, categories: ['games', 'sports'], lang: 'fr',
  icons: [
    { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
    { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
  shortcuts: [{ name: 'Daily', url: './?mode=daily' }],
}, null, 2));
cpSync('web/icons', `${GAME.out}/icons`, { recursive: true });
console.log(`${GAME.out}/ · index.html ${Math.round(page.length / 1024)} KB`);
