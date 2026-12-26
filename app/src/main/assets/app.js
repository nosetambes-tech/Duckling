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
  const fill = white ? '#fff' : '#1a1f2b', ink = white ? '#1a1f2b' : '#eef1f7';
  const art = SHAPES[p.toLowerCase()].replace(/class="eye"/g, `fill="${ink}"`).replace(/class="cut"/g, `stroke="${ink}" fill="none"`);
  return `<svg viewBox="0 0 100 100" fill="${fill}" stroke="${ink}" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round">${art}<rect x="24" y="78" width="52" height="11" rx="4"/></svg>`;
}

let history, moves, sel = -1, flipped = false, hint = null, score = '0.00';
let searches = []; // una entrada por cada "go" pendiente de "bestmove"
const state = () => history[history.length - 1];
const human = () => $('side').value;
const send = c => native && native.send(c);

function save() {
  try { localStorage.setItem('game', JSON.stringify({ history, moves, side: $('side').value, level: $('level').value, time: $('time').value, flipped })); } catch (e) {}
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
  $('eval').textContent = score;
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
  searches.forEach(q => q.dead = true);
  if (searches.length) send('stop');
  hint = null; sel = -1; $('promo').style.display = 'none';
}

function play(m) {
  cancel();
  moves.push({ from: m.from, to: m.to, san: san(state(), m), uci: uci(m) });
  history.push(apply(state(), m));
  save(); render();
  think();
}

function search(type) {
  const elo = +$('level').value;
  send('setoption name UCI_LimitStrength value ' + (elo > 0 && type === 'move'));
  if (elo > 0 && type === 'move') send('setoption name UCI_Elo value ' + elo);
  // Se envían las jugadas para que el motor detecte repeticiones
  send('position startpos' + (moves.length ? ' moves ' + moves.map(m => m.uci).join(' ') : ''));
  searches.push({ type, turn: state().turn, dead: false });
  send('go movetime ' + $('time').value);
}

function think() {
  if (native && !result(history) && state().turn !== human()) search('move');
}

window.onEngine = line => {
  const q = searches[0];
  if (!q) return;
  if (line.startsWith('info') && !q.dead) {
    const m = line.match(/score (cp|mate) (-?\d+)/);
    if (!m || /bound/.test(line)) return;
    const v = +m[2] * (q.turn === 'w' ? 1 : -1);
    score = m[1] === 'mate' ? 'Mate en ' + Math.abs(v) : (v > 0 ? '+' : '') + (v / 100).toFixed(2);
    const pct = m[1] === 'mate' ? (v > 0 ? 100 : 0) : 100 / (1 + Math.exp(-v / 250));
    $('fill').style.width = pct + '%';
    $('eval').textContent = score;
  } else if (line.startsWith('bestmove')) {
    searches.shift();
    if (q.dead) return;
    const best = line.split(' ')[1];
    if (q.type === 'hint') { hint = best; return render(); }
    const move = legal(state()).find(m => uci(m) === best);
    if (move) play(move);
  }
};
window.onEngineError = text => { $('msg').textContent = text; };

function newGame() {
  cancel();
  history = [fromFEN(START)]; moves = []; score = '0.00';
  $('fill').style.width = '50%';
  flipped = human() === 'b';
  send('ucinewgame');
  save(); render(); think();
}

$('new').onclick = newGame;
$('side').onchange = newGame;
$('level').onchange = $('time').onchange = save;
$('flip').onclick = () => { flipped = !flipped; save(); render(); };
$('hint').onclick = () => { if (native && !searches.length && !result(history) && state().turn === human()) search('hint'); };
$('undo').onclick = () => {
  cancel();
  do { if (!moves.length) break; moves.pop(); history.pop(); } while (state().turn !== human());
  save(); render(); think();
};
$('copy').onclick = () => {
  const fen = toFEN(state());
  if (native) native.copy(fen); else navigator.clipboard?.writeText(fen);
};

send('setoption name Threads value ' + Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1)));
send('setoption name Hash value 64');
let saved = null;
try { saved = JSON.parse(localStorage.getItem('game')); } catch (e) {}
if (saved && saved.history) {
  ({ history, moves, flipped } = saved);
  for (const k of ['side', 'level', 'time']) $(k).value = saved[k];
  render(); think();
} else newGame();
