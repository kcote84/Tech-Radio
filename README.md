# Radio Terrain

Cet aide-mémoire en français canadien présente trois onglets sous l’en-tête. **Bandes** permet de rechercher une fréquence parmi 16 bandes LTE et 14 bandes 5G NR. **Calculs** compare deux lectures en dBm. **Boussole** affiche un cap et l’écart vers un azimut cible. Le catalogue est public et indépendant des opérateurs de télécommunications et des fabricants.

## Installer l’app

Ouvre le site en HTTPS sur ton téléphone et touche **Installer l’app** en haut de la page.

- **Android et Chromium.** Si le navigateur a émis `beforeinstallprompt`, le clic ouvre sa demande native. Tu peux accepter ou annuler. Chaque invitation sert une seule fois. Un autre clic ouvre l’aide si le navigateur n’a pas envoyé de nouvelle invitation.
- **iPhone ou iPad.** L’aide indique comment ouvrir **Partager** dans Safari, choisir **Sur l’écran d’accueil** et confirmer avec **Ajouter**. Si l’option **Ouvrir comme app web** apparaît, active-la. [Guide d’Apple](https://support.apple.com/fr-ca/guide/iphone/iph42ab2f3a7/ios)
- **Autres navigateurs.** L’aide décrit les commandes d’installation disponibles dans les menus. Elle se lit au clavier et se ferme avec **Fermer l’aide** ou la touche Échap.

La mention **Installée** apparaît à côté de l’état hors ligne dans l’en-tête au lancement en mode autonome (`display-mode: standalone` ou `navigator.standalone`) et lorsque la page reçoit `appinstalled`. Dans un onglet ordinaire, notamment Safari, une installation antérieure ou effectuée dans un autre navigateur peut être invisible. Le choix d’installation appartient au navigateur et à la personne qui le confirme. [Documentation Chromium](https://developer.chrome.com/docs/modern-web-guidance/guides/pwa/install-web-app)

## Utiliser les trois onglets hors ligne

Ouvre l’app une première fois en ligne et attends **Prêt hors ligne** dans l’en-tête. Les bandes, les filtres, le calcul, la boussole manuelle et l’aide à l’installation restent disponibles après rechargement sans réseau. Les documents de référence externes nécessitent une connexion.

## Mises à jour automatiques

À l’ouverture, au retour au premier plan, à la restauration d’une page par le navigateur et à la reconnexion, l’app vérifie le service worker en arrière-plan avec `updateViaCache: 'none'`. Tu peux continuer à utiliser la recherche, les filtres et la boussole pendant le téléchargement.

À partir de la **1.2.3**, l’app installée affiche la nouvelle version dans la même ouverture. Le navigateur télécharge l’ensemble des ressources dans un cache distinct et vérifie chaque empreinte SHA-256. Une fois ce cache complet, le nouveau service worker prend le contrôle. La fenêtre installée compare sa version à celle du worker et se rafraîchit une fois si elles diffèrent. La première installation conserve la page affichée. [Cycle de vie du service worker](https://web.dev/articles/service-worker-lifecycle)

Pour ce rafraîchissement, chaque fenêtre garde sa recherche, son filtre, les bandes dépliées, l’onglet actif, les deux lectures en dBm et les réglages manuels de boussole dans son stockage de session local. L’app restaure ces données puis les retire du stockage. Pour reprendre un cap en direct après le rafraîchissement, touche **Activer**. Si le navigateur bloque la sauvegarde, la saisie reste à l’écran. Un onglet ordinaire conserve également sa page jusqu’à sa prochaine navigation.

**Transition depuis la 1.2.2.** Si cette version est déjà à l’écran quand la 1.2.3 arrive, la recherche en cours reste intacte. Une actualisation ou une réouverture affiche la 1.2.3, même hors ligne si le téléchargement est terminé. Cette étape est propre à la page 1.2.2 déjà distribuée. Les mises à jour suivantes s’appliquent automatiquement dans la fenêtre installée.

Une coupure ou une empreinte incorrecte laisse la version active utilisable hors ligne. L’app réessaie à la reconnexion, à la reprise ou à l’ouverture suivante. Le cache de la génération précédente reste disponible pour ses ressources versionnées encore demandées par une fenêtre ouverte.

## Boussole

Ouvre **Boussole**, pose le téléphone à plat et vise avec le bord supérieur de l’écran. Touche **Activer** pour démarrer le capteur et répondre à la demande du navigateur, si elle apparaît. Le cadran affiche le cap de 0 à 359° et l’une des huit directions. **Désactiver**, changer d’onglet dans l’app ou passer en arrière-plan coupe l’écoute. Le calcul reste sur l’appareil. La boussole n’utilise ni le GPS, ni un serveur, ni un historique des mesures.

- Sur iPhone, un `webkitCompassHeading` valide indique le **nord magnétique**. Une précision négative invalide la mesure. L’app signale aussi une précision faible lorsque l’incertitude annoncée atteint ±45°, la largeur d’un secteur du cadran. [Documentation du capteur Apple](https://developer.apple.com/documentation/webkitjs/deviceorientationevent/1804769-webkitcompassaccuracy)
- Avec les événements standard, seules les mesures portant `absolute === true` et un angle valide alimentent le cadran. L’affichage indique **Référence du nord non confirmée** car l’API reçue ne précise pas la nature du nord. La rotation de l’écran est prise en compte. [Orientation de l’appareil — W3C](https://www.w3.org/TR/orientation-event/)
- En cas de refus, de capteur absent, de mesure inutilisable ou après cinq secondes sans cap absolu valide, le cadran peut s’utiliser en **Mode manuel**. Près du métal ou d’un aimant, éloigne-toi et reprends la lecture.
- Pour viser une direction, entre un **azimut cible** de 0 à 359°. Par exemple, depuis 359°, une cible de 0° demande 1° à droite. Laisse le champ vide pour lire uniquement le cap.

## Vérification du catalogue

Les fréquences sont affichées du point de vue de la radio de la tour. **TX (DL)** est la plage où la tour émet vers le mobile. **RX (UL)** est celle où la tour reçoit le signal du mobile. Le bouton **i** près des filtres explique ces repères et la recherche en MHz, même hors ligne. Touche **Fermer** ou appuie sur **Échap** pour revenir aux résultats. Les bornes et le mode duplex des 30 entrées ont été comparés aux deux tableaux de la Release 18 le 3 décembre 2026.

| Sélection | Référence publique |
| --- | --- |
| 16 bandes LTE | [3GPP TS 36.101 V18.7.0, tableau 5.5-1](https://etsi.org/deliver/etsi_ts/136100_136199/136101/18.07.00_60/ts_136101v180700p.pdf#page=45) |
| 14 bandes NR FR1 | [3GPP TS 38.101-1 V18.15.0, tableau 5.2-1](https://www.etsi.org/deliver/etsi_ts/138100_138199/13810101/18.15.00_60/ts_13810101v181500p.pdf#page=36) |

B29 (LTE) et n29 (NR) offrent un TX de 717 à 728 MHz et aucun RX tour sur cette bande. B29 est classée FDD et utilise une autre bande pour le RX en agrégation de porteuses. n29 est classée SDL. Les fiches B66 et n77 précisent respectivement la condition d’agrégation en LTE et les plages canadiennes de n77.

La recherche inclut les bornes. **3550 MHz** donne **B48, n48, n77 et n78** dans cette sélection. Ces correspondances indiquent où se situe la fréquence parmi les plages normalisées. Les canaux utilisables, la largeur de porteuse, les restrictions régionales et le déploiement effectif demandent des renseignements distincts. [Contexte canadien du spectre — ISDE](https://ised-isde.canada.ca/site/spectrum-management-telecommunications/en/spectrum-allocation/spectrum-auctions)

## Développement et tests

La PWA est statique et fonctionne sans compilation ni dépendance d’exécution. Pour l’ouvrir localement, lance `python -m http.server 8000 --bind 127.0.0.1` à la racine et ouvre [Radio Terrain sur le serveur local](http://127.0.0.1:8000/).

Les tests du catalogue et du manifeste se lancent directement avec `node --test radio.test.cjs`. Pour exécuter aussi les essais de navigateur, utilise Node.js 20 ou plus récent, puis lance ces commandes à la racine du dépôt.

```sh
npm ci
npx playwright-core install chromium webkit
npm test
```

La suite ouvre l’app sous `/Tech-Radio/` dans Chromium et WebKit à 390 px. Elle vérifie aussi le bouton Installer, n78 et 3550 MHz. Les tests de mise à jour servent plusieurs versions sur la même origine avec de vrais service workers. Ils retardent un fichier, renvoient une ancienne ressource avec HTTP 200, interrompent un téléchargement et arrêtent le serveur pour vérifier le redémarrage hors ligne. Les tests de boussole simulent les permissions et les mesures des capteurs. Le cadran, les commandes et le stockage hors ligne s’exécutent dans les navigateurs du PC.

Pour inclure le passage de la vraie 1.2.2 à la 1.2.3, définir la variable d’environnement `RADIO_TERRAIN_PREVIOUS` sur `9fbc729` (version publique 1.2.2) ou `d539e09` (même arbre local). Les tests servent les octets de cette version depuis Git, puis la 1.2.3, puis une version d’essai sur la même origine. Ils comptent les navigations dans Chromium et WebKit et vérifient les ressources en cache et les saisies restaurées. Les signaux de mode installé mobile sont simulés sur le PC.

```powershell
$env:RADIO_TERRAIN_PREVIOUS = '9fbc729'
node --test --test-concurrency=1 radio.test.cjs tests/mobile.browser.cjs tests/updates.browser.cjs tests/compass.browser.cjs
```

### Préparer les ressources d’une version

1. Donner à chaque livraison un nouveau numéro dans `package.json` et le fichier de verrouillage, par exemple avec `npm version patch --no-git-tag-version`. La page et le service worker utilisent ce numéro pour décider du rafraîchissement. Pour un nouveau fichier nécessaire hors ligne, compléter la liste dans `scripts/release.cjs`.
2. Exécuter `npm run release:assets`. Cette commande inscrit la version dans les URL de ressources et le pied de page, ajoute les empreintes des scripts et du CSS dans le HTML, puis génère la liste des empreintes dans `sw.js`. Le cache est identifié par le périmètre de l’app, sa version et l’empreinte du lot. Le manifeste conserve son identifiant et son URL de démarrage.
3. Exécuter `npm test` et commiter les ressources et les métadonnées générées ensemble. Le test d’intégrité signale tout fichier qui doit être régénéré. Les fins de ligne des ressources texte sont fixées à LF pour que les octets testés sous Windows correspondent aux octets publiés par Pages.

## Publication

Le dépôt public est `kcote84/Tech-Radio`. GitHub Pages publie la racine de `main`. Les chemins de la PWA sont relatifs à `/Tech-Radio/`. [Ouvrir Radio Terrain](https://kcote84.github.io/Tech-Radio/) · [Configurer la source de GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
