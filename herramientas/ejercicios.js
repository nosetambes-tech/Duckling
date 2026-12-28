// Genera juegos/ejercicios.js: posiciones de entrenamiento comprobadas con las reglas del juego.
// Uso: node herramientas/ejercicios.js
const fs = require('fs'), path = require('path');
const assets = path.join(__dirname, '../app/src/main/assets');
const { START, fromFEN, toFEN, legal, apply, uci, result } = require(assets + '/chess.js');
const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
let seed = +process.argv[2] || 12345; // otra semilla completa lo que falte
const rnd = () => (seed = seed * 48271 % 2147483647) / 2147483647;
const material = s => s.b.reduce((t, p) => p ? t + ((p === p.toUpperCase()) === (s.turn === 'w') ? 1 : -1) * VAL[p.toLowerCase()] : t, 0);
const inCheck = s => { // ¿el que mueve está en jaque?
  const k = s.b.indexOf(s.turn === 'w' ? 'K' : 'k');
  return legalOf({ ...s, turn: s.turn === 'w' ? 'b' : 'w', ep: -1 }).some(m => m.to === k);
};
const legalOf = legal;
const isMate = s => !legal(s).length && inCheck(s);
const mates1 = s => legal(s).filter(m => isMate(apply(s, m)));
const forced2 = (s, m) => {
  const n = apply(s, m), replies = legal(n);
  return replies.length > 0 && replies.every(r => mates1(apply(n, r)).length > 0);
};
const captures = (s, moves) => moves.filter(m => s.b[m.to]).sort((a, b) => VAL[s.b[b.to].toLowerCase()] - VAL[s.b[a.to].toLowerCase()]);
function quiet(s, a, b, depth = 6) {
  let best = material(s);
  if (best >= b || !depth) return best;
  a = Math.max(a, best);
  const moves = legal(s);
  if (!moves.length) return inCheck(s) ? -1000 : 0;
  for (const m of captures(s, moves)) {
    const v = -quiet(apply(s, m), -b, -a, depth - 1);
    if (v > best) { best = v; if (v > a) a = v; if (a >= b) break; }
  }
  return best;
}
function search(s, depth, a, b) {
  if (!depth) return quiet(s, a, b);
  const moves = legal(s);
  if (!moves.length) return inCheck(s) ? -1000 - depth : 0;
  moves.sort((x, y) => (s.b[y.to] ? VAL[s.b[y.to].toLowerCase()] + 1 : 0) - (s.b[x.to] ? VAL[s.b[x.to].toLowerCase()] + 1 : 0));
  let best = -Infinity;
  for (const m of moves) {
    const v = -search(apply(s, m), depth - 1, -b, -a);
    if (v > best) { best = v; if (v > a) a = v; if (a >= b) break; }
  }
  return best;
}

// Jugadas que ganan al menos `need` puntos (búsqueda de `depth` jugadas y capturas)
const winning = (s, depth, need) => legal(s).filter(m => -search(apply(s, m), depth, -Infinity, -(material(s) + need) + 1) >= material(s) + need);
// ¿Cuántas piezas importantes ataca la pieza que acaba de moverse?
function targets(s, m) {
  const n = apply(s, m), again = { ...n, turn: s.turn, ep: -1 };
  const mover = VAL[n.b[m.to].toLowerCase()];
  const hits = legalOf(again).filter(x => x.from === m.to && again.b[x.to]).map(x => again.b[x.to].toLowerCase()).filter(p => VAL[p] > mover).length;
  return hits + (inCheck(n) ? 1 : 0);
}

const LEVELS = [
  { id: 'captura', n: 10, test(s, pieces) {
    if (inCheck(s)) return null;
    const free = legal(s).filter(m => s.b[m.to] && VAL[s.b[m.to].toLowerCase()] >= 3 && !legal(apply(s, m)).some(r => r.to === m.to));
    return free.length === 1 && pieces <= 24 && winning(s, 2, 3).length === 1 ? free : null;
  } },
  { id: 'mate1', n: 10, test(s, pieces) { if (pieces > 16) return null; const m = mates1(s); return m.length === 1 ? m : null; } },
  { id: 'caballo', n: 10, test(s) {
    if (inCheck(s)) return null;
    const forks = legal(s).filter(m => s.b[m.from].toLowerCase() === 'n' && !s.b[m.to] && targets(s, m) >= 2);
    if (!forks.length || mates1(s).length) return null;
    const best = winning(s, 3, 2);
    return best.length === 1 && forks.some(f => uci(f) === uci(best[0])) && winning(s, 3, 3).length === 1 && winning(s, 3, 1).length === 1 ? best : null;
  } },
  { id: 'mate1b', n: 10, test(s, pieces) { if (pieces < 22) return null; const m = mates1(s); return m.length === 1 ? m : null; } },
  { id: 'doble', n: 10, test(s) {
    if (inCheck(s)) return null;
    const forks = legal(s).filter(m => !'nk'.includes(s.b[m.from].toLowerCase()) && !s.b[m.to] && targets(s, m) >= 2);
    if (!forks.length || mates1(s).length) return null;
    const best = winning(s, 3, 2);
    return best.length === 1 && forks.some(f => uci(f) === uci(best[0])) && winning(s, 3, 1).length === 1 ? best : null;
  } },
  { id: 'mate2', n: 10, test(s, pieces) {
    if (pieces > 20 || mates1(s).length) return null;
    const checks = legal(s).filter(m => forced2(s, m));
    return checks.length === 1 && !offered(s, checks[0]) ? checks : null;
  } },
  { id: 'sacrificio', n: 10, test(s) {
    if (mates1(s).length) return null;
    const m = legal(s).filter(x => forced2(s, x));
    return m.length === 1 && offered(s, m[0]) ? m : null;
  } }
];
// La jugada entrega material: la pieza se puede capturar y vale más que lo comido
function offered(s, m) {
  const n = apply(s, m);
  return VAL[s.b[m.from].toLowerCase()] - (s.b[m.to] ? VAL[s.b[m.to].toLowerCase()] : 0) >= 2 && legal(n).some(r => r.to === m.to);
}

