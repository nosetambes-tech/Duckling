// Reglas de ajedrez: tablero de 64 casillas, 0 = a8, 63 = h1.
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const sqName = i => 'abcdefgh'[i % 8] + (8 - (i >> 3));
const colorOf = p => p ? (p === p.toUpperCase() ? 'w' : 'b') : null;

function fromFEN(fen) {
  const [rows, turn, castle, ep, half, full] = fen.split(' ');
  const b = [];
  for (const c of rows.replace(/\//g, '')) {
    if (/\d/.test(c)) for (let i = 0; i < +c; i++) b.push('');
    else b.push(c);
  }
  return { b, turn, castle: castle === '-' ? '' : castle,
    ep: ep === '-' ? -1 : (8 - +ep[1]) * 8 + 'abcdefgh'.indexOf(ep[0]), half: +half, full: +full };
}

function toFEN(s) {
  let rows = [];
  for (let r = 0; r < 8; r++) {
    let row = '', n = 0;
    for (let f = 0; f < 8; f++) {
      const p = s.b[r * 8 + f];
      if (!p) n++; else { row += (n || '') + p; n = 0; }
    }
    rows.push(row + (n || ''));
  }
  return `${rows.join('/')} ${s.turn} ${s.castle || '-'} ${s.ep < 0 ? '-' : sqName(s.ep)} ${s.half} ${s.full}`;
}

const DIRS = {
  n: [[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]],
  b: [[1,1],[1,-1],[-1,1],[-1,-1]],
  r: [[1,0],[-1,0],[0,1],[0,-1]]
};
DIRS.q = DIRS.k = DIRS.b.concat(DIRS.r);
const at = (i, df, dr) => {
  const f = i % 8 + df, r = (i >> 3) + dr;
  return f < 0 || f > 7 || r < 0 || r > 7 ? -1 : r * 8 + f;
};

function attacked(s, sq, by) {
  const P = c => by === 'w' ? c.toUpperCase() : c;
  const pr = by === 'w' ? 1 : -1;
  for (const df of [-1, 1]) { const t = at(sq, df, pr); if (t >= 0 && s.b[t] === P('p')) return true; }
  for (const [type, dirs, slide] of [['n', DIRS.n, false], ['k', DIRS.k, false], ['b', DIRS.b, true], ['r', DIRS.r, true]]) {
    for (const [df, dr] of dirs) {
      let t = at(sq, df, dr);
      while (t >= 0) {
        const p = s.b[t];
        if (p) { if (p === P(type) || (slide && p === P('q'))) return true; break; }
        if (!slide) break;
        t = at(t, df, dr);
      }
    }
  }
  return false;
}

const inCheck = (s, c = s.turn) => attacked(s, s.b.indexOf(c === 'w' ? 'K' : 'k'), c === 'w' ? 'b' : 'w');

function pseudo(s) {
  const out = [], us = s.turn, them = us === 'w' ? 'b' : 'w';
  for (let i = 0; i < 64; i++) {
    const p = s.b[i];
    if (colorOf(p) !== us) continue;
    const t = p.toLowerCase();
    if (t === 'p') {
      const d = us === 'w' ? -1 : 1, start = us === 'w' ? 6 : 1, last = us === 'w' ? 0 : 7;
      const add = (to, extra) => {
        if (to >> 3 === last) for (const pr of 'qrbn') out.push({ from: i, to, promo: pr });
        else out.push({ from: i, to, ...extra });
      };
      const one = at(i, 0, d);
      if (one >= 0 && !s.b[one]) {
        add(one);
        const two = at(i, 0, 2 * d);
        if (i >> 3 === start && !s.b[two]) out.push({ from: i, to: two, double: true });
      }
      for (const df of [-1, 1]) {
        const to = at(i, df, d);
        if (to < 0) continue;
        if (colorOf(s.b[to]) === them) add(to);
        else if (to === s.ep) out.push({ from: i, to, ep: true });
      }
      continue;
    }
    const slide = 'brq'.includes(t);
    for (const [df, dr] of DIRS[t]) {
      let to = at(i, df, dr);
      while (to >= 0) {
        if (colorOf(s.b[to]) !== us) out.push({ from: i, to });
        if (s.b[to] || !slide) break;
        to = at(to, df, dr);
      }
    }
    if (t === 'k') {
      const home = us === 'w' ? 60 : 4, K = us === 'w' ? 'K' : 'k', Q = us === 'w' ? 'Q' : 'q';
      const R = us === 'w' ? 'R' : 'r';
      if (i === home && !attacked(s, home, them)) {
        if (s.castle.includes(K) && s.b[home+3] === R && !s.b[home+1] && !s.b[home+2] && !attacked(s, home+1, them))
          out.push({ from: i, to: home + 2, castle: true });
        if (s.castle.includes(Q) && s.b[home-4] === R && !s.b[home-1] && !s.b[home-2] && !s.b[home-3] && !attacked(s, home-1, them))
          out.push({ from: i, to: home - 2, castle: true });
      }
    }
  }
  return out;
}

function apply(s, m) {
  const b = s.b.slice(), p = b[m.from], us = s.turn;
  const capture = !!b[m.to] || !!m.ep;
  b[m.to] = m.promo ? (us === 'w' ? m.promo.toUpperCase() : m.promo) : p;
  b[m.from] = '';
  if (m.ep) b[m.to + (us === 'w' ? 8 : -8)] = '';
  if (m.castle) {
    const kingSide = m.to > m.from, rf = kingSide ? m.from + 3 : m.from - 4, rt = kingSide ? m.from + 1 : m.from - 1;
    b[rt] = b[rf]; b[rf] = '';
  }
  let castle = s.castle;
  const lose = { 60: 'KQ', 4: 'kq', 63: 'K', 56: 'Q', 7: 'k', 0: 'q' };
  for (const sq of [m.from, m.to]) for (const c of lose[sq] || '') castle = castle.replace(c, '');
  return { b, turn: us === 'w' ? 'b' : 'w', castle, ep: m.double ? (m.from + m.to) / 2 : -1,
    half: capture || p.toLowerCase() === 'p' ? 0 : s.half + 1, full: s.full + (us === 'b' ? 1 : 0) };
}

const legal = s => pseudo(s).filter(m => !inCheck(apply(s, m), s.turn));
const uci = m => sqName(m.from) + sqName(m.to) + (m.promo || '');

// Notación algebraica (R = torre, D = dama, etc. en español)
function san(s, m) {
  const L = { n: 'C', b: 'A', r: 'T', q: 'D', k: 'R' };
  const t = s.b[m.from].toLowerCase(), cap = s.b[m.to] || m.ep;
  let out;
  if (m.castle) out = m.to > m.from ? 'O-O' : 'O-O-O';
  else if (t === 'p') out = (cap ? sqName(m.from)[0] + 'x' : '') + sqName(m.to) + (m.promo ? '=' + L[m.promo] : '');
  else {
    const same = legal(s).filter(o => o.to === m.to && o.from !== m.from && s.b[o.from] === s.b[m.from]);
    let dis = '';
    if (same.length) dis = !same.some(o => o.from % 8 === m.from % 8) ? sqName(m.from)[0]
      : !same.some(o => o.from >> 3 === m.from >> 3) ? sqName(m.from)[1] : sqName(m.from);
    out = L[t] + dis + (cap ? 'x' : '') + sqName(m.to);
  }
  const n = apply(s, m);
  if (inCheck(n)) out += legal(n).length ? '+' : '#';
  return out;
}

// history: lista de estados, el último es el actual
function result(history) {
  const s = history[history.length - 1];
  if (!legal(s).length) return inCheck(s) ? (s.turn === 'w' ? 'Ganan las negras por jaque mate' : 'Ganan las blancas por jaque mate') : 'Tablas por ahogado';
  if (s.half >= 100) return 'Tablas por la regla de 50 movimientos';
  const key = x => toFEN(x).split(' ').slice(0, 4).join(' ');
  if (history.filter(x => key(x) === key(s)).length >= 3) return 'Tablas por triple repetición';
  const rest = s.b.map((p, i) => [p.toLowerCase(), i]).filter(([p]) => p && p !== 'k');
  if (!rest.length || (rest.length === 1 && 'nb'.includes(rest[0][0])) ||
      (rest.every(([p]) => p === 'b') && new Set(rest.map(([, i]) => (i % 8 + (i >> 3)) % 2)).size === 1))
    return 'Tablas por material insuficiente';
  return null;
}

if (typeof module !== 'undefined') module.exports = { START, fromFEN, toFEN, legal, apply, uci, san, result };
