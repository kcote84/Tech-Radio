'use strict';

// Les exemples et leurs sources restent dans le précache. Les liens servent à la consultation volontaire.
const signalGuides = (() => {
  const androidStatus = ['AOSP · affichage du signal dans l’état SIM', 'https://android.googlesource.com/platform/packages/apps/Settings/+/00893e4540a114a226ef4b4a5d586d2df7a707bc/src/com/android/settings/deviceinfo/simstatus/SimStatusDialogController.java'];
  const googleStatus = ['Google Pixel · accès à l’état SIM', 'https://support.google.com/pixelphone/answer/10402530?hl=fr'];
  const pixelBars = ['Google Pixel · indicateur de réseau mobile', 'https://support.google.com/pixelphone/answer/14116080?hl=fr'];
  const bars = 'Repère les barres du réseau cellulaire en haut de l’écran. L’icône Wi-Fi correspond à une autre connexion.';
  const barsLimit = 'Les barres donnent un niveau approximatif, sans valeur en dBm. Leur échelle varie selon le téléphone.';
  const fallback = 'Si la mesure manque, consulte les barres du réseau cellulaire. Elles donnent seulement un niveau approximatif.';
  const statusSteps = ['Ouvre Paramètres → À propos du téléphone → État de la carte SIM. Si plusieurs lignes figurent à l’écran, choisis celle à consulter.',
    'Cherche Intensité du signal ou Force du signal. Lis la valeur en dBm si elle apparaît.'];
  function indicator(name, scope, sources) {
    return { name, scope, title: 'Barres de réception', steps: [bars], limit: barsLimit, sources };
  }
  return {
    iphone: {
      name: 'Apple iPhone', scope: 'iOS · écran Field Test',
      title: 'Consulter le signal en dBm', code: '*3001#12345#*',
      steps: ['Avec une ligne cellulaire en service, ouvre Téléphone → Clavier. Saisis le code, puis touche le bouton d’appel pour ouvrir Field Test.',
        'Cherche Cell Info ou la cellule desservante, puis RSRP. Si plusieurs lignes sont affichées, vérifie la ligne et la technologie de la mesure.'],
      limit: 'Les rubriques et la présence du RSRP varient avec iOS, le modem et l’opérateur. Si la mesure manque, ouvre le centre de contrôle pour voir les barres de chaque ligne.',
      sources: [['SureCall · guide canadien en français, p. 27', 'https://surecall.com/content/prod_downloads/user-guides/Flare_3.0_Canada_User_Guide.pdf#page=28'],
        ['Apple Canada · signal et double SIM', 'https://support.apple.com/fr-ca/guide/iphone/iphef7bb57dc/ios']]
    },
    pixel: {
      name: 'Google Pixel', scope: 'Méthode de repli documentée par Google',
      title: 'État de la carte SIM',
      steps: ['Dans Paramètres → À propos du téléphone → État de la carte SIM, choisis la ligne à vérifier.',
        'Lis l’intensité du signal en dBm si elle est affichée. À défaut, les barres donnent un niveau approximatif.'],
      code: '*#*#4636#*#*', codeLabel: 'Code facultatif du menu de test Android',
      codeHelp: 'Ouvre Téléphone → Clavier et colle le code. Si le menu reste fermé, efface le dernier * et saisis-le à la main. N’appuie pas sur Appeler. Dans Informations sur le téléphone, lis la force du signal sans modifier aucun réglage.',
      limit: 'Ce menu AOSP dépend du modèle, de la version d’Android, de l’opérateur et du composeur. Google ne garantit pas son accès sur chaque Pixel. S’il reste fermé, efface le code et utilise l’état de la SIM.',
      sources: [googleStatus, ['AOSP Settings · TestingSettingsBroadcastReceiver', 'https://android.googlesource.com/platform/packages/apps/Settings/+/8839335d58b385a0b252126b90c9794ff63a08f1/src/com/android/settings/TestingSettingsBroadcastReceiver.java'],
        ['AOSP · disponibilité du menu de test', 'https://android.googlesource.com/platform/packages/apps/Settings/+/8839335d58b'], androidStatus, pixelBars]
    },
    galaxy: {
      name: 'Samsung Galaxy', scope: 'Menus rapportés par la communauté. Leur accès varie selon le Galaxy, One UI, la configuration régionale (CSC) et l’opérateur. Aucun essai sur téléphone physique.',
      title: 'Lire la cellule en service',
      steps: ['Dans Téléphone Samsung → Clavier, saisis manuellement le code de lecture ServiceMode. Choisis la SIM en service si le menu le propose.',
        'Dans la rubrique de la cellule servante (Serving Cell), relève LTE Band ou NR Band, le canal EARFCN ou NR-ARFCN s’il apparaît, puis le PCI. La liste des cellules voisines décrit d’autres cellules.',
        'En 5G NSA, distingue la porteuse LTE d’ancrage et la porteuse NR associée. Le PCI est réutilisé et ne suffit pas à identifier une tour ou un secteur.'],
      code: '*#0011#', codeLabel: 'Code de lecture ServiceMode', bandCode: '*#2263#',
      codeHelp: 'Copier place seulement le texte dans le presse-papier. Entre le code dans le clavier Samsung sans appuyer sur Appeler.',
      limit: 'Repli officiel Samsung : Paramètres → À propos du téléphone (ou de l’appareil) → Informations sur le statut ou État → État de la carte SIM. Lis la force du signal de la ligne en dBm si elle apparaît. Si un code reste sans effet ou si un menu diffère, utilise ce chemin et conserve les réglages.',
      sources: [['Samsung · mesure en dBm et état SIM', 'https://www.samsung.com/lb/support/mobile-devices/smart-phone-how-to-check-signal-strength/'],
        ['Samsung Community · ServiceMode, cellule servante et voisines', 'https://community.samsung.com/it/conversations/galaxy-s26-series/galaxy-s26-problemi-di-ricezione-aggancio-5g-dopo-gli-ultimi/eu_15274153'],
        ['Samsung Members · accès variable au menu de bandes', 'https://community.samsung.com/in/conversations/galaxy-m/Band-select-mode/r2_20916977'],
        ['Samsung US Community · choix LTE et restauration rapportés', 'https://community.samsung.com/us/conversations/legacy-s-phones/S10-Rear-Camera-Auto-Focus-Problem/us_1004474?commentId=us_1005227'],
        ['Témoignage Galaxy Fold · libellés du menu et Go Main', 'https://www.reddit.com/r/GalaxyFold/comments/sn76qt/'],
        ['TELUS · indicateur du Galaxy Alpha', 'https://static.telus.com/common/cms/files/get-help/downloads/Samsung-Galaxy-Alpha-User-Guide-EN.pdf#page=24']]
    },
    motorola: {
      name: 'Motorola', scope: 'razr 5G (Android 10) · moto g 5G (2024) pour les barres',
      title: 'État de la carte SIM', steps: statusSteps,
      limit: 'Le razr 5G documenté affiche les dBm. Sur un autre modèle moto, le chemin peut différer. ' + fallback,
      sources: [['Jio · écran du Motorola razr 5G', 'https://myjiostatic.cdn.jio.com/jio/phone/Motorola-Phones.pdf#page=7'],
        ['Motorola · moto g 5G, guide nord-américain', 'https://help.motorola.com/hc/3434/15/pdf/help-moto-g-5g-2024-15-na-en-us.pdf#page=34']]
    },
    xiaomi: {
      name: 'Xiaomi', scope: 'Téléphones Xiaomi compatibles avec le menu de test Android',
      title: 'Informations sur le téléphone', code: '*#*#4636#*#*',
      steps: ['Dans le clavier de l’app Téléphone, saisis le code à la main. Si le menu de test s’ouvre au dernier caractère, choisis Informations sur le téléphone.',
        'Pour la SIM voulue, lis uniquement la force du signal. Laisse les commandes radio dans leur position actuelle.'],
      limit: 'Le fabricant ou l’opérateur peut désactiver ce menu. Si rien ne s’ouvre, efface le code et cherche « état SIM » dans les paramètres. ' + fallback,
      sources: [['Xiaomi · consultation de la force du signal', 'https://www.mi.com/my/support/faq/details/KA-07141/'],
        ['AOSP · disponibilité du menu de test', 'https://android.googlesource.com/platform/packages/apps/Settings/+/8839335d58b']]
    },
    huawei: {
      name: 'Huawei', scope: 'Appareils 5G avec le menu État → Réseau',
      title: 'Intensité du signal NR',
      steps: ['Dans Paramètres, recherche « état ». Ouvre État, puis Réseau (Networking).',
        'Dans Intensité du signal, repère la ligne NR et la valeur en dBm si elles sont présentes.'],
      limit: fallback, sources: [['Huawei · écran réseau 5G', 'https://consumer.huawei.com/qa/support/content/en-gb00733965/']]
    },
    kyocera: {
      name: 'Kyocera DuraForce', scope: 'DuraForce PRO · édition Verizon',
      title: 'Informations réseau',
      steps: ['Ouvre Paramètres → À propos du téléphone → Réseau.', 'Consulte Signal strength (intensité du signal) et son unité si elle est affichée.'],
      limit: 'Le manuel décrit ce menu pour le DuraForce PRO de Verizon. ' + fallback,
      sources: [['Kyocera / Verizon · DuraForce PRO, rubrique About Phone', 'https://ss7.vzw.com/is/content/VerizonWireless/Devices/Kyocera/UserGuides/kyocera-duraforce-pro-ug.pdf#page=159']]
    },
    lenovo: {
      name: 'Lenovo', scope: 'Téléphones Lenovo avec le menu État',
      title: 'État de la carte SIM',
      steps: ['Dans Paramètres, ouvre À propos du téléphone → État → État de la carte SIM.', 'Lis la valeur en dBm à la ligne Intensité du signal.'],
      limit: fallback, sources: [['Lenovo Canada · signal faible ou absent', 'https://support.lenovo.com/ca/en/troubleshoot/lpt000161-troubleshooting-for-weak-or-no-service-signal-smartphone-step-1-of-8']]
    },
    realme: {
      name: 'realme', scope: 'realme UI 1.0 et versions suivantes, selon le fabricant',
      title: 'État de la carte SIM',
      steps: ['Dans la recherche des paramètres, saisis « état de la carte SIM » (SIM card status).', 'Ouvre le résultat, puis Intensité du signal. En 5G, cherche la valeur NR en dBm.'],
      limit: fallback, sources: [['realme · consultation du signal 5G', 'https://www.realme.com/ph/support/kw/doc/2083833']]
    },
    zebra: {
      name: 'Zebra', scope: 'Terminaux Android Zebra équipés d’un modem cellulaire',
      title: 'État de la carte SIM', steps: statusSteps, limit: fallback,
      sources: [['Zebra · signal cellulaire en dBm', 'https://support.zebra.com/article/000029128']]
    },
    alcatel: indicator('Alcatel', 'GO FLIP · guide TELUS', [
      ['TELUS · Alcatel GO FLIP', 'https://static.telus.com/common/cms/files/get-help/device-pdf/go_flip_user_manual_FINAL-s.pdf#page=29']]),
    asus: indicator('ASUS ZenFone', 'ZenFone · icônes du réseau mobile', [
      ['ASUS · icônes du ZenFone', 'https://www.asus.com/au/support/faq/1015054/']]),
    blackberry: indicator('BlackBerry', 'Classic · BlackBerry 10', [
      ['BlackBerry / AT&T · guide du Classic', 'https://www.att.com/support_static_files/manuals/BlackBerry_Classic_SQC100-2.pdf#page=145']]),
    htc: indicator('HTC', 'HTC One · édition canadienne', [
      ['HTC / TELUS · guide canadien du HTC One', 'https://static.telus.com/common/cms/files/get-help/downloads/HTC_One_Canada_User_Guide_WWE_S55MR.pdf#page=40']]),
    lg: indicator('LG', 'G6 · indicateurs de la barre d’état', [
      ['LG / Verizon · guide du G6', 'https://www.verizon.com/content/dam/support/pdf/user_guide/lg-g6-user-guide.pdf#page=42']]),
    lumia: indicator('Lumia (Windows Phone)', 'Nokia Lumia · guide canadien', [
      ['Nokia / TELUS · icônes du Lumia', 'https://static.telus.com/common/cms/files/get-help/downloads/nokia_lumia_ug_fr.pdf#page=17']]),
    nokia: indicator('Nokia (HMD, Android)', 'Nokia 6.1 · barre d’état Android', [
      ['HMD · guide du Nokia 6.1', 'https://www.hmd.com/en_gb/support/nokia-6-1-user-guide/notifications']]),
    oneplus: indicator('OnePlus', 'OnePlus 9 Pro, 10 Pro et 10T 5G', [
      ['OnePlus · 9 Pro', 'https://service.oneplus.com/content/dam/support/user-manuals/common/OnePlus_9_Pro_User_Manual_EN.pdf#page=28'],
      ['OnePlus · 10 Pro', 'https://service.oneplus.com/content/dam/support/user-manuals/common/OnePlus_10_Pro_User_Manual_EN.pdf#page=19'],
      ['OnePlus · 10T 5G', 'https://service.oneplus.com/content/dam/support/user-manuals/common/OnePlus_10T_5G_User_Manual_EN.pdf#page=16']]),
    oppo: indicator('OPPO', 'Find X9 · édition japonaise de l’opérateur au', [
      ['au / KDDI · OPPO Find X9, icônes d’état (japonais)', 'https://www.au.com/content/dam/au-com/support/service/mobile/guide/manual/oppo_find_x9/pdf/oppo_find_x9_torisetsu_shousai_6567f933105a62eb.pdf#page=35']]),
    sharp: indicator('Sharp AQUOS', 'AQUOS sense3 plus · édition SoftBank', [
      ['SoftBank · guide de l’AQUOS sense3 plus', 'https://www.softbank.jp/en/mobile/set/common/pdf/support/users-guide/users-guide/aquos-sense3-plus_en_userguide.pdf#page=44']]),
    sonim: indicator('Sonim', 'XP10 (TELUS) et XP Pro (Rogers)', [
      ['Sonim · XP10 pour TELUS', 'https://sonim-tech.files.svdcdn.com/production/documents/xp10_downloads/User-Guides/Sonim_XP10_UG_TELUS-EN_112322_Final.pdf?dm=1728056300#page=14'],
      ['Sonim · XP Pro pour Rogers', 'https://sonimtech.com/hubfs/sonim%20support%20guides/SonimXPPro_UG_Rogers_Canada_v2.0_20260409_EN_FINAL.pdf#page=23']]),
    sony: indicator('Sony Xperia', 'Xperia 1 V et 10 VI · icônes d’état', [
      ['Sony · Xperia 1 V', 'https://helpguide.sony.net/mobile/xperia-1m5/v1/en/contents/status_icon.html'],
      ['Sony · Xperia 10 VI', 'https://helpguide.sony.net/mobile/xperia-10m6/v1/en/contents/status_icon.html']]),
    tcl: indicator('TCL', '60 XE NXTPAPER 5G (Canada) et 50 LE', [
      ['TCL Canada · 60 XE NXTPAPER 5G', 'https://www.tcl.com/usca/content/dam/tcl/product/mobile/canada/60-xe-nxtpaper-5g/downloads/T705J_TCL%2060%20XE%20NXTPAPER%205G_User%20Manual_ENG.pdf#page=12'],
      ['TCL · 50 LE', 'https://www.tcl.com/usca/content/dam/tcl/product/mobile/50-le/downloads/Scarab%20Pro%20NA%20OM_T510WS_UM_EN_V0.5_20241010.pdf#page=10']]),
    zte: indicator('ZTE', 'Blade A3 D · édition canadienne', [
      ['ZTE Canada · Blade A3 D', 'https://oss.ztedevices.com/prod/ca/2020/07/20200709223.pdf#page=28']]),
    android: {name: 'Autre téléphone Android', scope: 'Android · selon la version et l’opérateur',
      title: 'Chercher l’état de la SIM', steps: ['Dans Paramètres, cherche « état SIM » ou « état de la carte SIM ». Ouvre la ligne utilisée si le menu existe.',
        'Cherche Intensité du signal et son unité. Sur certaines versions, le système masque cette mesure.'],
      limit: fallback, sources: [androidStatus, googleStatus]},
    unknown: {name: 'Modèle inconnu', scope: 'Tous téléphones', title: 'Repérer le signal cellulaire',
      steps: [bars, 'Avec deux SIM, cherche l’indicateur de la ligne que tu veux consulter. Le manuel du modèle peut préciser son emplacement.'],
      limit: barsLimit, sources: [pixelBars, ['Apple Canada · icônes du réseau cellulaire', 'https://support.apple.com/fr-ca/guide/iphone/iphef7bb57dc/ios']]}
  };
})();

if (typeof module !== 'undefined') module.exports = { signalGuides };