const out = Object.fromEntries(LEVELS.map(l => [l.id, []]));
const target = assets + '/juegos/ejercicios.js';
if (fs.existsSync(target)) Object.assign(out, require(target));
const pending = () => LEVELS.filter(l => out[l.id].length < l.n);
const t0 = Date.now();
// 1) posiciones sueltas: rey negro cerca del borde y pocas piezas (mates y ataques dobles)
function sparse() {
  const b = Array(64).fill('');
  const put = (p, ok = () => true) => { let i, n = 0; do i = rnd() * 64 | 0; while ((b[i] || !ok(i) || (p.toLowerCase() === 'p' && (i < 8 || i > 55))) && ++n < 200); if (!b[i]) b[i] = p; };
  const edge = i => i < 16 || i % 8 === 0 || i % 8 === 7;
  put('k', edge);
  const k = b.indexOf('k'), near = i => Math.abs(i % 8 - k % 8) <= 2 && Math.abs((i >> 3) - (k >> 3)) <= 2;
  put('K', i => i > 32 && !near(i));
  for (let i = 2 + rnd() * 3 | 0; i; i--) put('QRRBNNP'[rnd() * 7 | 0]);
  for (let i = 1 + rnd() * 2 | 0; i; i--) put('p', near);
  for (let i = 1 + rnd() * 3 | 0; i; i--) put('qrbnpp'[rnd() * 6 | 0]);
  return { b, turn: 'w', castle: '', ep: -1, half: 0, full: 1 };
}
const loose = () => pending().filter(l => ['mate1', 'mate2', 'sacrificio', 'caballo', 'doble'].includes(l.id));
while (loose().length && Date.now() - t0 < 200000) {
  const s = sparse();
  if (inCheck({ ...s, turn: 'b' }) || inCheck(s) || !legal(s).length) continue;
  const pieces = s.b.filter(Boolean).length;
  for (const level of loose()) {
    // en posiciones sueltas solo valen ataques dobles con material equilibrado
    if ((level.id === 'caballo' || level.id === 'doble') && Math.abs(material(s)) > 4) continue;
    const sol = level.test(s, pieces);
    if (sol) { out[level.id].push([toFEN(s), uci(sol[0])]); break; }
  }
}
console.log('sueltas', Object.entries(out).map(([k, v]) => k + ':' + v.length).join(' '));
// 2) posiciones de partidas
for (let game = 0; pending().length && Date.now() - t0 < 540000; game++) {
  let s = fromFEN(START);
  const used = new Set();
  const noise = 1 + rnd() * 5;
  for (let ply = 0; ply < 120 && pending().length; ply++) {
    const moves = legal(s);
    if (!moves.length || s.half >= 40) break;
    const pieces = s.b.filter(Boolean).length;
    if (ply > 10) for (const level of pending()) {
      if (used.has(level.id)) continue;
      const sol = level.test(s, pieces);
      if (sol) { out[level.id].push([toFEN(s), uci(sol[0])]); used.add(level.id); console.log(level.id, out[level.id].length, game, ((Date.now() - t0) / 1000 | 0) + 's'); }
    }
    // partida "de principiante": capturas con sentido y bastante azar
    let best = null, top = -Infinity;
    for (const m of moves) {
      const n = apply(s, m), v = -quiet(n, -Infinity, Infinity, 3) + rnd() * noise + (s.b[m.from].toLowerCase() === 'p' ? .3 : 0) + (m.castle ? 2 : 0);
      if (v > top) { top = v; best = m; }
    }
    s = apply(s, best);
  }
}

// Finales: rey rival solo contra dos torres, dama o torre
const sq = () => rnd() * 64 | 0;
const dist = (a, b) => Math.max(Math.abs(a % 8 - b % 8), Math.abs((a >> 3) - (b >> 3)));
for (const [id, pieces] of [['torres', ['R', 'R']], ['dama', ['Q']], ['torre', ['R']]]) {
  out[id] ||= [];
  while (out[id].length < 3) {
    const b = Array(64).fill(''), place = p => { let i; do i = sq(); while (b[i]); b[i] = p; return i; };
    const k = place('k'), K = place('K'), mine = pieces.map(place);
    const s = { b, turn: 'w', castle: '', ep: -1, half: 0, full: 1 };
    const centre = Math.abs(k % 8 - 3.5) <= 2 && Math.abs((k >> 3) - 3.5) <= 2;
    if (!centre || dist(k, K) < 3 || mine.some(i => dist(i, k) < 3) || inCheck({ ...s, turn: 'b' }) || mates1(s).length) continue;
    out[id].push([toFEN(s), '']);
  }
}
fs.writeFileSync(target, '// Generado por herramientas/ejercicios.js: [posición, solución]\nconst EJERCICIOS = ' +
  JSON.stringify(out, null, 0).replace(/\],\[/g, '],\n[') + ';\nif (typeof module !== \'undefined\') module.exports = EJERCICIOS;\n');
console.log(Object.entries(out).map(([k, v]) => k + ':' + v.length).join(' '));
