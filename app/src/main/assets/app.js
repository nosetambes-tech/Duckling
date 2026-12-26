const $ = id => document.getElementById(id);
const native = window.Engine; // puente Java hacia Stockfish

// Piezas vectoriales propias
const SHAPES = {
  p: '<circle cx="50" cy="31" r="13"/><path d="M39 45h22l-4 8c2 12 8 19 13 25H30c5-6 11-13 13-25z"/>',
  r: '<path d="M28 20h11v8h6v-8h10v8h6v-8h11v22l-8 6 3 30H33l3-30-8-6z"/>',
  n: '<path d="M34 78c0-16 16-21 17-32l-16 9-9-9 17-22 3-10 8 8c17 3 24 20 21 56z"/><circle class="eye" cx="49" cy="31" r="3"/>',
  b: '<circle cx="50" cy="15" r="6"/><path d="M50 22c22 17 21 32 9 40l6 16H35l6-16c-12-8-13-23 9-40z"/><path class="cut" d="M58 33L45 48"/>',
  q: '<circle cx="20" cy="27" r="5"/><circle cx="40" cy="18" r="5"/><circle cx="60" cy="18" r="5"/><circle cx="80" cy="27" r="5"/><path d="M22 34l15 17 4-26 9 25 9-25 4 26 15-17-10 44H32z"/>',
  k: '<path d="M46 8h8v8h8v8h-8v10h-8V24h-8v-8h8z"/><path d="M50 38c8-12 33-8 28 11-2 9-10 13-11 29H33c-1-16-9-20-11-29-5-19 20-23 28-11z"/>'
};
function piece(p) {
  const white = p === p.toUpperCase();
  const fill = white ? 'var(--pw)' : 'var(--pb)', ink = white ? 'var(--pwi)' : 'var(--pbi)';
  const art = SHAPES[p.toLowerCase()].replace(/class="eye"/g, `style="fill:${ink}"`).replace(/class="cut"/g, `style="stroke:${ink};fill:none"`);
  return `<svg viewBox="0 0 100 100" style="fill:${fill};stroke:${ink}" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round">${art}<rect x="24" y="78" width="52" height="11" rx="4"/></svg>`;
}

let history, moves, sel = -1, flipped = false, hint = null;
let evals = []; // evals[n]: análisis de la posición tras n jugadas {cp (blancas), text, best}
let running = null; // la única búsqueda activa en el motor
const state = () => history[history.length - 1];
const human = () => $('side').value;
const send = c => native && native.send(c);

const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
const PREFS = ['theme', 'icon', 'side', 'level', 'time', 'rate'];
const snapshot = () => ({ history, moves, evals, flipped, side: $('side').value });
function save() {
  write('game', snapshot());
  write('prefs', Object.fromEntries(PREFS.map(k => [k, $(k).value])));
}

// Probabilidad de ganar (0-100) para las blancas
const win = cp => 100 / (1 + Math.exp(-0.00368 * cp));
function grade(n) { // califica la jugada número n (desde 0)
  const before = evals[n], after = evals[n + 1];
  if (!before || !after) return null;
  const sign = history[n].turn === 'w' ? 1 : -1;
  const loss = sign * (win(before.cp) - win(after.cp));
  if (moves[n].uci === before.best) return ['Mejor jugada', '#2fd48a', '★'];
  if (loss < 2) return ['Excelente', '#2fd48a', '!'];
  if (loss < 5) return ['Buena', '#8bd34a', '✓'];
  if (loss < 10) return ['Regular', '#f5c542', '?!'];
  if (loss < 20) return ['Mala', '#ff9438', '?'];
  return ['Error grave', '#ff4d5e', '??'];
}

function renderEval() {
  const e = evals[moves.length];
  if (e) { $('eval').textContent = e.text; $('fill').style.width = win(e.cp) + '%'; }
  else if (!moves.length) { $('eval').textContent = '0.00'; $('fill').style.width = '50%'; }
  let n = moves.length - 1;
  while (n >= 0 && history[n].turn !== human()) n--;
  const on = $('rate').value === '1', g = on && n >= 0 ? grade(n) : null;
  $('quality').style.display = on ? '' : 'none';
  $('quality').style.setProperty('--q', g ? g[1] : 'var(--line)');
  $('q-text').textContent = g ? g[2] + ' ' + g[0] : n >= 0 ? 'Analizando…' : 'Haz tu jugada';
  $('q-detail').textContent = g ? moves[n].san + (moves[n].uci !== evals[n].best ? ' · mejor era ' + evals[n].bestSan : '') : '';
}

