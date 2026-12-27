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
  function grid(s, owner, y0, size, showShips, clickable) {
    const step = size / 10, x0 = (1000 - size) / 2, enemy = 1 - owner;
    let out = '';
    for (let i = 0; i < 100; i++) {
      const x = x0 + i % 10 * step, y = y0 + (i / 10 | 0) * step, shot = s.shots[enemy].includes(i);
      const ship = s.fleets[owner].find(sh => sh.includes(i)), down = ship && sunk(s, owner, ship);
      out += `<g ${clickable ? `data-c="${i}"` : ''}>` + rect(x+2, y+2, step-4, step-4, '#1d5d8c', 'rx="6"');
      if (ship && (showShips || down)) out += rect(x+5, y+5, step-10, step-10, down ? '#6b2020' : '#9aa4ae', 'rx="10"');
      if (shot) out += ship ? circle(x+step/2, y+step/2, step*.32, '#ff5a1f', 'stroke="#ffd60a" stroke-width="5"') : circle(x+step/2, y+step/2, step*.14, '#cfe8ff');
      if (shot && s.last === i && s.turn === owner) out += circle(x+step/2, y+step/2, step*.45, 'none', 'stroke="#fff" stroke-width="4"');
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
    handoff: true, // en persona: tapar la pantalla entre turnos
    svg(s, ui) {
      const me = ui.cpu ? 0 : s.turn, live = !this.over(s) && !(ui.cpu && s.turn === 1);
      return { box: '0 0 1000 1620', body:
        text(500, 30, 'Área enemiga: toca para lanzar una bomba', 34, 'var(--text)') + grid(s, 1-me, 60, 1000, false, live) +
        text(500, 1110, 'Tus naves', 34, 'var(--text)') + grid(s, me, 1140, 470, true, false) };
    },
    click: (s, id) => fire(s, +id),
    ai(s) {
      const p = s.turn, done = new Set(s.shots[p]);
      const afloat = s.fleets[1-p].filter(sh => !sunk(s, 1-p, sh));
      // tocados que aún no están hundidos (lo que cualquier jugador puede ver)
      const hits = s.shots[p].filter(i => afloat.some(sh => sh.includes(i)));
      const near = (i, d) => { const j = i + d; return j < 0 || j > 99 || (Math.abs(d) === 1 && (j / 10 | 0) !== (i / 10 | 0)) ? -1 : j; };
      let options = [];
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
