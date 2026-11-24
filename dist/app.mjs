import { towers, heroes, maps } from './game-data.mjs';
import {
  encyclopedia, heroById, mapById, unit, categories, difficulties, glyphs, goals, modes,
  milestones, isLegalPath, priceOf, limitations, buildWarnings, entryFor, normalize, suggestedEntries, notes
} from './planner.mjs';
import { paintTerrain } from './terrain.mjs';
import { setupWiki } from './wiki.mjs';

const $ = id => document.getElementById(id);
const escape = value => String(value).replace(/[&<>"']/g, char => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
})[char]);
const number = value => new Intl.NumberFormat('pl-PL').format(value);
const money = value => '$' + number(value);
const options = (entries, chosen) => entries.map(([id,label]) =>
  `<option value="${escape(id)}"${id === chosen ? ' selected' : ''}>${escape(label)}</option>`).join('');
const source = (topic, id) => encyclopedia + topic + '/' + id + '/';
const read = key => {
  try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
};
function write(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
}
const draftKey = 'btd6-lab-draft-v2';
const libraryKey = 'btd6-lab-builds-v2';
const dialog = $('dialog');
let toastTimer;
function notify(message) {
  $('toast').textContent = message;
  $('toast').classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.remove('visible'), 3500);
}

function originalState() {
  const legacy = read('btd6build');
  const map = maps.find(item => item.name.toLowerCase() === String(legacy?.m).toLowerCase())?.id || 'logs';
  const mode = Object.entries(modes).find(([, value]) => value.name === legacy?.md)?.[0] ||
    (legacy?.md === 'Freeplay' ? 'freeplay' : 'chimps');
  const goal = {'Boss event':'boss','Farming i tempo':'economy','Paragon setup':'paragon'}[legacy?.g] || 'balanced';
  const initial = {map,mode,goal,budget:50000,entries:[],image:null};
  if (legacy) return {...initial,entries:suggestedEntries(initial)};
  initial.entries = [
    ['dart-monkey',[0,0,0],6,[.25,.29]], ['ninja-monkey',[4,0,2],39,[.43,.44]],
    ['alchemist',[4,2,0],45,[.48,.5]], ['monkey-village',[2,2,0],55,[.38,.53]]
  ].map(([id,path,round,pos]) => ({...entryFor(id,path,round),pos}));
  return initial;
}

let state = normalize(read(draftKey)) || originalState();
let placing = null;
let focusedPin = null;
let terrainMap = null;
let lastImage = null;
let library = read(libraryKey);
if (!Array.isArray(library)) library = [];
library = library.filter(item => typeof item?.name === 'string' && typeof item.key === 'string' && normalize(item.state));

$('map').innerHTML = Object.entries(difficulties).map(([group,label]) =>
  `<optgroup label="${label}">${options(maps.filter(map => map.difficulty === group).map(map => [map.id,map.name]))}</optgroup>`).join('');
$('mode').innerHTML = options(Object.entries(modes).map(([id, mode]) => [id, mode.name]));
$('goal').innerHTML = options(Object.entries(goals));

function renderBudget() {
  const total = state.entries.reduce((sum,entry) => sum + priceOf(entry,state.mode),0);
  const difference = state.budget - total;
  $('total').textContent = money(total);
  $('budget-difference').textContent = difference < 0 ? 'Ponad budżet o ' + money(-difference) : 'Pozostaje ' + money(difference);
  $('meter-bar').style.width = (state.budget === 0 ? (total ? 100 : 0) : Math.min(100,total/state.budget*100)) + '%';
  $('meter-bar').classList.toggle('over',difference < 0);
}

