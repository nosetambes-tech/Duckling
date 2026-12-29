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
// Brillo de cada figura, como el de las fichas de damas
const SHINE = { p: 'M42 31q0-8 8-10', r: 'M35 23v7M39 49l-1 18', n: 'M39 34q3-9 11-14', b: 'M42 31q-8 9-4 19', q: 'M36 55l1 16', k: 'M29 43q0-10 11-10' };
// Figuras dibujadas igual que las fichas: dos tonos, trazo grueso tembloroso, sombra y brillo
function piece(p) {
  const kind = p.toLowerCase(), color = p === kind ? 'black' : 'white';
  const art = (eye, cut) => SHAPES[kind].replace(/class="eye"/g, `style="${eye}"`).replace(/class="cut"/g, `style="${cut}"`) +
    '<rect x="23" y="77" width="54" height="12" rx="5"/>';
  const detail = color === 'white' ? 'var(--ink)' : '#fff9';
  const vector = `<g class="ink">` +
    `<g transform="translate(0 4.5)" style="fill:var(--ink);stroke:var(--ink)" stroke-width="4.5">${art('', '')}</g>` +
    `<g style="fill:url(#${color});stroke:var(--ink)" stroke-width="4.2">${art(`fill:${detail};stroke:none`, `stroke:${detail};fill:none`)}</g>` +
    `<path d="${SHINE[kind]}" fill="none" stroke="#fff" stroke-width="4" opacity=".8"/></g>`;
  return `<svg viewBox="0 0 100 100" stroke-linejoin="round" stroke-linecap="round">${baked(color[0] + kind, vector)}</svg>`;
}

const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };

const SWITCHES = { evalbar: 'Barra de evaluación', comments: 'Comentarios de movimientos', computer: 'Ordenador (mejor línea)', hints: 'Pistas', suggest: 'Flechas de sugerencias', threats: 'Flechas de amenazas' };
const CONTROLS = { '🚀 Bala': ['1+0', '1+1', '2+1'], '⚡ Blitz': ['3+0', '3+2', '5+0'], '⏱ Rápida': ['10+0', '10+5', '15+10'], '∞ Sin reloj': ['0+0'] };
// [casillas claras, casillas oscuras, botones]
const COLORS = {
  duck: ['Duckling', '#ffe9b8', '#a8744a', '#f5c445'],
  verde: ['Verde', '#ebecd0', '#739552', '#81b64c'], azul: ['Azul', '#dee3e6', '#5b83a8', '#3d8bd4'],
  cafe: ['Café', '#f0d9b5', '#b58863', '#b0793f'], dorado: ['Dorado', '#ffedb8', '#8a5a2b', '#c99a1e'],
  morado: ['Morado', '#e8e0f2', '#8a6bb0', '#8e5fd0'], rojo: ['Rojo', '#f3ded8', '#b5564b', '#d24b3e'],
  rosa: ['Rosa', '#fbe4ec', '#cf6f92', '#e0598b'], gris: ['Gris', '#e4e4e4', '#7d8288', '#6f7d8c']
};
let picked;
function markColor() {
  document.querySelectorAll('[data-color]').forEach(b => b.classList.toggle('chosen', b.dataset.color === picked));
}
const tcName = tc => { const [m, i] = tc.split('+').map(Number); return !m ? 'Sin reloj' : i ? m + ' + ' + i : m + ' min'; };

let settings = { level: 3200, think: '1500', theme: 'original', color: 'duck', icon: 'clasico', side: 'w', mode: 'cpu', tc: '10+0',
  evalbar: true, comments: true, computer: false, hints: true, suggest: false, threats: false, ...read('settings', {}) };
let game, evals, running = null, sel = -1, view = null, hint = null, flipped = false;
let drawing = false, dragFrom = -1, tickAt = Date.now();

const ply = () => view ?? game.moves.length;
const state = () => game.history[ply()];
const live = () => game.history[game.history.length - 1];
const over = () => game.ended || result(game.history);
const myTurn = () => game.mode === 'two' || live().turn === game.side;

function freshGame() {
  const [min, inc] = settings.tc.split('+').map(Number);
  return { history: [fromFEN(START)], moves: [], side: settings.side, mode: settings.mode, ended: null,
    clock: min ? { w: min * 60000, b: min * 60000, inc: inc * 1000 } : null, arrows: [] };
}
const snapshot = () => ({ ...game, evals, flipped });
const save = () => write('game', snapshot());

