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
    let out = rect(x+m, y+m, w-2*m, h-2*m, fill, `rx="${step*.4}" stroke="var(--ink)" stroke-width="${step*.09}"`);
    for (let k = 1; k < ship.length - 1; k++) out += circle(x + (flat ? k*step : 0) + step/2, y + (flat ? 0 : k*step) + step/2, step*.15, 'var(--ink)');
    return out;
  }
  const sea = (x0, y0, size) => {
    let out = rect(x0-14, y0-14, size+28, size+28, 'url(#steel)', 'rx="22" stroke="var(--ink)" stroke-width="7"') + rect(x0, y0, size, size, 'url(#sea)', 'rx="6" stroke="var(--ink)" stroke-width="5"');
    for (let k = 1; k < 10; k++) out += `<path d="M${x0} ${y0+k*size/10}H${x0+size}M${x0+k*size/10} ${y0}V${y0+size}" stroke="var(--ink)" stroke-width="2" opacity=".35"/>`;
    return out;
  };
  function grid(s, owner, y0, size, showShips, clickable) {
    const step = size / 10, x0 = (1000 - size) / 2, enemy = 1 - owner;
    let out = sea(x0, y0, size);
    for (const sh of s.fleets[owner]) {
      const down = sunk(s, owner, sh);
      if (showShips || down) out += hull(sh, x0, y0, step, down ? 'url(#red)' : 'url(#steel)');
    }
    for (let i = 0; i < 100; i++) {
      const x = x0 + i % 10 * step, y = y0 + (i / 10 | 0) * step, cx = x + step/2, cy = y + step/2, shot = s.shots[enemy].includes(i);
      out += `<g ${clickable ? `data-c="${i}"` : ''}>` + rect(x, y, step, step, 'transparent');
      if (shot && hit(s, owner, i)) out += `<path d="${Array.from({ length: 16 }, (_, k) => (k ? 'L' : 'M') + (cx + Math.cos(k * Math.PI / 8) * step * (k % 2 ? .2 : .44)) + ' ' + (cy + Math.sin(k * Math.PI / 8) * step * (k % 2 ? .2 : .44))).join('')}Z" fill="url(#gold)" stroke="var(--ink)" stroke-width="${step*.06}" stroke-linejoin="round"/>` + circle(cx, cy, step*.12, 'var(--alert)');
      else if (shot) out += circle(cx, cy, step*.26, 'none', `stroke="var(--foam)" stroke-width="${step*.08}"`) + circle(cx, cy, step*.08, 'var(--foam)');
      if (shot && s.last === i && s.turn === owner) out += circle(cx, cy, step*.48, 'none', 'stroke="var(--hint)" stroke-width="6"');
      out += '</g>';
    }
    return out;
  }
  // Próxima nave por colocar (0 si ya están todas)
  function pending(ships) {
    const left = [...SIZES];
    for (const sh of ships) left.splice(left.indexOf(sh.length), 1);
    return left[0] || 0;
  }
  function place(s, i, vertical) {
    const ships = s.fleets[s.turn], n = clone(s), old = ships.findIndex(sh => sh.includes(i));
    if (old >= 0) { n.fleets[s.turn].splice(old, 1); return n; } // tocar una nave la quita
    const size = pending(ships);
    if (!size || (vertical ? (i / 10 | 0) + size > 10 : i % 10 + size > 10)) return null;
    const cells = Array.from({ length: size }, (_, k) => i + k * (vertical ? 10 : 1));
    if (cells.some(c => ships.some(sh => sh.includes(c)))) return null;
    n.fleets[s.turn].push(cells);
    return n;
  }
  GAMES.naval = {
    title: 'Batalla naval', players: ['Flota 1', 'Flota 2'], noUndo: true, fire, lost,
    help: 'Lanza bombas al área enemiga y hunde sus cinco naves.',
    setup: () => ({ fleets: [[], []], shots: [[], []], turn: 0, placing: true, started: false, msg: '', last: -1 }),
    turn: s => s.turn,
    over: s => s.placing ? null : lost(s, 0) ? 'Gana la flota 2' : lost(s, 1) ? 'Gana la flota 1' : null,
    buttons(s, ui) {
      if (!s.placing) return [];
      const list = [['rotate', ui.vertical ? '↕ Vertical' : '↔ Horizontal'], ['random', '🎲 Al azar'], ['clear', 'Borrar']];
      if (!pending(s.fleets[s.turn])) list.push(['ready', '✓ Listo']);
      return list;
    },
    press(s, id, ui) {
      if (id === 'rotate') { ui.vertical = !ui.vertical; return; }
      const n = clone(s);
      if (id === 'random') n.fleets[s.turn] = fleet();
      else if (id === 'clear') n.fleets[s.turn] = [];
      else if (ui.cpu) { n.fleets[1 - s.turn] = fleet(); n.placing = false; n.turn = 0; }
      else if (s.turn === 0) n.turn = 1;
      else { n.turn = 0; n.placing = false; }
      return n;
    },
    handoff: true,
    info: (s, p) => s.placing ? `${s.fleets[p].length}/5 naves colocadas` : `${s.fleets[p].filter(sh => !sunk(s, p, sh)).length} naves a flote`,
    chip: ['steel', 'red'], // en persona: tapar la pantalla entre turnos
    svg(s, ui) {
      if (s.placing) {
        const size = pending(s.fleets[s.turn]);
        let body = text(500, 30, size ? `Toca para colocar la nave de ${size} casillas` : 'Toca una nave para moverla, o pulsa Listo', 36, 'var(--text)') + sea(20, 70, 960);
        for (const sh of s.fleets[s.turn]) body += hull(sh, 20, 70, 96, 'url(#steel)');
        for (let i = 0; i < 100; i++) body += `<g data-c="${i}">` + rect(20 + i % 10 * 96, 70 + (i / 10 | 0) * 96, 96, 96, 'transparent') + '</g>';
        return { box: '-20 0 1040 1060', body };
      }
      const me = ui.cpu ? ui.me : ui.as ?? s.turn;
      return { box: '-20 0 1040 1640', body:
        text(500, 26, 'Área enemiga: toca para lanzar una bomba', 34, 'var(--text)') + grid(s, 1-me, 70, 1000, false, true) +
        text(500, 1112, 'Tus naves', 34, 'var(--text)') + grid(s, me, 1150, 470, true, false) };
    },
    click: (s, id, ui) => s.placing ? place(s, +id, ui.vertical) : fire(s, +id),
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
    describe(before, after) {
      if (before.placing || after.shots[before.turn].length <= before.shots[before.turn].length) return null;
      const i = after.last;
      return { text: 'ABCDEFGHIJ'[i % 10] + ((i / 10 | 0) + 1), from: i, to: i };
    },
    // solo se ven las casillas del área enemiga de quien mira
    cell: (id, mover, s, view) => mover === view ? id : null,
    adv: s => s.shots[0].filter(i => hit(s, 1, i)).length - s.shots[1].filter(i => hit(s, 0, i)).length, scale: 4,
    winner: s => s.placing ? null : lost(s, 1) ? 0 : lost(s, 0) ? 1 : null,
    // Calidad según la probabilidad de acertar en la casilla elegida
    rate(before, after) {
      if (before.placing) return null;
      const p = before.turn, e = 1 - p, done = new Set(before.shots[p]);
      const gone = new Set(before.fleets[e].filter(sh => sunk(before, e, sh)).flat());
      const hits = before.shots[p].filter(i => hit(before, e, i) && !gone.has(i));
      const heat = Array(100).fill(0);
      for (const ship of before.fleets[e].filter(sh => !sunk(before, e, sh))) for (const d of [1, 10]) for (let a = 0; a < 100; a++) {
        if (d === 1 ? a % 10 + ship.length > 10 : (a / 10 | 0) + ship.length > 10) continue;
        const cells = ship.map((_, k) => a + k * d);
        if (cells.some(c => gone.has(c) || (done.has(c) && !hits.includes(c)))) continue;
        const weight = 1 + cells.filter(c => hits.includes(c)).length * 25;
        for (const c of cells) if (!done.has(c)) heat[c] += weight;
      }
      const top = Math.max(...heat) || 1;
      return { loss: (1 - heat[after.last] / top) * 30, best: heat[after.last] === top, top: { s: { ...before, last: heat.indexOf(top), shots: before.shots.map((x, i) => i === p ? [...x, heat.indexOf(top)] : x) } } };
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
