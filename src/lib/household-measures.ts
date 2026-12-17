/**
 * Household measures for catalog recipes. Recipes store every ingredient in grams so points stay exact;
 * this turns those grams into what a Swedish recipe says ("4 ägg", "8 dl mjölk", "1 tsk salt").
 * Meat, fish, cheese, potatoes and similar keep grams, as Swedish recipes usually do.
 */

type Rule =
  | { match: RegExp; piece: number; one: string; many: string }
  | { match: RegExp; gPerMl: number; label: string; maxMl?: number }
  | { match: RegExp; label: string };

// Order matters: the first match wins.
const RULES: Rule[] = [
  { match: /^äggula/, piece: 18, one: 'äggula', many: 'äggulor' },
  { match: /^ägg (rått|kokt)/, piece: 55, one: 'ägg', many: 'ägg' },
  { match: /^lök gul/, piece: 100, one: 'gul lök', many: 'gula lökar' },
  { match: /^lök röd/, piece: 100, one: 'rödlök', many: 'rödlökar' },
  { match: /^vitlök/, piece: 5, one: 'vitlöksklyfta', many: 'vitlöksklyftor' },
  { match: /^morot/, piece: 70, one: 'morot', many: 'morötter' },
  { match: /^tomat krossad/, piece: 400, one: 'burk krossade tomater (400 g)', many: 'burkar krossade tomater (à 400 g)' },
  { match: /^tomat$/, piece: 100, one: 'tomat', many: 'tomater' },
  { match: /^gurka$/, piece: 350, one: 'gurka', many: 'gurkor' },
  { match: /^paprika röd/, piece: 150, one: 'röd paprika', many: 'röda paprikor' },
  { match: /^purjolök/, piece: 200, one: 'purjolök', many: 'purjolökar' },
  { match: /^äpple/, piece: 150, one: 'äpple', many: 'äpplen' },
  { match: /^banan/, piece: 120, one: 'banan', many: 'bananer' },
  { match: /^avokado/, piece: 140, one: 'avokado', many: 'avokador' },
  { match: /^chilipeppar färsk/, piece: 15, one: 'färsk chili', many: 'färska chilifrukter' },
  { match: /^isbergssallat/, piece: 450, one: 'isbergssallat', many: 'huvuden isbergssallat' },
  { match: /^squash/, piece: 300, one: 'squash', many: 'squashar' },
  { match: /^stjälkselleri/, piece: 40, one: 'stjälk blekselleri', many: 'stjälkar blekselleri' },
  { match: /^hamburgerbröd/, piece: 60, one: 'hamburgerbröd', many: 'hamburgerbröd' },
  { match: /^bröd vitt vetetortilla/, piece: 40, one: 'tortillabröd', many: 'tortillabröd' },
  { match: /^bröd .*formfranska/, piece: 30, one: 'skiva formfranska', many: 'skivor formfranska' },
  { match: /^bröd fullkorn råg/, piece: 35, one: 'skiva rågbröd', many: 'skivor rågbröd' },
  { match: /^lagerblad/, piece: 0.2, one: 'lagerblad', many: 'lagerblad' },
  { match: /^saffran/, piece: 0.5, one: 'påse saffran (0,5 g)', many: 'påsar saffran (à 0,5 g)' },
  { match: /buljong$/, piece: 10, one: 'buljongtärning', many: 'buljongtärningar' },

  { match: /^vatten/, gPerMl: 1, label: 'vatten' },
  { match: /^lättmjölk/, gPerMl: 1.03, label: 'lättmjölk' },
  { match: /^mjölk/, gPerMl: 1.03, label: 'mjölk' },
  { match: /^filmjölk/, gPerMl: 1.03, label: 'filmjölk' },
  { match: /^lättfil/, gPerMl: 1.03, label: 'lättfil' },
  { match: /^yoghurt naturell lätt/, gPerMl: 1.05, label: 'lätt naturell yoghurt' },
  { match: /^yoghurt naturell fett 10/, gPerMl: 1.05, label: 'turkisk yoghurt' },
  { match: /^yoghurt naturell/, gPerMl: 1.05, label: 'naturell yoghurt' },
  { match: /^vispgrädde/, gPerMl: 1, label: 'vispgrädde' },
  { match: /^crème fraiche/, gPerMl: 1, label: 'crème fraiche' },
  { match: /^mini fraiche/, gPerMl: 1, label: 'lätt crème fraiche' },
  { match: /^gräddfil/, gPerMl: 1, label: 'gräddfil' },
  { match: /^kvarg/, gPerMl: 1.05, label: 'kvarg' },
  { match: /^kokosmjölk fett ca 6/, gPerMl: 1, label: 'lätt kokosmjölk' },
  { match: /^kokosmjölk/, gPerMl: 1, label: 'kokosmjölk' },
  { match: /^vin vitt/, gPerMl: 1, label: 'vitt vin' },
  { match: /^öl/, gPerMl: 1, label: 'lättöl' },
  { match: /^citronjuice/, gPerMl: 1.03, label: 'citronjuice' },
  { match: /^limejuice/, gPerMl: 1.03, label: 'limejuice' },
  { match: /^vinäger/, gPerMl: 1, label: 'ättika (7 %)' },
  { match: /^sojasås/, gPerMl: 1.15, label: 'japansk soja' },
  { match: /^fisksås/, gPerMl: 1.2, label: 'fisksås' },
  { match: /^chilisås/, gPerMl: 1.15, label: 'chilisås' },
  { match: /^rapsolja/, gPerMl: 0.9, label: 'rapsolja' },
  { match: /^olivolja/, gPerMl: 0.9, label: 'olivolja' },
  { match: /^smör/, gPerMl: 0.93, label: 'smör', maxMl: 45 },
  { match: /^majonnäs lätt/, gPerMl: 0.95, label: 'lätt majonnäs' },
  { match: /^majonnäs/, gPerMl: 0.95, label: 'majonnäs' },
  { match: /^senap/, gPerMl: 1.05, label: 'senap' },
  { match: /^tomatpuré/, gPerMl: 1.1, label: 'tomatpuré' },
  { match: /^jordnötssmör/, gPerMl: 1, label: 'jordnötssmör' },
  { match: /^pesto/, gPerMl: 1, label: 'pesto' },
  { match: /^honung/, gPerMl: 1.4, label: 'honung' },
  { match: /^ljus sirap/, gPerMl: 1.4, label: 'ljus sirap' },
  { match: /^lingonsylt/, gPerMl: 1.3, label: 'lingonsylt' },
  { match: /^jordgubbssylt/, gPerMl: 1.3, label: 'jordgubbssylt' },
  { match: /^hallonsylt/, gPerMl: 1.3, label: 'hallonsylt' },
  { match: /^vetemjöl fullkorn/, gPerMl: 0.6, label: 'grahamsmjöl' },
  { match: /^vetemjöl/, gPerMl: 0.6, label: 'vetemjöl' },
  { match: /^potatismjöl/, gPerMl: 0.8, label: 'potatismjöl' },
  { match: /^vaniljsocker/, gPerMl: 0.8, label: 'vaniljsocker' },
  { match: /^socker/, gPerMl: 0.85, label: 'strösocker' },
  { match: /^havregryn/, gPerMl: 0.35, label: 'havregryn' },
  { match: /^ströbröd/, gPerMl: 0.45, label: 'ströbröd' },
  { match: /^ris basmati okokt/, gPerMl: 0.85, label: 'basmatiris' },
  { match: /^ris grötris/, gPerMl: 0.9, label: 'grötris' },
  { match: /^ris avorio okokt/, gPerMl: 0.9, label: 'risottoris' },
  { match: /^bulgur/, gPerMl: 0.7, label: 'bulgur' },
  { match: /^mjölmålla quinoa/, gPerMl: 0.85, label: 'quinoa' },
  { match: /^mannagryn/, gPerMl: 0.75, label: 'mannagryn' },
  { match: /^kakaopulver/, gPerMl: 0.4, label: 'kakao' },
  { match: /^kokosflingor/, gPerMl: 0.35, label: 'kokosflingor' },
  { match: /^chiafrö/, gPerMl: 0.7, label: 'chiafrön' },
  { match: /^sesamfrö/, gPerMl: 0.6, label: 'sesamfrön' },
  { match: /^russin/, gPerMl: 0.65, label: 'russin' },
  { match: /^gröna ärtor/, gPerMl: 0.65, label: 'gröna ärtor (frysta)' },
  { match: /^dill/, gPerMl: 0.15, label: 'hackad dill' },
  { match: /^persilja/, gPerMl: 0.15, label: 'hackad persilja' },
  { match: /^basilika/, gPerMl: 0.15, label: 'färsk basilika' },
  { match: /^ingefära färsk/, gPerMl: 0.4, label: 'riven färsk ingefära' },
  { match: /^pepparrot/, gPerMl: 0.4, label: 'riven pepparrot' },
  { match: /^salt/, gPerMl: 1.2, label: 'salt' },
  { match: /^bakpulver/, gPerMl: 0.9, label: 'bakpulver' },
  { match: /^svartpeppar/, gPerMl: 0.45, label: 'svartpeppar' },
  { match: /^paprikapulver/, gPerMl: 0.45, label: 'paprikapulver' },
  { match: /^spiskummin/, gPerMl: 0.4, label: 'spiskummin' },
  { match: /^kanel/, gPerMl: 0.5, label: 'kanel' },
  { match: /^curry/, gPerMl: 0.5, label: 'curry' },
  { match: /^kardemumma/, gPerMl: 0.4, label: 'kardemumma' },
  { match: /^kryddpeppar/, gPerMl: 0.45, label: 'kryddpeppar' },
  { match: /^kryddnejlika/, gPerMl: 0.45, label: 'kryddnejlika (malen)' },
  { match: /^oregano/, gPerMl: 0.2, label: 'torkad oregano' },
  { match: /^timjan/, gPerMl: 0.2, label: 'torkad timjan' },
  { match: /^dragon/, gPerMl: 0.2, label: 'torkad dragon' },
  // Weighed in grams, as in Swedish recipes, with a plain name.
  { match: /^jäst färsk/, label: 'färsk jäst' },
  { match: /^blandfärs/, label: 'blandfärs' },
  { match: /^nöt färs/, label: 'nötfärs' },
  { match: /^kyckling bröstfilé/, label: 'kycklingbröstfilé' },
  { match: /^lax odlad/, label: 'laxfilé' },
  { match: /^torsk rå/, label: 'torskfilé' },
  { match: /^sej rå/, label: 'sejfilé' },
  { match: /^räka kokt/, label: 'skalade räkor' },
  { match: /^potatis/, label: 'potatis' },
  { match: /^linser torkade/, label: 'torkade linser' },
  { match: /^kikärtor torkade/, label: 'torkade kikärtor' },
  { match: /^gris sidfläsk/, label: 'rimmat sidfläsk' },
  { match: /^gris skinka rökt/, label: 'rökt skinka' },
  { match: /^gris bacon/, label: 'bacon' },
  { match: /^ost hårdost parmesan/, label: 'parmesan' },
  { match: /^ost hårdost fett 17/, label: 'lätt hårdost' },
  { match: /^ost hårdost/, label: 'hårdost' },
  { match: /^färskost cream cheese extra light/, label: 'lätt färskost' },
  { match: /^färskost cream cheese/, label: 'färskost' },
  { match: /^färskost cottage/, label: 'keso' },
  { match: /^salladsost/, label: 'fetaost' },
  { match: /^pasta fullkorn/, label: 'fullkornspasta' },
  { match: /^pasta okokt/, label: 'pasta' },
  { match: /^spenat frysvara/, label: 'fryst spenat' },
  { match: /^champinjon/, label: 'champinjoner' },
  { match: /^vitkål/, label: 'vitkål' },
  { match: /^broccoli/, label: 'broccoli' },
  { match: /^jordgubbar/, label: 'jordgubbar' },
  { match: /^hallon/, label: 'hallon' },
];

