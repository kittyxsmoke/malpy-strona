import { mapById, modes, priceOf, unit } from './planner.mjs';

export function setupCoach(getState, notify) {
  const $ = id => document.getElementById(id);
  const status = $('coach-status');
  const response = $('coach-response');
  const actions = $('coach-actions');
  const signIn = $('coach-signin');
  const button = $('recommend');
  let question = '';

  function showFallback(message) {
    status.textContent = message;
    actions.hidden = false;
  }

  $('coach-form').addEventListener('submit', async event => {
    event.preventDefault();
    if (button.disabled) return;
    const state = getState();
    const goal = $('goal').value.trim();
    if (!goal) {
      status.textContent = 'Opisz najpierw swój cel.';
      $('goal').focus();
      return;
    }
    const map = mapById[state.map];
    const mode = modes[state.mode];
    const summary = state.entries.map(entry =>
      unit(entry.id).name + (unit(entry.id).paths ? ' ' + entry.path.join('-') : '') +
      ' ($' + priceOf(entry,state.mode) + ')' + (entry.round ? ', do rundy ' + entry.round : '')
    ).join('; ');
    question = [
      'Pomóż mi zaplanować build w Bloons TD 6. Odpowiedz po polsku.',
      'Mapa: ' + map.name + '. Tryb: ' + mode.name + '. Budżet w grze: $' + state.budget + '.',
      'Mój cel: ' + goal,
      'Mój obecny build: ' + (summary || 'Brak jednostek.'),
      'Podaj proponowane wieże, ścieżki ulepszeń, kolejność zakupu i miejsca na mapie.'
    ].join('\n');
    button.disabled = true;
    button.textContent = 'GPT analizuje…';
    response.hidden = actions.hidden = signIn.hidden = true;
    status.textContent = 'Analizuję build dla ' + map.name + ' · ' + mode.name + '…';
    try {
      const request = await fetch('/api/coach', {
        method:'POST', headers:{'Content-Type':'application/json'},
        body:JSON.stringify({goal,map:state.map,mode:state.mode,budget:state.budget,
          entries:state.entries.map(({id,path,round}) => ({id,path,round}))}),
        signal:AbortSignal.timeout(35000)
      });
      const result = await request.json();
      if (request.ok && typeof result.answer === 'string' && result.answer.trim()) {
        status.textContent = 'Strategia dla ' + map.name + ' · ' + mode.name;
        response.textContent = result.answer;
        response.hidden = false;
      } else if (request.status === 401) {
        showFallback('Zaloguj się przez ChatGPT, aby otrzymać odpowiedź tutaj.');
        signIn.hidden = false;
      } else if (result.code === 'not_configured') {
        showFallback('GPT w tej ramce czeka na podłączenie OpenAI API. Możesz skopiować gotowe pytanie do ChatGPT.');
      } else if (request.status === 429) {
        showFallback('GPT jest chwilowo zajęty. Spróbuj ponownie za chwilę lub skopiuj pytanie.');
      } else {
        showFallback('Nie udało się otrzymać odpowiedzi GPT. Spróbuj ponownie lub skopiuj pytanie.');
      }
    } catch {
      showFallback('Nie udało się połączyć z GPT. Spróbuj ponownie lub skopiuj pytanie.');
    } finally {
      button.disabled = false;
      button.textContent = 'Zapytaj GPT';
    }
  });

  $('copy-question').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(question);
      notify('Skopiowano pytanie z kontekstem buildu.');
    } catch {
      const copy = document.createElement('textarea');
      copy.readOnly = true;
      copy.rows = 6;
      copy.setAttribute('aria-label','Pytanie do skopiowania');
      copy.value = question;
      response.replaceChildren(copy);
      response.hidden = false;
      copy.select();
    }
  });
}