function render() {
  const s = state(), board = $('board'), end = result(history);
  const targets = sel < 0 ? [] : legal(s).filter(m => m.from === sel).map(m => m.to);
  const last = moves[moves.length - 1];
  board.innerHTML = '';
  for (let n = 0; n < 64; n++) {
    const i = flipped ? 63 - n : n, d = document.createElement('div');
    d.className = 'sq' + (((i % 8) + (i >> 3)) % 2 ? ' d' : '');
    if (last && (last.from === i || last.to === i)) d.classList.add('last');
    if (sel === i) d.classList.add('sel');
    if (hint && (hint.slice(0, 2) === sqName(i) || hint.slice(2, 4) === sqName(i))) d.classList.add('hint');
    if (targets.includes(i)) d.classList.add('to', ...(s.b[i] ? ['cap'] : []));
    if (s.b[i] === (s.turn === 'w' ? 'K' : 'k') && inCheck(s)) d.classList.add('check');
    if (s.b[i]) d.innerHTML = piece(s.b[i]);
    if (n % 8 === 0) d.insertAdjacentHTML('beforeend', `<small style="top:1px">${sqName(i)[1]}</small>`);
    if (n >= 56) d.insertAdjacentHTML('beforeend', `<small style="left:auto;right:2px">${sqName(i)[0]}</small>`);
    d.onclick = () => tap(i);
    board.appendChild(d);
  }
  $('msg').textContent = end || (!native ? 'Motor no disponible (vista previa)' : s.turn === human() ? 'Tu turno' : 'Stockfish piensa…');
  renderEval();
  $('moves').textContent = moves.map((m, i) => (i % 2 ? '' : (i / 2 + 1) + '. ') + m.san).join('  ') || 'Aquí aparecerán las jugadas.';
  $('moves').scrollTop = 1e6;
}

function tap(i) {
  const s = state();
  if (result(history) || (native && s.turn !== human())) return;
  const options = sel < 0 ? [] : legal(s).filter(m => m.from === sel && m.to === i);
  if (options.length > 1) return choosePromotion(options);
  if (options.length) return play(options[0]);
  sel = colorOf(s.b[i]) === s.turn ? i : -1;
  render();
}

function choosePromotion(options) {
  const box = $('promo');
  box.innerHTML = '';
  box.style.display = 'flex';
  for (const m of options) {
    const b = document.createElement('button');
    b.innerHTML = piece(state().turn === 'w' ? m.promo.toUpperCase() : m.promo);
    b.onclick = () => { box.style.display = 'none'; play(m); };
    box.appendChild(b);
  }
}

function cancel() {
  if (running && !running.dead) { running.dead = true; send('stop'); }
  hint = null; sel = -1; $('promo').style.display = 'none';
}

function play(m) {
  cancel();
  moves.push({ from: m.from, to: m.to, san: san(state(), m), uci: uci(m) });
  history.push(apply(state(), m));
  save(); render(); pump();
}

function search(type, n) {
  const elo = type === 'move' ? +$('level').value : 0;
  send('setoption name UCI_LimitStrength value ' + (elo > 0));
  if (elo > 0) send('setoption name UCI_Elo value ' + elo);
  // Se envían las jugadas para que el motor detecte repeticiones
  send('position startpos' + (n ? ' moves ' + moves.slice(0, n).map(m => m.uci).join(' ') : ''));
  running = { type, n, dead: false };
  send('go movetime ' + (type === 'move' ? $('time').value : 700));
}

// Decide qué calcular ahora: primero analizar, luego mover
function pump() {
  if (!native || running) return;
  const n = moves.length, over = result(history);
  if (over && n && !evals[n]) { // posición final: no hace falta buscar
    const mate = inCheck(state()) && !legal(state()).length;
    const cp = !mate ? 0 : state().turn === 'w' ? -10000 : 10000;
    evals[n] = { cp, text: mate ? 'Mate' : '0.00' };
    save(); renderEval();
  }
  if (n && !evals[n - 1]) return search('analysis', n - 1);
  if (!evals[n] && !over) return search('analysis', n);
  if (!over && state().turn !== human()) search('move', n);
}