/** ½-steps from 1, quarter-steps below 1. Swedish decimal style. */
export function formatQuantity(value: number) {
  const step = value < 1 ? 0.25 : value >= 5 ? 1 : 0.5;
  const rounded = Math.max(step, Math.round(value / step) * step);
  const whole = Math.floor(rounded);
  const frac = rounded - whole;
  const fracText = frac === 0.25 ? '¼' : frac === 0.5 ? '½' : frac === 0.75 ? '¾' : '';
  if (!whole) return fracText;
  return fracText ? `${whole} ${fracText}` : String(whole);
}

export function formatVolume(ml: number, liquid = true) {
  if (liquid && ml >= 1000) return `${(Math.round(ml / 100) / 10).toLocaleString('sv-SE')} l`;
  if (ml >= 60) return `${formatQuantity(ml / 100)} dl`;
  if (ml >= 15) return `${formatQuantity(ml / 15)} msk`;
  if (ml >= 3.75) return `${formatQuantity(ml / 5)} tsk`;
  return `${Math.max(1, Math.round(ml))} krm`;
}

export function formatGrams(grams: number) {
  if (grams >= 1000) return `${(Math.round(grams / 100) / 10).toLocaleString('sv-SE')} kg`;
  const step = grams < 20 ? 1 : grams < 100 ? 5 : 10;
  return `${Math.max(1, Math.round(grams / step) * step)} g`;
}

/** Text for a catalog ingredient line such as "220 g Ägg rått", scaled by factor. Null when it is not one. */
export function householdMeasure(rawText: string, factor = 1): { amount: string; name: string } | null {
  const parsed = /^(\d+(?:[.,]\d+)?) g (.+)$/.exec(rawText.trim());
  if (!parsed) return null;
  const grams = Number(parsed[1].replace(',', '.')) * factor;
  const catalogName = parsed[2];
  if (!(grams > 0)) return null;
  const key = catalogName.toLocaleLowerCase('sv-SE');
  const rule = RULES.find((r) => r.match.test(key));
  if (rule && 'piece' in rule) {
    const count = grams / rule.piece;
    const amount = formatQuantity(count);
    return { amount, name: count > 1.25 ? rule.many : rule.one };
  }
  if (rule && !('gPerMl' in rule)) return { amount: formatGrams(grams), name: rule.label };
  if (rule) {
    const ml = grams / rule.gPerMl;
    const name = rule.label;
    if (rule.maxMl === undefined || ml <= rule.maxMl) return { amount: formatVolume(ml, rule.gPerMl >= 1), name };
    return { amount: formatGrams(grams), name };
  }
  return { amount: formatGrams(grams), name: catalogName };
}
