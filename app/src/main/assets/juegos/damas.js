// Damas internacionales 10x10: captura obligatoria máxima y dama voladora
(() => {
  const D = [[-1,-1],[-1,1],[1,-1],[1,1]];
  const inside = (r, c) => r >= 0 && r < 10 && c >= 0 && c < 10;
  const owner = p => p ? (p === 1 || p === 3 ? 0 : 1) : -1; // 1,3 blancas; 2,4 negras; 3,4 damas
  function captures(b, from, at, piece, taken, path, out) {
    const me = owner(piece), king = piece > 2, r = at / 10 | 0, c = at % 10;
    let more = false;
    for (const [dr, dc] of D) {
      let y = r + dr, x = c + dc;
      if (king) while (inside(y, x) && (!b[y*10+x] || y*10+x === from)) { y += dr; x += dc; }
      if (!inside(y, x)) continue;
      const v = y*10+x;
      if (owner(b[v]) !== 1 - me || taken.includes(v)) continue;
      let ly = y + dr, lx = x + dc;
      while (inside(ly, lx) && (!b[ly*10+lx] || ly*10+lx === from)) {
        more = true;
        captures(b, from, ly*10+lx, piece, [...taken, v], [...path, ly*10+lx], out);
        if (!king) break;
        ly += dr; lx += dc;
      }
    }
    if (!more && taken.length) out.push({ from, to: at, taken, path });
  }
  function moves(s) {
    const b = s.b, caps = [], quiet = [];
    for (let i = 0; i < 100; i++) {
      const p = b[i];
      if (owner(p) !== s.turn) continue;
      captures(b, i, i, p, [], [], caps);
      for (const [dr, dc] of D) {
        if (p < 3 && dr !== (s.turn ? 1 : -1)) continue;
        let y = (i / 10 | 0) + dr, x = i % 10 + dc;
        while (inside(y, x) && !b[y*10+x]) {
          quiet.push({ from: i, to: y*10+x, taken: [] });
          if (p < 3) break;
          y += dr; x += dc;
        }
      }
    }
    if (!caps.length) return quiet;
    const max = Math.max(...caps.map(m => m.taken.length));
    return caps.filter(m => m.taken.length === max);
  }
  function apply(s, m) {
    const b = s.b.slice();
    let p = b[m.from];
    const man = p < 3;
    b[m.from] = 0;
    for (const t of m.taken) b[t] = 0;
    if (man && (m.to / 10 | 0) === (p === 1 ? 0 : 9)) p += 2;
    b[m.to] = p;
    return { b, turn: 1 - s.turn, last: [m.from, m.to], quiet: m.taken.length || man ? 0 : s.quiet + 1 };
  }
  function score(s) {
    let v = 0;
    for (let i = 0; i < 100; i++) {
      const p = s.b[i];
      if (!p) continue;
      const side = owner(p) === s.turn ? 1 : -1, r = i / 10 | 0;
      v += side * (p > 2 ? 320 : 100 + (p === 1 ? 9 - r : r) * 3 + (i % 10 > 1 && i % 10 < 8 ? 4 : 0));
    }
    return v;
  }
  function search(s, depth, a, b, deadline) {
    const list = moves(s);
    if (!list.length) return -100000 - depth;
    if ((depth <= 0 && !list[0].taken.length) || depth < -6 || Date.now() > deadline) return score(s);
    for (const m of list) {
      const v = -search(apply(s, m), depth - 1, -b, -a, deadline);
      if (v > a) a = v;
      if (a >= b) break;
    }
    return a;
  }
  GAMES.damas = {
    title: 'Damas internacionales', players: ['Blancas', 'Negras'], moves, apply,
    help: 'Tablero 10×10. Capturar es obligatorio y hay que elegir la jugada que capture más fichas.',
    setup() {
      const b = Array(100).fill(0);
      for (let i = 0; i < 100; i++) if (((i / 10 | 0) + i % 10) % 2) { if (i < 40) b[i] = 2; else if (i >= 60) b[i] = 1; }
      return { b, turn: 0, last: [], quiet: 0 };
    },
    turn: s => s.turn,
    over: s => !moves(s).length ? 'Ganan las ' + (s.turn ? 'blancas' : 'negras') : s.quiet >= 50 ? 'Tablas' : null,
    info: (s, p) => `${s.b.filter(v => owner(v) === p).length} fichas`,
    chip: ['white', 'black'],
    svg(s, ui) {
      const list = moves(s), targets = list.filter(m => m.from === ui.sel);
      let out = rect(-30, -30, 1060, 1060, 'url(#wood)', 'rx="26" stroke="var(--ink)" stroke-width="10"') + rect(0, 0, 1000, 1000, 'none', 'stroke="var(--ink)" stroke-width="14"');
      for (let i = 0; i < 100; i++) {
        const x = i % 10 * 100, y = (i / 10 | 0) * 100, dark = ((i / 10 | 0) + i % 10) % 2;
        out += `<g data-c="${i}">` + rect(x, y, 100, 100, dark ? 'var(--dark)' : 'var(--light)');
        if (s.last.includes(i) || ui.sel === i) out += rect(x, y, 100, 100, 'var(--mark)');
        const p = s.b[i];
        if (p) {
          if (ui.sel < 0 && list.some(m => m.from === i)) out += circle(x+50, y+50, 45, 'none', 'stroke="var(--hint)" stroke-width="5"');
          const color = owner(p) ? 'black' : 'white', ring = owner(p) ? '#fff3' : '#0002';
          out += disc(x+50, y+47, 39, color) + circle(x+50, y+47, 28, 'none', `stroke="${ring}" stroke-width="3"`) + circle(x+50, y+47, 18, 'none', `stroke="${ring}" stroke-width="3"`);
          if (p > 2) out += text(x+50, y+49, '♛', 50, 'url(#gold)');
        }
        if (targets.some(m => m.to === i)) out += circle(x+50, y+50, 18, 'var(--go)', 'stroke="#0006" stroke-width="3"');
        out += '</g>';
      }
      return { box: '-30 -30 1060 1060', body: out };
    },
    click(s, id, ui) {
      const i = +id, list = moves(s);
      const m = list.find(m => m.from === ui.sel && m.to === i);
      if (m) return apply(s, m);
      ui.sel = list.some(m => m.from === i) ? i : -1;
    },
    engineName: 'Scan',
    // Máximo: motor Scan 3.1 (protocolo Hub)
    async max(s) {
      const list = moves(s), square = i => (i >> 1) + 1;
      if (list.length === 1) return apply(s, list[0]);
      if (!ready.scan) { await ask('scan', ['hub', 'init'], l => l === 'ready'); ready.scan = true; }
      const board = [];
      for (let i = 0; i < 100; i++) if (((i / 10 | 0) + i % 10) % 2) board.push('ewbWB'[s.b[i]]);
      const line = await ask('scan', [`pos pos=${s.turn ? 'B' : 'W'}${board.join('')}`, 'level move-time=3', 'go think'], l => l.startsWith('done'));
      const n = (line.split('move=')[1] || '').split(' ')[0].split(/[-x]/).map(Number);
      const move = list.find(m => square(m.from) === n[0] && square(m.to) === n[1] &&
        m.taken.length === n.length - 2 && m.taken.every(t => n.slice(2).includes(square(t))));
      if (!move) throw new Error('jugada desconocida ' + line);
      return apply(s, move);
    },
    describe(before, after) {
      const [from, to] = after.last || [];
      if (from === undefined || after.turn === before.turn) return null;
      const count = s => s.b.filter(v => v).length, sq = i => (i >> 1) + 1;
      return { text: sq(from) + (count(after) < count(before) ? 'x' : '-') + sq(to), from, to };
    },
    adv: s => (s.turn ? -1 : 1) * score(s) / 100, scale: 1.5,
    winner(s) { return !moves(s).length ? 1 - s.turn : null; },
    rate(before, after) {
      const list = moves(before), key = after.b.join();
      const win = v => 100 / (1 + Math.exp(-v / 150)), deadline = Date.now() + 1500;
      const scored = list.map(m => { const t = apply(before, m); return { s: t, key: t.b.join(), v: win(-search(t, 3, -Infinity, Infinity, deadline)) }; });
      return fromScores(scored, key);
    },
    ai(s, level = 1) {
      const list = moves(s).sort(() => Math.random() - .5);
      if (level === 0 && Math.random() < .45) return apply(s, pick(list));
      const deadline = Date.now() + [150, 350, 2200][level], limit = [1, 4, 11][level];
      let best = list[0];
      for (let depth = level ? 2 : 1; depth <= limit && Date.now() < deadline && list.length > 1; depth++) {
        let top = -Infinity, found = null;
        for (const m of list) {
          const v = -search(apply(s, m), depth - 1, -Infinity, -top, deadline);
          if (v > top) { top = v; found = m; }
        }
        if (Date.now() < deadline) best = found;
      }
      return apply(s, best);
    }
  };
})();