// ---------- Calificación de jugadas ----------
const win = cp => 100 / (1 + Math.exp(-0.00368 * cp));
// Precisión de un jugador (0-100) según cuánto bajó su probabilidad de ganar
function statsOf(color) {
  const count = GRADES.map(() => 0);
  let total = 0, rated = 0, played = 0;
  game.moves.forEach((m, n) => {
    if (game.history[n].turn !== color) return;
    played++;
    const g = grade(n);
    if (!g) return;
    const loss = Math.max(0, (color === 'w' ? 1 : -1) * (win(evals[n].cp) - win(evals[n + 1].cp)));
    count[g[2]]++; rated++;
    total += [0, 1, 2, 5].includes(g[2]) ? 100 : Math.max(0, Math.min(100, 103.17 * Math.exp(-0.04354 * loss) - 3.17));
  });
  return { count, rated, played, accuracy: rated ? Math.round(total / rated) : null };
}
// ¿Entrega material? La pieza queda para ser capturada con ganancia del rival
function isSacrifice(s, m) {
  const piece_ = VALUE[s.b[m.from].toLowerCase()], taken = s.b[m.to] ? VALUE[s.b[m.to].toLowerCase()] : 0;
  if (piece_ < 3 || piece_ > 9 || piece_ - taken < 2) return false;
  const after = apply(s, m);
  return legal(after).filter(r => r.to === m.to).some(r => VALUE[after.b[r.from].toLowerCase()] < piece_ ||
    !legal(apply(after, r)).some(x => x.to === m.to));
}
const lossAt = n => evals[n] && evals[n + 1] ? Math.max(0, (game.history[n].turn === 'w' ? 1 : -1) * (win(evals[n].cp) - win(evals[n + 1].cp))) : 0;
function grade(n) {
  const before = evals[n], after = evals[n + 1], played = game.moves[n];
  if (!played) return null;
  const book = inBook(game.moves.slice(0, n + 1).map(m => m.uci));
  if (!book && (!before || !after)) return null;
  let k = 5;
  if (!book) {
    const s = game.history[n], sign = s.turn === 'w' ? 1 : -1, loss = lossAt(n);
    const best = played.uci === before.best, mine = win(sign * before.cp);
    const only = best && before.second !== undefined && mine - win(sign * before.second) >= 12;
    const move = legal(s).find(m => uci(m) === played.uci);
    const brilliant = loss < 2 && mine < 92 && win(sign * after.cp) >= 45 && !!move && isSacrifice(s, move);
    k = classify({ loss, best, only, brilliant, prevLoss: n ? lossAt(n - 1) : 0 });
  }
  return [...GRADES[k], k];
}
// Última jugada del usuario hasta la posición visible
function judged() {
  let n = ply() - 1;
  if (over()) return n;
  while (n >= 0 && game.mode === 'cpu' && game.history[n].turn !== game.side) n--;
  return n;
}

