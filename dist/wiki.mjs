import { towers, heroes, maps, bloons, bosses, modes, rounds } from './game-data.mjs';
import { categories, difficulties, encyclopedia, glyphs } from './planner.mjs';

const fandom = 'https://bloons.fandom.com/wiki/';
const links = [
  ['Podstawy gry','Stawiaj wieże przy trasie i wydawaj gotówkę na ulepszenia. Jeśli bloony dotrą do wyjścia, tracisz życia.','Bloons_TD_6'],
  ['Wieże i ścieżki','Wieże są podzielone na cztery klasy. Każda ma trzy ścieżki ulepszeń, a tylko dwie mogą być aktywne jednocześnie.','Towers'],
  ['Bohaterowie','W typowym trybie solo zabierasz jednego bohatera. Rozwija się on do poziomu 20 i odblokowuje umiejętności w trakcie gry.','Heroes'],
  ['Bloony i odporności','Camo wymaga odpowiedniego wykrywania. Lead odpiera wiele ostrych ataków, a DDT łączy właściwości Camo, Lead i Black.','Bloons'],
  ['Mapy','Przy wyborze wież zwróć uwagę na wodę, liczbę tras i przeszkody ograniczające linię wzroku.','Maps'],
  ['Tryby i CHIMPS','CHIMPS ogranicza kontynuacje, utratę żyć, dodatkowy dochód, Monkey Knowledge, moce i sprzedaż wież.','CHIMPS'],
  ['Monkey Knowledge','Punkty zdobywane za rozwój konta wydajesz na premie. W CHIMPS premie są wyłączone.','Monkey_Knowledge_(BTD6)'],
  ['Moce i Insta-Monkeys','Moce są przedmiotami jednorazowego użytku, a Insta-Monkeys pozwalają postawić gotową jednostkę.','Powers_(BTD6)'],
  ['Paragony','Trzy wieże poziomu 5 z różnych ścieżek umożliwiają stworzenie Paragonu, jeśli dana wieża go posiada.','Paragons'],
  ['Bossy i wydarzenia','W wydarzeniach bossowie mają własne reguły i progi zdrowia. Warto sprawdzać ograniczenia konkretnego wydarzenia.','Boss_Bloon_Event'],
  ['Co-op','Wspólnie planujecie obronę. Zasady podziału mapy i zasobów zależą od rozgrywki.','Co-Op_Mode_(BTD6)'],
  ['Edycja map i wyzwań','Map Editor służy do tworzenia plansz, a Challenge Editor pozwala ustalać reguły rozgrywki.','Map_Editor'],
  ['Osiągnięcia i zadania','Gra nagradza za postęp i dodatkowe cele, od medali na mapach po osiągnięcia i osobne zadania.','Achievements_(BTD6)'],
  ['Historia aktualizacji','Ninja Kiwi zmienia balans i dodaje wieże, mapy, bohaterów oraz wydarzenia w kolejnych wersjach.','Version_History_(BTD6)'],
  ['Galeria gry','Zobacz zrzuty interfejsu, grafikę i materiały promocyjne w galerii wiki.','Bloons_TD_6/Gallery']
];
const paragons = [
  ['apex-plasma-master','Apex Plasma Master','Dart Monkey'],
  ['glaive-dominus','Glaive Dominus','Boomerang Monkey'],
  ['ballistic-obliteration-missile-bunker','Ballistic Obliteration Missile Bunker','Bomb Shooter'],
  ['crucible-of-steel-and-flame','Crucible of Steel and Flame','Tack Shooter'],
  ['herald-of-everfrost','Herald of Everfrost','Ice Monkey'],
  ['nautic-siege-core','Nautic Siege Core','Monkey Sub'],
  ['navarch-of-the-seas','Navarch of the Seas','Monkey Buccaneer'],
  ['goliath-doomship','Goliath Doomship','Monkey Ace'],
  ['magus-perfectus','Magus Perfectus','Wizard Monkey'],
  ['ascended-shadow','Ascended Shadow','Ninja Monkey'],
  ['root-of-all-nature','Root of all Nature','Druid'],
  ['mega-massive-munitions-factory','Mega Massive Munitions Factory','Spike Factory'],
  ['master-builder','Master Builder','Engineer Monkey']
];
const upgradeRows = towers.flatMap(tower => tower.paths.flatMap((path,index) =>
  path.map(([name,medium,easy,hard,impoppable,xp],tier) => ({
    name, tower:tower.name, id:tower.id, category:tower.category, path:index, tier:tier+1, medium, xp
  }))));

