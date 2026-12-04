'use strict';

const benchmarkSources = new Map([
  ...glossarySections.flatMap(section => section.entries.filter(entry => entry.url).map(entry => [entry.code, entry.url])),
  ['Rohde & Schwarz · ROS et RL', 'https://www.rohde-schwarz.com/us/products/test-and-measurement/essentials-test-equipment/spectrum-analyzers/voltage-standing-wave-ratio-vswr-and-return-loss_258140.html'],
  ['Rohde & Schwarz · adaptation des ports RF', 'https://www.rohde-schwarz.com/uk/applications/rf-port-impedance-verification_56279-789696.html'],
  ['Teltonika · guide 4G et 5G', 'https://wiki.teltonika-networks.com/view/Mobile_Signal_Strength_Recommendations#4G_and_5G']
]);

// Les mêmes exemples apparaissent aussi dans les fiches des trois documents normatifs.
const spectrumExamples = [
  {code: 'LTE B66', ref: '3GPP TS 36.101', columns: ['Côté tour', 'Plage normalisée'],
    rows: [['RX (UL)', '1 710 à 1 780 MHz'], ['TX (DL)', '2 110 à 2 200 MHz']],
    note: 'Bande FDD, tableau 5.5-1. La portion DL de 2 180 à 2 200 MHz s’utilise en agrégation de porteuses (note 4).'},
  {code: '5G n78', ref: '3GPP TS 38.101-1', columns: ['Côté tour', 'Plage normalisée'],
    rows: [['TX et RX (TDD)', '3 300 à 3 800 MHz']],
    note: 'Bande NR FR1 du terminal, tableau 5.2-1. La tour alterne émission et réception sur la même plage.'},
  {code: 'PNRH-520', ref: 'PNRH-520', columns: ['Champ du plan', 'Plage visée'],
    rows: [['Canada', '3 450 à 3 900 MHz']],
    note: 'Le plan d’ISDE vise les systèmes fixes ou mobiles précisés à la section 1. Il dépasse la borne haute de n78 (3 800 MHz). Il ne donne aucune autorisation d’émettre. Vérifie la licence applicable.'}
];

const benchmarkSections = [
  {
    name: 'Adaptation d’antenne', type: 'Idéal physique',
    sources: ['Rohde & Schwarz · ROS et RL', 'Rohde & Schwarz · adaptation des ports RF'],
    entries: [
      {code: 'VSWR / ROS / RL', columns: ['ROS', 'Puissance réfléchie', 'RL positif'],
        rows: [['1:1', '0 %', '+∞ dB'], ['1,5:1', '≈ 4 %', '≈ 14,0 dB'], ['2:1', '≈ 11,1 %', '≈ 9,5 dB'], ['∞', '100 %', '0 dB']],
        note: '1:1 est l’idéal. Plus le ROS est bas et plus le RL positif est élevé, meilleure est l’adaptation. À 0 dB de RL, toute la puissance est réfléchie. Ces équivalences au point de mesure ne fixent aucun seuil universel.'}
    ]
  },
  {
    name: 'Repères de réception au terminal (guide Teltonika)', type: 'Repère fabricant',
    direction: 'Plus haut = classe plus favorable',
    scope: 'Ces repères visent les terminaux Teltonika à module Quectel ou MeiG, en 4G/5G. Le débit reste variable.',
    detail: 'La lecture est notée x. Quand le guide partage une borne intermédiaire entre deux classes, l’égalité va ici à la classe la plus favorable. Les inégalités explicites du guide priment. Ces repères ne garantissent ni débit ni fonctionnement et ne définissent ni conformité 3GPP ni alarme de tour.',
    sources: ['Teltonika · guide 4G et 5G'],
    entries: [
      {code: 'RSRP', columns: ['Signal de référence', 'Lecture x (dBm)'],
        rows: [['Excellent', 'x ≥ −80'], ['Bon', '−90 ≤ x < −80'], ['Moyen à faible', '−100 ≤ x < −90'], ['Faible', 'x < −100']]},
      {code: 'RSRQ', columns: ['Qualité du signal', 'Lecture x (dB)'],
        rows: [['Excellente', 'x ≥ −10'], ['Bonne', '−15 ≤ x < −10'], ['Moyenne à faible', '−20 < x < −15'], ['Faible', 'x ≤ −20']]},
      {code: 'SINR', columns: ['Signal sur interférences et bruit', 'Lecture x (dB)'],
        rows: [['Excellent', 'x ≥ 20'], ['Bon', '13 ≤ x < 20'], ['Moyen à faible', '0 < x < 13'], ['Faible', 'x ≤ 0']]},
      {code: 'RSSI', columns: ['Puissance totale', 'Lecture x (dBm)'],
        rows: [['Excellente', 'x > −65'], ['Bonne', '−75 ≤ x ≤ −65'], ['Moyenne', '−85 ≤ x < −75'], ['Faible', '−95 < x < −85'], ['Très faible', 'x ≤ −95']],
        note: 'En LTE, le RSSI agrège les signaux, les interférences et le bruit sur la largeur du canal. Un RSSI élevé peut accompagner une mauvaise qualité. Lis aussi le RSRQ et le SINR.'}
    ]
  },
  {
    name: 'Réception à la station', type: 'Pas de seuil universel', sources: ['3GPP TS 25.215'],
    entries: [
      {code: 'RTWP', columns: ['Exemple fictif', 'Puissance totale'],
        rows: [['Lecture initiale', '−105 dBm'], ['Lecture suivante', '−95 dBm'], ['Hausse de 10 dB', '×10']],
        note: 'En UMTS FDD (§ 5.2.1), plus haut signifie plus de puissance totale reçue, signaux utiles, bruit et interférences compris. Cette hausse seule ne prouve pas une panne. Compare à bande passante, branche ou combinaison de branches, charge et équipement comparables. Pour LTE/NR, consulte la définition du compteur de l’équipement.'}
    ]
  },
  {
    name: 'Localisation sur le câble', type: 'Pas de seuil universel', sources: ['Anritsu · DTF'],
    entries: [
      {code: 'DTF', note: 'La distance au défaut se lit en mètres (m) depuis le plan de mesure. Une distance plus grande situe le pic plus loin sur le câble. Il n’y a pas de distance cible universelle. Compare la position avec la longueur de la ligne et le facteur de vélocité du câble.'}
    ]
  },
  {
    name: 'Bandes normalisées et spectre canadien', type: 'Limite réglementaire / spécification',
    sources: spectrumExamples.map(entry => entry.ref), entries: spectrumExamples
  }
];
