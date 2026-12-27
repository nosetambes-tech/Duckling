// Quoridor 9x9, 10 muros por jugador
(() => {
  const D = [[-1,0],[1,0],[0,-1],[0,1]];
  const inside = (r, c) => r >= 0 && r < 9 && c >= 0 && c < 9;
  const has = (s, o, r, c) => s.walls.some(w => w[0] === o && w[1] === r && w[2] === c);
  // muro 'h' en (r,c): bajo la fila r, columnas c y c+1
  function blocked(s, r, c, dr, dc) {
    if (dr) { const y = dr > 0 ? r : r - 1; return has(s, 'h', y, c) || has(s, 'h', y, c - 1); }
    const x = dc > 0 ? c : c - 1;
    return has(s, 'v', r, x) || has(s, 'v', r - 1, x);
  }
  const goalRow = p => p ? 8 : 0;
  function distance(s, p) {
    const [sr, sc] = s.pos[p], seen = new Set([sr*9+sc]);
    let layer = [[sr, sc]];
    for (let d = 0; layer.length; d++) {
      const next = [];
      for (const [r, c] of layer) {
        if (r === goalRow(p)) return d;
        for (const [dr, dc] of D) {
          const y = r + dr, x = c + dc;
          if (inside(y, x) && !seen.has(y*9+x) && !blocked(s, r, c, dr, dc)) { seen.add(y*9+x); next.push([y, x]); }
        }
      }
      layer = next;
    }
    return Infinity;
  }
  function steps(s) {
    const [r, c] = s.pos[s.turn], [or, oc] = s.pos[1 - s.turn], out = [];
    for (const [dr, dc] of D) {
      const y = r + dr, x = c + dc;
      if (!inside(y, x) || blocked(s, r, c, dr, dc)) continue;
      if (y !== or || x !== oc) { out.push([y, x]); continue; }
      if (inside(y + dr, x + dc) && !blocked(s, y, x, dr, dc)) out.push([y + dr, x + dc]);
      else for (const [er, ec] of D) if ((er && !dr) || (ec && !dc))
        if (inside(y + er, x + ec) && !blocked(s, y, x, er, ec)) out.push([y + er, x + ec]);
    }
    return out;
  }
  function canWall(s, o, r, c) {
    if (!s.left[s.turn] || r < 0 || r > 7 || c < 0 || c > 7) return false;
    if (has(s, 'h', r, c) || has(s, 'v', r, c)) return false;
    if (o === 'h' && (has(s, 'h', r, c-1) || has(s, 'h', r, c+1))) return false;
    if (o === 'v' && (has(s, 'v', r-1, c) || has(s, 'v', r+1, c))) return false;
    const t = { ...s, walls: [...s.walls, [o, r, c]] };
    return distance(t, 0) < Infinity && distance(t, 1) < Infinity;
  }
  function walk(s, to) { const n = clone(s); n.pos[s.turn] = to; n.turn = 1 - s.turn; return n; }
  function wall(s, o, r, c) { const n = clone(s); n.walls.push([o, r, c]); n.left[s.turn]--; n.turn = 1 - s.turn; return n; }
  GAMES.quoridor = {
    title: 'Quoridor', players: ['Blanco', 'Negro'], steps, canWall, walk, wall,
    help: 'Llega al otro lado. Toca una casilla para moverte, o un cruce para poner un muro.',
    setup: () => ({ pos: [[8, 4], [0, 4]], walls: [], left: [10, 10], turn: 0 }),
    turn: s => s.turn,
    over: s => s.pos[0][0] === 0 ? 'Gana el blanco' : s.pos[1][0] === 8 ? 'Gana el negro' : null,
    buttons(s, ui) { return [['dir', ui.dir === 'v' ? 'Muro: vertical ┃' : 'Muro: horizontal ━']]; },
    press(s, id, ui) { ui.dir = ui.dir === 'v' ? 'h' : 'v'; },
    svg(s) {
      const S = 110, G = 16, at = i => i * (S + G);
      let out = rect(-10, -10, 1138, 1138, 'var(--dark)');
      const list = steps(s);
      for (let r = 0; r < 9; r++) for (let c = 0; c < 9; c++) {
        out += `<g data-c="m,${r},${c}">` + rect(at(c), at(r), S, S, 'var(--light)', 'rx="10"');
        if (list.some(([y, x]) => y === r && x === c)) out += circle(at(c)+55, at(r)+55, 18, '#0005');
        for (const p of [0, 1]) if (s.pos[p][0] === r && s.pos[p][1] === c) out += circle(at(c)+55, at(r)+55, 42, p ? '#222' : '#fff', 'stroke="#e0a92a" stroke-width="7"');
        out += '</g>';
      }
      for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) out += `<g data-c="w,${r},${c}">` + circle(at(c)+S+G/2, at(r)+S+G/2, 36, 'transparent') + circle(at(c)+S+G/2, at(r)+S+G/2, 7, '#fff5') + '</g>';
      for (const [o, r, c] of s.walls) out += o === 'h' ? rect(at(c), at(r)+S, S*2+G, G, '#ffb02e', 'rx="6"') : rect(at(c)+S, at(r), G, S*2+G, '#ffb02e', 'rx="6"');
      return { box: '-10 -10 1138 1138', body: out };
    },
    click(s, id, ui) {
      const [kind, r, c] = id.split(',');
      if (kind === 'm') return steps(s).some(([y, x]) => y === +r && x === +c) ? walk(s, [+r, +c]) : null;
      if (canWall(s, ui.dir || 'h', +r, +c)) return wall(s, ui.dir || 'h', +r, +c);
    },
    ai(s) {
      const me = s.turn, opp = 1 - me;
      const value = t => distance(t, opp) - distance(t, me);
      let best = null, top = -Infinity;
      for (const to of steps(s)) {
        const t = walk(s, to), v = to[0] === goalRow(me) ? 1000 : value(t) + Math.random() * .2;
        if (v > top) { top = v; best = t; }
      }
      if (s.left[me] && top < 1000 && distance(s, opp) <= distance(s, me) + 1) {
        const now = value(s);
        for (const o of ['h', 'v']) for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
          if (!canWall(s, o, r, c)) continue;
          const t = wall(s, o, r, c), v = value(t) - .6 + Math.random() * .2;
          if (value(t) - now >= 2 && v > top) { top = v; best = t; }
        }
      }
      return best;
    }
  };
})();