// ---------- Flechas ----------
const squareOf = name => (8 - +name[1]) * 8 + 'abcdefgh'.indexOf(name[0]);
const center = i => { const n = flipped ? 63 - i : i; return [(n % 8) * 100 + 50, (n >> 3) * 100 + 50]; };
function arrow(from, to, color) {
  const a = center(from), b = center(to), dx = Math.abs(b[0] - a[0]), dy = Math.abs(b[1] - a[1]);
  const pts = [a];
  if (dx && dy && Math.max(dx, dy) === 200 && Math.min(dx, dy) === 100) pts.push(dx > dy ? [b[0], a[1]] : [a[0], b[1]]); // caballo en L
  pts.push(b);
  const p = pts[pts.length - 2], len = Math.hypot(b[0] - p[0], b[1] - p[1]), ux = (b[0] - p[0]) / len, uy = (b[1] - p[1]) / len;
  const base = [b[0] - ux * 40, b[1] - uy * 40];
  const line = [...pts.slice(0, -1), base].map(q => q.join(',')).join(' ');
  return `<g opacity=".8"><polyline points="${line}" fill="none" stroke="${color}" stroke-width="22"/><polygon points="${b} ${base[0] - uy * 34},${base[1] + ux * 34} ${base[0] + uy * 34},${base[1] - ux * 34}" fill="${color}"/></g>`;
}
const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
// Capturas del rival que ganan material: pieza sin defensa o de mayor valor
function threats(s) {
  const us = game.mode === 'cpu' ? game.side : s.turn;
  const them = { ...s, turn: us === 'w' ? 'b' : 'w', ep: -1 };
  return legal(them).filter(m => {
    const target = s.b[m.to];
    if (!target || target.toLowerCase() === 'k') return false;
    const defended = legal(apply(them, m)).some(r => r.to === m.to);
    return !defended || VALUE[target.toLowerCase()] > VALUE[s.b[m.from].toLowerCase()];
  });
}
function renderArrows() {
  const s = state(), e = evals[ply()];
  let out = '';
  if (settings.threats) out += threats(s).map(m => arrow(m.from, m.to, '#d9362b')).join('');
  const best = hint || (settings.suggest && !over() && (game.mode === 'two' || s.turn === game.side) ? e?.best : null);
  if (best && best.length > 3) out += arrow(squareOf(best), squareOf(best.slice(2)), '#8fce3c');
  const n = ply(), before = evals[n - 1];
  if (over() && n && before?.best?.length > 3 && before.best !== game.moves[n - 1].uci)
    out += arrow(squareOf(before.best), squareOf(before.best.slice(2)), '#3fbf57');
  out += game.arrows.map(([f, t]) => arrow(f, t, '#f2a33a')).join('');
  $('arrows').innerHTML = out;
}

// ---------- Pantalla ----------
// Tablero dibujado, con la misma madera, borde y trazo que el de damas chinas
function drawWood(id = 'wood-board', a = 45) {
  const b = a * .55, s = (1000 - 2 * a) / 8;
  let out = rect(5, 5, 990, 990, 'url(#wood)', `rx="${a + 15}" stroke="var(--ink)" stroke-width="8"`) +
    rect(b, b, 1000 - 2 * b, 1000 - 2 * b, 'url(#goban)', `rx="${a}" stroke="var(--ink)" stroke-width="6"`);
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    const x = a + c * s, y = a + r * s, dark = (r + c) % 2;
    out += rect(x, y, s, s, dark ? 'var(--dark)' : 'var(--light)', 'stroke="var(--ink)" stroke-width="3"');
    if (dark) out += `<polygon points="${x + s},${y} ${x + s},${y + s} ${x},${y + s}" fill="#0000001c"/>`;
  }
  const shadow = rect(5, 5, 990, 990, '#0005', `rx="${a + 15}" transform="translate(11 22)"`);
  $(id).innerHTML = shadow + out + rect(a, a, 8 * s, 8 * s, 'none', 'stroke="var(--ink)" stroke-width="8"');
  sketchShapes($(id), 1000);
}
drawWood();

function renderBoard() {
  const s = state(), board = $('board'), last = game.moves[ply() - 1];
  const targets = sel < 0 ? [] : legal(s).filter(m => m.from === sel).map(m => m.to);
  board.innerHTML = '';
  for (let n = 0; n < 64; n++) {
    const i = flipped ? 63 - n : n, d = document.createElement('div');
    d.className = 'sq' + (((i % 8) + (i >> 3)) % 2 ? ' d' : '');
    if (last && (last.from === i || last.to === i)) d.classList.add('last');
    if (sel === i || dragFrom === i && drawing) d.classList.add('sel');
    if (targets.includes(i)) d.classList.add('to', ...(s.b[i] ? ['cap'] : []));
    if (s.b[i] === (s.turn === 'w' ? 'K' : 'k') && inCheck(s)) d.classList.add('check');
    if (s.b[i]) d.innerHTML = piece(s.b[i]);
    if (n % 8 === 0) d.insertAdjacentHTML('beforeend', `<small style="bottom:auto;top:1px">${sqName(i)[1]}</small>`);
    if (n >= 56) d.insertAdjacentHTML('beforeend', `<small style="left:auto;right:2px">${sqName(i)[0]}</small>`);
    if (settings.comments && last && last.to === i) { const g = grade(ply() - 1); if (g) d.insertAdjacentHTML('beforeend', badge(g[2], 'mark')); }
    board.appendChild(d);
  }
}

