# Radio Terrain

Cet aide-mémoire en français canadien présente trois onglets sous l’en-tête. **Bandes** permet de rechercher une fréquence parmi 16 bandes LTE et 14 bandes 5G NR. **Calculs** compare deux lectures en dBm. **Boussole** affiche un cap et l’écart vers un azimut cible. Le catalogue est public et indépendant des opérateurs de télécommunications et des fabricants.

## Installer l’app

Ouvre le site en HTTPS sur ton téléphone et touche **Installer l’app** en haut de la page.

- **Android et Chromium.** Si le navigateur a émis `beforeinstallprompt`, le clic ouvre sa demande native. Tu peux accepter ou annuler. Chaque invitation sert une seule fois. Un autre clic ouvre l’aide si le navigateur n’a pas envoyé de nouvelle invitation.
- **iPhone ou iPad.** L’aide indique comment ouvrir **Partager** dans Safari, choisir **Sur l’écran d’accueil** et confirmer avec **Ajouter**. Si l’option **Ouvrir comme app web** apparaît, active-la. [Guide d’Apple](https://support.apple.com/fr-ca/guide/iphone/iph42ab2f3a7/ios)
- **Autres navigateurs.** L’aide décrit les commandes d’installation disponibles dans les menus. Elle se lit au clavier et se ferme avec **Fermer l’aide** ou la touche Échap.

La mention **Installée** apparaît à côté de l’état hors ligne dans l’en-tête au lancement en mode autonome (`display-mode: standalone` ou `navigator.standalone`) et lorsque la page reçoit `appinstalled`. Dans un onglet ordinaire, notamment Safari, une installation antérieure ou effectuée dans un autre navigateur peut être invisible. Le choix d’installation appartient au navigateur et à la personne qui le confirme. [Documentation Chromium](https://developer.chrome.com/docs/modern-web-guidance/guides/pwa/install-web-app)

## Utiliser les trois onglets hors ligne

Ouvre l’app une première fois en ligne et attends **Prêt hors ligne** dans l’en-tête. Les bandes, les filtres, le calcul, la boussole manuelle, l’aide à l’installation, le guide **Voir mon signal** et **Lexique et normes** restent disponibles après rechargement sans réseau. Les documents de référence externes nécessitent une connexion.

## Lexique et normes

Le menu du haut présente **Bandes**, **Boussole**, **Voir mon signal**, **Lexique et normes**, puis **Calculs**. Les deux panneaux sont accessibles depuis chacun des trois onglets. Sur un petit écran, fais glisser le menu ou touche un chevron, puis touche la destination. Au clavier, Tab parcourt les cinq entrées. Fermer un panneau ramène à son raccourci dans l’onglet en cours.

À l’ouverture du lexique, le titre reçoit le focus. Touche le champ pour saisir un sigle, un terme avec ou sans accents ou un numéro de norme. Choisis une catégorie pour restreindre les résultats. Les 27 définitions donnent le terme français, son nom anglais et un repère terrain. Dans les listes de bandes et du lexique, les lecteurs d’écran peuvent annoncer le nombre de résultats. Un message visible indique quand la recherche est vide de résultats.

La catégorie **Normes et sources** donne la portée de 13 références publiques. Les spécifications 3GPP publiées par l’ETSI couvrent les bandes des terminaux, les mesures et les exigences RF des stations. Les documents d’ISDE couvrent l’attribution du spectre canadien, un plan technique et l’homologation. Les guides de Rohde & Schwarz et d’Anritsu expliquent les mesures d’antenne et de câble. Un ROS de 2:1 correspond à environ 11 % de puissance réfléchie. Le critère d’acceptation dépend de l’équipement ou de l’opérateur. Les définitions, les repères et les résumés des sources sont inclus dans le cache de la PWA. [Rohde & Schwarz, figure 10](https://cdn.rohde-schwarz.com/pws/campaigns/rsa/WhitePaper-Intro-to-EMC-Amplifiers.pdf#page=12)

Cherche **RTWP** pour la puissance totale reçue en large bande côté station UMTS FDD. La lecture en dBm comprend les signaux utiles, les interférences et le bruit. La fiche précise les conditions de comparaison et renvoie à la définition au connecteur d’antenne RX, y compris la moyenne linéaire en diversité. Pour un compteur LTE ou NR, la définition applicable vient de la documentation de l’équipement. [3GPP TS 25.215 V19.0.0, § 5.2.1](https://www.etsi.org/deliver/etsi_ts/125200_125299/125215/19.00.00_60/ts_125215v190000p.pdf#page=16)

### Repères chiffrés

Coche **Repères chiffrés** pour consulter les dix repères hors ligne. Touche la case ou son libellé, ou appuie sur Espace lorsque la case a le focus. Décoche-la pour revenir aux définitions. La recherche est conservée et chaque vue retrouve sa catégorie. Le filtre des repères distingue **Idéal physique**, **Repère fabricant**, **Limite réglementaire / spécification** et **Pas de seuil universel**.

- **ROS et RL.** Le tableau relie le ROS, la fraction de puissance réfléchie et le RL exprimé en dB positifs. À 1,5:1, on obtient environ 4 % et 14,0 dB. À 2:1, on obtient environ 11,1 % et 9,5 dB. Un ROS de 1:1 décrit l’adaptation idéale. [Rohde & Schwarz · ROS et RL](https://www.rohde-schwarz.com/us/products/test-and-measurement/essentials-test-equipment/spectrum-analyzers/voltage-standing-wave-ratio-vswr-and-return-loss_258140.html) · [Adaptation des ports RF](https://www.rohde-schwarz.com/uk/applications/rf-port-impedance-verification_56279-789696.html)
- **Réception au terminal.** Les tableaux Teltonika concernent les modules Quectel et MeiG de ses appareils en 4G/5G. Les bornes explicites du guide sont conservées. Quand deux classes partagent une borne intermédiaire sans préciser l’égalité, l’app la range dans la classe la plus favorable. Le RSSI agrège les signaux, le bruit et les interférences. Les performances réelles dépendent aussi des conditions du réseau. [Guide Teltonika, section 4G/5G](https://wiki.teltonika-networks.com/view/Mobile_Signal_Strength_Recommendations#4G_and_5G)
- **RTWP et DTF.** Dans l’exemple fictif en UMTS FDD, passer de −105 à −95 dBm multiplie la puissance totale par dix. Il faut comparer bande passante, branche, charge et équipement avant d’interpréter cette variation. Pour un DTF, la distance en mètres situe une réflexion sur le câble. [TS 25.215, § 5.2.1](https://www.etsi.org/deliver/etsi_ts/125200_125299/125215/19.00.00_60/ts_125215v190000p.pdf#page=16) · [Anritsu · distance au défaut](https://dl.cdn-anritsu.com/en-us/test-measurement/ohs/10450-00061D/UserGuide/3-Adv-Cable_Antenna.04.08.html)
- **Normes et sources** présente aussi les bornes de B66 et n78 dans leurs fiches 3GPP. La bande normalisée n78 couvre 3 300 à 3 800 MHz. Le PNRH-520 vise certains systèmes canadiens de 3 450 à 3 900 MHz. Le droit d’émettre dépend de la licence applicable. [3GPP TS 36.101, tableau 5.5-1](https://www.etsi.org/deliver/etsi_ts/136100_136199/136101/18.07.00_60/ts_136101v180700p.pdf#page=45) · [3GPP TS 38.101-1, tableau 5.2-1](https://www.etsi.org/deliver/etsi_ts/138100_138199/13810101/18.15.00_60/ts_13810101v181500p.pdf#page=36) · [ISDE · PNRH-520](https://ised-isde.canada.ca/site/gestion-spectre-telecommunications/fr/dispositifs-materiel/plans-normalises-reseaux-hertziens/pnrh-520-prescriptions-techniques-pour-systemes-fixes-etou-mobiles-incluant-systemes-large-bande)

## Voir mon signal

Dans le menu du haut, touche **Voir mon signal**. Sur ordinateur, choisis le téléphone dont tu veux consulter la procédure. Sur mobile, tu peux corriger la famille proposée ou sélectionner **Modèle inconnu**. Une référence telle que `SM-S921W` est affichée telle que le navigateur la fournit. Sur un iPhone dont le navigateur indique uniquement la famille, le guide affiche « Apple iPhone ».

Le guide réunit 24 familles et deux choix de repli. Chaque fiche présente la procédure, ses précautions et la solution de repli. Les modèles et versions documentés sont précisés lorsqu’ils sont connus. Les sources comprennent notamment des guides canadiens pour TELUS et Rogers ainsi que ceux de TCL et de ZTE. Les barres donnent une indication approximative. Pour comparer deux lectures en dBm, vérifie qu’elles concernent la même ligne, la même technologie et la même mesure (par exemple le RSRP). [Catalogue des procédures et de leurs sources](signal-data.js)

Quatre fiches proposent un code de consultation à saisir soi-même dans l’app Téléphone. Pour l’iPhone, le guide canadien de SureCall documente l’ouverture de Field Test. Apple décrit les barres et les indicateurs double SIM. Pour les Xiaomi compatibles, le constructeur documente l’ouverture des informations du téléphone. Android permet de désactiver ce menu. Les chemins et les mesures disponibles varient avec le modèle, la version et l’opérateur. **Copier le code** agit sur un clic. Si le navigateur refuse, le code est sélectionné pour permettre la copie manuelle. [SureCall Canada, p. 27](https://surecall.com/content/prod_downloads/user-guides/Flare_3.0_Canada_User_Guide.pdf#page=28) · [Apple Canada](https://support.apple.com/fr-ca/guide/iphone/iphef7bb57dc/ios) · [Xiaomi](https://www.mi.com/my/support/faq/details/KA-07141/) · [AOSP](https://android.googlesource.com/platform/packages/apps/Settings/+/8839335d58b)

Sur **Samsung Galaxy**, deux boutons distincts copient `*#0011#` pour lire ServiceMode et `*#2263#` pour accéder à la sélection de bandes sur certains modèles. Le parcours illustré hors ligne présente d’abord le retour à la configuration notée sur la même SIM, puis un bref essai LTE sur son propre appareil. Il précise le risque de perte des appels et du réseau. L’accès dépend du Galaxy, de One UI, du CSC et de l’opérateur. Si les menus diffèrent, le repli officiel est **État de la carte SIM**. Les codes et menus proviennent de témoignages. L’encadré **Comprendre bande, canal et PCI** est accessible pour chaque famille. [Aide Samsung · état de la SIM](https://www.samsung.com/lb/support/mobile-devices/smart-phone-how-to-check-signal-strength/) · [Témoignage ServiceMode](https://community.samsung.com/it/conversations/galaxy-s26-series/galaxy-s26-problemi-di-ricezione-aggancio-5g-dopo-gli-ultimi/eu_15274153) · [Accès variable à la sélection](https://community.samsung.com/in/conversations/galaxy-m/Band-select-mode/r2_20916977) · [Témoignage sur la restauration](https://community.samsung.com/us/conversations/legacy-s-phones/S10-Rear-Camera-Auto-Focus-Problem/us_1004474?commentId=us_1005227)

Sur **Google Pixel**, tu peux copier `*#*#4636#*#*` et le coller dans **Téléphone → Clavier**. Si nécessaire, efface le dernier `*` et tape-le à la main, sans appuyer sur **Appeler**. Si le menu s’ouvre, consulte la force du signal sans modifier les réglages. Ce menu facultatif d’AOSP dépend du modèle, de la version, de l’opérateur et du composeur. Google ne garantit pas sa disponibilité sur chaque Pixel. Le chemin de repli documenté par Google est **Paramètres → À propos du téléphone → État de la carte SIM**. [AOSP Settings · TestingSettingsBroadcastReceiver](https://android.googlesource.com/platform/packages/apps/Settings/+/8839335d58b385a0b252126b90c9794ff63a08f1/src/com/android/settings/TestingSettingsBroadcastReceiver.java) · [Aide Google Pixel](https://support.google.com/pixelphone/answer/10402530?hl=fr)

L’identification utilise localement les indications explicites du navigateur. À l’ouverture du guide sur un téléphone compatible, l’app peut demander le champ `model` des User-Agent Client Hints. Une information absente ou contradictoire laisse le choix manuel accessible. La largeur d’écran sert uniquement à la mise en page. Le modèle reste en mémoire dans la fenêtre. L’app ne lit ni le modem ni la position et ne transmet aucune mesure ou identification. [Documentation Chromium sur les Client Hints](https://developer.chrome.com/docs/privacy-security/user-agent-client-hints)

## Mises à jour automatiques

À l’ouverture, au retour au premier plan, à la restauration d’une page par le navigateur et à la reconnexion, l’app vérifie le service worker en arrière-plan avec `updateViaCache: 'none'`. Tu peux continuer à utiliser la recherche, les filtres et la boussole pendant le téléchargement.

À partir de la **1.2.3**, l’app installée affiche la nouvelle version dans la même ouverture. Le navigateur télécharge l’ensemble des ressources dans un cache distinct et vérifie chaque empreinte SHA-256. Une fois ce cache complet, le nouveau service worker prend le contrôle. La fenêtre installée compare sa version à celle du worker et se rafraîchit une fois si elles diffèrent. La première installation conserve la page affichée. [Cycle de vie du service worker](https://web.dev/articles/service-worker-lifecycle)

Pour ce rafraîchissement, chaque fenêtre garde sa recherche, son filtre, les bandes dépliées, l’onglet actif, les deux lectures en dBm et les réglages manuels de boussole dans son stockage de session local. Si le guide de signal est ouvert, il reprend aussi la famille choisie manuellement et l’ouverture de ses sources. Si le lexique est ouvert, il reprend la recherche, la catégorie et la position dans les résultats. L’app restaure ces données puis les retire du stockage. Pour reprendre un cap en direct après le rafraîchissement, touche **Activer**. Si le navigateur bloque la sauvegarde, la saisie reste à l’écran. Un onglet ordinaire conserve également sa page jusqu’à sa prochaine navigation.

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

Les fiches LTE B12 et B17 expliquent leur recouvrement en 700 MHz inférieur. Côté tour, B12 reçoit de 699 à 716 MHz et émet de 729 à 746 MHz. B17 reçoit de 704 à 716 MHz et émet de 734 à 746 MHz. Les deux plages de B17 sont entièrement comprises dans B12. La n12 a sa propre fiche 5G NR. [3GPP TS 36.101 V12.30.0, tableau 5.5-1](https://www.etsi.org/deliver/etsi_ts/136100_136199/136101/12.30.00_60/ts_136101v123000p.pdf#page=29)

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

Les tests du guide couvrent les profils mobiles Android et iPhone à 320 et 390 px, le choix sur ordinateur, les indications contradictoires, la correction manuelle, le presse-papier refusé et les procédures accessibles après l’arrêt du serveur. Sur le profil Pixel 7, Chromium copie le code et le recolle dans un champ local avec son propre presse-papier, en ligne puis hors ligne. Le test vérifie aussi la sélection manuelle quand la permission d’écriture est refusée. Les appareils sont simulés sur PC. Les procédures de consultation du modem proviennent de la documentation publique et n’ont pas été testées sur téléphone physique.

Les tests du lexique vérifient les recherches **VSWR**, **ROS**, **SINR** et **RTWP**, les accents, le filtre, le champ vide et l’absence de résultat. Ils exercent le clavier et mesurent les débordements à 320, 390 et 1 024 px dans Chromium et WebKit. Après l’arrêt du serveur, une nouvelle fenêtre doit retrouver les 27 entrées, les 13 résumés de sources et la fiche RTWP depuis le service worker.

Les essais 1.2.6 vérifient les valeurs et les unités, l’égalité aux bornes Teltonika, la lecture simultanée des classes à 320 et 390 px, les notes B12/B17 et les deux boutons de copie Galaxy sur mobile et ordinateur. Chromium utilise son presse-papier natif. WebKit utilise un presse-papier de test qui contrôle le geste et simule le refus.

Pour inclure la migration réelle, définis `RADIO_TERRAIN_PREVIOUS` sur le commit public 1.2.7 ci-dessous ou sur `bcd5485` (même arbre local). Le serveur sert ces octets, puis la 1.2.8 et une version d’essai sur la même origine. Les tests vérifient le cache, le rechargement unique, le nouvel ordre du menu et la conservation du calcul en cours. Les bases antérieures restent utilisables avec `2982f06` pour la 1.2.6, `a59324b` pour la 1.2.5, `0e04f09` pour la 1.2.4, `194317b` pour la 1.2.3 et `9fbc729` pour la 1.2.2.

```powershell
$env:RADIO_TERRAIN_PREVIOUS = '33ccebeba6fbb77b9e7c50b89ea271960e48effd'
npm test
```

### Préparer les ressources d’une version

1. Donner à chaque livraison un nouveau numéro dans `package.json` et le fichier de verrouillage, par exemple avec `npm version patch --no-git-tag-version`. La page et le service worker utilisent ce numéro pour décider du rafraîchissement. Pour un nouveau fichier nécessaire hors ligne, compléter la liste dans `scripts/release.cjs`.
2. Exécuter `npm run release:assets`. Cette commande inscrit la version dans les URL de ressources et le pied de page, ajoute les empreintes des scripts et du CSS dans le HTML, puis génère la liste des empreintes dans `sw.js`. Le cache est identifié par le périmètre de l’app, sa version et l’empreinte du lot. Le manifeste conserve son identifiant et son URL de démarrage.
3. Exécuter `npm test` et commiter les ressources et les métadonnées générées ensemble. Le test d’intégrité signale tout fichier qui doit être régénéré. Les fins de ligne des ressources texte sont fixées à LF pour que les octets testés sous Windows correspondent aux octets publiés par Pages.

## Publication

Le dépôt public est `kcote84/Tech-Radio`. GitHub Pages publie la racine de `main`. Les chemins de la PWA sont relatifs à `/Tech-Radio/`. [Ouvrir Radio Terrain](https://kcote84.github.io/Tech-Radio/) · [Configurer la source de GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
