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
    title: 'Damas chinas', players: ['Rojas', 'Azules'],
    help: 'Mueve una casilla o salta en cadena sobre fichas. Gana quien llene la punta contraria.',
    setup: () => ({ b: CELLS.map(c => c.z > 4 ? 0 : c.z < -4 ? 1 : -1), turn: 0, last: [], n: 0 }),
    turn: s => s.turn,
    over: s => full(s.b, 0) ? 'Ganan las rojas' : full(s.b, 1) ? 'Ganan las azules' : null,
    svg(s, ui) {
      const moves = ui.sel >= 0 ? targets(s.b, ui.sel) : [];
      let out = rect(0, 0, 1000, 1000, 'var(--light)', 'rx="30"');
      CELLS.forEach((c, i) => {
        const x = 500 + (c.x - c.y) * 37, y = 500 + c.z * 57;
        out += `<g data-c="${i}">` + rect(x-37, y-28, 74, 56, 'transparent');
        out += circle(x, y, 27, goal(i, 0) ? '#3d7fd933' : goal(i, 1) ? '#d9483d33' : '#0002');
        if (s.b[i] >= 0) out += circle(x, y, 30, s.b[i] ? '#3d7fd9' : '#d9483d', 'stroke="#0007" stroke-width="3"') + circle(x-9, y-9, 8, '#fff8');
        if (ui.sel === i || s.last.includes(i)) out += circle(x, y, 33, 'none', 'stroke="#222" stroke-width="5"');
        if (moves.includes(i)) out += circle(x, y, 13, '#222a');
        out += '</g>';
      });
      return { box: '0 0 1000 1000', body: out };
    },
    click(s, id, ui) {
      const i = +id;
      if (ui.sel >= 0 && targets(s.b, ui.sel).includes(i)) return apply(s, ui.sel, i);
      ui.sel = s.b[i] === s.turn ? i : -1;
    },
    ai(s) {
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
      let best = null, low = Infinity;
      s.b.forEach((v, from) => {
        if (v !== p) return;
        for (const to of targets(s.b, from)) {
          const b = apply(s, from, to).b;
          const value = cost(b) + Math.random() * 4 + (history[p].includes(b.join()) ? 500 : 0);
          if (value < low) { low = value; best = [from, to]; }
        }
      });
      const next = apply(s, ...best);
      // memoria corta para no repetir posiciones
      next.history = [...history];
      next.history[p] = [...history[p].slice(-11), next.b.join()];
      return next;
    }
  };
})();
