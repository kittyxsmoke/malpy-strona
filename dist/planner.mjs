import { towers, heroes, maps } from './game-data.mjs';

export const encyclopedia = 'https://teemo.dev/game-design/bloons-td-6/wiki/';
export const towerById = Object.fromEntries(towers.map(tower => [tower.id, tower]));
export const heroById = Object.fromEntries(heroes.map(hero => [hero.id, {...hero, category: 'Hero'}]));
export const mapById = Object.fromEntries(maps.map(map => [map.id, map]));
export const unit = id => towerById[id] ?? heroById[id];
export const categories = {
  Primary: 'Podstawowe', Military: 'Wojskowe', Magic: 'Magiczne', Support: 'Wsparcie', Hero: 'Bohaterowie'
};
export const difficulties = {
  Beginner: 'Początkująca', Intermediate: 'Średnia', Advanced: 'Zaawansowana', Expert: 'Ekspercka'
};
export const glyphs = { Primary: '●', Military: '◆', Magic: '✦', Support: '+', Hero: '★' };
export const goals = {
  balanced: 'Stabilna obrona', moab: 'Obrona przeciw MOAB-om', economy: 'Ekonomia',
  boss: 'Przygotowanie na bossa', paragon: 'Przygotowanie Paragonu'
};
// Price columns follow the order supplied by the data snapshot.
export const modes = {
  easy: {name: 'Easy', price: 1, from: 1, to: 40},
  medium: {name: 'Medium', price: 0, from: 1, to: 60},
  hard: {name: 'Hard', price: 2, from: 3, to: 80},
  chimps: {name: 'CHIMPS', price: 2, from: 6, to: 100},
  impoppable: {name: 'Impoppable', price: 3, from: 6, to: 100},
  'half-cash': {name: 'Half Cash', price: 2, from: 3, to: 80},
  'primary-only': {name: 'Primary Only', price: 1, from: 1, to: 40, category: 'Primary'},
  'military-only': {name: 'Military Only', price: 0, from: 1, to: 60, category: 'Military'},
  'magic-monkeys-only': {name: 'Magic Monkeys Only', price: 2, from: 3, to: 80, category: 'Magic'},
  deflation: {name: 'Deflation', price: 1, from: 31, to: 60},
  reverse: {name: 'Reverse', price: 0, from: 1, to: 60},
  'double-hp-moabs': {name: 'Double HP MOABs', price: 2, from: 3, to: 80},
  'alternate-bloons-rounds': {name: 'Alternate Bloons Rounds', price: 2, from: 3, to: 80},
  freeplay: {name: 'Freeplay (ceny Medium)', price: 0, from: null, to: null}
};
export const milestones = [
  [24, 'Pierwszy Camo'], [28, 'Pierwszy Lead'], [40, 'Pierwszy MOAB'], [63, 'Grupy Ceramic'],
  [80, 'Pierwszy ZOMG'], [90, 'Pierwsze DDT'], [100, 'Pierwszy BAD']
];
const waterOnly = new Set(['monkey-sub','monkey-buccaneer','admiral-brickell']);
export const isLegalPath = values => Array.isArray(values) && values.length === 3 &&
  values.every(tier => Number.isInteger(tier) && tier >= 0 && tier <= 5) &&
  values.filter(tier => tier > 0).length <= 2 && values.filter(tier => tier > 2).length <= 1;

export function priceOf(entry, mode) {
  const selected = unit(entry.id);
  const column = modes[mode].price;
  let cost = selected.prices[column];
  if (selected.paths) {
    for (const [index, tier] of entry.path.entries()) {
      for (const upgrade of selected.paths[index].slice(0, tier)) cost += upgrade[column + 1];
    }
  }
  return cost;
}

export function limitations(id, state) {
  const selected = unit(id);
  const category = modes[state.mode].category;
  if (category && selected.category !== 'Hero' && selected.category !== category) return 'Ta klasa wież jest niedostępna w tym trybie.';
  if (state.mode === 'chimps' && id === 'banana-farm') return 'Banana Farm nie jest dostępna w CHIMPS.';
  if (state.mode === 'deflation' && id === 'banana-farm') return 'Banana Farm nie jest dostępna w Deflation.';
  if (waterOnly.has(id) && !mapById[state.map].water) return 'Ta jednostka wymaga wody, której katalog nie wykazuje na tej mapie.';
  return '';
}

export function buildWarnings(state) {
  const warnings = new Set();
  const tierFives = new Set();
  for (const entry of state.entries) {
    const issue = limitations(entry.id, state);
    if (issue) warnings.add(unit(entry.id).name + ' · ' + issue);
    const top = entry.path.indexOf(5);
    const key = entry.id + top;
    if (top !== -1 && tierFives.has(key)) warnings.add('Powtórzony poziom 5 dla tej samej ścieżki. Standardowo w grze można postawić jeden taki egzemplarz.');
    if (top !== -1) tierFives.add(key);
  }
  if ((state.mode === 'chimps' || state.mode === 'deflation') && state.goal === 'economy') {
    warnings.add('Ten tryb blokuje dodatkowy dochód. Wybierz cel związany z obroną.');
  }
  return [...warnings];
}

