'use strict';

const glossarySections = [
  {
    name: 'Mesures d’antenne et de câble',
    entries: [
      {code: 'VSWR / ROS', fr: 'Rapport d’ondes stationnaires', en: 'Voltage Standing Wave Ratio',
        note: 'Un ROS de 1:1 correspond à une adaptation idéale. À 2:1, environ 11 % de la puissance incidente est réfléchie au point de mesure. Il n’existe aucun seuil universel de réussite.'},
      {code: 'RL', fr: 'Affaiblissement de réflexion', en: 'Return Loss',
        note: 'Un RL de 20 dB correspond à 1 % de puissance réfléchie. Plus le RL exprimé en valeur positive est grand, meilleure est l’adaptation à la fréquence mesurée.'},
      {code: 'DTF', fr: 'Distance au défaut', en: 'Distance to Fault',
        note: 'Un pic de réflexion aide à situer une discontinuité le long du câble. Règle le facteur de vélocité selon le câble pour lire sa distance correctement.'}
    ]
  },
  {
    name: 'Liaisons radio',
    entries: [
      {code: 'RF', fr: 'Radiofréquence', en: 'Radio Frequency',
        note: 'Relève la fréquence de mesure. Un même câble ou une même antenne peut réagir différemment d’une bande à l’autre.'},
      {code: 'TX', fr: 'Émission', en: 'Transmit',
        note: 'Dans Radio Terrain, le point de vue est celui de la tour. Son TX envoie le signal vers le mobile sur la liaison descendante (DL).'},
      {code: 'RX', fr: 'Réception', en: 'Receive',
        note: 'Le RX de la tour reçoit le signal émis par le mobile sur la liaison montante (UL). Une bande SDL ne comporte aucun RX tour sur cette bande.'},
      {code: 'UL', fr: 'Liaison montante', en: 'Uplink',
        note: 'Le mobile émet et la tour reçoit. Cherche la fréquence UL dans la plage RX de la tour.'},
      {code: 'DL', fr: 'Liaison descendante', en: 'Downlink',
        note: 'La tour émet et le mobile reçoit. Un RSRP lu sur le téléphone caractérise un signal de référence de cette liaison.'},
      {code: 'FDD', fr: 'Duplexage en fréquence', en: 'Frequency Division Duplex',
        note: 'Dans une paire FDD, la tour émet et reçoit sur deux plages de fréquences distinctes. Vérifie le sens associé à chaque plage.'},
      {code: 'TDD', fr: 'Duplexage dans le temps', en: 'Time Division Duplex',
        note: 'La tour et le mobile utilisent la même fréquence à des instants différents. La seule fréquence ne donne donc pas le sens de la liaison.'},
      {code: 'SDL', fr: 'Liaison descendante supplémentaire', en: 'Supplementary Downlink',
        note: 'Cette bande ajoute de la capacité de la tour vers le mobile. La liaison montante utilise une autre bande.'},
      {code: 'MIMO', fr: 'Entrées multiples, sorties multiples', en: 'Multiple Input Multiple Output',
        note: 'Plusieurs antennes peuvent servir à la diversité ou à transmettre plusieurs couches. Une configuration 4×4 ne garantit pas quatre couches actives.'}
    ]
  },
  {
    name: 'Mesures du signal',
    entries: [
      {code: 'RSRP', fr: 'Puissance reçue du signal de référence', en: 'Reference Signal Received Power',
        note: 'Le téléphone indique généralement cette puissance en dBm. En NR, relève aussi le type de référence (SS-RSRP ou CSI-RSRP) pour comparer deux lectures.'},
      {code: 'RSRQ', fr: 'Qualité reçue du signal de référence', en: 'Reference Signal Received Quality',
        note: 'En LTE, ce rapport en dB compare N × RSRP au RSSI sur la même largeur de mesure, où N est le nombre de blocs de ressources. La qualité peut varier à RSRP égal.'},
      {code: 'RSSI', fr: 'Indicateur de puissance totale reçue', en: 'Received Signal Strength Indicator',
        note: 'Exprimé en dBm, le RSSI inclut les signaux reçus, les interférences et le bruit. Compare des lectures prises sur la même largeur de bande.'},
      {code: 'SINR', fr: 'Rapport signal sur interférences et bruit', en: 'Signal to Interference plus Noise Ratio',
        note: 'Ce rapport en dB indique à quel point le signal utile ressort des interférences et du bruit. En NR, compare des lectures du même type, par exemple deux SS-SINR.'},
      {code: 'RTWP', fr: 'Puissance totale reçue en large bande', en: 'Received Total Wideband Power',
        note: 'En UMTS FDD, cette puissance en dBm côté station comprend les signaux utiles, les interférences et le bruit, y compris le bruit du récepteur. Le plancher de bruit représente la contribution du bruit seul. Compare les relevés à bande passante, branche ou combinaison de branches, charge et équipement comparables.'}
    ]
  },
  {
    name: 'Réseau et canaux',
    entries: [
      {code: 'LTE', fr: 'Évolution à long terme', en: 'Long Term Evolution',
        note: 'Les bandes LTE du catalogue portent le préfixe B. Vérifie la technologie avant de comparer deux numéros de bande.'},
      {code: 'NR', fr: 'Nouvelle radio 5G', en: 'New Radio',
        note: 'Les bandes NR portent le préfixe n. Note par exemple n78 si le téléphone identifie cette bande.'},
      {code: 'UE', fr: 'Équipement utilisateur', en: 'User Equipment',
        note: 'Un téléphone est un UE. Les tableaux de bandes UE indiquent les plages normalisées côté terminal.'},
      {code: 'BS', fr: 'Station de base', en: 'Base Station',
        note: 'Pour connaître les exigences RF d’une station, relève sa technologie et sa classe avant de choisir la spécification.'},
      {code: 'PCI', fr: 'Identité physique de cellule', en: 'Physical Cell Identity',
        note: 'Plusieurs cellules peuvent réutiliser le même PCI. Note aussi la technologie et le canal pour comparer tes observations.'},
      {code: 'EARFCN', fr: 'Numéro absolu de canal radio LTE', en: 'E-UTRA Absolute Radio Frequency Channel Number',
        note: 'Ce numéro situe la fréquence de la porteuse sur la grille LTE. Pour le convertir, utilise la bande et le sens UL ou DL concernés.'},
      {code: 'NR-ARFCN', fr: 'Numéro absolu de canal radio NR', en: 'NR Absolute Radio Frequency Channel Number',
        note: 'Il désigne une fréquence de référence sur la grille NR. Lorsque des bandes se chevauchent, relève aussi la bande indiquée par le téléphone.'}
    ]
  },
  {
    name: 'Unités',
    entries: [
      {code: 'dB', fr: 'Décibel', en: 'Decibel',
        note: 'Le dB exprime un rapport. Passer de −90 à −87 dBm représente une hausse de 3 dB, soit environ le double de la puissance.'},
      {code: 'dBm', fr: 'Décibel par rapport à un milliwatt', en: 'Decibel relative to one milliwatt',
        note: '0 dBm correspond à 1 mW. Entre deux puissances reçues, −80 dBm est plus élevé que −90 dBm.'},
      {code: 'dBi', fr: 'Décibel par rapport à une antenne isotrope', en: 'Decibel relative to an isotropic radiator',
        note: 'Cette unité exprime le gain de l’antenne dans une direction donnée. Vérifie la fréquence et la direction auxquelles le gain annoncé s’applique.'}
    ]
  },
  {
    name: 'Normes et sources',
    entries: [
      {code: '3GPP TS 36.101', fr: 'Bandes LTE du terminal',
        note: 'ETSI, V18.7.0, tableau 5.5-1. Les bandes E-UTRA y sont décrites du point de vue de l’UE. Le tableau sert à vérifier les plages UL et DL du catalogue.',
        url: 'https://www.etsi.org/deliver/etsi_ts/136100_136199/136101/18.07.00_60/ts_136101v180700p.pdf#page=44'},
      {code: '3GPP TS 38.101-1', fr: 'Bandes NR du terminal en FR1',
        note: 'ETSI, V18.15.0, tableau 5.2-1. Cette partie traite des terminaux NR en gamme FR1, en fonctionnement autonome. Elle indique les plages et les modes de duplexage.',
        url: 'https://www.etsi.org/deliver/etsi_ts/138100_138199/13810101/18.15.00_60/ts_13810101v181500p.pdf#page=36'},
      {code: '3GPP TS 36.214', fr: 'Mesures de couche physique LTE',
        note: 'ETSI, V18.1.0, section 5.1. Elle définit les mesures de l’UE, dont le RSRP et le RSRQ, et précise ce qui entre dans le RSSI de la porteuse E-UTRA.',
        url: 'https://www.etsi.org/deliver/etsi_ts/136200_136299/136214/18.01.00_60/ts_136214v180100p.pdf'},
      {code: '3GPP TS 38.215', fr: 'Mesures de couche physique NR',
        note: 'ETSI, V18.3.0, section 5.1. Elle définit notamment le RSRP, le RSRQ et le SINR mesurés à partir des signaux de synchronisation (SS) ou des signaux de référence CSI.',
        url: 'https://www.etsi.org/deliver/etsi_ts/138200_138299/138215/18.03.00_60/ts_138215v180300p.pdf'},
      {code: '3GPP TS 25.215', fr: 'RTWP de la station en UMTS FDD',
        note: 'ETSI, V19.0.0, § 5.2.1. Le point de référence est le connecteur d’antenne RX et la bande mesurée est celle du filtre de réception. En diversité, la station rapporte la moyenne linéaire des puissances des branches. Pour interpréter un compteur LTE ou NR, consulte sa définition dans la documentation de l’équipement.',
        url: 'https://www.etsi.org/deliver/etsi_ts/125200_125299/125215/19.00.00_60/ts_125215v190000p.pdf#page=16'},
      {code: '3GPP TS 36.104', fr: 'Émission et réception de la station LTE',
        note: 'ETSI, V18.6.0. Elle spécifie les exigences RF côté station de base E-UTRA. Pour interpréter un essai, il faut identifier la classe de station et les conditions applicables.',
        url: 'https://www.etsi.org/deliver/etsi_ts/136100_136199/136104/18.06.00_60/ts_136104v180600p.pdf'},
      {code: '3GPP TS 38.104', fr: 'Émission et réception de la station NR',
        note: 'ETSI, V18.12.0. Elle définit les exigences RF côté station de base 5G NR. Le type de station détermine notamment si la mesure est conduite ou rayonnée.',
        url: 'https://www.etsi.org/deliver/etsi_ts/138100_138199/138104/18.12.00_60/ts_138104v181200p.pdf'},
      {code: 'ISDE', fr: 'Tableau canadien d’attribution des bandes de fréquences',
        note: 'Innovation, Sciences et Développement économique Canada attribue des bandes à des services de radiocommunication. Lis les renvois de la bande. Pour connaître les droits d’un titulaire, consulte sa licence.',
        url: 'https://ised-isde.canada.ca/site/gestion-spectre-telecommunications/fr/attribution-spectre/tableau-canadien-dattribution-bandes-frequences'},
      {code: 'PNRH-520', fr: 'Prescriptions canadiennes pour 3 450 à 3 900 MHz',
        note: 'ISDE, 3ᵉ édition (SRSP-520 en anglais). Le plan fixe des prescriptions techniques pour les systèmes fixes ou mobiles visés, dont les systèmes à utilisation flexible. La section 1 précise son champ d’application.',
        url: 'https://ised-isde.canada.ca/site/gestion-spectre-telecommunications/fr/dispositifs-materiel/plans-normalises-reseaux-hertziens/pnrh-520-prescriptions-techniques-pour-systemes-fixes-etou-mobiles-incluant-systemes-large-bande'},
      {code: 'PNR-100', fr: 'Homologation des appareils radio au Canada',
        note: 'ISDE (RSP-100 en anglais). Cette procédure porte sur l’obtention et le maintien de l’homologation des appareils radio et de radiodiffusion de catégorie I visés.',
        url: 'https://ised-isde.canada.ca/site/gestion-spectre-telecommunications/fr/dispositifs-materiel/procedures-normes-radioelectriques-pnr/pnr-100-homologation-appareils-radio-materiel-radiodiffusion'},
      {code: 'Rohde & Schwarz', fr: 'ROS et puissance réfléchie',
        note: 'La figure 10 du fabricant relie le VSWR à la fraction de puissance réfléchie. Le repère de 11 % à 2:1 découle de cette relation physique. Pour décider si une installation est acceptable, applique le seuil spécifié par l’opérateur ou le fabricant pour l’équipement et la fréquence concernés.',
        url: 'https://cdn.rohde-schwarz.com/pws/campaigns/rsa/WhitePaper-Intro-to-EMC-Amplifiers.pdf#page=12'},
      {code: 'Anritsu · RL', fr: 'Affaiblissement de réflexion et adaptation',
        note: 'Ce guide de mesure explique la relation entre Return Loss et ROS pour une ligne et une antenne. Il donne l’exemple de 20 dB de RL pour 1 % de puissance réfléchie.',
        url: 'https://dl.cdn-anritsu.com/en-us/test-measurement/files/Technical-Notes/White-Paper/11410-00427F.pdf#page=3'},
      {code: 'Anritsu · DTF', fr: 'Localiser une réflexion le long du câble',
        note: 'Le fabricant décrit la mesure Distance to Fault et l’effet du facteur de vélocité sur la distance affichée. Le pic localise une réflexion dont la cause reste à vérifier sur place.',
        url: 'https://dl.cdn-anritsu.com/en-us/test-measurement/ohs/10450-00061D/UserGuide/3-Adv-Cable_Antenna.04.08.html'}
    ]
  }
];