function renderInfo() {
  const n = ply(), e = evals[n];
  $('bar').style.display = settings.evalbar ? '' : 'none';
  $('eval').textContent = e ? e.text : n ? '…' : '0.00';
  if (e || !n) $('fill').style.width = (e ? win(e.cp) : 50) + '%';
  const j = judged(), g = settings.comments && j >= 0 ? grade(j) : null;
  $('c-left').innerHTML = !settings.comments || j < 0 ? '' : `${Math.floor(j / 2) + 1}. ${game.moves[j].san} ${g ? badge(g[2]) : ''} <b style="color:${g ? g[1] : 'inherit'}">${g ? g[0] : 'Analizando…'}</b>`;
  $('c-right').innerHTML = g && evals[j] && game.moves[j].uci !== evals[j].best ? `${evals[j].bestSan} era <b style="color:#81b64c">Mejor</b>` : '';
  $('line').textContent = settings.computer && e?.pv ? 'Línea: ' + e.pv : '';
  $('msg').textContent = !native ? 'Motor no disponible (vista previa)' : view !== null ? 'Revisando jugadas' : over() || (game.mode === 'two' ? (live().turn === 'w' ? 'Juegan las blancas' : 'Juegan las negras') : myTurn() ? 'Tu turno' : 'Pensando…');
  const max = settings.level >= 3200;
  $('rival').textContent = game.mode === 'two' ? 'En persona' : max ? 'Máximo' : 'Ordenador';
  $('elo').textContent = game.mode === 'two' ? '2 jugadores' : settings.level;
  $('hint').disabled = !settings.hints;
  const ended = !!over();
  $('resign').disabled = !game.moves.length;
  $('resign-icon').textContent = ended ? '★' : '⚑';
  $('resign-text').textContent = ended ? 'Resumen' : 'Rendirse';
  $('nav').style.visibility = ended ? '' : 'hidden';
  $('current').textContent = n ? Math.ceil(n / 2) + (n % 2 ? '. ' : '… ') + game.moves[n - 1].san : 'Inicio';
  const strip = $('strip');
  strip.innerHTML = game.moves.map((m, i) => {
    const g = settings.comments || ended ? grade(i) : null;
    return (i % 2 ? '' : `<em>${i / 2 + 1}.</em>`) +
      `<span data-n="${i + 1}" class="${i + 1 === n ? 'on' : ''}"${g ? ` style="background:${g[1]};color:#1c120b"` : ''}>${m.san}</span>`;
  }).join('');
  strip.querySelector('.on')?.scrollIntoView({ block: 'nearest', inline: 'center' });
}

