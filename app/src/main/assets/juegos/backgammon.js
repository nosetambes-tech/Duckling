// Backgammon (sin dado de doblaje). Posiciones relativas: cada jugador avanza de 23 hacia 0
(() => {
  const abs = (p, r) => p ? 23 - r : r;
  const sign = p => p ? -1 : 1;
  const count = (s, p, r) => Math.max(0, s.pts[abs(p, r)] * sign(p));
  function singles(s, d) {
    const p = s.turn, out = [];
    const open = r => count(s, 1 - p, 23 - r) < 2;
    if (s.bar[p]) return open(24 - d) ? [{ from: 24, to: 24 - d, d }] : [];
    let high = -1;
    for (let r = 0; r < 24; r++) if (count(s, p, r)) high = r;
    for (let r = 0; r < 24; r++) {
      if (!count(s, p, r)) continue;
      const to = r - d;
      if (to >= 0) { if (open(to)) out.push({ from: r, to, d }); }
      else if (high <= 5 && (to === -1 || r === high)) out.push({ from: r, to: -1, d });
    }
    return out;
  }
  function step(s, m) {
    const p = s.turn, n = clone(s);
    if (m.from === 24) n.bar[p]--; else n.pts[abs(p, m.from)] -= sign(p);
    if (m.to < 0) n.off[p]++;
    else {
      const i = abs(p, m.to);
      if (n.pts[i] * sign(p) === -1) { n.pts[i] = 0; n.bar[1 - p]++; }
      n.pts[i] += sign(p);
    }
    n.dice.splice(n.dice.indexOf(m.d), 1);
    return n;
  }
  // Todas las secuencias posibles; hay que usar el máximo de dados
  function plans(s) {
    const out = [], seen = new Set();
    (function walk(st, path) {
      const key = path.length + JSON.stringify([st.pts, st.bar, st.off, st.dice]);
      if (seen.has(key)) return;
      seen.add(key);
      let moved = false;
      for (const d of new Set(st.dice)) for (const m of singles(st, d)) { moved = true; walk(step(st, m), [...path, m]); }
      if (!moved) out.push({ path, end: st });
    })(s, []);
    const max = Math.max(...out.map(o => o.path.length));
    let best = out.filter(o => o.path.length === max);
    if (max === 1 && s.dice.length === 2) {
      const big = Math.max(...best.map(o => o.path[0].d));
      best = best.filter(o => o.path[0].d === big);
    }
    return best;
  }
  const legal = s => { if (!s.dice.length) return []; return plans(s).map(o => o.path[0]).filter(Boolean); };
  function roll(s) {
    const a = 1 + rnd(6), b = 1 + rnd(6), n = clone(s);
    n.dice = a === b ? [a, a, a, a] : [a, b];
    n.shown = [a, b];
    return n;
  }
  const pass = s => ({ ...clone(s), turn: 1 - s.turn, dice: [] });
  function move(s, m) {
    const n = step(s, m);
    return !n.dice.length && n.off[n.turn] < 15 ? pass(n) : n;
  }
  function value(s, p) {
    let v = s.off[p] * 12 + s.bar[1 - p] * 18 - s.bar[p] * 25;
    for (let r = 0; r < 24; r++) {
      const mine = count(s, p, r);
      v -= mine * r;
      v += count(s, 1 - p, r) * r;
      if (mine >= 2) v += r < 8 ? 9 : 5;
      if (mine === 1) {
        let danger = s.bar[1 - p] > 0;
        for (let q = 0; q < r; q++) if (count(s, 1 - p, 23 - q)) danger = true;
        if (danger) v -= 8 + (23 - r) * .5;
      }
    }
    return v;
  }
  const label = m => (m.from === 24 ? 'barra' : m.from + 1) + '/' + (m.to < 0 ? 'fuera' : m.to + 1);
  GAMES.backgammon = {
    perTurn: true,
    describe(before, after) {
      const p = before.turn;
      let from, to;
      if (after.bar[p] < before.bar[p]) from = 24;
      if (after.off[p] > before.off[p]) to = -1;
      for (let r = 0; r < 24; r++) {
        const d = count(after, p, r) - count(before, p, r);
        if (d < 0) from = r;
        if (d > 0) to = r;
      }
      return from === undefined || to === undefined ? null : { text: label({ from, to }), from, to };
    },
    // las casillas se numeran según quién tiene el turno en pantalla
    cell: (id, mover, s) => id < 0 || id > 23 || s.turn === mover ? id : 23 - id,
    adv: s => (value(s, 0) - value(s, 1)) / 20, scale: 4,
    winner: s => s.off[0] === 15 ? 0 : s.off[1] === 15 ? 1 : null,
    title: 'Backgammon', players: ['Blancas', 'Negras'], noUndo: true, legal, roll, move,
    help: 'Tira los dados, toca una ficha y luego su destino. Sin dado de doblaje.',
    setup() {
      const pts = Array(24).fill(0);
      for (const [r, n] of [[23, 2], [12, 5], [7, 3], [5, 5]]) { pts[r] += n; pts[23 - r] -= n; }
      return { pts, bar: [0, 0], off: [0, 0], turn: 0, dice: [], shown: [] };
    },
    turn: s => s.turn,
    over: s => s.off[0] === 15 ? 'Ganan las blancas' : s.off[1] === 15 ? 'Ganan las negras' : null,
    buttons(s) {
      if (this.over(s)) return [];
      if (!s.dice.length) return [['roll', '🎲 Tirar dados']];
      return legal(s).length ? [] : [['pass', 'Sin jugadas: pasar']];
    },
    press: (s, id) => id === 'roll' ? roll(s) : pass(s),
    info: (s, p) => {
      let pips = s.bar[p] * 25;
      for (let r = 0; r < 24; r++) pips += count(s, p, r) * (r + 1);
      return `Faltan ${pips} pasos · fuera ${s.off[p]}`;
    },
    chip: ['white', 'black'],
    svg(s, ui) {
      const p = s.turn, list = legal(s);
      const sel = ui.sel, targets = list.filter(m => m.from === sel).map(m => m.to);
      const color = q => q ? 'black' : 'white';
      let out = rect(-28, -28, 1057, 1056, 'url(#wood)', 'rx="22"') + rect(0, 0, 1001, 1000, 'url(#felt)', 'stroke="var(--ink)" stroke-width="9"') + rect(462, -28, 76, 1056, 'url(#wood)', 'stroke="var(--ink)" stroke-width="9"');
      for (let i = 0; i < 24; i++) {
        const top = i >= 12, col = top ? i - 12 : 11 - i;
        const x = col * 77 + (col >= 6 ? 77 : 0), r = p ? 23 - i : i;
        const target = targets.includes(r);
        out += `<g data-c="${r}">` + rect(x, top ? 0 : 500, 77, 500, 'transparent');
        out += `<polygon points="${x+5},${top ? 0 : 1000} ${x+72},${top ? 0 : 1000} ${x+38},${top ? 430 : 570}" stroke="var(--ink)" stroke-width="5" stroke-linejoin="round" fill="${i % 2 ? 'var(--point1)' : 'var(--point2)'}"/>`;
        const n = Math.abs(s.pts[i]), q = s.pts[i] < 0 ? 1 : 0, shown = Math.min(n, 5);
        for (let k = 0; k < shown; k++) out += disc(x+38, top ? 38 + k*73 : 958 - k*73, 35, color(q));
        if (n > 5) out += text(x+38, top ? 330 : 666, n, 34, q ? '#fff' : '#222');
        if (sel === r && n) out += circle(x+38, top ? 38 + (shown-1)*73 : 958 - (shown-1)*73, 40, 'none', 'stroke="var(--hint)" stroke-width="7"');
        if (target) out += circle(x+38, top ? 455 : 545, 22, 'var(--go)', 'stroke="#fff" stroke-width="4"');
        out += '</g>';
      }
      out += `<g data-c="24">` + rect(462, 300, 76, 180, 'transparent');
      for (const q of [0, 1]) if (s.bar[q]) out += disc(500, q ? 340 : 440, 33, color(q), sel === 24 && q === p ? 'style="stroke:var(--hint);stroke-width:7"' : '') + text(500, q ? 340 : 440, s.bar[q], 30, q ? '#fff' : '#222');
      out += '</g>';
      out += `<g data-c="-1">` + rect(0, 1045, 1001, 90, targets.includes(-1) ? 'var(--go)' : '#0006', 'rx="16"') + text(500, 1090, targets.includes(-1) ? 'Toca aquí para sacar la ficha' : 'Zona de salida', 34) + '</g>';
      const dice = s.dice.length ? s.dice : s.shown;
      const PIPS = [[], [4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];
      dice.forEach((d, k) => {
        const x = 500 + (k - (dice.length - 1) / 2) * 92, used = !s.dice.length;
        out += `<g opacity="${used ? .5 : 1}">` + rect(x-39, 468, 78, 78, '#0006', 'rx="16"') + rect(x-39, 461, 78, 78, 'url(#white)', 'rx="16" stroke="#0007" stroke-width="2"');
        for (const n of PIPS[d]) out += circle(x - 20 + n % 3 * 20, 480 + (n / 3 | 0) * 20, 8, 'var(--ink)');
        out += '</g>';
      });
      return { box: '-28 -28 1057 1170', body: out };
    },
    click(s, id, ui) {
      const r = +id, list = legal(s);
      const m = list.filter(m => m.from === ui.sel && m.to === r).sort((a, b) => a.d - b.d)[0];
      if (m) return move(s, m);
      ui.sel = list.some(m => m.from === r) ? r : undefined;
    },
    engineName: 'wildbg',
    // Máximo: redes neuronales de wildbg
    async max(s) {
      if (!s.dice.length) return roll(s);
      const all = plans(s);
      if (!all[0].path.length) return pass(s);
      if (!s.queue?.length) {
        const layout = t => {
          const p = s.turn, a = Array(26).fill(0);
          for (let r = 0; r < 24; r++) { a[r + 1] += count(t, p, r); a[24 - r] -= count(t, 1 - p, r); }
          a[25] = t.bar[p]; a[0] = -t.bar[1 - p];
          return a.join(' ');
        };
        const d = s.shown, line = await ask('wildbg', [`${layout(s)} ${d[0]} ${d[1]}`], l => /^(-?\d+ ){25}-?\d+$|^error/.test(l));
        const found = all.find(o => layout(o.end) === line);
        if (!found) throw new Error('jugada desconocida');
        s = { ...s, queue: found.path };
      }
      const [next, ...rest] = s.queue;
      const after = move(s, next);
      after.queue = after.turn === s.turn ? rest : [];
      return after;
    },
    rate(before, after, start) {
      if (!start || !before.dice.length || (after.turn === before.turn && !this.over(after))) return null;
      const p = start.turn, key = t => JSON.stringify([t.pts, t.bar, t.off]);
      const all = plans(start);
      if (!all[0].path.length) return null;
      return fromScores(all.map(o => ({ text: o.path.map(label).join(' '), key: key(o.end), v: value(o.end, p) * 1.1 })), key(after));
    },
    ai(s, level = 1) {
      if (!s.dice.length) return roll(s);
      const all = plans(s);
      if (!all[0].path.length) return pass(s);
      const me = s.turn;
      let ranked = all.map(o => ({ o, v: value(o.end, me) + Math.random() * [0, 20, 1][level] })).sort((a, b) => b.v - a.v);
      // Difícil: calcula la respuesta del rival para cada uno de los 21 lanzamientos posibles
      if (level === 2 && s.dice.length > 1) {
        ranked = ranked.slice(0, 5).map(({ o }) => {
          let total = 0;
          for (let a = 1; a <= 6; a++) for (let b = a; b <= 6; b++) {
            const reply = plans({ ...clone(o.end), turn: 1 - me, dice: a === b ? [a, a, a, a] : [a, b] });
            const worst = reply.map(x => [value(x.end, 1 - me), x.end]).reduce((best, x) => x[0] > best[0] ? x : best);
            total += value(worst[1], me) * (a === b ? 1 : 2);
          }
          return { o, v: total / 36 };
        }).sort((a, b) => b.v - a.v);
      }
      const choice = level === 0 && Math.random() < .7 ? pick(all) : ranked[0].o;
      return move(s, choice.path[0]);
    }
  };
})();
