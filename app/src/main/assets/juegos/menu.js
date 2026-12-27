// Menú de inicio y pantalla común de los juegos de tablero
(() => {
  const TILES = [['ajedrez', '♞', 'Ajedrez'], ['chinas', '✡', 'Damas chinas'], ['backgammon', '🎲', 'Backgammon'],
    ['damas', '⛂', 'Damas internacionales'], ['quoridor', '🧱', 'Quoridor'], ['go', '⚫', 'Go'], ['naval', '🚢', 'Batalla naval']];
  let id = null, data, ui = { sel: -1 }, timer = null;
  const home = $('home');
  const g = () => GAMES[id];
  const cpuTurn = () => data.mode === 'cpu' && g().turn(data.state) === 1;
  const persist = () => write('juego-' + id, data);

  function start(mode = $('vs').value) {
    clearTimeout(timer); timer = null;
    data = { mode, state: g().setup(), past: [] };
    ui = { sel: -1, dir: 'h' };
    $('cover').classList.remove('on');
    persist(); draw(); schedule();
  }

  function draw() {
    const game = g(), s = data.state, end = game.over(s);
    ui.cpu = data.mode === 'cpu';
    $('g-title').textContent = game.title;
    $('g-help').textContent = game.help;
    const who = data.mode === 'cpu' ? (cpuTurn() ? 'Pensando…' : 'Tu turno') : 'Turno: ' + game.players[game.turn(s)];
    $('g-status').textContent = end || (s.msg ? s.msg + ' · ' : '') + who;
    const view = game.svg(s, ui);
    $('g-board').setAttribute('viewBox', view.box);
    $('g-board').innerHTML = view.body;
    const buttons = cpuTurn() ? [] : [...(game.buttons?.(s, ui) || [])];
    if (!game.noUndo && data.past.length) buttons.push(['undo', '↶ Deshacer']);
    if (end) buttons.push(['again', 'Jugar otra vez']);
    $('g-buttons').innerHTML = buttons.map(([key, label]) => `<button data-b="${key}">${label}</button>`).join('');
  }

  function commit(next) {
    const before = data.state, game = g();
    if (!game.noUndo) data.past = [...data.past.slice(-60), before];
    data.state = next; ui.sel = -1;
    persist(); draw();
    if (game.handoff && data.mode === 'two' && next.turn !== before.turn && !game.over(next)) {
      // se muestra el resultado del disparo antes de tapar las naves
      $('g-board').innerHTML = '';
      $('cover-text').textContent = next.msg + ' Pasa el teléfono: turno de ' + game.players[next.turn];
      $('cover').classList.add('on');
    }
    schedule();
  }

  // El ordenador juega con una pequeña pausa para que se vea cada paso
  function schedule() {
    if (timer || !id || !$('play').classList.contains('on') || !cpuTurn() || g().over(data.state)) return;
    timer = setTimeout(() => {
      timer = null;
      if (!$('play').classList.contains('on') || !cpuTurn()) return;
      commit(g().ai(data.state));
    }, 700);
  }

  function openGame(key) {
    if (key === 'ajedrez') { home.classList.remove('on'); return; }
    id = key;
    clearTimeout(timer); timer = null;
    const saved = read('juego-' + id, null);
    open('play');
    $('cover').classList.remove('on');
    if (saved && saved.mode === $('vs').value && !g().over(saved.state)) {
      data = saved; ui = { sel: -1, dir: 'h' }; draw(); schedule();
      if (g().handoff && data.mode === 'two' && data.state.started) {
        $('g-board').innerHTML = '';
        $('cover-text').textContent = 'Turno de ' + g().players[data.state.turn];
        $('cover').classList.add('on');
      }
    } else start();
  }

  $('g-board').onclick = e => {
    const cell = e.target.closest('[data-c]');
    if (!cell || cpuTurn() || g().over(data.state)) return;
    const next = g().click(data.state, cell.dataset.c, ui);
    if (next) commit(next); else draw();
  };
  $('g-buttons').onclick = e => {
    const key = e.target.dataset.b;
    if (!key) return;
    if (key === 'again') return start(data.mode);
    if (key === 'undo') {
      clearTimeout(timer); timer = null;
      do { data.state = data.past.pop(); } while (data.past.length && cpuTurn());
      ui.sel = -1; persist(); draw(); return schedule();
    }
    const next = g().press(data.state, key, ui);
    if (!next) return draw();
    if (key === 'size' || key === 'shuffle') { data.state = next; data.past = []; persist(); draw(); }
    else commit(next);
  };
  $('g-new').onclick = () => { if (confirm('¿Empezar una partida nueva?')) start(data.mode); };
  $('cover-ok').onclick = () => { $('cover').classList.remove('on'); draw(); };

  $('tiles').innerHTML = TILES.map(([key, icon, name]) => `<button data-g="${key}"><i>${icon}</i>${name}</button>`).join('');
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