window.onEngine = line => {
  const q = running;
  if (!q) return;
  if (line.startsWith('info')) {
    const m = line.match(/score (cp|mate) (-?\d+)/);
    if (q.dead || q.type !== 'analysis' || !m || /bound/.test(line)) return;
    const v = +m[2] * (history[q.n].turn === 'w' ? 1 : -1);
    q.score = m[1] === 'mate'
      ? { cp: v > 0 ? 10000 : -10000, text: 'Mate en ' + Math.abs(v) }
      : { cp: v, text: (v > 0 ? '+' : '') + (v / 100).toFixed(2) };
  } else if (line.startsWith('bestmove')) {
    running = null;
    if (!q.dead) {
      const best = line.split(' ')[1];
      const move = legal(history[q.n]).find(m => uci(m) === best);
      if (q.type === 'analysis') {
        evals[q.n] = { ...(q.score || { cp: 0, text: '0.00' }), best, bestSan: move ? san(history[q.n], move) : best };
        save(); render();
      } else if (move) return play(move);
    }
    pump();
  }
};
window.onEngineError = text => { $('msg').textContent = text; };

function newGame() {
  cancel();
  history = [fromFEN(START)]; moves = []; evals = [];
  flipped = human() === 'b';
  send('ucinewgame');
  save(); render(); pump();
}

function applyLook() {
  document.body.classList.toggle('retro', $('theme').value === 'retro');
  $('logo').src = 'logo_' + $('icon').value + '.png';
  native?.setIcon($('icon').value);
}

function load(game) {
  cancel();
  ({ history, moves, evals = [], flipped } = JSON.parse(JSON.stringify(game)));
  $('side').value = game.side;
  send('ucinewgame');
  save(); render(); pump();
}

function renderGames() {
  const games = read('games', []), list = $('list');
  list.innerHTML = games.length ? '' : '<div class="game">Todavía no hay partidas guardadas.</div>';
  games.forEach((g, i) => {
    const row = document.createElement('div');
    row.className = 'game';
    row.innerHTML = '<span></span><button>Abrir</button><button>Borrar</button>';
    row.children[0].textContent = g.name;
    row.children[1].onclick = () => { load(g); $('games').classList.remove('on'); };
    row.children[2].onclick = () => {
      if (!confirm('¿Borrar esta partida?')) return;
      games.splice(i, 1); write('games', games); renderGames();
    };
    list.appendChild(row);
  });
}

$('new').onclick = () => { if (!moves.length || confirm('¿Empezar otra partida? La actual se pierde si no la guardaste.')) newGame(); };
$('save').onclick = () => {
  const name = new Date().toLocaleString('es-CO', { dateStyle: 'short', timeStyle: 'short' }) + ' · ' + moves.length + ' jugadas';
  const ok = write('games', [{ name, ...snapshot() }, ...read('games', [])]);
  $('msg').textContent = ok ? 'Partida guardada' : 'No se pudo guardar';
};
$('open-settings').onclick = () => $('settings').classList.add('on');
$('open-games').onclick = () => { renderGames(); $('games').classList.add('on'); };
document.querySelectorAll('.close').forEach(b => b.onclick = () => b.closest('.panel').classList.remove('on'));
$('side').onchange = newGame;
$('level').onchange = $('time').onchange = save;
$('rate').onchange = () => { save(); render(); };
$('theme').onchange = $('icon').onchange = () => { applyLook(); save(); };
$('flip').onclick = () => { flipped = !flipped; save(); render(); };
$('hint').onclick = () => {
  if (result(history) || state().turn !== human()) return;
  const e = evals[moves.length];
  if (e) { hint = e.best; render(); } else $('msg').textContent = 'Analizando, intenta en un segundo…';
};
$('undo').onclick = () => {
  cancel();
  do { if (!moves.length) break; moves.pop(); history.pop(); } while (state().turn !== human());
  evals.length = Math.min(evals.length, moves.length + 1);
  save(); render(); pump();
};
$('copy').onclick = () => {
  const fen = toFEN(state());
  if (native) native.copy(fen); else navigator.clipboard?.writeText(fen);
};

send('setoption name Threads value ' + Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1)));
send('setoption name Hash value 64');
const prefs = read('prefs', {});
for (const k of PREFS) if (prefs[k] !== undefined) $(k).value = prefs[k];
applyLook();
const saved = read('game', null);
if (saved?.history) load({ ...saved, side: saved.side || $('side').value }); else newGame();