export const entryFor = (id, path = [0,0,0], round = null) => ({key: crypto.randomUUID(), id, path, round, pos: null});

export function normalize(raw) {
  if (!raw || !Object.hasOwn(mapById, raw.map) || !Object.hasOwn(modes, raw.mode) ||
    !Object.hasOwn(goals, raw.goal) || !Array.isArray(raw.entries)) return null;
  const usedKeys = new Set();
  let hasHero = false;
  const entries = [];
  for (const entry of raw.entries.slice(0,60)) {
    if (!entry || (!Object.hasOwn(towerById, entry.id) && !Object.hasOwn(heroById, entry.id))) continue;
    const hero = Object.hasOwn(heroById, entry.id);
    if (hero && hasHero) continue;
    if (hero) hasHero = true;
    const key = typeof entry.key === 'string' && /^[\w-]{1,80}$/.test(entry.key) && !usedKeys.has(entry.key)
      ? entry.key : crypto.randomUUID();
    usedKeys.add(key);
    const pos = Array.isArray(entry.pos) && entry.pos.length === 2 &&
      entry.pos.every(n => Number.isFinite(n) && n >= 0 && n <= 1) ? entry.pos : null;
    const round = Number.isInteger(entry.round) && entry.round >= 1 && entry.round <= 999 ? entry.round : null;
    entries.push({key, id: entry.id, path: !hero && isLegalPath(entry.path) ? entry.path : [0,0,0], round, pos});
  }
  const budget = Number.isSafeInteger(raw.budget) ? Math.min(99999999, Math.max(0,raw.budget)) : 50000;
  const image = typeof raw.image === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(raw.image) &&
    raw.image.length < 1000000 ? raw.image : null;
  return {map: raw.map, mode: raw.mode, goal: raw.goal, budget, entries, image};
}

const presets = {
  land: [['dart-monkey','000',6], ['ninja-monkey','402',39], ['alchemist','420',45], ['monkey-village','220',55], ['spike-factory','205',96]],
  water: [['dart-monkey','000',6], ['monkey-buccaneer','320',39], ['monkey-sub','420',49], ['monkey-buccaneer','520',80], ['spike-factory','240',96]],
  moab: [['dart-monkey','000',6], ['ninja-monkey','402',39], ['alchemist','420',45], ['sniper-monkey','420',70], ['spike-factory','240',89]],
  economy: [['dart-monkey','002',10], ['ninja-monkey','402',35], ['banana-farm','200',37], ['banana-farm','230',48], ['alchemist','420',57]],
  boss: [['dart-monkey','000',6], ['ninja-monkey','402',35], ['banana-farm','200',22], ['banana-farm','200',30], ['sniper-monkey','420',60], ['glue-gunner','250',85]],
  paragon: [['dart-monkey','502',64], ['dart-monkey','250',130], ['dart-monkey','025',75]],
  Primary: [['dart-monkey','023',24], ['bomb-shooter','230',40], ['glue-gunner','013',45]],
  Military: [['sniper-monkey','110',24], ['sniper-monkey','420',58], ['heli-pilot','320',50]],
  Magic: [['ninja-monkey','402',35], ['alchemist','420',42], ['wizard-monkey','025',75]]
};

export function suggestedEntries(state) {
  const game = modes[state.mode];
  const restrictIncome = ['chimps','deflation'].includes(state.mode);
  let choice = game.category || state.goal;
  if (restrictIncome && ['economy','boss'].includes(choice)) choice = 'moab';
  if (choice === 'balanced') choice = mapById[state.map].water ? 'water' : 'land';
  if (choice === 'paragon') return presets.paragon.map(([id,path,round]) => entryFor(id,[...path].map(Number),round));
  const plan = presets[choice].filter(([id, , round]) => !limitations(id,state) && (!game.to || round <= game.to));
  return plan.map(([id, path, round]) => entryFor(id, [...path].map(Number), Math.max(round,game.from || 1)));
}

export const notes = {
  logs: 'Na długiej trasie ustaw główne źródło obrażeń w miejscu, które obejmuje kilka odcinków ścieżki.',
  'monkey-meadow': 'Szukaj zakrętów, przy których jedna wieża może ostrzeliwać kilka odcinków trasy.',
  'dark-castle': 'Sprawdź zasięg przy wspólnym odcinku tras i przetestuj ustawienie w grze.',
  workshop: 'Krótka trasa ogranicza czas ostrzału. Zaplanuj kontrolę tłumu i obrażenia przeciw sterowcom.'
};