function renderClocks() {
  const fmt = ms => { const t = Math.ceil(ms / 1000); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
  const bottom = flipped ? 'b' : 'w', top = flipped ? 'w' : 'b';
  for (const [id, c] of [['clock-bottom', bottom], ['clock-top', top]]) {
    $(id).textContent = game.clock ? fmt(game.clock[c]) : '';
    $(id).classList.toggle('on', !over() && game.moves.length > 0 && live().turn === c);
  }
}

function render() { renderBoard(); renderArrows(); renderInfo(); renderClocks(); checkEnd(); }

// ---------- Resumen de la partida ----------
function renderSummary() {
  const result_ = over() || '', winner = /blancas/.test(result_) ? 'w' : /negras/.test(result_) ? 'b' : null;
  const cpu = game.mode === 'cpu';
  $('sum-logo').src = 'logo_' + settings.icon + '.png';
  $('sum-title').textContent = !winner ? 'Tablas' : !cpu ? (winner === 'w' ? 'Ganan las blancas' : 'Ganan las negras')
    : winner === game.side ? '¡Ganaste!' : 'Ganó el ordenador';
  $('sum-reason').textContent = result_ + ' · ' + Math.ceil(game.moves.length / 2) + ' jugadas';
  const sides = cpu ? [game.side, game.side === 'w' ? 'b' : 'w'] : ['w', 'b'];
  const [a, b] = sides.map(statsOf);
  const names = cpu ? ['Tú', 'Ordenador'] : ['Blancas', 'Negras'];
  const row = (label, x, y) => `<tr><td>${label}</td><td>${x}</td><td>${y}</td></tr>`;
  const done = a.rated + b.rated, all = a.played + b.played;
  $('sum-stats').innerHTML = `<table><tr><th></th><th>${names[0]}</th><th>${names[1]}</th></tr>` +
    row('Precisión', a.accuracy === null ? '–' : a.accuracy + '%', b.accuracy === null ? '–' : b.accuracy + '%') +
    GRADES.map(([label], k) => row(badge(k) + label, a.count[k], b.count[k])).join('') + '</table>' +
    (done < all ? `<small>${native ? `Analizando… ${done} de ${all} jugadas` : 'Sin motor: no se pueden calificar las jugadas'}</small>` : '');
}
// Abre el resumen una sola vez al terminar la partida
function checkEnd() {
  if ($('summary').classList.contains('on')) return other() ? undefined : renderSummary();
  if (game.shown || !over() || !game.moves.length || $('home').classList.contains('on')) return;
  game.shown = true;
  save();
  showSummary();
}
function showSummary() {
  closeAll();
  $('sum-save').textContent = 'Guardar partida';
  renderSummary();
  open('summary');
}

// El reloj corre desde la primera jugada
setInterval(() => {
  const now = Date.now(), delta = now - tickAt;
  tickAt = now;
  if (!game.clock || !game.moves.length || over() || document.hidden || $('home').classList.contains('on')) return;
  const c = live().turn;
  game.clock[c] = Math.max(0, game.clock[c] - delta);
  if (!game.clock[c]) { game.ended = 'Se acabó el tiempo: ganan las ' + (c === 'w' ? 'negras' : 'blancas'); cancel(); render(); save(); pump(); }
  renderClocks();
  save();
}, 200);
document.addEventListener('visibilitychange', () => { tickAt = Date.now(); });

// ---------- Jugadas y motor (una búsqueda a la vez) ----------
function cancel() {
  if (running && !running.dead) { running.dead = true; send('stop'); }
  hint = null; sel = -1; $('promo').style.display = 'none';
}
const send = c => native && native.send(c);

function play(m) {
  cancel();
  const s = live();
  if (game.clock && game.moves.length) game.clock[s.turn] += game.clock.inc;
  tickAt = Date.now();
  game.moves.push({ from: m.from, to: m.to, san: san(s, m), uci: uci(m) });
  game.history.push(apply(s, m));
  game.arrows = [];
  view = null;
  save(); render(); pump();
}

function search(type, n) {
  const elo = type === 'move' && settings.level < 3200 ? Math.max(1320, settings.level) : 0;
  send('setoption name UCI_LimitStrength value ' + (elo > 0));
  if (elo) send('setoption name UCI_Elo value ' + elo);
  send('setoption name MultiPV value ' + (type === 'analysis' ? 2 : 1));
  send('position startpos' + (n ? ' moves ' + game.moves.slice(0, n).map(m => m.uci).join(' ') : ''));
  running = { type, n, dead: false };
  const left = game.clock ? game.clock[live().turn] : Infinity;
  const time = type === 'move' ? Math.min(+settings.think, left / 30) : over() ? 500 : Math.min(700, left / 100);
  send('go movetime ' + Math.max(50, Math.round(time)));
}

function pump() {
  if (!native || running) return;
  const n = game.moves.length, end = over();
  if (!n && $('home').classList.contains('on')) return;
  if (end && n && !evals[n] && result(game.history)) {
    const mate = inCheck(live()) && !legal(live()).length;
    evals[n] = { cp: !mate ? 0 : live().turn === 'w' ? -10000 : 10000, text: mate ? 'Mate' : '0.00' };
    save(); render();
  }
  // Terminada la partida se completan todas las jugadas sin calificar
  const missing = () => { for (let k = 0; k <= n; k++) if (!evals[k]) return k; return -1; };
  if (end) { if (missing() >= 0) search('analysis', missing()); return; }
  if (n && !evals[n - 1]) return search('analysis', n - 1);
  if (!evals[n] && !result(game.history)) return search('analysis', n);
  if (game.mode === 'cpu' && live().turn !== game.side) return search('move', n);
  if (missing() >= 0) search('analysis', missing());
}

window.onEngine = line => {
  const q = running;
  if (!q) return;
  if (line.startsWith('info')) {
    const m = line.match(/score (cp|mate) (-?\d+)/);
    if (q.dead || q.type !== 'analysis' || !m || /bound/.test(line)) return;
    const v = +m[2] * (game.history[q.n].turn === 'w' ? 1 : -1);
    q.score = m[1] === 'mate' ? { cp: v > 0 ? 10000 : -10000, text: 'Mate en ' + Math.abs(v) }
      : { cp: v, text: (v > 0 ? '+' : '') + (v / 100).toFixed(2) };
    if (/ multipv [2-9]/.test(line)) { q.second = q.score.cp; q.score = q.first; return; }
    q.first = q.score;
    q.pv = line.split(' pv ')[1] || q.pv;
  } else if (line.startsWith('bestmove')) {
    running = null;
    if (!q.dead) {
      const best = line.split(' ')[1];
      let s = game.history[q.n];
      const move = legal(s).find(m => uci(m) === best);
      if (q.type === 'analysis') {
        const pv = [];
        for (const u of (q.pv || '').split(' ').slice(0, 5)) {
          const m = legal(s).find(x => uci(x) === u);
          if (!m) break;
          pv.push(san(s, m)); s = apply(s, m);
        }
        evals[q.n] = { ...(q.score || { cp: 0, text: '0.00' }), second: q.second, best, pv: pv.join(' '), bestSan: move ? san(game.history[q.n], move) : best };
        save(); renderBoard(); renderArrows(); renderInfo(); if ($('summary').classList.contains('on') && !other()) renderSummary();
      } else if (move && !over()) return play(move);
    }
    pump();
  }
};
window.onEngineError = text => { $('msg').textContent = text; };

// ---------- Toques en el tablero ----------
function squareAt(e) {
  const r = $('board').getBoundingClientRect();
  const f = Math.floor((e.clientX - r.left) / r.width * 8), k = Math.floor((e.clientY - r.top) / r.height * 8);
  if (f < 0 || f > 7 || k < 0 || k > 7) return -1;
  return flipped ? 63 - (k * 8 + f) : k * 8 + f;
}
function toggleArrow(from, to) {
  const i = game.arrows.findIndex(([f, t]) => f === from && t === to);
  if (i < 0) game.arrows.push([from, to]); else game.arrows.splice(i, 1);
  save();
}
$('boardwrap').onpointerdown = e => {
  if (!drawing) return;
  const i = squareAt(e);
  if (i < 0) return;
  e.target.setPointerCapture?.(e.pointerId);
  if (dragFrom >= 0 && dragFrom !== i) { toggleArrow(dragFrom, i); dragFrom = -1; } else dragFrom = i;
  renderBoard(); renderArrows();
};
$('boardwrap').onpointerup = e => {
  const i = squareAt(e);
  if (i < 0) return;
  if (drawing) {
    if (dragFrom >= 0 && dragFrom !== i) { toggleArrow(dragFrom, i); dragFrom = -1; renderBoard(); renderArrows(); }
    return;
  }
  tap(i);
};
function tap(i) {
  if (view !== null || over() || (native && !myTurn())) return;
  const s = live();
  const options = sel < 0 ? [] : legal(s).filter(m => m.from === sel && m.to === i);
  if (options.length > 1) return choosePromotion(options);
  if (options.length) return play(options[0]);
  sel = colorOf(s.b[i]) === s.turn ? i : -1;
  renderBoard();
}
function choosePromotion(options) {
  const box = $('promo');
  box.innerHTML = '';
  box.style.display = 'flex';
  for (const m of options) {
    const b = document.createElement('button');
    b.innerHTML = piece(live().turn === 'w' ? m.promo.toUpperCase() : m.promo);
    b.onclick = () => { box.style.display = 'none'; play(m); };
    box.appendChild(b);
  }
}

// ---------- Partidas ----------
function newGame() {
  cancel();
  game = freshGame(); evals = []; view = null;
  flipped = game.mode === 'cpu' && game.side === 'b';
  send('ucinewgame');
  save(); render(); pump();
}
function load(saved) {
  cancel();
  const data = JSON.parse(JSON.stringify(saved));
  evals = data.evals || [];
  flipped = !!data.flipped;
  game = { history: data.history, moves: data.moves, side: data.side || 'w', mode: data.mode || 'cpu',
    ended: data.ended || null, shown: !!data.shown, clock: data.clock || null, arrows: data.arrows || [] };
  view = null; tickAt = Date.now();
  send('ucinewgame');
  save(); render(); pump();
}
function renderGames() {
  const games = read('games', []), list = $('list');
  list.innerHTML = games.length ? '' : '<p>Todavía no hay partidas guardadas.</p>';
  games.forEach((g, i) => {
    const row = document.createElement('div');
    row.className = 'game';
    row.innerHTML = '<span></span><button>Abrir</button><button>Borrar</button>';
    row.children[0].textContent = g.name;
    row.children[1].onclick = () => { load(g); closeAll(); };
    row.children[2].onclick = () => {
      if (!confirm('¿Borrar esta partida?')) return;
      games.splice(i, 1); write('games', games); renderGames();
    };
    list.appendChild(row);
  });
}

// ---------- Pantallas y ajustes ----------
const stack = [];
function open(id) { stack.push(id); $(id).classList.add('on'); $(id).style.zIndex = stack.length; }
function back() { const id = stack.pop(); if (id) $(id).classList.remove('on'); return !!id; }
function closeAll() { while (stack.length && stack[stack.length - 1] !== 'play') back(); }
// Juego de tablero abierto (null en ajedrez): las pantallas compartidas se lo pasan a él
const other = () => stack.includes('play') ? window.boardGame : null;
window.onBack = back; // botón Atrás de Android
document.querySelectorAll('.back').forEach(b => b.onclick = back);

function applyLook() {
  document.body.classList.toggle('retro', settings.theme === 'retro');
  const [, light, dark, accent] = COLORS[settings.color] || COLORS.duck;
  for (const [name, value] of [['--light', light], ['--dark', dark], ['--accent', accent]]) {
    if (settings.theme === 'retro') document.body.style.removeProperty(name);
    else document.body.style.setProperty(name, value);
  }
  document.querySelectorAll('.applogo').forEach(i => i.src = 'logo_' + settings.icon + '.png');
  document.querySelectorAll('.avatar').forEach(a => a.style.backgroundImage = `url(logo_${settings.icon}.png)`);
  native?.setIcon(settings.icon);
  // los tableros fijos cambian de trazo con el estilo
  drawWood(); drawWood('t-wood', 26);
}
function showLevel() {
  const v = +$('level').value;
  $('level-name').textContent = v >= 3200 ? 'Máximo' : 'Nivel';
  $('level-num').textContent = Math.max(1320, v);
}
function renderNewScreen() {
  $('time-label').textContent = tcName(settings.tc);
  const names = other()?.players || ['Blancas', 'Negras'];
  [...$('side').options].forEach((o, i) => o.textContent = names[i]);
  $('new-levels').style.display = other() ? '' : 'none';
  $('side').value = settings.side;
  document.querySelectorAll('[data-mode]').forEach(b => b.classList.toggle('chosen', b.dataset.mode === settings.mode));
}
const remember = () => write('settings', settings);

for (const [key, label] of Object.entries(SWITCHES))
  $('switches').insertAdjacentHTML('beforeend', `<label class="switch">${label}<input type="checkbox" id="s-${key}"></label>`);
for (const [key, [label, light, dark]] of Object.entries(COLORS)) {
  const b = document.createElement('button');
  b.dataset.color = key;
  b.innerHTML = `<i style="background:linear-gradient(135deg,${light} 50%,${dark} 50%)"></i>${label}`;
  b.onclick = () => { picked = key; $('theme').value = 'original'; markColor(); };
  $('colors').appendChild(b);
}
for (const [name, list] of Object.entries(CONTROLS)) {
  const title = document.createElement('h3'), grid = document.createElement('div');
  title.textContent = name;
  for (const tc of list) {
    const b = document.createElement('button');
    b.className = 'wide'; b.textContent = tcName(tc); b.dataset.tc = tc;
    b.onclick = () => { settings.tc = tc; remember(); renderNewScreen(); back(); };
    grid.appendChild(b);
  }
  $('controls').append(title, grid);
}

$('open-settings').onclick = () => {
  for (const k of ['level', 'think', 'theme', 'icon']) $(k).value = settings[k];
  for (const k in SWITCHES) $('s-' + k).checked = settings[k];
  picked = settings.color; markColor();
  // en los otros juegos se ocultan los ajustes que solo son del ajedrez
  const chessOnly = [document.querySelector('.slider'), $('level'), $('think').parentNode, ...['computer', 'suggest', 'threats'].map(k => $('s-' + k).parentNode)];
  chessOnly.forEach(el => el.style.display = other() ? 'none' : '');
  showLevel(); open('settings');
};
$('level').oninput = showLevel;
$('apply').onclick = () => {
  settings.level = +$('level').value;
  for (const k of ['think', 'theme', 'icon']) settings[k] = $(k).value;
  for (const k in SWITCHES) settings[k] = $('s-' + k).checked;
  settings.color = picked;
  remember(); applyLook(); hint = null; back(); render(); other()?.draw();
};
$('o-new').onclick = () => { renderNewScreen(); open('new-screen'); };
$('copy').dataset.chess = $('copy').textContent;
$('open-time').onclick = () => {
  document.querySelectorAll('[data-tc]').forEach(b => b.classList.toggle('chosen', b.dataset.tc === settings.tc));
  open('time-screen');
};
document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { settings.mode = b.dataset.mode; remember(); renderNewScreen(); });
$('side').onchange = () => { settings.side = $('side').value; remember(); };
$('start').onclick = () => {
  if (other()) return other().restart();
  if (game.moves.length && !over() && !confirm('¿Empezar otra partida? La actual se pierde si no la guardaste.')) return;
  closeAll(); newGame();
};
$('open-options').onclick = () => { $('copy').textContent = $('copy').dataset.chess; open('options'); };
$('open-games').onclick = $('o-games').onclick = () => { if (other()) other().games(); else renderGames(); open('games'); };
function saveGame() {
  const name = new Date().toLocaleString('es-CO', { dateStyle: 'short', timeStyle: 'short' }) + ' · ' + game.moves.length + ' jugadas';
  return write('games', [{ name, ...snapshot() }, ...read('games', [])]);
}
$('save').onclick = () => {
  if (other()) return other().save();
  const ok = saveGame();
  closeAll(); $('msg').textContent = ok ? 'Partida guardada' : 'No se pudo guardar';
};
$('sum-save').onclick = () => {
  if ($('sum-save').textContent.startsWith('✓')) return;
  $('sum-save').textContent = (other() ? other().store() : saveGame()) ? '✓ Guardada' : 'No se pudo guardar';
};
$('sum-new').onclick = () => { if (other()) return other().again(); closeAll(); newGame(); };
$('sum-review').onclick = () => { closeAll(); if (other()) other().review(); else goTo(0); };
function goTo(n) {
  if (!over()) return; // volver atrás solo al terminar
  view = n >= game.moves.length ? null : Math.max(0, n);
  sel = -1; hint = null; render();
}
$('prev').onclick = () => goTo(ply() - 1);
$('next').onclick = () => goTo(ply() + 1);
$('strip').onclick = e => { if (e.target.dataset.n) goTo(+e.target.dataset.n); };
$('copy').onclick = () => {
  if (other()) { other().copy(); return closeAll(); }
  const fen = toFEN(state());
  if (native) native.copy(fen); else navigator.clipboard?.writeText(fen);
  closeAll();
};
$('draw').onclick = () => { drawing = !drawing; dragFrom = -1; sel = -1; $('draw').classList.toggle('on', drawing); renderBoard(); };
$('clear').onclick = () => { game.arrows = []; dragFrom = -1; save(); renderBoard(); renderArrows(); };
$('flip').onclick = () => { flipped = !flipped; save(); render(); };

$('resign').onclick = () => {
  if (over()) return showSummary();
  if (!confirm('¿Seguro que quieres rendirte?')) return;
  const loser = game.mode === 'cpu' ? game.side : live().turn;
  game.ended = 'Rendición: ganan las ' + (loser === 'w' ? 'negras' : 'blancas');
  cancel(); save(); render(); pump();
};
$('hint').onclick = () => {
  if (over() || view !== null || !myTurn()) return;
  const e = evals[game.moves.length];
  if (e) { hint = e.best; renderArrows(); } else $('msg').textContent = 'Analizando, intenta en un segundo…';
};
send('setoption name Threads value ' + Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1)));
send('setoption name Hash value 64');
applyLook();
const saved = read('game', null);
if (saved?.history) load(saved); else newGame();
