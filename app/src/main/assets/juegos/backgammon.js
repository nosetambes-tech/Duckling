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
  GAMES.backgammon = {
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
    svg(s, ui) {
      const p = s.turn, list = legal(s);
      const sel = ui.sel, targets = list.filter(m => m.from === sel).map(m => m.to);
      const color = q => q ? '#33302d' : '#f7f5ee';
      let out = rect(0, 0, 1000, 1000, 'var(--light)') + rect(462, 0, 76, 1000, '#0004');
      for (let i = 0; i < 24; i++) {
        const top = i >= 12, col = top ? i - 12 : 11 - i;
        const x = col * 77 + (col >= 6 ? 77 : 0), r = p ? 23 - i : i;
        const mine = sel === r, target = targets.includes(r);
        out += `<g data-c="${r}">` + rect(x, top ? 0 : 500, 77, 500, 'transparent');
        out += `<polygon points="${x+4},${top ? 0 : 1000} ${x+73},${top ? 0 : 1000} ${x+38},${top ? 420 : 580}" fill="${i % 2 ? 'var(--dark)' : '#8886'}"/>`;
        const n = Math.abs(s.pts[i]), q = s.pts[i] < 0 ? 1 : 0;
        for (let k = 0; k < Math.min(n, 5); k++) out += circle(x+38, top ? 38 + k*74 : 962 - k*74, 35, color(q), 'stroke="#0009" stroke-width="3"');
        if (n > 5) out += text(x+38, top ? 334 : 666, n, 34, q ? '#fff' : '#222');
        if (mine) out += circle(x+38, top ? 38 + (Math.min(n,5)-1)*74 : 962 - (Math.min(n,5)-1)*74, 38, 'none', 'stroke="#ffd60a" stroke-width="7"');
        if (target) out += circle(x+38, top ? 450 : 550, 22, '#2fd48a', 'stroke="#000" stroke-width="3"');
        out += '</g>';
      }
      // barra (fichas comidas) y fichas retiradas
      out += `<g data-c="24">` + rect(462, 300, 76, 180, 'transparent');
      for (const q of [0, 1]) if (s.bar[q]) out += circle(500, q ? 340 : 440, 34, color(q), `stroke="${sel === 24 && q === p ? '#ffd60a' : '#000'}" stroke-width="${sel === 24 && q === p ? 7 : 3}"`) + text(500, q ? 340 : 440, s.bar[q], 30, q ? '#fff' : '#222');
      out += '</g>';
      out += `<g data-c="-1">` + rect(0, 1010, 1000, 90, targets.includes(-1) ? '#2fd48a' : '#0005', 'rx="12"') + text(500, 1055, `Fuera · blancas ${s.off[0]} · negras ${s.off[1]}`, 34) + '</g>';
      const dice = s.dice.length ? s.dice : s.shown;
      dice.forEach((d, k) => { const x = 500 + (k - (dice.length - 1) / 2) * 84; out += rect(x-36, 514, 72, 72, '#fff', 'rx="14" stroke="#000" stroke-width="3"') + text(x, 551, d, 46, '#111'); });
      return { box: '0 0 1001 1100', body: out };
    },
    click(s, id, ui) {
      const r = +id, list = legal(s);
      const m = list.filter(m => m.from === ui.sel && m.to === r).sort((a, b) => a.d - b.d)[0];
      if (m) return move(s, m);
      ui.sel = list.some(m => m.from === r) ? r : undefined;
    },
    ai(s) {
      if (!s.dice.length) return roll(s);
      const all = plans(s);
      if (!all[0].path.length) return pass(s);
      const best = all.map(o => [value(o.end, s.turn), o]).sort((a, b) => b[0] - a[0])[0][1];
      return move(s, best.path[0]);
    }
  };
})();