function renderMap() {
  const map = mapById[state.map];
  $('map-title').textContent = map.name;
  $('map-difficulty').textContent = difficulties[map.difficulty];
  if (terrainMap !== map.id) {
    paintTerrain($('terrain'),map);
    terrainMap = map.id;
  }
  const image = $('map-image');
  if (lastImage !== state.image) {
    if (state.image) image.src = state.image;
    else {
      image.removeAttribute('src');
      $('board').style.aspectRatio = '';
    }
    lastImage = state.image;
  }
  image.hidden = !state.image;
  $('board-caption').textContent = state.image ? 'Twój obraz mapy' : 'Schemat poglądowy';
  $('remove-image').hidden = !state.image;
  $('board').classList.toggle('is-placing',Boolean(placing));
  $('placement-help').textContent = placing
    ? 'Kliknij miejsce na planszy. Escape anuluje ustawianie.'
    : 'Ustaw pozycję przyciskiem ⊕ na liście wież.';
  $('pins').innerHTML = state.entries.map((entry,index) => {
    if (!entry.pos) return '';
    const selected = unit(entry.id);
    return `<button type="button" class="pin" data-key="${entry.key}" data-cat="${selected.category}" data-selected="${focusedPin === entry.key}" style="left:${entry.pos[0]*100}%;top:${entry.pos[1]*100}%" aria-label="${escape(selected.name)}, pozycja ${index+1}" title="${escape(selected.name)}">${index+1}</button>`;
  }).join('');
}

function renderTowers() {
  $('warnings').innerHTML = buildWarnings(state).map(warning => `<p class="warning">${escape(warning)}</p>`).join('');
  $('tower-list').innerHTML = state.entries.length ? state.entries.map((entry,index) => {
    const selected = unit(entry.id);
    const description = selected.paths ? entry.path.join('-') : 'Bohater';
    const round = entry.round ? ' · Runda ' + entry.round : '';
    return `<div class="tower-row${focusedPin === entry.key ? ' selected' : ''}">
      <button type="button" class="tower-edit" data-action="edit" data-key="${entry.key}" title="Edytuj wieżę">
        <span class="tower-glyph" data-cat="${selected.category}" aria-hidden="true">${index+1}</span>
        <span><strong>${escape(selected.name)}</strong><small>${description} · ${money(priceOf(entry,state.mode))}${round}</small></span>
      </button>
      <div class="tower-row-tools">
        <button type="button" class="icon-button" data-action="place" data-key="${entry.key}" aria-pressed="${placing === entry.key}" aria-label="Ustaw pozycję ${escape(selected.name)}" title="Ustaw pozycję">⊕</button>
      </div>
    </div>`;
  }).join('') : '<p class="empty">Twój plan jest pusty. Dodaj pierwszą jednostkę lub dobierz przykładowy build.</p>';
  $('clear').disabled = !state.entries.length;
  $('add').disabled = state.entries.length >= 60;
}

function renderAnalysis() {
  const mode = modes[state.mode];
  const applies = state.mode !== 'alternate-bloons-rounds';
  const visible = milestones.filter(([round]) => (mode.from ?? 1) <= round && (mode.to ?? 100) >= round);
  $('threats').innerHTML = applies ? visible.map(([round,label]) => `<a class="threat" href="${source('rounds','round-'+round)}" target="_blank" rel="noreferrer"><strong>Runda ${round}</strong><span>${label}</span></a>`).join('') :
    `<a class="button secondary" href="${source('modes','alternate-bloons-rounds')}" target="_blank" rel="noreferrer">Rozpiska Alternate Bloons Rounds</a>`;
  const tip = notes[state.map] || 'Przed wyborem wież sprawdź trasę, dostępność wody i przeszkody na mapie.';
  $('analysis-note').textContent = tip + (applies ? ' Progi dotyczą standardowej kolejności rund.' : ' Ten tryb zmienia kolejność bloonów.');
}

function render() {
  $('map').value = state.map;
  $('mode').value = state.mode;
  $('goal').value = state.goal;
  $('budget').value = state.budget;
  renderMap();
  renderTowers();
  renderBudget();
  renderAnalysis();
  $('saved-count').textContent = library.length || '';
}
function change(options = {}) {
  if (!write(draftKey,state) && !options.quiet) notify('Przeglądarka nie pozwoliła zapisać szkicu.');
  if (!options.quiet) render();
}
function restoreRow(key, action) {
  $('tower-list').querySelector(`[data-key="${key}"][data-action="${action}"]`)?.focus();
}

