# Radio Terrain

Aide-mémoire indépendant en français canadien pour consulter 16 bandes LTE, 14 bandes 5G NR et 8 fiches terrain. La recherche accepte un nom de bande ou une fréquence en MHz. Un outil calcule aussi l’écart en dB entre deux lectures en dBm. Le catalogue est public et indépendant de Bell et des fabricants.

## Installer l’app

Ouvre le site en HTTPS sur ton téléphone et touche **Installer l’app** en haut de la page.

- **Android et Chromium.** Si le navigateur a émis `beforeinstallprompt`, le clic ouvre sa demande native. Tu peux accepter ou annuler. Chaque invitation sert une seule fois. Un autre clic ouvre l’aide si le navigateur n’a pas envoyé de nouvelle invitation.
- **iPhone ou iPad.** L’aide indique comment ouvrir **Partager** dans Safari, choisir **Sur l’écran d’accueil** et confirmer avec **Ajouter**. Si l’option **Ouvrir comme app web** apparaît, active-la. [Guide d’Apple](https://support.apple.com/fr-ca/guide/iphone/iph42ab2f3a7/ios)
- **Autres navigateurs.** L’aide décrit les commandes d’installation disponibles dans les menus. Elle se lit au clavier et se ferme avec **Fermer l’aide** ou la touche Échap.

La mention **Installée** remplace le bouton au lancement en mode autonome (`display-mode: standalone` ou `navigator.standalone`) et lorsque la page reçoit `appinstalled`. Dans un onglet ordinaire, notamment Safari, une installation antérieure ou effectuée dans un autre navigateur peut être invisible. Le choix d’installation appartient au navigateur et à la personne qui le confirme. [Documentation Chromium](https://developer.chrome.com/docs/modern-web-guidance/guides/pwa/install-web-app)

## Consulter les fiches hors ligne

Ouvre l’app une première fois en ligne et attends **Prêt hors ligne** dans l’en-tête. Les bandes, les filtres, les fiches, le calcul et l’aide à l’installation restent disponibles après rechargement sans réseau. Les documents de référence externes nécessitent une connexion.

## Vérification du catalogue

Les bornes montantes (UL), descendantes (DL) et le mode duplex des 30 entrées ont été comparés aux deux tableaux de la Release 18 le 3 décembre 2026.

| Sélection | Référence publique |
| --- | --- |
| 16 bandes LTE | [3GPP TS 36.101 V18.7.0, tableau 5.5-1](https://etsi.org/deliver/etsi_ts/136100_136199/136101/18.07.00_60/ts_136101v180700p.pdf#page=45) |
| 14 bandes NR FR1 | [3GPP TS 38.101-1 V18.15.0, tableau 5.2-1](https://www.etsi.org/deliver/etsi_ts/138100_138199/13810101/18.15.00_60/ts_13810101v181500p.pdf#page=36) |

B29 (LTE) est classée FDD avec une descente de 717 à 728 MHz et une montée sur une autre bande en agrégation. n29 (NR) est classée SDL. Les fiches B66 et n77 précisent respectivement la condition d’agrégation en LTE et les plages canadiennes de n77.

La recherche inclut les bornes. **3550 MHz** donne **B48, n48, n77 et n78** dans cette sélection. Ces correspondances indiquent où se situe la fréquence parmi les plages normalisées. Les canaux utilisables, la largeur de porteuse, les restrictions régionales et le déploiement effectif demandent des renseignements distincts. [Contexte canadien du spectre — ISDE](https://ised-isde.canada.ca/site/spectrum-management-telecommunications/en/spectrum-allocation/spectrum-auctions)

## Développement et tests

La PWA est statique et fonctionne sans compilation ni dépendance d’exécution. Pour l’ouvrir localement, lance `python -m http.server 8000 --bind 127.0.0.1` à la racine et ouvre [Radio Terrain sur le serveur local](http://127.0.0.1:8000/).

Les tests du catalogue et du manifeste se lancent directement avec `node --test radio.test.cjs`. Pour exécuter aussi les essais de navigateur, utilise Node.js 20 ou plus récent, puis lance ces commandes à la racine du dépôt.

```sh
npm ci
npx playwright-core install chromium webkit
npm test
```

La suite ouvre l’app sous `/radio-terrain/` en Chromium et WebKit à 390 px. Elle vérifie les parcours d’installation, le clavier, n78 et la recherche 3550. Les choix du dialogue système et les signaux de lancement autonome sont simulés. Le test hors ligne installe le vrai service worker, arrête le serveur, coupe le réseau du navigateur, recharge l’app et réutilise le catalogue.

## Publication

Dans les paramètres Pages de GitHub, choisir **Deploy from a branch**, la branche **main** et le dossier **/(root)**. Le manifeste et les ressources utilisent des chemins relatifs au site. À chaque modification des fichiers mis en cache, mettre à jour la version dans `sw.js`. [Configurer la source de GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