export function setupWiki({escape,number,money,options,modal,addUnit,chooseMap}) {
  const $ = id => document.getElementById(id);
  const catalog = {
    towers:{name:'Wieże',items:towers,filter:categories},
    upgrades:{name:'Ulepszenia',items:upgradeRows,filter:categories},
    heroes:{name:'Bohaterowie',items:heroes},
    maps:{name:'Mapy',items:maps,filter:difficulties,field:'difficulty'},
    bloons:{name:'Bloony',items:bloons},
    bosses:{name:'Bossy',items:bosses},
    rounds:{name:'Rundy',items:rounds},
    modes:{name:'Tryby',items:modes},
    paragons:{name:'Paragony',items:paragons},
    about:{name:'O grze',items:links}
  };
  let tab = 'towers';
  let shown = 32;
  let visible = [];
  const pathLabel = index => ['Górna','Środkowa','Dolna'][index];
  const source = (path,text = 'Źródło') =>
    `<a class="button subtle source-link" href="${encyclopedia+path}" target="_blank" rel="noreferrer">${text}</a>`;
  const button = (action,id,label) =>
    `<button class="button secondary" type="button" data-action="${action}" data-value="${escape(id)}">${label}</button>`;
  const card = (title,detail,actions,glyph = '') =>
    `<article class="panel wiki-card"><h3>${glyph ? glyph + ' ' : ''}${escape(title)}</h3><p>${escape(detail)}</p><div class="wiki-card-actions">${actions}</div></article>`;

  function showTower(item) {
    const paths = item.paths.map((path,index) => `<div class="path-line"><div><strong>${pathLabel(index)}</strong>
      <ol>${path.map(([name,medium,,,,xp]) => `<li>${escape(name)} · ${money(medium)} · ${number(xp)} XP</li>`).join('')}</ol></div></div>`).join('');
    modal(item.name,categories[item.category]+' · Koszt bazowy '+money(item.prices[0])+' na Medium',`
      <div class="path-grid">${paths}</div><div class="dialog-footer">
      ${source('towers/'+item.id+'/','Wpis w bazie')}
      <button class="button primary" type="button" id="wiki-add-tower">Dodaj do buildu</button></div>`);
    $('wiki-add-tower').addEventListener('click',() => addUnit(item.id));
  }

  const cardFor = {
    towers:(item,index) => card(item.name,categories[item.category]+' · '+money(item.prices[0])+' na Medium',
      button('detail',index,'Ścieżki')+button('add',item.id,'Dodaj'),glyphs[item.category]),
    upgrades:item => card(item.name,item.tower+' · '+pathLabel(item.path)+' '+item.tier+' · '+money(item.medium)+' · '+number(item.xp)+' XP',
      source('towers/'+item.id+'/','Ścieżki wieży')),
    heroes:item => card(item.name,item.role+' · '+money(item.medium)+' na Medium',
      button('add',item.id,'Dodaj')+source('heroes/'+item.id+'/'),'★'),
    maps:item => card(item.name,difficulties[item.difficulty]+(item.water?' · Woda w danych mapy':' · Brak wody w danych mapy')+(item.added?' · v'+item.added:''),
      button('map',item.id,'Użyj w planie')+source('maps/'+item.id+'/')),
    bloons:item => card(item.name,'HP '+item.health+' · RBE '+item.rbe,source('bloons/'+item.id+'/')),
    bosses:item => card(item.name,'Boss wydarzenia',source('bosses/'+item.id+'/')),
    rounds:item => card('Runda '+item[0],number(item[1])+' bloonów · RBE '+number(item[2])+' · dochód '+money(item[3]),
      source('rounds/round-'+item[0]+'/','Skład rundy')),
    modes:item => card(item.name,({'Difficulty':'Poziom trudności','Game mode':'Tryb gry','Game type':'Rodzaj rozgrywki'})[item.type],source('modes/'+item.id+'/')),
    paragons:item => card(item[1],item[2],source('upgrades/'+item[0]+'/')),
    about:item => card(item[0],item[1],`<a class="button subtle source-link" href="${fandom+item[2]}" target="_blank" rel="noreferrer">Bloons Wiki</a>`)
  };
  const strip = value => String(value).toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu,'').replaceAll('ł','l');
  const textOf = item => Array.isArray(item) ? item.join(' ') : [item.name,item.role,item.tower,item.id,
    categories[item.category],difficulties[item.difficulty],...(item.paths?.flat().map(upgrade => upgrade[0]) || [])].join(' ');

  function update() {
    const catalogEntry = catalog[tab];
    const filter = $('wiki-filter').value;
    const query = strip($('wiki-search').value.trim());
    visible = catalogEntry.items.filter(item => (!filter || item[catalogEntry.field || 'category'] === filter) &&
      strip(tab === 'rounds' ? 'Runda '+item[0] : textOf(item)).includes(query));
    $('wiki-results').innerHTML = visible.slice(0,shown).map(cardFor[tab]).join('') ||
      '<p class="empty">Brak wyników. Zmień zapytanie lub filtr.</p>';
    if (shown < visible.length) {
      $('wiki-results').insertAdjacentHTML('beforeend',`<button class="button secondary" type="button" data-action="more">Pokaż więcej (${shown} z ${visible.length})</button>`);
    }
  }

  function switchTab(next) {
    tab = next;
    shown = 32;
    const filter = catalog[tab].filter;
    $('wiki-filter-label').hidden = !filter;
    $('wiki-filter').innerHTML = options([['','Wszystkie'],...Object.entries(filter || {}).filter(([id]) => id !== 'Hero')]);
    for (const button of $('wiki-tabs').querySelectorAll('button')) button.setAttribute('aria-pressed',String(button.dataset.tab === tab));
    update();
  }
  $('wiki-tabs').innerHTML = Object.entries(catalog).map(([id,entry]) =>
    `<button class="button secondary" type="button" data-tab="${id}">${entry.name}</button>`).join('');
  $('wiki-tabs').addEventListener('click',event => {
    const button = event.target.closest('[data-tab]');
    if (button) switchTab(button.dataset.tab);
  });
  $('wiki-search').addEventListener('input',() => { shown = 32; update(); });
  $('wiki-filter').addEventListener('change',() => { shown = 32; update(); });
  $('wiki-results').addEventListener('click',event => {
    const button = event.target.closest('[data-action]');
    if (!button) return;
    const {action,value} = button.dataset;
    if (action === 'add') addUnit(value);
    if (action === 'map') chooseMap(value);
    if (action === 'detail') showTower(visible[Number(value)]);
    if (action === 'more') {
      const count = shown;
      shown += 32;
      update();
      const next = $('wiki-results').children[count];
      next.setAttribute('tabindex','-1');
      next.focus();
    }
  });
  switchTab('towers');
}