function modal(title, detail, content) {
  dialog.innerHTML = `<div class="dialog-head"><div><h2 id="dialog-title">${escape(title)}</h2>${detail ? `<p>${escape(detail)}</p>` : ''}</div><button class="icon-button" data-close type="button" aria-label="Zamknij">×</button></div>${content}`;
  if (!dialog.open) dialog.showModal();
}
dialog.addEventListener('click', event => {
  if (event.target.closest('[data-close]') || event.target === dialog) dialog.close();
});

function addUnit(id) {
  if (state.entries.length >= 60) { notify('Limit planu to 60 jednostek.'); return; }
  if (heroById[id] && state.entries.some(entry => heroById[entry.id])) {
    notify('W planie solo możesz dodać jednego bohatera.');
    return;
  }
  const entry = entryFor(id);
  state.entries.push(entry);
  change();
  if (dialog.open) dialog.close();
  if (!location.hash.startsWith('#planner')) location.hash = 'planner';
  notify('Dodano ' + unit(id).name + '.');
}

function openPicker() {
  modal('Dodaj jednostkę', 'Wybierz wieżę lub jednego bohatera do planu solo.', `
    <label>Szukaj<input id="picker-search" type="search" placeholder="Np. Dart Monkey" autofocus></label>
    <div id="picker-list" class="picker"></div>`);
  const list = [...towers,...heroes.map(hero => heroById[hero.id])];
  const search = $('picker-search');
  const fill = () => {
    const query = search.value.trim().toLowerCase();
    const matching = list.filter(item => (item.name + ' ' + categories[item.category]).toLowerCase().includes(query));
    $('picker-list').innerHTML = matching.map(item => {
      const issue = limitations(item.id,state);
      return `<button class="button secondary" type="button" data-add="${item.id}"><span>${escape(item.name)} <small>· ${categories[item.category]}${issue ? ' · sprawdź ograniczenia' : ''}</small></span><span>${money(item.prices[modes[state.mode].price])}</span></button>`;
    }).join('') || '<p class="empty">Brak jednostek pasujących do wyszukiwania.</p>';
  };
  search.addEventListener('input',fill);
  $('picker-list').addEventListener('click', event => {
    const button = event.target.closest('[data-add]');
    if (button) addUnit(button.dataset.add);
  });
  fill();
  search.focus();
}

