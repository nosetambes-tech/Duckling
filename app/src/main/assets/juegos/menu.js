// Menú de inicio y pantalla común de los juegos de tablero
(() => {
  const svg = body => `<svg viewBox="0 0 100 100">${body}</svg>`;
  const board = (dark, light) => rect(8, 8, 84, 84, light, 'rx="10"') + [0, 1, 2, 3].flatMap(r => [0, 1, 2, 3].map(c => (r + c) % 2 ? rect(8 + c * 21, 8 + r * 21, 21, 21, dark) : '')).join('');
  // Íconos dibujados: [clave, nombre, color 1, color 2, dibujo]
  const TILES = [
    ['ajedrez', 'Ajedrez', '#8fbf55', '#4c7a2a', '<path d="M28 78c0-16 18-22 19-33l-17 10-10-10 18-24 3-11 9 9c19 3 28 22 24 59z" fill="url(#white)" stroke="#333" stroke-width="3" stroke-linejoin="round"/><circle cx="46" cy="32" r="3" fill="#222"/>' + rect(20, 78, 62, 12, 'url(#white)', 'rx="5" stroke="#333" stroke-width="3"')],
    ['chinas', 'Damas chinas', '#e0685c', '#8e2a23', [[50,18,'gold'],[37,40,'blue'],[63,40,'blue'],[24,62,'red'],[50,62,'white'],[76,62,'red'],[37,83,'white'],[63,83,'white']].map(([x,y,c]) => disc(x, y, 12, c)).join('')],
    ['backgammon', 'Backgammon', '#2f8f6c', '#10493a', '<path d="M8 92L22 20l14 72zM36 92L50 34l14 58z" fill="var(--point1)"/><path d="M64 92l14-72 14 72z" fill="var(--point2)"/>' + rect(34, 24, 40, 40, 'url(#white)', 'rx="9" transform="rotate(14 54 44)"') + [[46,35],[54,44],[62,53]].map(([x,y]) => circle(x, y, 4, '#222')).join('')],
    ['damas', 'Damas internacionales', '#b58352', '#66401f', board('var(--dark)', 'var(--light)') + disc(36, 62, 22, 'black') + disc(64, 36, 22, 'white') + text(64, 37, '♛', 26, 'url(#gold)')],
    ['quoridor', 'Quoridor', '#d9a03c', '#8a5a12', board('var(--point1)', 'var(--light)') + rect(12, 46, 56, 9, 'url(#wood)', 'rx="4"') + rect(63, 30, 9, 58, 'url(#wood)', 'rx="4"') + disc(38, 28, 13, 'black') + disc(38, 74, 13, 'white')],
    ['go', 'Go', '#6d7580', '#2b3038', rect(8, 8, 84, 84, 'url(#goban)', 'rx="10"') + '<path d="M29 8v84M50 8v84M71 8v84M8 29h84M8 50h84M8 71h84" stroke="#4a3510" stroke-width="2"/>' + disc(29, 50, 13, 'black') + disc(50, 29, 13, 'black') + disc(50, 50, 13, 'white') + disc(71, 71, 13, 'black') + disc(71, 50, 13, 'white')],
    ['naval', 'Batalla naval', '#3b8fd0', '#123f6d', '<path d="M8 62h84L78 82H24z" fill="url(#steel)" stroke="#1d232b" stroke-width="3"/>' + rect(34, 46, 30, 16, 'url(#steel)', 'rx="3" stroke="#1d232b" stroke-width="3"') + rect(46, 28, 8, 18, 'var(--ink)') + disc(78, 24, 12, 'black') + '<path d="M82 14l6-8" stroke="var(--hint)" stroke-width="4" stroke-linecap="round"/><path d="M6 88q11-8 22 0t22 0 22 0 22 0" fill="none" stroke="var(--foam)" stroke-width="4"/>']
  ];
  const NAMES = ['Fácil', 'Medio', 'Difícil', 'Máximo'];
  let note = '', turnId = 0, judging = false, session = 0;
  let level = read('dificultad', 1);
  let id = null, data, ui = { sel: -1 }, timer = null;
  const home = $('home');
  const g = () => GAMES[id];
  const cpuTurn = () => data.mode === 'cpu' && g().turn(data.state) === 1;
  const persist = () => write('juego-' + id, data);

  function start(mode = $('vs').value, lv = level) {
    clearTimeout(timer); timer = null; turnId++; note = ''; session++; judging = false;
    data = { mode, level: lv, state: g().setup(), marks: [], loss: [0, 0] };
    ui = { sel: -1, dir: 'h' };
    $('cover').classList.remove('on');
    persist(); draw(); schedule();
  }

  function draw() {
    const game = g(), s = data.state, end = game.over(s), cpu = data.mode === 'cpu';
    ui.cpu = cpu;
    $('g-title').textContent = game.title;
    $('g-help').textContent = game.help;
    for (const p of [0, 1]) {
      const name = !cpu ? game.players[p] : p ? 'Ordenador · ' + NAMES[data.level] + (data.level === 3 && game.engineName ? ' (' + game.engineName + ')' : '') : 'Tú';
      const active = !end && game.turn(s) === p;
      $('p' + p).className = 'card-player' + (active ? ' on' : '');
      $('p' + p).innerHTML = svg(disc(50, 46, 40, game.chip[p])).repeat(1) + `<div><b>${name}</b><small>${game.info(s, p)}</small></div>` + (active ? `<em>${cpuTurn() ? 'Pensando…' : 'Juega'}</em>` : '');
    }
    $('g-status').textContent = end || note || s.msg || '';
    const marks = data.marks || [], who = p => cpu ? (p ? 'Ordenador' : 'Tú') : game.players[p];
    const last = marks[marks.length - 1];
    $('g-marks').innerHTML = !last ? '' : `<div class="verdict">${badge(last.k)} <b style="color:${GRADES[last.k][1]}">${GRADES[last.k][0]}</b> <span>${who(last.p)}</span></div>` +
      `<div class="trail">${marks.slice(-14).map(m => badge(m.k)).join('')}</div>`;
    const count = (p, k) => marks.filter(m => m.p === p && m.k === k).length;
    $('g-stats').innerHTML = !end || !marks.length ? '' : `<table><tr><th>Cómo te fue</th><th>${who(0)}</th><th>${who(1)}</th></tr>` +
      GRADES.map(([label], k) => count(0, k) + count(1, k) ? `<tr><td>${badge(k)}${label}</td><td>${count(0, k)}</td><td>${count(1, k)}</td></tr>` : '').join('') + '</table>';
    const view = game.svg(s, ui);
    $('g-board').setAttribute('viewBox', view.box);
    $('g-board').innerHTML = view.body;
    const buttons = cpuTurn() ? [] : [...(game.buttons?.(s, ui) || [])];
    if (end) buttons.push(['again', 'Jugar otra vez']);
    $('g-buttons').innerHTML = buttons.map(([key, label]) => `<button data-b="${key}">${label}</button>`).join('');
  }

  // Califica la jugada; el ordenador espera a que termine
  function judge(before, next, turnStart) {
    const game = g(), mine = session, p = game.turn(before);
    judging = true;
    new Promise(r => setTimeout(r, 40))
      .then(() => mine === session ? game.rate(before, next, turnStart) : null)
      .catch(() => null)
      .then(r => {
        if (mine !== session) return;
        judging = false;
        if (r) {
          (data.marks ||= []).push({ p, k: classify({ ...r, prevLoss: data.loss?.[1 - p] }) });
          (data.loss ||= [0, 0])[p] = r.loss;
          persist();
          if (!$('cover').classList.contains('on')) draw();
        }
        schedule();
      });
  }

  function commit(next) {
    const before = data.state, game = g();
    // backgammon: recuerda cómo estaba al tirar los dados para calificar el turno completo
    if (next.dice?.length && !before.dice?.length) data.turnStart = next;
    data.state = next; ui.sel = -1;
    persist(); draw();
    judge(before, next, data.turnStart);
    if (game.handoff && data.mode === 'two' && next.turn !== before.turn && !game.over(next)) {
      // se muestra el resultado del disparo antes de tapar las naves
      $('g-board').innerHTML = '';
      $('cover-text').textContent = (next.msg ? next.msg + ' ' : '') + 'Pasa el teléfono: turno de ' + game.players[next.turn];
      $('cover').classList.add('on');
    }
    schedule();
  }

  // El ordenador juega con una pequeña pausa para que se vea cada paso
  function schedule() {
    if (timer || judging || !id || !$('play').classList.contains('on') || !cpuTurn() || g().over(data.state)) return;
    const mine = ++turnId;
    timer = setTimeout(async () => {
      const alive = () => mine === turnId && $('play').classList.contains('on') && cpuTurn();
      const game = g(), s = data.state;
      let next = null;
      if (alive()) {
        if (data.level < 3) next = game.ai(s, data.level);
        else try { next = await game.max(s); note = ''; }
        catch (e) { if (mine === turnId) { note = 'El motor no respondió: juega el nivel Difícil'; next = game.ai(s, 2); } }
      }
      if (mine !== turnId) return;
      timer = null;
      if (next && alive()) commit(next);
    }, 700);
  }

  function openGame(key) {
    if (key === 'ajedrez') { home.classList.remove('on'); render(); return; }
    id = key;
    clearTimeout(timer); timer = null; turnId++; note = ''; session++; judging = false;
    const saved = read('juego-' + id, null);
    open('play');
    $('cover').classList.remove('on');
    if (saved && saved.mode === $('vs').value && (saved.mode === 'two' || saved.level === level) && !g().over(saved.state)) {
      data = saved; ui = { sel: -1, dir: 'h' }; draw(); schedule();
      if (g().handoff && data.mode === 'two' && data.state.fleets[0].length) {
        $('g-board').innerHTML = '';
        $('cover-text').textContent = 'Turno de ' + g().players[data.state.turn];
        $('cover').classList.add('on');
      }
    } else start();
  }

  $('g-board').onclick = e => {
    const cell = e.target.closest('[data-c]');
    if (!cell || judging || cpuTurn() || g().over(data.state)) return;
    const next = g().click(data.state, cell.dataset.c, ui);
    if (next) commit(next); else draw();
  };
  $('g-buttons').onclick = e => {
    const key = e.target.dataset.b;
    if (!key || judging) return;
    if (key === 'again') return start(data.mode, data.level);
    ui.cpu = data.mode === 'cpu';
    const next = g().press(data.state, key, ui);
    if (!next) return draw();
    if (['size', 'random', 'clear'].includes(key)) { data.state = next; persist(); draw(); }
    else commit(next);
  };
  $('g-new').onclick = () => { if (confirm('¿Empezar una partida nueva?')) start(data.mode, data.level); };
  $('cover-ok').onclick = () => { $('cover').classList.remove('on'); draw(); };

  $('tiles').innerHTML = TILES.map(([key, name, a, b, art]) => `<button data-g="${key}" style="--a:${a};--b:${b}">${svg(art)}<span>${name}</span></button>`).join('');
  const markLevel = () => document.querySelectorAll('[data-l]').forEach(b => b.classList.toggle('chosen', +b.dataset.l === level));
  $('levels').onclick = e => {
    if (!e.target.dataset.l) return;
    level = +e.target.dataset.l; write('dificultad', level); markLevel();
    // en ajedrez la dificultad fija el nivel de Stockfish (se puede afinar en Ajustes)
    settings.level = [1320, 2000, 2600, 3200][level];
    if (level === 3) { settings.think = '5000'; send('setoption name Hash value 256'); }
    remember(); render();
  };
  markLevel();
  $('tiles').onclick = e => { const b = e.target.closest('[data-g]'); if (b) openGame(b.dataset.g); };
  $('vs').value = read('vs', 'cpu');
  $('vs').onchange = () => write('vs', $('vs').value);
  $('home-settings').onclick = () => $('open-settings').click();
  $('open-new').onclick = () => home.classList.add('on');
  // Botón Atrás: cierra pantallas, luego vuelve al menú y por último sale
  window.onBack = () => {
    if (back()) return true;
    if (home.classList.contains('on')) return false;
    home.classList.add('on');
    return true;
  };
})();
