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
  const value = (t, p) => distance(t, 1 - p) - distance(t, p) + (t.left[p] - t.left[1 - p]) * .35;
  // Jugadas candidatas: pasos y muros que alargan el camino del rival
  function options(t) {
    const me = t.turn, out = steps(t).map(to => walk(t, to));
    if (!t.left[me]) return out;
    const far = distance(t, 1 - me);
    for (const o of ['h', 'v']) for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
      if (!canWall(t, o, r, c)) continue;
      const n = wall(t, o, r, c);
      if (distance(n, 1 - me) > far) out.push(n);
    }
    return out;
  }
  GAMES.quoridor = {
    title: 'Quoridor', players: ['Blanco', 'Negro'], steps, canWall, walk, wall,
    help: 'Llega al otro lado. Toca una casilla para moverte, o un cruce para poner un muro.',
    setup: () => ({ pos: [[8, 4], [0, 4]], walls: [], left: [10, 10], turn: 0 }),
    turn: s => s.turn,
    over: s => s.pos[0][0] === 0 ? 'Gana el blanco' : s.pos[1][0] === 8 ? 'Gana el negro' : null,
    buttons(s, ui) { return [['dir', ui.dir === 'v' ? 'Muro: vertical ┃' : 'Muro: horizontal ━']]; },
    press(s, id, ui) { ui.dir = ui.dir === 'v' ? 'h' : 'v'; },
    info: (s, p) => `Muros ${s.left[p]} · a ${distance(s, p)} pasos`,
    chip: ['white', 'black'],
    svg(s) {
      const S = 110, G = 16, at = i => i * (S + G);
      let out = rect(-36, -36, 1190, 1190, 'url(#wood)', 'rx="26"') + rect(-10, -10, 1138, 1138, 'var(--groove)', 'rx="14"');
      out += rect(0, -30, 1118, 14, '#222', 'rx="7" opacity=".7"') + rect(0, 1134, 1118, 14, '#fff', 'rx="7" opacity=".7"');
      const list = steps(s);
      for (let r = 0; r < 9; r++) for (let c = 0; c < 9; c++) {
        out += `<g data-c="m,${r},${c}">` + rect(at(c), at(r), S, S, 'var(--light)', 'rx="18" stroke="var(--ink)" stroke-width="5"') + rect(at(c), at(r)+S-10, S, 10, '#0002', 'rx="5"');
        if (list.some(([y, x]) => y === r && x === c)) out += circle(at(c)+55, at(r)+55, 22, 'var(--go)', 'stroke="#0005" stroke-width="3"');
        for (const p of [0, 1]) if (s.pos[p][0] === r && s.pos[p][1] === c) out += disc(at(c)+55, at(r)+52, 42, p ? 'black' : 'white') + circle(at(c)+55, at(r)+52, 20, 'url(#gold)');
        out += '</g>';
      }
      for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) out += `<g data-c="w,${r},${c}">` + circle(at(c)+S+G/2, at(r)+S+G/2, 36, 'transparent') + circle(at(c)+S+G/2, at(r)+S+G/2, 7, '#fff5') + '</g>';
      for (const [o, r, c] of s.walls) {
        const [x, y, w, h] = o === 'h' ? [at(c), at(r)+S-2, S*2+G, G+4] : [at(c)+S-2, at(r), G+4, S*2+G];
        out += rect(x, y+6, w, h, '#0007', 'rx="8"') + rect(x, y, w, h, 'url(#gold)', 'rx="8" stroke="var(--ink)" stroke-width="7"');
      }
      return { box: '-36 -36 1190 1190', body: out };
    },
    click(s, id, ui) {
      const [kind, r, c] = id.split(',');
      if (kind === 'm') return steps(s).some(([y, x]) => y === +r && x === +c) ? walk(s, [+r, +c]) : null;
      if (canWall(s, ui.dir || 'h', +r, +c)) return wall(s, ui.dir || 'h', +r, +c);
    },
    // Máximo: búsqueda alfa-beta con profundidad iterativa (unos 4 segundos)
    max(s) {
      const me = s.turn, deadline = Date.now() + 4000, stop = {};
      const win = steps(s).find(to => to[0] === goalRow(me));
      if (win) return walk(s, win);
      function search(t, depth, a, b) {
        const p = t.turn;
        if (t.pos[1 - p][0] === goalRow(1 - p)) return -1000 - depth;
        if (!depth) return value(t, p) + .4; // le toca mover: pequeña ventaja
        if (Date.now() > deadline) throw stop;
        const list = options(t).map(n => [value(n, p), n]).sort((x, y) => y[0] - x[0]).slice(0, depth > 2 ? 14 : 24);
        for (const [, n] of list) {
          const v = -search(n, depth - 1, -b, -a);
          if (v > a) a = v;
          if (a >= b) break;
        }
        return a;
      }
      let ranked = options(s).map(n => [value(n, me) + Math.random() * .05, n]).sort((x, y) => y[0] - x[0]);
      let best = ranked[0][1];
      try {
        for (let depth = 1; depth <= 6; depth++) {
          const scored = [];
          let a = -Infinity;
          for (const [, n] of ranked.slice(0, 24)) {
            const v = -search(n, depth, -Infinity, -a + .001) - distance(n, me) * .05;
            scored.push([v, n]);
            a = Math.max(a, v);
          }
          ranked = scored.sort((x, y) => y[0] - x[0]);
          best = ranked[0][1];
        }
      } catch (e) { if (e !== stop) throw e; }
      return best;
    },
    describe(before, after) {
      const p = before.turn, name = (r, c) => 'abcdefghi'[c] + (9 - r);
      if (after.turn === p) return null;
      if (after.walls.length > before.walls.length) {
        const [o, r, c] = after.walls[after.walls.length - 1];
        return { text: name(r, c) + o, from: `w,${r},${c}`, to: `w,${r},${c}` };
      }
      return { text: name(...after.pos[p]), from: `m,${before.pos[p]}`, to: `m,${after.pos[p]}` };
    },
    adv: s => value(s, 0) + (s.turn ? -.4 : .4), scale: 3,
    winner: s => s.pos[0][0] === 0 ? 0 : s.pos[1][0] === 8 ? 1 : null,
    rate(before, after) {
      const p = before.turn, key = t => JSON.stringify([t.pos, t.walls]);
      const list = options(before);
      if (!list.some(t => key(t) === key(after))) list.push(after);
      // mira la mejor respuesta del rival a cada jugada
      const score = t => t.pos[p][0] === goalRow(p) ? 1000 : Math.min(...options(t).map(r => r.pos[1 - p][0] === goalRow(1 - p) ? -1000 : value(r, p)));
      const quick = list.map(t => ({ t, q: value(t, p) })).sort((a, b) => b.q - a.q).slice(0, 20);
      if (!quick.some(o => key(o.t) === key(after))) quick.push({ t: after });
      return fromScores(quick.map(o => ({ s: o.t, key: key(o.t), v: 100 / (1 + Math.exp(-score(o.t) / 3)) })), key(after));
    },
    ai(s, level = 1) {
      const goalMove = steps(s).find(to => to[0] === goalRow(s.turn));
      if (goalMove) return walk(s, goalMove);
      const me = s.turn;
      if (level === 0) {
        const moves = steps(s).map(to => walk(s, to));
        return Math.random() < .4 ? pick(moves) : moves.sort((a, b) => distance(a, me) - distance(b, me))[0];
      }
      let ranked = options(s).map(t => ({ t, v: value(t, me) + Math.random() * .2 })).sort((a, b) => b.v - a.v);
      if (level === 2) ranked = ranked.slice(0, 16).map(({ t }) => ({
        t, v: Math.min(...options(t).map(r => r.pos[1 - me][0] === goalRow(1 - me) ? -1000 : value(r, me))) - distance(t, me) * .1 + Math.random() * .05
      })).sort((a, b) => b.v - a.v);
      return ranked[0].t;
    }
  };
})();