function openEditor(entry, restorePath = null) {
  const alreadyOpen = dialog.open;
  const item = unit(entry.id);
  const column = modes[state.mode].price;
  const paths = item.paths ? item.paths.map((upgrades,index) => {
    const value = entry.path[index];
    const controls = Array.from({length:6},(_,tier) => {
      const candidate = [...entry.path];
      candidate[index] = tier;
      const label = tier ? upgrades[tier-1][0] : 'bez ulepszeń';
      return `<button type="button" class="button secondary" data-tier="${tier}" data-path="${index}" aria-label="Ścieżka ${index+1}, ${escape(label)}" title="${escape(label)}" aria-pressed="${value === tier}"${isLegalPath(candidate) ? '' : ' disabled'}>${tier}</button>`;
    }).join('');
    const chosen = value ? upgrades[value-1] : null;
    return `<div class="path-line"><div><strong>${['Górna','Środkowa','Dolna'][index]}</strong><p>${chosen ? escape(chosen[0]) + ' · ' + money(chosen[column+1]) + ' za poziom · ' + number(chosen[5]) + ' XP' : 'Bez ulepszeń'}</p></div><div class="tiers">${controls}</div></div>`;
  }).join('') : '';
  modal(item.name, item.paths ? 'Wybierz maksymalnie dwie ścieżki. Jedna może przekroczyć poziom 2.' : 'W planie uwzględniamy koszt postawienia bohatera.', `
    <div class="path-grid">${paths}</div>
    <p class="inspector-summary">Koszt jednostki · <strong>${money(priceOf(entry,state.mode))}</strong></p>
    <label>Planowana runda docelowa<input id="entry-round" type="number" min="1" max="999" step="1" inputmode="numeric" value="${entry.round ?? ''}" placeholder="Opcjonalnie"></label>
    <details class="position-editor">
      <summary>Ustaw współrzędne na planszy</summary>
      <form id="position-form" class="filters">
        <label>Od lewej (%)<input name="x" type="number" required min="3" max="97" step="any" value="${entry.pos ? Math.round(entry.pos[0]*100) : 50}"></label>
        <label>Od góry (%)<input name="y" type="number" required min="3" max="97" step="any" value="${entry.pos ? Math.round(entry.pos[1]*100) : 50}"></label>
        <button class="button secondary" type="submit">Ustaw</button>
      </form>
    </details>
    <div class="dialog-footer">
      <a class="button secondary" href="${source(item.paths ? 'towers' : 'heroes',item.id)}" target="_blank" rel="noreferrer">Wpis w bazie</a>
      ${entry.pos ? '<button class="button subtle" id="unset-pin" type="button">Usuń pozycję</button>' : ''}
      <button class="button subtle danger" id="remove-unit" type="button">Usuń z buildu</button>
      <button class="button primary" type="button" data-close>Gotowe</button>
    </div>`);
  for (const control of dialog.querySelectorAll('[data-tier]')) {
    control.addEventListener('click', () => {
      const candidate = [...entry.path];
      candidate[Number(control.dataset.path)] = Number(control.dataset.tier);
      if (!isLegalPath(candidate)) return;
      entry.path = candidate;
      change();
      openEditor(entry,`[data-path="${control.dataset.path}"][data-tier="${control.dataset.tier}"]`);
    });
  }
  if (restorePath) dialog.querySelector(restorePath)?.focus();
  $('entry-round').addEventListener('input', event => {
    const value = event.target.valueAsNumber;
    if (event.target.value && (!Number.isInteger(value) || value < 1 || value > 999)) return;
    entry.round = Number.isInteger(value) ? value : null;
    change();
  });
  $('position-form').addEventListener('submit',event => {
    event.preventDefault();
    const values = new FormData(event.target);
    entry.pos = [Number(values.get('x'))/100,Number(values.get('y'))/100];
    placing = null;
    change();
    dialog.close();
    notify('Zapisano pozycję ' + item.name + '.');
  });
  $('unset-pin')?.addEventListener('click', () => {
    entry.pos = null;
    change();
    openEditor(entry);
    dialog.querySelector('[data-close]')?.focus();
  });
  $('remove-unit').addEventListener('click', () => {
    state.entries = state.entries.filter(item => item.key !== entry.key);
    if (placing === entry.key) placing = null;
    dialog.close();
    change();
    $('add').focus();
  });
  if (!alreadyOpen) dialog.addEventListener('close',() => restoreRow(entry.key,'edit'),{once:true});
}

$('tower-list').addEventListener('click', event => {
  const btn = event.target.closest('[data-action]');
  if (!btn) return;
  const entry = state.entries.find(entry => entry.key === btn.dataset.key);
  if (!entry) return;
  if (btn.dataset.action === 'edit') openEditor(entry);
  else {
    placing = placing === entry.key ? null : entry.key;
    focusedPin = entry.key;
    renderMap();
    renderTowers();
    restoreRow(entry.key,'place');
    if (placing) $('board').scrollIntoView({block:'nearest'});
  }
});

$('board').addEventListener('click', event => {
  if (placing) {
    const entry = state.entries.find(entry => entry.key === placing);
    const rect = $('board').getBoundingClientRect();
    const clamp = n => Number(Math.max(.025,Math.min(.975,n)).toFixed(4));
    entry.pos = [clamp((event.clientX-rect.left)/rect.width),clamp((event.clientY-rect.top)/rect.height)];
    placing = null;
    change();
    notify('Zapisano pozycję ' + unit(entry.id).name + '.');
  } else {
    const btn = event.target.closest('[data-key]');
    if (btn) openEditor(state.entries.find(entry => entry.key === btn.dataset.key));
  }
});

