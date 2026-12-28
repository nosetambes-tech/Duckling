// Go: reglas de área, komi 7,5, superko. IA por simulaciones Monte Carlo
(() => {
  const NB = {};
  const neighbours = n => NB[n] || (NB[n] = Array.from({ length: n*n }, (_, i) =>
    [i-n, i+n, i % n ? i-1 : -1, i % n < n-1 ? i+1 : -1].filter(j => j >= 0 && j < n*n)));
  function group(b, n, i) {
    const nb = neighbours(n), color = b[i], stones = [i], seen = new Set([i]);
    let free = false;
    for (let k = 0; k < stones.length; k++) for (const j of nb[stones[k]]) {
      if (!b[j]) free = true;
      else if (b[j] === color && !seen.has(j)) { seen.add(j); stones.push(j); }
    }
    return { stones, free };
  }
  // devuelve el tablero tras jugar, o null si es suicidio
  function put(b, n, i, color) {
    if (b[i]) return null;
    const t = b.slice();
    t[i] = color;
    let taken = 0;
    for (const j of neighbours(n)[i]) if (t[j] === 3 - color) {
      const g = group(t, n, j);
      if (!g.free) for (const s of g.stones) { t[s] = 0; taken++; }
    }
    if (!taken && !group(t, n, i).free) return null;
    return t;
  }
  function play(s, i) {
    const t = put(s.b, s.n, i, s.turn + 1);
    if (!t) return null;
    const key = t.join('');
    if (s.seen.includes(key)) return null; // ko
    return { ...s, b: t, turn: 1 - s.turn, passes: 0, last: i, seen: [...s.seen, key], moves: [...s.moves, i] };
  }
  const pass = s => ({ ...s, turn: 1 - s.turn, passes: s.passes + 1, last: -1, moves: [...s.moves, -1] });
  function score(b, n) {
    const nb = neighbours(n), total = [0, 0, 7.5], done = new Set();
    for (let i = 0; i < n*n; i++) {
      if (b[i]) { total[b[i] - 1]++; continue; }
      if (done.has(i)) continue;
      const area = [i]; let touch = 0; done.add(i);
      for (let k = 0; k < area.length; k++) for (const j of nb[area[k]]) {
        if (b[j]) touch |= b[j];
        else if (!done.has(j)) { done.add(j); area.push(j); }
      }
      if (touch === 1 || touch === 2) total[touch - 1] += area.length;
    }
    return [total[0], total[1] + total[2]];
  }
  const isEye = (b, n, i, c) => neighbours(n)[i].every(j => b[j] === c);
  function playout(b, n, color) {
    let passes = 0;
    for (let turn = 0; turn < n*n*2 && passes < 2; turn++) {
      const empty = [];
      for (let i = 0; i < b.length; i++) if (!b[i]) empty.push(i);
      let next = null;
      while (empty.length && !next) {
        const k = rnd(empty.length), i = empty[k];
        empty[k] = empty[empty.length - 1]; empty.pop();
        if (!isEye(b, n, i, color)) next = put(b, n, i, color);
      }
      if (next) { b = next; passes = 0; } else passes++;
      color = 3 - color;
    }
    const [black, white] = score(b, n);
    return black > white ? 1 : 2;
  }
  GAMES.go = {
    title: 'Go', players: ['Negras', 'Blancas'], play, pass, score,
    help: 'Rodea territorio. Gana al pasar ambos; captura las piedras muertas antes de pasar. Komi 7,5.',
    setup: (size = 9) => ({ n: size, b: Array(size*size).fill(0), turn: 0, passes: 0, last: -1, seen: [], moves: [] }),
    turn: s => s.turn,
    over(s) {
      if (s.passes < 2) return null;
      const [b, w] = score(s.b, s.n);
      return `${b > w ? 'Ganan las negras' : 'Ganan las blancas'} (${b} a ${w})`;
    },
    buttons(s) { return [...(this.over(s) ? [] : [['pass', 'Pasar']]), ['size', `Tablero ${s.n}×${s.n}`]]; },
    press(s, id) {
      if (id === 'pass') return pass(s);
      if (!s.seen.length || confirm('¿Cambiar tamaño y empezar de nuevo?')) return this.setup(s.n === 9 ? 13 : 9);
    },
    info: (s, p) => {
      const on = s.b.filter(v => v === p + 1).length;
      return `${on} piedras` + (p ? ' · komi 7,5' : '');
    },
    chip: ['black', 'white'],
    svg(s) {
      const n = s.n, step = 940 / n, at = i => 30 + step / 2 + i * step;
      let out = rect(0, 0, 1000, 1000, 'url(#goban)', 'rx="20" stroke="var(--ink)" stroke-width="10"');
      for (let k = 1; k < 12; k++) out += `<path d="M10 ${k*83}C300 ${k*83-22} 600 ${k*83+26} 990 ${k*83-6}" fill="none" stroke="var(--ink)" stroke-width="3" opacity=".18"/>`;
      for (let k = 0; k < n; k++) out += `<path d="M${at(0)} ${at(k)}H${at(n-1)}M${at(k)} ${at(0)}V${at(n-1)}" stroke="var(--ink)" stroke-width="4"/>`;
      for (const r of [2, n >> 1, n - 3]) for (const c of [2, n >> 1, n - 3]) out += circle(at(c), at(r), 8, 'var(--ink)');
      s.b.forEach((v, i) => {
        const x = at(i % n), y = at(i / n | 0);
        out += `<g data-c="${i}">` + rect(x - step/2, y - step/2, step, step, 'transparent');
        if (v) out += disc(x, y - 2, step * .45, v === 1 ? 'black' : 'white');
        if (s.last === i) out += circle(x, y - 2, step * .14, 'var(--alert)');
        out += '</g>';
      });
      return { box: '-6 -6 1012 1012', body: out };
    },
    click: (s, id) => play(s, +id),
    engineName: 'KataGo',
    describe(before, after) {
      if (after.moves.length <= before.moves.length) return null;
      const i = after.moves[after.moves.length - 1], n = after.n;
      return { text: i < 0 ? 'pasa' : 'ABCDEFGHJKLMNOPQRST'[i % n] + (n - (i / n | 0)), from: i, to: i };
    },
    winner(s) { if (s.passes < 2) return null; const [b, w] = score(s.b, s.n); return b > w ? 0 : 1; },
    light: 1, // la barra clara es de las blancas (jugador 2)
    async rate(before, after) {
      if (after.moves.length <= before.moves.length) return null;
      const COLS = 'ABCDEFGHJKLMNOPQRST', n = before.n;
      const vertex = i => i < 0 ? 'pass' : COLS[i % n] + (n - (i / n | 0));
      const white = async s => +(await ask('katago', [`boardsize ${n}`, 'komi 7.5', 'clear_board',
        ...s.moves.map((m, k) => `play ${k % 2 ? 'W' : 'B'} ${vertex(m)}`), 'kata-raw-nn 0'], l => l.startsWith('whiteWin '))).split(' ')[1];
      const first = await white(before), second = await white(after);
      const loss = Math.max(0, (before.turn ? first - second : second - first) * 100);
      return { loss, best: loss < 1, p0: (1 - second) * 100 };
    },
    // Máximo: KataGo con red neuronal b10c128
    async max(s) {
      const COLS = 'ABCDEFGHJKLMNOPQRST', n = s.n;
      const vertex = i => i < 0 ? 'pass' : COLS[i % n] + (n - (i / n | 0));
      const lines = [`boardsize ${n}`, 'komi 7.5', 'clear_board',
        ...s.moves.map((m, k) => `play ${k % 2 ? 'W' : 'B'} ${vertex(m)}`), `99 genmove ${s.turn ? 'W' : 'B'}`];
      const line = await ask('katago', lines, l => l.startsWith('=99') || l.startsWith('?99'), 90000);
      const v = line.split(' ')[1]?.toUpperCase();
      if (v === 'PASS') return pass(s);
      const col = COLS.indexOf(v?.[0]), next = col < 0 ? null : play(s, (n - +v.slice(1)) * n + col);
      if (!next) throw new Error('jugada desconocida ' + line);
      return next;
    },
    ai(s, level = 1) {
      const color = s.turn + 1, n = s.n;
      const moves = [];
      for (let i = 0; i < n*n; i++) if (!s.b[i] && !isEye(s.b, n, i, color)) {
        const t = play(s, i);
        if (t) moves.push({ i, t, wins: 0, runs: 0 });
      }
      const [b, w] = score(s.b, n);
      if (!moves.length || (s.passes && (color === 1 ? b > w : w > b))) return pass(s);
      if (level === 0 && Math.random() < .5) return pick(moves).t;
      const deadline = Date.now() + [120, 900, 3500][level];
      do {
        for (const m of moves) { m.runs++; if (playout(m.t.b, n, 3 - color) === color) m.wins++; if (Date.now() > deadline) break; }
      } while (Date.now() < deadline);
      const rate = m => {
        const r = m.i / n | 0, c = m.i % n, edge = Math.min(r, c, n-1-r, n-1-c);
        const captured = s.b.filter(v => v === 3 - color).length - m.t.b.filter(v => v === 3 - color).length;
        const own = group(m.t.b, n, m.i), libs = new Set(own.stones.flatMap(x => neighbours(n)[x]).filter(x => !m.t.b[x])).size;
        return (m.runs ? m.wins / m.runs : 0) + captured * .12 - (libs < 2 && !captured ? .3 : 0) - (edge === 0 ? .08 : 0) + (edge === 2 ? .03 : 0);
      };
      return moves.map(m => [rate(m), m]).sort((a, b) => b[0] - a[0])[0][1].t;
    }
  };
})();
