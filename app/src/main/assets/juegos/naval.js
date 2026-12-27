// Batalla naval: flotas de 5, 4, 3, 3 y 2 casillas
(() => {
  const SIZES = [5, 4, 3, 3, 2];
  function fleet() {
    const ships = [], used = new Set();
    for (const size of SIZES) {
      for (;;) {
        const h = rnd(2), r = rnd(h ? 10 : 11 - size), c = rnd(h ? 11 - size : 10);
        const cells = Array.from({ length: size }, (_, k) => h ? r*10 + c + k : (r+k)*10 + c);
        if (cells.some(x => used.has(x))) continue;
        cells.forEach(x => used.add(x)); ships.push(cells); break;
      }
    }
    return ships;
  }
  const hit = (s, p, i) => s.fleets[p].some(sh => sh.includes(i));
  const sunk = (s, p, ship) => ship.every(i => s.shots[1-p].includes(i));
  const lost = (s, p) => s.fleets[p].every(sh => sunk(s, p, sh));
  function fire(s, i) {
    const p = s.turn;
    if (s.shots[p].includes(i)) return null;
    const n = clone(s);
    n.shots[p].push(i);
    n.started = true;
    const ship = n.fleets[1-p].find(sh => sh.includes(i));
    n.msg = !ship ? '💧 Agua' : sunk(n, 1-p, ship) ? '🔥 ¡Hundido!' : '💥 ¡Tocado!';
    n.last = i; n.turn = 1 - p;
    return n;
  }
  function hull(ship, x0, y0, step, fill) {
    const x = x0 + ship[0] % 10 * step, y = y0 + (ship[0] / 10 | 0) * step, flat = ship[1] - ship[0] === 1;
    const w = flat ? step * ship.length : step, h = flat ? step : step * ship.length, m = step * .12;
    let out = rect(x+m, y+m, w-2*m, h-2*m, fill, `rx="${step*.38}" stroke="#1d232b" stroke-width="${step*.05}"`);
    for (let k = 1; k < ship.length - 1; k++) out += circle(x + (flat ? k*step : 0) + step/2, y + (flat ? 0 : k*step) + step/2, step*.14, '#0005');
    return out;
  }
  function grid(s, owner, y0, size, showShips, clickable) {
    const step = size / 10, x0 = (1000 - size) / 2, enemy = 1 - owner;
    let out = rect(x0-14, y0-14, size+28, size+28, 'url(#steel)', 'rx="18"') + rect(x0, y0, size, size, 'url(#sea)', 'rx="6"');
    for (let k = 1; k < 10; k++) out += `<path d="M${x0} ${y0+k*step}H${x0+size}M${x0+k*step} ${y0}V${y0+size}" stroke="#9fd4ff" stroke-width="2" opacity=".3"/>`;
    for (const sh of s.fleets[owner]) {
      const down = sunk(s, owner, sh);
      if (showShips || down) out += hull(sh, x0, y0, step, down ? '#7a2a22' : 'url(#steel)');
    }
    for (let i = 0; i < 100; i++) {
      const x = x0 + i % 10 * step, y = y0 + (i / 10 | 0) * step, cx = x + step/2, cy = y + step/2, shot = s.shots[enemy].includes(i);
      out += `<g ${clickable ? `data-c="${i}"` : ''}>` + rect(x, y, step, step, 'transparent');
      if (shot && hit(s, owner, i)) out += circle(cx, cy, step*.34, '#ff5a1f', 'opacity=".9"') + circle(cx, cy, step*.2, '#ffd60a') + circle(cx, cy, step*.08, '#fff');
      else if (shot) out += circle(cx, cy, step*.28, 'none', 'stroke="#d8efff" stroke-width="4" opacity=".7"') + circle(cx, cy, step*.1, '#d8efff');
      if (shot && s.last === i && s.turn === owner) out += circle(cx, cy, step*.46, 'none', 'stroke="#fff" stroke-width="5"');
      out += '</g>';
    }
    return out;
  }
  GAMES.naval = {
    title: 'Batalla naval', players: ['Flota 1', 'Flota 2'], noUndo: true, fire, lost,
    help: 'Lanza bombas al área enemiga y hunde sus cinco naves.',
    setup: () => ({ fleets: [fleet(), fleet()], shots: [[], []], turn: 0, started: false, msg: '', last: -1 }),
    turn: s => s.turn,
    over: s => lost(s, 0) ? 'Gana la flota 2' : lost(s, 1) ? 'Gana la flota 1' : null,
    buttons: s => s.started ? [] : [['shuffle', '🔀 Reubicar mis naves']],
    press: s => ({ ...s, fleets: [fleet(), s.fleets[1]] }),
    handoff: true,
    info: (s, p) => `${s.fleets[p].filter(sh => !sunk(s, p, sh)).length} naves a flote`,
    chip: ['steel', 'red'], // en persona: tapar la pantalla entre turnos
    svg(s, ui) {
      const me = ui.cpu ? 0 : s.turn, live = !this.over(s) && !(ui.cpu && s.turn === 1);
      return { box: '-20 0 1040 1640', body:
        text(500, 30, 'Área enemiga: toca para lanzar una bomba', 34, 'var(--text)') + grid(s, 1-me, 60, 1000, false, live) +
        text(500, 1110, 'Tus naves', 34, 'var(--text)') + grid(s, me, 1140, 470, true, false) };
    },
    click: (s, id) => fire(s, +id),
    // Máximo: imagina miles de flotas compatibles con lo visto y dispara a la casilla más probable
    max(s) {
      const p = s.turn, enemy = 1 - p, done = new Set(s.shots[p]);
      const gone = s.fleets[enemy].filter(sh => sunk(s, enemy, sh)), sunkCells = new Set(gone.flat());
      const left = s.fleets[enemy].filter(sh => !sunk(s, enemy, sh)).map(sh => sh.length);
      const hits = s.shots[p].filter(i => hit(s, enemy, i) && !sunkCells.has(i));
      const spots = left.map(size => {
        const list = [];
        for (const d of [1, 10]) for (let a = 0; a < 100; a++) {
          if (d === 1 ? a % 10 + size > 10 : (a / 10 | 0) + size > 10) continue;
          const cells = Array.from({ length: size }, (_, k) => a + k * d);
          if (!cells.some(c => sunkCells.has(c) || (done.has(c) && !hits.includes(c))) && !cells.every(c => done.has(c))) list.push(cells);
        }
        return list;
      });
      const heat = Array(100).fill(0), deadline = Date.now() + 900;
      let samples = 0;
      while (Date.now() < deadline && samples < 4000) {
        const used = new Set(), open = new Set(hits);
        let ok = true;
        const pending = [...left.keys()].sort(() => Math.random() - .5);
        const place = cells => { for (const c of cells) { used.add(c); open.delete(c); } };
        const free = list => list.filter(c => !c.some(x => used.has(x)));
        // primero se explica cada impacto suelto; luego se colocan las demás naves
        while (ok && open.size) {
          const target = pick([...open]);
          const k = pending.findIndex(k => free(spots[k]).some(c => c.includes(target)));
          if (k < 0) ok = false;
          else place(pick(free(spots[pending.splice(k, 1)[0]]).filter(c => c.includes(target))));
        }
        for (const k of pending) {
          const list = free(spots[k]);
          if (!list.length) { ok = false; break; }
          place(pick(list));
        }
        if (!ok || open.size) continue;
        samples++;
        for (const c of used) if (!done.has(c)) heat[c]++;
      }
      const top = Math.max(...heat);
      if (!top) return this.ai(s, 2);
      return fire(s, pick([...heat.keys()].filter(i => heat[i] === top)));
    },
    ai(s, level = 1) {
      const p = s.turn, done = new Set(s.shots[p]);
      const afloat = s.fleets[1-p].filter(sh => !sunk(s, 1-p, sh));
      // tocados que aún no están hundidos (lo que cualquier jugador puede ver)
      const hits = s.shots[p].filter(i => afloat.some(sh => sh.includes(i)));
      const near = (i, d) => { const j = i + d; return j < 0 || j > 99 || (Math.abs(d) === 1 && (j / 10 | 0) !== (i / 10 | 0)) ? -1 : j; };
      let options = [];
      if (level === 2) {
        // Difícil: cuenta en cuántas posiciones posibles de las naves cae cada casilla
        const heat = Array(100).fill(0), sunkCells = new Set(s.fleets[1-p].filter(sh => sunk(s, 1-p, sh)).flat());
        for (const ship of afloat) for (const d of [1, 10]) for (let start = 0; start < 100; start++) {
          if (d === 1 ? start % 10 + ship.length > 10 : (start / 10 | 0) + ship.length > 10) continue;
          const cells = ship.map((_, k) => start + k * d);
          if (cells.some(c => sunkCells.has(c) || (done.has(c) && !hits.includes(c)))) continue;
          const weight = 1 + cells.filter(c => hits.includes(c)).length * 25;
          for (const c of cells) if (!done.has(c)) heat[c] += weight;
        }
        const top = Math.max(...heat);
        return fire(s, pick([...heat.keys()].filter(i => heat[i] === top && !done.has(i))));
      }
      if (level === 0 && Math.random() < .65) return fire(s, pick([...Array(100).keys()].filter(i => !done.has(i))));
      for (const d of [1, 10]) for (const i of hits) if (hits.includes(near(i, -d))) {
        let j = i; while (hits.includes(j)) j = near(j, d);
        if (j >= 0 && !done.has(j)) options.push(j);
      }
      if (!options.length) options = hits.flatMap(i => [-1, 1, -10, 10].map(d => near(i, d))).filter(j => j >= 0 && !done.has(j));
      if (!options.length) options = [...Array(100).keys()].filter(i => !done.has(i) && ((i / 10 | 0) + i) % 2 === 0);
      if (!options.length) options = [...Array(100).keys()].filter(i => !done.has(i));
      return fire(s, pick(options));
    }
  };
})();