document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && placing && !dialog.open) {
    const key = placing;
    placing = null;
    render();
    restoreRow(key,'place');
  }
});
$('map').addEventListener('change', () => {
  state = {...state,map:$('map').value,image:null,entries:state.entries.map(entry => ({...entry,pos:null}))};
  placing = focusedPin = null;
  change();
});
for (const key of ['mode','goal']) $(key).addEventListener('change', () => { state[key] = $(key).value; change(); });
$('budget').addEventListener('input', () => {
  const value = $('budget').valueAsNumber;
  if (!$('budget').value) state.budget = 0;
  else if (Number.isInteger(value) && value >= 0 && value <= 99999999) state.budget = value;
  renderBudget();
  change({quiet:true});
});
$('budget').addEventListener('change', () => { $('budget').value = state.budget; });
$('add').addEventListener('click',openPicker);

function confirmReplace(title, detail, label, action) {
  modal(title,detail,`<div class="dialog-footer"><button class="button secondary" type="button" data-close>Anuluj</button><button class="button primary" id="replace-confirm" type="button">${label}</button></div>`);
  $('replace-confirm').addEventListener('click',() => { dialog.close(); action(); });
}
$('clear').addEventListener('click', () => confirmReplace('Wyczyścić bieżący build?', 'Usuniesz jednostki i ich pozycje z bieżącego szkicu.', 'Wyczyść build', () => {
  state.entries = [];
  placing = focusedPin = null;
  change();
}));
$('recommend').addEventListener('click', () => {
  const proposal = suggestedEntries(state);
  const names = proposal.map(entry => unit(entry.id).name + ' ' + entry.path.join('-')).join(', ');
  const paragon = state.goal === 'paragon' && !modes[state.mode].category
    ? ' To lista wież potrzebnych przed połączeniem. Koszt samego Paragonu jest dodatkowy.' : '';
  confirmReplace('Propozycja dla ' + mapById[state.map].name,
    names + '. Runda zakupu i rozmieszczenie zależą od przebiegu gry.' + paragon,
    'Wczytaj propozycję', () => {
      state.entries = proposal;
      placing = focusedPin = null;
      change();
    });
});

$('upload-image').addEventListener('click', () => $('map-file').click());
$('map-file').addEventListener('change', async () => {
  const file = $('map-file').files[0];
  const targetMap = state.map;
  $('map-file').value = '';
  if (!file) return;
  if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 15_000_000) {
    notify('Wybierz obraz JPG, PNG albo WebP do 15 MB.'); return;
  }
  try {
    const bitmap = await createImageBitmap(file);
    const canvas = document.createElement('canvas');
    const ratio = Math.min(1,1050/bitmap.width,628/bitmap.height);
    canvas.width = Math.max(1,Math.round(bitmap.width * ratio));
    canvas.height = Math.max(1,Math.round(bitmap.height * ratio));
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#18252a';
    ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
    bitmap.close();
    if (state.map !== targetMap) return;
    state.image = canvas.toDataURL('image/jpeg',.82);
    change();
    notify('Dodano obraz mapy do szkicu.');
  } catch { notify('Nie udało się odczytać obrazu.'); }
});
$('map-image').addEventListener('load', () => {
  const image = $('map-image');
  if (state.image) $('board').style.aspectRatio = image.naturalWidth + ' / ' + image.naturalHeight;
});
$('remove-image').addEventListener('click', () => {
  state.image = null;
  change();
});

