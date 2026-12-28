# ERA XI dans un autre site, sur un téléphone, sur un ordinateur

Un seul jeu, un seul fichier, cinq façons de le servir. `npm run build:site` produit `dist/site/`, un dossier à poser tel quel à n'importe quelle adresse, à la racine ou dans un sous-dossier.

| Format | Ce qu'il faut faire |
|---|---|
| **Fichier hors ligne** | Ouvrir `dist/era-xi.html` d'un double-clic. Rien à installer, aucun réseau |
| **Site** | Copier `dist/site/` chez l'hébergeur |
| **Application installée** (téléphone, tablette, ordinateur) | Ouvrir le site en `https`, puis « Installer » (Chrome, Edge) ou Partager → « Sur l'écran d'accueil » (Safari). Le jeu démarre ensuite sans réseau |
| **Dans un site plus large** | Une balise et un script, voir plus bas |
| **Application des magasins** (iOS, Android) | Voir [`mobile/README.md`](../mobile/README.md) |

## La balise

```html
<script src="/jeux/era-xi/embed.js" defer></script>
<era-xi lang="fr" height="820"></era-xi>
```

Le jeu vit dans un cadre : ses styles et ceux du site ne se rencontrent jamais, et rien n'est chargé avant que le cadre approche de l'écran. `exemple.html`, livré dans le même dossier, montre une page complète.

| Attribut | Valeurs | Effet |
|---|---|---|
| `lang` | `fr`, `en`, `es` | Langue ; peut changer en cours de route |
| `mode` | `classic`, `iq`, `daily`, `weekly`, `nations`, `champions`, `blitz`… | Ouvre directement ce mode |
| `height` | un nombre de pixels, une longueur CSS, ou `auto` | `auto` suit la hauteur du jeu |
| `load` | `click` | Affiche une couverture légère ; le jeu ne se charge qu'au clic |
| `motion` | `reduced`, `full` | Animations |
| `contrast` | `high` | Contraste élevé |
| `text` | `large` | Texte agrandi |
| `src` | une adresse | Si le jeu n'est pas dans le dossier d'`embed.js` |

```js
const jeu = document.querySelector('era-xi');
jeu.addEventListener('era-ready', () => {});
jeu.addEventListener('era-screen', (e) => console.log(e.detail.screen));
jeu.addEventListener('era-result', (e) => console.log(e.detail.points, e.detail.max, e.detail.fit));
jeu.start('daily'); // lance un mode
jeu.home();
```

Sans la balise, un simple cadre suffit : `<iframe src="/jeux/era-xi/?embed=1&lang=fr">`. Les mêmes options passent par l'adresse.

## Ce que le jeu dit au site, et rien d'autre

L'écran affiché, sa hauteur, le résultat d'une saison. Jamais un nom, un lien de défi ou une donnée enregistrée sur l'appareil. Dans l'autre sens, trois ordres seulement sont compris : changer de langue, lancer un mode, revenir à l'accueil.

## Hébergement

- `https` est nécessaire pour l'installation et le mode hors ligne.
- La page porte sa propre politique de sécurité : elle ne charge rien d'une autre adresse et n'envoie rien.
- La progression est gardée par le navigateur, par adresse : un jeu posé sur un autre domaine repart de zéro. Dans un cadre venu d'un autre domaine, certains navigateurs la tiennent séparée ; héberger le jeu sur le même domaine que le site évite la question.

## Version serveur (Next.js)

La version avec salons en direct refuse d'être encadrée par défaut. `EMBED_ORIGINS="https://monsite.fr https://www.monsite.fr"` autorise ces adresses, et elles seules.
