// Damas chinas: estrella de 121 casillas, 2 jugadores
(() => {
  const CELLS = [], INDEX = {};
  for (let z = -8; z <= 8; z++) for (let x = -8; x <= 8; x++) {
    const y = -x - z;
    if ((x >= -4 && y >= -4 && z >= -4) || (x <= 4 && y <= 4 && z <= 4)) { INDEX[x + ',' + z] = CELLS.length; CELLS.push({ x, y, z }); }
  }
  const DIRS = [[1,0],[-1,0],[0,1],[0,-1],[1,-1],[-1,1]];
  const at = (c, d, k) => INDEX[(c.x + d[0]*k) + ',' + (c.z + d[1]*k)];
  const goal = (i, p) => p ? CELLS[i].z > 4 : CELLS[i].z < -4;
  function targets(b, from) {
    const out = new Set(), c = CELLS[from];
    for (const d of DIRS) { const n = at(c, d, 1); if (n !== undefined && b[n] < 0) out.add(n); }
    const stack = [from], seen = new Set([from]);
    while (stack.length) {
      const cur = CELLS[stack.pop()];
      for (const d of DIRS) {
        const mid = at(cur, d, 1), land = at(cur, d, 2);
        if (land === undefined || seen.has(land) || mid === from || b[mid] < 0 || b[land] >= 0) continue;
        seen.add(land); out.add(land); stack.push(land);
      }
    }
    return [...out];
  }
  function apply(s, from, to) {
    const b = s.b.slice();
    b[to] = b[from]; b[from] = -1;
    return { b, turn: 1 - s.turn, last: [from, to], n: s.n + 1, history: s.history };
  }
  const full = (b, p) => { const g = CELLS.map((_, i) => i).filter(i => goal(i, p)); return g.every(i => b[i] >= 0) && g.some(i => b[i] === p); };
  const dist = (a, c) => Math.max(Math.abs(a.x - c.x), Math.abs(a.y - c.y), Math.abs(a.z - c.z));
  GAMES.chinas = {
    title: 'Damas chinas',
    get players() { return typeof document !== 'undefined' && document.body.classList.contains('retro') ? ['Claras', 'Oscuras'] : ['Rojas', 'Azules']; },
    help: 'Mueve una casilla o salta en cadena sobre fichas. Gana quien llene la punta contraria.',
    setup: () => ({ b: CELLS.map(c => c.z > 4 ? 0 : c.z < -4 ? 1 : -1), turn: 0, last: [], n: 0 }),
    turn: s => s.turn,
    over(s) { const w = full(s.b, 0) ? 0 : full(s.b, 1) ? 1 : -1; return w < 0 ? null : 'Ganan las ' + this.players[w].toLowerCase(); },
    info: (s, p) => `${s.b.filter((v, i) => v === p && goal(i, p)).length}/10 en la meta`,
    chip: ['red', 'blue'],
    svg(s, ui) {
      const moves = ui.sel >= 0 ? targets(s.b, ui.sel) : [];
      const P = (x, y) => `${500 + x},${500 + y}`;
      let out = circle(500, 500, 505, 'url(#wood)', 'stroke="var(--ink)" stroke-width="9"') + circle(500, 500, 488, 'url(#goban)', 'stroke="var(--ink)" stroke-width="7"');
      // estrella de fondo con las dos puntas de color
      out += `<polygon points="${P(0,-510+24)} ${P(158,-228)} ${P(-158,-228)}" fill="url(#blue)" opacity=".45"/><polygon points="${P(0,486)} ${P(158,228)} ${P(-158,228)}" fill="url(#red)" opacity=".45"/>`;
      CELLS.forEach((c, i) => {
        const x = 500 + (c.x - c.y) * 34, y = 500 + c.z * 55;
        out += `<g data-c="${i}">` + rect(x-34, y-27, 68, 54, 'transparent') + circle(x, y, 23, 'url(#peg)', 'stroke="var(--ink)" stroke-width="3"');
        if (s.last.includes(i)) out += circle(x, y, 34, 'var(--mark)');
        if (s.b[i] >= 0) out += disc(x, y - 2, 29, s.b[i] ? 'blue' : 'red');
        if (ui.sel === i) out += circle(x, y - 2, 35, 'none', 'stroke="#fff" stroke-width="6"');
        if (moves.includes(i)) out += circle(x, y, 16, 'var(--go)', 'stroke="#0007" stroke-width="3"');
        out += '</g>';
      });
      return { box: '-10 -10 1020 1020', body: out };
    },
    click(s, id, ui) {
      const i = +id;
      if (ui.sel >= 0 && targets(s.b, ui.sel).includes(i)) return apply(s, ui.sel, i);
      ui.sel = s.b[i] === s.turn ? i : -1;
    },
    max(s) { return this.ai(s, 3); },
    describe(before, after) {
      if (after.n === before.n) return null;
      const [from, to] = after.last, name = i => 'abcdefghijklmnopq'[CELLS[i].z + 8] + (CELLS.slice(0, i + 1).filter(c => c.z === CELLS[i].z).length);
      return { text: name(from) + '-' + name(to), from, to };
    },
    adv(s) {
      const far = p => { const tip = p ? { x: -4, y: -4, z: 8 } : { x: 4, y: 4, z: -8 };
        return s.b.reduce((sum, v, i) => { if (v !== p) return sum; const d = dist(CELLS[i], tip); return sum + d * 10 + d * d; }, 0); };
      return (far(1) - far(0)) / 100;
    },
    scale: 2,
    winner: s => full(s.b, 0) ? 0 : full(s.b, 1) ? 1 : null,
    // Calidad según cuánto acerca las fichas a la meta
    rate(before, after) {
      const p = before.turn, key = after.b.join();
      const tip = p ? { x: -4, y: -4, z: 8 } : { x: 4, y: 4, z: -8 };
      const far = b => b.reduce((sum, v, i) => { if (v !== p) return sum; const d = dist(CELLS[i], tip); return sum + d * 10 + d * d; }, 0);
      const now = far(before.b);
      const scored = before.b.flatMap((v, from) => v === p ? targets(before.b, from).map(to => {
        const b = apply(before, from, to).b;
        return { s: apply(before, from, to), key: b.join(), v: (now - far(b)) * .45 };
      }) : []);
      return fromScores(scored, key);
    },
    ai(s, level = 1) {
      const p = s.turn, tip = p ? { x: -4, y: -4, z: 8 } : { x: 4, y: 4, z: -8 };
      // Casillas de la meta que se pueden llenar, de la más profunda a la menos
      const slots = CELLS.map((c, i) => [c, i]).filter(([, i]) => goal(i, p) && (s.b[i] < 0 || s.b[i] === p))
        .sort((a, b) => dist(a[0], tip) - dist(b[0], tip));
      // Coste: lo que falta para que cada ficha ocupe una casilla de la meta
      const cost = b => {
        const left = CELLS.map((_, i) => i).filter(i => b[i] === p);
        let total = 0;
        for (const [c, i] of slots) {
          if (!left.length) break;
          let k = left.indexOf(i);
          if (k < 0) k = left.reduce((best, x, j) => dist(CELLS[x], c) < dist(CELLS[left[best]], c) ? j : best, 0);
          const d = dist(CELLS[left[k]], c);
          total += d * 10 + d * d;
          left.splice(k, 1);
        }
        for (const x of left) total += dist(CELLS[x], tip) * 10;
        return total;
      };
      const history = s.history || [[], []];
      const all = b => b.flatMap((v, from) => v === p ? targets(b, from).map(to => [from, to]) : []);
      const moved = (b, [from, to]) => { const n = b.slice(); n[to] = p; n[from] = -1; return n; };
      const noise = [60, 14, 3, 1][level];
      let options = all(s.b).map(m => {
        const b = moved(s.b, m);
        return { m, b, v: cost(b) + Math.random() * noise + (history[p].includes(b.join()) ? 500 : 0) };
      }).sort((a, b) => a.v - b.v);
      // Difícil: mira también la mejor continuación propia
      if (level === 2) options = options.slice(0, 14)
        .map(o => ({ ...o, v: o.v * .7 + Math.min(...all(o.b).map(m => cost(moved(o.b, m)))) * .3 }))
        .sort((a, b) => a.v - b.v);
      // Máximo: búsqueda en haz de tres jugadas propias
      if (level === 3) {
        const plain = b => cost(b);
        options = options.slice(0, 18).map(o => {
          const second = all(o.b).map(m => { const b = moved(o.b, m); return { b, v: plain(b) }; }).sort((x, y) => x.v - y.v).slice(0, 8);
          const third = Math.min(...second.map(x => Math.min(...all(x.b).map(m => plain(moved(x.b, m))))));
          return { ...o, v: o.v * .5 + second[0].v * .2 + third * .3 };
        }).sort((a, b) => a.v - b.v);
      }
      const best = level === 0 && Math.random() < .25 ? pick(options.slice(0, 12)).m : options[0].m;
      const next = apply(s, ...best);
      // memoria corta para no repetir posiciones
      next.history = [...history];
      next.history[p] = [...history[p].slice(-11), next.b.join()];
      return next;
    }
  };
})();