function shareLink(data) {
  const clean = {...data,image:null};
  const bytes = new TextEncoder().encode(JSON.stringify(clean));
  const encoded = btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
  return new URL('#planner?build=' + encoded, location.href).href;
}
async function share(data) {
  const url = shareLink(data);
  try {
    await navigator.clipboard.writeText(url);
    notify(data.image ? 'Skopiowano link bez obrazu mapy.' : 'Skopiowano link do buildu.');
  } catch {
    modal('Link do buildu', 'Skopiuj zaznaczony adres. Obraz mapy zostaje w tej przeglądarce.',
      `<label>Adres<input id="share-copy" readonly value="${escape(url)}"></label>`);
    $('share-copy').select();
  }
}
$('share').addEventListener('click',() => share(state));
$('save').addEventListener('click', () => {
  modal('Zapisz build', 'Zapis zostanie w tej przeglądarce.', `
    <form id="save-form"><label>Nazwa buildu<input id="save-name" required maxlength="80" value="${escape(mapById[state.map].name+' · '+modes[state.mode].name)}"></label>
    <div class="dialog-footer"><button class="button secondary" type="button" data-close>Anuluj</button><button class="button primary" type="submit">Zapisz</button></div></form>`);
  $('save-name').select();
  $('save-form').addEventListener('submit',event => {
    event.preventDefault();
    const name = $('save-name').value.trim();
    if (!name) { notify('Wpisz nazwę buildu.'); return; }
    const next = [{key:crypto.randomUUID(),name,state:structuredClone(state)},...library];
    if (!write(libraryKey,next)) { notify('Brak miejsca na kolejny zapis.'); return; }
    library = next;
    dialog.close();
    render();
    notify('Zapisano build.');
  });
});

function renderSaved() {
  $('saved-results').innerHTML = library.map(item => `
    <article class="panel wiki-card"><h3>${escape(item.name)}</h3><p>${escape(mapById[item.state.map].name)} · ${modes[item.state.mode].name} · ${item.state.entries.length} jedn.</p>
    <div class="wiki-card-actions"><button class="button secondary" data-saved="load" data-key="${escape(item.key)}" type="button">Wczytaj</button>
    <button class="button subtle" data-saved="share" data-key="${escape(item.key)}" type="button">Kopiuj link</button>
    <button class="button subtle danger" data-saved="delete" data-key="${escape(item.key)}" type="button">Usuń</button></div></article>`).join('') ||
    '<p class="empty">Gdy zapiszesz build w planerze, pojawi się w tym miejscu.</p>';
}
$('saved-results').addEventListener('click',event => {
  const button = event.target.closest('[data-saved]');
  if (!button) return;
  const item = library.find(item => item.key === button.dataset.key);
  if (!item) return;
  if (button.dataset.saved === 'share') share(item.state);
  if (button.dataset.saved === 'load') confirmReplace('Wczytać zapisany build?', 'Ten zapis zastąpi bieżący szkic.', 'Wczytaj build', () => {
    state = normalize(item.state);
    placing = focusedPin = null;
    change();
    location.hash = 'planner';
  });
  if (button.dataset.saved === 'delete') confirmReplace('Usunąć zapisany build?', 'Zapis zostanie usunięty z biblioteki tej przeglądarki.', 'Usuń zapis', () => {
    const next = library.filter(entry => entry.key !== item.key);
    if (!write(libraryKey,next)) { notify('Nie udało się usunąć zapisu.'); return; }
    library = next;
    render();
    renderSaved();
  });
});

setupWiki({escape,number,money,options,modal,addUnit,chooseMap:id => {
  $('map').value = id;
  if (state.map !== id) $('map').dispatchEvent(new Event('change'));
  location.hash = 'planner';
}});
function navigate() {
  const [page,query] = location.hash.slice(1).split('?');
  const current = ['wiki','saved'].includes(page) ? page : 'planner';
  const shared = new URLSearchParams(query).get('build');
  if (current === 'planner' && shared) {
    try {
      if (shared.length > 20000) throw Error('Link too long');
      const decoded = Uint8Array.from(atob(shared.replaceAll('-','+').replaceAll('_','/')), c => c.charCodeAt(0));
      const incoming = normalize(JSON.parse(new TextDecoder().decode(decoded)));
      if (!incoming) throw Error('Invalid build');
      state = incoming;
      placing = focusedPin = null;
      change();
      notify('Wczytano build z linku.');
    } catch { notify('Ten link nie zawiera poprawnego buildu.'); }
    history.replaceState(null,'','#planner');
  }
  for (const section of document.querySelectorAll('.page')) section.hidden = section.id !== current;
  for (const link of document.querySelectorAll('[data-nav]')) {
    if (link.dataset.nav === current) link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
  }
  if (current === 'saved') renderSaved();
  window.scrollTo(0,0);
}
window.addEventListener('hashchange',navigate);
render();
navigate();
