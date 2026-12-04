const lower700Reference = {
  note: 'La B17 est entièrement comprise dans la B12 (700 MHz inférieur), mais la B12 est plus large. Ce recouvrement ne garantit pas la compatibilité réseau. La n12 est une bande 5G NR distincte.',
  label: '3GPP TS 36.101, tableau 5.5-1',
  url: 'https://www.etsi.org/deliver/etsi_ts/136100_136199/136101/12.30.00_60/ts_136101v123000p.pdf#page=29'
};
const bandReferences = {B12: lower700Reference, B17: lower700Reference};
const bandRows=[
['B2','PCS · 1900','FDD',[1850,1910],[1930,1990]],
['B4','AWS-1 · 1700/2100','FDD',[1710,1755],[2110,2155]],
['B5','Cellulaire · 850','FDD',[824,849],[869,894]],
['B7','IMT · 2600','FDD',[2500,2570],[2620,2690]],
['B12','700 inférieur','FDD',[699,716],[729,746]],
['B13','700 supérieur','FDD',[777,787],[746,756]],
['B17','700 inférieur','FDD',[704,716],[734,746]],
['B25','PCS étendu · 1900','FDD',[1850,1915],[1930,1995]],
['B26','850 étendu','FDD',[814,849],[859,894]],
['B29','700 · TX seul (SDL)','FDD',null,[717,728],'La norme LTE classe B29 en FDD. En agrégation de porteuses, la tour reçoit le signal du mobile sur une autre bande (tableau 5.5-1, note 2).'],
['B30','WCS · 2300','FDD',[2305,2315],[2350,2360]],
['B38','2600 TDD','TDD',[2570,2620],[2570,2620]],
['B41','2500 TDD','TDD',[2496,2690],[2496,2690]],
['B48','CBRS · 3500','TDD',[3550,3700],[3550,3700]],
['B66','AWS étendu · 1700/2100','FDD',[1710,1780],[2110,2200],'En LTE, la portion TX (DL) de 2180 à 2200 MHz s’utilise en agrégation de porteuses (tableau 5.5-1, note 4).'],
['B71','600','FDD',[663,698],[617,652]],
['n2','PCS · 1900','FDD',[1850,1910],[1930,1990]],
['n5','Cellulaire · 850','FDD',[824,849],[869,894]],
['n7','IMT · 2600','FDD',[2500,2570],[2620,2690]],
['n12','700 inférieur','FDD',[699,716],[729,746]],
['n25','PCS étendu · 1900','FDD',[1850,1915],[1930,1995]],
['n29','700 · TX seul','SDL',null,[717,728]],
['n30','WCS · 2300','FDD',[2305,2315],[2350,2360]],
['n41','2500 TDD','TDD',[2496,2690],[2496,2690]],
['n48','CBRS · 3500','TDD',[3550,3700],[3550,3700]],
['n66','AWS étendu · 1700/2100','FDD',[1710,1780],[2110,2200]],
['n70','AWS · 1700/2000','FDD',[1695,1710],[1995,2020]],
['n71','600','FDD',[663,698],[617,652]],
['n77','Bande C · 3700','TDD',[3300,4200],[3300,4200],'Au Canada, la note 12 du tableau 5.2-1 précise deux plages pour n77, de 3450 à 3650 MHz et de 3650 à 3980 MHz.'],
['n78','Bande C · 3500','TDD',[3300,3800],[3300,3800]]
];
if(typeof module!=='undefined')module.exports={bandRows};
