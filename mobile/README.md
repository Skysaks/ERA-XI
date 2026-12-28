# ERA XI pour l'App Store et Google Play

Le même jeu dans une enveloppe native (Capacitor 8). Les projets Android et iOS sont générés, pas versionnés.

```bash
npm ci
npm run site                 # construit ../dist/site
npx cap add android          # une fois ; Android Studio pour compiler
npx cap add ios              # une fois ; Xcode, donc un Mac, pour compiler
npx @capacitor/assets generate --iconBackgroundColor '#080a09' --splashBackgroundColor '#080a09'
npm run android              # ou : npm run ios
```

- Identifiant : `com.florianiglesias.eraxi` (`capacitor.config.json`), à fixer avant la première publication ; il ne change plus ensuite.
- Le bouton Retour d'Android ferme d'abord ce qui est ouvert, puis remonte d'écran en écran.
- Les encoches et la barre du bas sont prises en compte (`viewport-fit=cover`, marges de sécurité).
- Reste à la main : comptes développeur, signatures, fiches des magasins, et la relecture des droits sur les noms de joueurs et de clubs.

La génération des deux projets a été vérifiée ; la compilation et l'essai sur appareil ne l'ont pas été.
