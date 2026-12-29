// Menú de inicio y pantalla común de los juegos de tablero
(() => {
  const svg = (name, body) => `<svg viewBox="0 0 100 100">${baked(name, body)}</svg>`;
  const board = (dark, light) => rect(8, 8, 84, 84, light, 'rx="10"') + [0, 1, 2, 3].flatMap(r => [0, 1, 2, 3].map(c => (r + c) % 2 ? rect(8 + c * 21, 8 + r * 21, 21, 21, dark) : '')).join('');
  // Íconos dibujados: [clave, nombre, color 1, color 2, dibujo]
  const TILES = [
    ['ajedrez', 'Ajedrez', '#8fbf55', '#4c7a2a', '<path d="M28 78c0-16 18-22 19-33l-17 10-10-10 18-24 3-11 9 9c19 3 28 22 24 59z" fill="url(#white)" stroke="#333" stroke-width="3" stroke-linejoin="round"/><circle cx="46" cy="32" r="3" fill="#222"/>' + rect(20, 78, 62, 12, 'url(#white)', 'rx="5" stroke="#333" stroke-width="3"')],
    ['entrenar', 'Entrenamiento', '#7a6bc4', '#3f3478', '<path d="M8 34L50 16l42 18-42 18z" fill="url(#black)" stroke="#222" stroke-width="3" stroke-linejoin="round"/><path d="M26 45v20q24 17 48 0V45L50 56z" fill="url(#white)" stroke="#333" stroke-width="3" stroke-linejoin="round"/><path d="M86 37v28" stroke="url(#gold)" stroke-width="5" stroke-linecap="round"/>' + circle(86, 70, 7, 'url(#gold)')],
    ['chinas', 'Damas chinas', '#e0685c', '#8e2a23', [[50,18,'gold'],[37,40,'blue'],[63,40,'blue'],[24,62,'red'],[50,62,'white'],[76,62,'red'],[37,83,'white'],[63,83,'white']].map(([x,y,c]) => disc(x, y, 12, c)).join('')],
    ['backgammon', 'Backgammon', '#2f8f6c', '#10493a', '<path d="M8 92L22 20l14 72zM36 92L50 34l14 58z" fill="var(--point1)"/><path d="M64 92l14-72 14 72z" fill="var(--point2)"/>' + rect(34, 24, 40, 40, 'url(#white)', 'rx="9" transform="rotate(14 54 44)"') + [[46,35],[54,44],[62,53]].map(([x,y]) => circle(x, y, 4, '#222')).join('')],
    ['damas', 'Damas internacionales', '#b58352', '#66401f', board('var(--dark)', 'var(--light)') + disc(36, 62, 22, 'black') + disc(64, 36, 22, 'white') + text(64, 37, '♛', 26, 'url(#gold)')],
    ['quoridor', 'Quoridor', '#d9a03c', '#8a5a12', board('var(--point1)', 'var(--light)') + rect(12, 46, 56, 9, 'url(#wood)', 'rx="4"') + rect(63, 30, 9, 58, 'url(#wood)', 'rx="4"') + disc(38, 28, 13, 'black') + disc(38, 74, 13, 'white')],
    ['go', 'Go', '#6d7580', '#2b3038', rect(8, 8, 84, 84, 'url(#goban)', 'rx="10"') + '<path d="M29 8v84M50 8v84M71 8v84M8 29h84M8 50h84M8 71h84" stroke="#4a3510" stroke-width="2"/>' + disc(29, 50, 13, 'black') + disc(50, 29, 13, 'black') + disc(50, 50, 13, 'white') + disc(71, 71, 13, 'black') + disc(71, 50, 13, 'white')],
    ['naval', 'Batalla naval', '#3b8fd0', '#123f6d', '<path d="M8 62h84L78 82H24z" fill="url(#steel)" stroke="#1d232b" stroke-width="3"/>' + rect(34, 46, 30, 16, 'url(#steel)', 'rx="3" stroke="#1d232b" stroke-width="3"') + rect(46, 28, 8, 18, 'var(--ink)') + disc(78, 24, 12, 'black') + '<path d="M82 14l6-8" stroke="var(--hint)" stroke-width="4" stroke-linecap="round"/><path d="M6 88q11-8 22 0t22 0 22 0 22 0" fill="none" stroke="var(--foam)" stroke-width="4"/>']
  ];
  const NAMES = ['Fácil', 'Medio', 'Difícil', 'Máximo'];
  const home = $('home');
  let level = read('dificultad', 1);
  let id = null, data, view = null, ui, timer = null, turnId = 0, session = 0;
  let lastButtons = [];
  let judging = false, hinting = false, note = '', hint = null, drawing = false, dragFrom = null;
  const g = () => GAMES[id];
  const cpu = () => data.mode === 'cpu';
  const cpuTurn = () => cpu() && g().turn(data.state) !== data.me;
  const ended = () => data.ended || g().over(data.state);
  const winner = () => data.ended ? data.won : g().winner(data.state);
  const persist = () => write('juego-' + id, data);
  const playing = () => $('play').classList.contains('on');
  // estado sin las listas largas, para repasar la partida
  const snap = s => { const { seen, queue, history, ...rest } = s; return rest; };
  const who = p => cpu() ? (p === data.me ? 'Tú' : 'Ordenador') : g().players[p];
  const shownPly = () => view ?? data.log.length;
  const shownState = () => view === null ? data.state : view ? data.log[view - 1].s : data.first;

  function reset() {
    clearTimeout(timer); timer = null; turnId++; session++;
    lastButtons = [];
    judging = hinting = drawing = false; view = null; note = ''; hint = dragFrom = null;
    $('cover').classList.remove('on');
    $('g-draw').classList.remove('on');
  }
  function start(mode = settings.mode, lv = level) {
    reset();
    const [min, inc] = settings.tc.split('+').map(Number);
    const me = mode === 'cpu' && settings.side === 'b' ? 1 : 0;
    const state = g().setup();
    if (state.placing) state.turn = me; // primero coloca sus naves la persona
    data = { mode, level: lv, me, state, first: null, log: [], part: [], arrows: [], ended: null, won: null,
      flipped: me === 1 && id !== 'naval', clock: min ? { t: [min * 60000, min * 60000], inc: inc * 1000 } : null };
    ui = { sel: -1, dir: 'h' };
    persist(); draw(); schedule();
  }
  function load(saved) {
    reset();
    data = JSON.parse(JSON.stringify(saved));
    ui = { sel: -1, dir: 'h' };
    persist(); draw(); schedule();
    if (g().handoff && !cpu() && data.log.length && !ended()) cover('Turno de ' + g().players[data.state.turn]);
  }
  function cover(message) {
    $('g-board').innerHTML = '';
    $('cover-text').textContent = message;
    $('cover').classList.add('on');
  }

  // ---------- Dibujo ----------
  const flip = (x, y, box) => data.flipped ? [2 * box[0] + box[2] - x, 2 * box[1] + box[3] - y] : [x, y];
  function spot(cell, box) {
    const el = cell === null || cell === undefined ? null : $('g-board').querySelector(`[data-c="${cell}"]`);
    if (!el) return null;
    const b = el.getBBox();
    // en los puntos largos del backgammon se señala junto a su base
    const y = b.height > b.width * 3 ? b.y + b.height * (b.y < 400 ? .25 : .75) : b.y + b.height / 2;
    const [x, cy] = flip(b.x + b.width / 2, y, box);
    return { x, y: cy, w: b.width, h: Math.min(b.width, b.height) };
  }
  function arrow(a, b, color, size) {
    if (!a || !b) return '';
    if (Math.hypot(b.x - a.x, b.y - a.y) < 1) return circle(a.x, a.y, size * 1.6, 'none', `stroke="${color}" stroke-width="${size * .6}" opacity=".85"`);
    const len = Math.hypot(b.x - a.x, b.y - a.y), ux = (b.x - a.x) / len, uy = (b.y - a.y) / len;
    const bx = b.x - ux * size * 1.8, by = b.y - uy * size * 1.8;
    return `<g opacity=".8"><line x1="${a.x}" y1="${a.y}" x2="${bx}" y2="${by}" stroke="${color}" stroke-width="${size}"/><polygon points="${b.x},${b.y} ${bx - uy * size * 1.5},${by + ux * size * 1.5} ${bx + uy * size * 1.5},${by - ux * size * 1.5}" fill="${color}"/></g>`;
  }
  function drawBoard() {
    const game = g(), s = shownState(), n = shownPly(), entry = n ? data.log[n - 1] : null;
    ui.cpu = cpu(); ui.me = data.me;
    ui.as = view === null ? undefined : (entry || data.log[0])?.p;
    const v = game.svg(s, view === null ? ui : { ...ui, sel: -1 });
    const box = v.box.split(' ').map(Number), svgEl = $('g-board');
    svgEl.setAttribute('viewBox', v.box);
    const turn = data.flipped ? `transform="rotate(180 ${box[0] + box[2] / 2} ${box[1] + box[3] / 2})"` : '';
    svgEl.innerHTML = `<g ${turn}>${v.body}</g>`;
    // sombra del tablero y trazo a mano
    const base = svgEl.querySelector('rect');
    if (base && +base.getAttribute('width') > box[2] * .8) {
      const shade = base.cloneNode();
      shade.removeAttribute('data-c');
      for (const [name, value] of [['fill', '#0005'], ['stroke', 'none'], ['transform', `translate(${box[2] / 90} ${box[2] / 45})`]]) shade.setAttribute(name, value);
      base.before(shade);
    }
    sketchShapes(svgEl, box[2]);
    if (data.flipped) svgEl.querySelectorAll('text').forEach(t => t.setAttribute('transform', `rotate(180 ${t.getAttribute('x')} ${t.getAttribute('y')})`));
    // encima: ícono de calidad, mejor jugada, pista y flechas propias
    const viewer = cpu() ? data.me : ui.as ?? s.turn;
    const at = (cell, mover) => spot(game.cell ? game.cell(cell, mover, s, viewer) : cell, box);
    const size = box[2] / 55;
    let out = '';
    if (settings.comments && entry?.k != null) {
      const t = at(entry.to, entry.p);
      if (t) out += badge(entry.k).replace('class="badge"', `x="${t.x + t.w * .08}" y="${t.y - t.h * .6}" width="${box[2] / 19}" height="${box[2] / 19}"`);
    }
    if (ended() && entry?.best) out += arrow(at(entry.best.from, entry.p), at(entry.best.to, entry.p), '#3fbf57', size);
    if (hint && view === null) out += arrow(at(hint.from, hint.p), at(hint.to, hint.p), '#8fce3c', size);
    out += data.arrows.map(([a, b]) => arrow(spot(a, box), spot(b, box), '#f2a33a', size)).join('');
    svgEl.insertAdjacentHTML('beforeend', `<g pointer-events="none">${out}</g>`);
  }

  function drawInfo() {
    const game = g(), end = ended(), n = shownPly(), s = shownState(), entry = n ? data.log[n - 1] : null;
    $('g-title').textContent = game.title;
    $('g-help').textContent = game.help;
    const rivalSide = cpu() ? 1 - data.me : 1;
    $('g-rival').textContent = cpu() ? (data.level === 3 ? 'Máximo' : 'Ordenador') : 'En persona';
    $('g-elo').textContent = cpu() ? (data.level === 3 ? game.engineName || '' : NAMES[data.level]) : '2 jugadores';
    $('g-status').textContent = end || (view !== null ? 'Revisando jugadas' : note || data.state.msg ||
      (data.state.placing ? 'Coloca tus naves' : !cpu() ? 'Turno: ' + game.players[game.turn(data.state)] : cpuTurn() ? 'Pensando…' : 'Tu turno'));
    $('g-info').textContent = [0, 1].map(p => who(p) + ': ' + game.info(s, p)).join('  ·  ');

    // barra de ventaja
    $('g-bar').style.display = settings.evalbar ? '' : 'none';
    const light = game.light || 0, win = winner();
    let p0, label;
    if (n === data.log.length && end) { p0 = win === 0 ? 100 : win === 1 ? 0 : 50; label = win === null || win === undefined ? 'Tablas' : 'Ganan: ' + who(win); }
    else if (game.adv) {
      const a = s.placing ? 0 : game.adv(s), shown = light ? -a : a;
      p0 = 100 / (1 + Math.exp(-a / game.scale)); label = (shown > 0 ? '+' : '') + shown.toFixed(1);
    } else {
      p0 = entry?.p0 ?? 50; label = entry && entry.p0 === undefined ? '…' : Math.round(light ? 100 - p0 : p0) + '%';
    }
    $('g-fill').style.width = (light ? 100 - p0 : p0) + '%';
    $('g-eval').textContent = label;

    // última jugada calificada
    let j = n - 1;
    if (!end) while (j >= 0 && cpu() && data.log[j].p !== data.me) j--;
    const e = settings.comments && j >= 0 ? data.log[j] : null;
    const grade = e && e.k != null ? GRADES[e.k] : null;
    $('g-left').innerHTML = !e ? '' : `${Math.floor(j / 2) + 1}. ${e.text} ${grade ? badge(e.k) + ` <b style="color:${grade[1]}">${grade[0]}</b>` : judging && j === data.log.length - 1 ? '<b>Analizando…</b>' : ''}`;
    $('g-right').innerHTML = grade && e.bestText && e.k > 2 ? `${e.bestText} era <b>Mejor</b>` : '';

    const strip = $('g-strip');
    strip.innerHTML = data.log.map((m, i) => {
      const c = (settings.comments || end) && m.k != null ? GRADES[m.k][1] : null;
      return (i % 2 ? '' : `<em>${i / 2 + 1}.</em>`) + `<span data-n="${i + 1}" class="${i + 1 === n ? 'on' : ''}"${c ? ` style="background:${c};color:#1c120b"` : ''}>${m.text}</span>`;
    }).join('');
    strip.querySelector('.on')?.scrollIntoView({ block: 'nearest', inline: 'center' });

    $('g-nav').style.display = end ? '' : 'none';
    $('g-buttons').style.display = end ? 'none' : '';
    $('g-current').textContent = n ? Math.ceil(n / 2) + (n % 2 ? '. ' : '… ') + data.log[n - 1].text : 'Inicio';
    $('g-resign').disabled = !data.log.length;
    $('g-resign-icon').textContent = end ? '★' : '⚑';
    $('g-resign-text').textContent = end ? 'Resumen' : 'Rendirse';
    $('g-hint').disabled = !settings.hints || !!end;
    // los botones no desaparecen cuando no se pueden usar: se apagan, para que nada se mueva
    const list = game.buttons?.(data.state, ui) || [];
    const usable = !end && view === null && !cpuTurn() && !judging && list.length > 0;
    if (usable) lastButtons = list;
    $('g-buttons').innerHTML = (usable || !lastButtons.length ? list : lastButtons)
      .map(([key, text]) => `<button data-b="${key}"${usable ? '' : ' disabled'}>${text}</button>`).join('');
    drawClocks(rivalSide);
  }

  function drawClocks(rival = cpu() ? 1 - data.me : 1) {
    const fmt = ms => { const t = Math.ceil(ms / 1000); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
    for (const [el, p] of [['g-top', rival], ['g-bottom', 1 - rival]]) {
      $(el).textContent = data.clock ? fmt(data.clock.t[p]) : '';
      $(el).classList.toggle('on', !ended() && data.log.length > 0 && g().turn(data.state) === p);
    }
  }

  function draw() {
    if (!id || !playing()) return;
    if (!$('cover').classList.contains('on')) drawBoard();
    drawInfo();
    checkEnd();
  }

  // ---------- Resumen ----------
  function renderSummary() {
    const win = winner(), decided = win === 0 || win === 1;
    $('sum-logo').src = 'logo_' + settings.icon + '.png';
    $('sum-title').textContent = !decided ? 'Tablas' : !cpu() ? 'Ganan: ' + g().players[win] : win === data.me ? '¡Ganaste!' : 'Ganó el ordenador';
    $('sum-reason').textContent = ended() + ' · ' + Math.ceil(data.log.length / 2) + ' jugadas';
    const sides = cpu() ? [data.me, 1 - data.me] : [0, 1];
    const [a, b] = sides.map(p => {
      const list = data.log.filter(m => m.p === p && m.k != null);
      const total = list.reduce((sum, m) => sum + ([0, 1, 2, 5].includes(m.k) ? 100 : Math.max(0, Math.min(100, 103.17 * Math.exp(-0.04354 * m.loss) - 3.17))), 0);
      return { accuracy: list.length ? Math.round(total / list.length) + '%' : '–', count: k => list.filter(m => m.k === k).length };
    });
    const row = (label, x, y) => `<tr><td>${label}</td><td>${x}</td><td>${y}</td></tr>`;
    // "Brillante" y "Teoría" solo existen en ajedrez
    $('sum-stats').innerHTML = `<table><tr><th></th><th>${who(sides[0])}</th><th>${who(sides[1])}</th></tr>` + row('Precisión', a.accuracy, b.accuracy) +
      GRADES.map(([label], k) => k === 0 || k === 5 ? '' : row(badge(k) + label, a.count(k), b.count(k))).join('') + '</table>';
  }
  function showSummary() {
    closeAll();
    $('sum-save').textContent = 'Guardar partida';
    renderSummary();
    open('summary');
  }
  // Abre el resumen una sola vez al terminar (después de calificar la última jugada)
  function checkEnd() {
    if ($('summary').classList.contains('on')) return renderSummary();
    if (data.shown || judging || !ended() || !data.log.length) return;
    data.shown = true;
    persist();
    showSummary();
  }

  // ---------- Jugadas ----------
  function commit(next) {
    const before = data.state, game = g(), p = game.turn(before);
    const step = game.describe(before, next);
    // backgammon: recuerda cómo estaba al tirar los dados para calificar el turno completo
    if (next.dice?.length && !before.dice?.length) data.turnStart = next;
    data.state = next; ui.sel = -1; hint = null; note = ''; data.arrows = [];
    let entry = null;
    if (step && !data.first) data.first = snap(before);
    if (game.perTurn) {
      if (step) data.part.push(step);
      if (game.turn(next) !== p || game.over(next)) {
        const last = data.part[data.part.length - 1];
        data.first ||= snap(before);
        entry = { p, text: data.part.map(x => x.text).join(' ') || 'pasa', from: last?.from, to: last?.to };
        data.part = [];
      } else data.turnProgress = true;
    } else if (step) entry = { p, ...step };
    if (entry) {
      entry.s = snap(next);
      data.log.push(entry);
      if (data.clock && data.log.length > 1) data.clock.t[p] += data.clock.inc;
    }
    persist();
    if (entry) judge(entry, before, next, data.turnStart);
    draw();
    if (game.handoff && !cpu() && game.turn(next) !== p && !ended()) {
      // se muestra el resultado del disparo antes de tapar las naves
      cover((next.msg ? next.msg + ' ' : '') + 'Pasa el teléfono: turno de ' + game.players[next.turn]);
    }
    schedule();
  }

  // Califica la jugada; el ordenador espera a que termine
  function judge(entry, before, next, turnStart) {
    const game = g(), mine = session;
    judging = true;
    new Promise(r => setTimeout(r, 40))
      .then(() => mine === session ? game.rate(before, next, turnStart) : null)
      .catch(() => null)
      .then(r => {
        if (mine !== session) return;
        judging = false;
        if (r) {
          const i = data.log.indexOf(entry);
          entry.loss = r.loss;
          entry.k = classify({ ...r, prevLoss: data.log[i - 1]?.loss });
          if (r.p0 !== undefined) entry.p0 = r.p0;
          if (r.top?.text) entry.bestText = r.top.text;
          if (r.top?.s) {
            const best = game.describe(before, r.top.s);
            if (best) { entry.bestText = best.text; if (!r.best) entry.best = { from: best.from, to: best.to }; }
          }
          persist();
        }
        draw(); schedule();
      });
  }

  // El ordenador juega con una pequeña pausa para que se vea cada paso
  function schedule() {
    if (timer || judging || !id || !playing() || !cpuTurn() || ended()) return;
    const mine = ++turnId;
    timer = setTimeout(async () => {
      const alive = () => mine === turnId && playing() && cpuTurn() && !ended();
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

  // El reloj corre desde la primera jugada
  let tickAt = Date.now();
  setInterval(() => {
    const now = Date.now(), delta = now - tickAt;
    tickAt = now;
    if (!id || !data?.clock || !playing() || !data.log.length || ended() || document.hidden || $('cover').classList.contains('on')) return;
    const p = g().turn(data.state);
    data.clock.t[p] = Math.max(0, data.clock.t[p] - delta);
    if (!data.clock.t[p]) finish('Se acabó el tiempo', 1 - p);
    else drawClocks();
    persist();
  }, 200);
  document.addEventListener('visibilitychange', () => { tickAt = Date.now(); });

  function finish(reason, won) {
    clearTimeout(timer); timer = null; turnId++; hint = null;
    data.ended = reason + ': ganan ' + g().players[won].toLowerCase(); data.won = won;
    $('cover').classList.remove('on');
    persist(); draw();
  }

  function goTo(n) {
    if (!ended() || !data.log.length) return; // volver atrás solo al terminar
    view = n >= data.log.length ? null : Math.max(0, n);
    hint = null; ui.sel = -1; draw();
  }

  // ---------- Partidas guardadas ----------
  const saved = () => read('saved-' + id, []);
  function store() {
    const name = new Date().toLocaleString('es-CO', { dateStyle: 'short', timeStyle: 'short' }) + ' · ' + data.log.length + ' jugadas';
    return write('saved-' + id, [{ name, data }, ...saved()]);
  }
  function renderList() {
    const games = saved(), list = $('list');
    list.innerHTML = games.length ? '' : '<p>Todavía no hay partidas guardadas.</p>';
    games.forEach((item, i) => {
      const row = document.createElement('div');
      row.className = 'game';
      row.innerHTML = '<span></span><button>Abrir</button><button>Borrar</button>';
      row.children[0].textContent = item.name;
      row.children[1].onclick = () => { closeAll(); load(item.data); };
      row.children[2].onclick = () => {
        if (!confirm('¿Borrar esta partida?')) return;
        games.splice(i, 1); write('saved-' + id, games); renderList();
      };
      list.appendChild(row);
    });
  }

  // Lo que usan las pantallas compartidas con el ajedrez
  window.boardGame = {
    get players() { return g().players; },
    draw, store, games: renderList,
    restart() {
      if (data.log.length && !ended() && !confirm('¿Empezar otra partida? La actual se pierde si no la guardaste.')) return;
      closeAll(); start();
    },
    again() { closeAll(); start(data.mode, data.level); },
    save() { const ok = store(); closeAll(); note = ok ? 'Partida guardada' : 'No se pudo guardar'; drawInfo(); },
    review() { goTo(0); },
    copy() {
      const text = data.log.map((m, i) => (i % 2 ? '' : i / 2 + 1 + '. ') + m.text).join(' ');
      if (native) native.copy(text); else navigator.clipboard?.writeText(text);
    }
  };

  // ---------- Toques ----------
  const cellAt = e => document.elementFromPoint(e.clientX, e.clientY)?.closest('#g-board [data-c]')?.dataset.c;
  function toggleArrow(a, b) {
    const i = data.arrows.findIndex(([x, y]) => x === a && y === b);
    if (i < 0) data.arrows.push([a, b]); else data.arrows.splice(i, 1);
    persist(); dragFrom = null; draw();
  }
  $('g-board').onpointerdown = e => {
    const c = drawing ? cellAt(e) : undefined;
    if (c === undefined) return;
    e.target.releasePointerCapture?.(e.pointerId);
    if (dragFrom !== null && dragFrom !== c) toggleArrow(dragFrom, c); else dragFrom = c;
  };
  $('g-board').onpointerup = e => {
    const c = drawing ? cellAt(e) : undefined;
    if (c !== undefined && dragFrom !== null && dragFrom !== c) toggleArrow(dragFrom, c);
  };
  $('g-board').onclick = e => {
    const cell = e.target.closest('[data-c]');
    if (drawing || !cell || view !== null || judging || cpuTurn() || ended()) return;
    const next = g().click(data.state, cell.dataset.c, ui);
    if (next) commit(next); else draw();
  };
  $('g-buttons').onclick = e => {
    const key = e.target.dataset.b;
    if (!key || judging || cpuTurn()) return;
    ui.cpu = cpu(); ui.me = data.me;
    const next = g().press(data.state, key, ui);
    if (!next) return draw();
    if (key === 'size') { data.state = next; data.log = []; data.first = null; data.arrows = []; persist(); draw(); schedule(); }
    else if (['random', 'clear'].includes(key)) { data.state = next; persist(); draw(); }
    else commit(next);
  };
  $('g-draw').onclick = () => { drawing = !drawing; dragFrom = null; ui.sel = -1; $('g-draw').classList.toggle('on', drawing); draw(); };
  $('g-clear').onclick = () => { data.arrows = []; dragFrom = null; persist(); draw(); };
  $('g-flip').onclick = () => { data.flipped = !data.flipped; persist(); draw(); };
  $('g-prev').onclick = () => goTo(shownPly() - 1);
  $('g-next').onclick = () => goTo(shownPly() + 1);
  $('g-strip').onclick = e => { if (e.target.dataset.n) goTo(+e.target.dataset.n); };
  $('g-settings').onclick = () => $('open-settings').click();
  $('g-options').onclick = () => { $('copy').textContent = 'Copiar jugadas'; open('options'); };
  $('g-resign').onclick = () => {
    if (ended()) return showSummary();
    if (!confirm('¿Seguro que quieres rendirte?')) return;
    const loser = cpu() ? data.me : g().turn(data.state);
    finish('Rendición', 1 - loser);
  };
  $('g-hint').onclick = () => {
    const s = data.state;
    if (hinting || judging || cpuTurn() || view !== null || ended()) return;
    if (s.placing || (g().perTurn && !s.dice.length)) { note = s.placing ? 'Primero coloca tus naves' : 'Primero tira los dados'; return drawInfo(); }
    const game = g(), mine = session, p = game.turn(s);
    hinting = true; note = 'Buscando pista…'; drawInfo();
    setTimeout(async () => {
      let next;
      try { next = await game.max(s); }
      catch (e) { if (mine === session) next = game.ai(s, 2); }
      if (mine !== session) return;
      hinting = false; note = '';
      const step = next && s === data.state ? game.describe(s, next) : null;
      if (step) { hint = { ...step, p }; note = 'Pista: ' + step.text; }
      draw();
    }, 40);
  };
  $('cover-ok').onclick = () => { $('cover').classList.remove('on'); draw(); };

  function openGame(key) {
    if (key === 'entrenar') return openTraining();
    if (key === 'ajedrez') { home.classList.remove('on'); render(); pump(); return; }
    id = key; reset();
    open('play');
    const last = read('juego-' + id, null);
    if (last?.log && !(last.ended || g().over(last.state))) load(last); else start();
  }

  $('tiles').innerHTML = TILES.map(([key, name, a, b, art]) => `<button data-g="${key}" style="--a:${a};--b:${b}">${svg(key, art)}<span>${name}</span></button>`).join('');
  const markLevel = () => document.querySelectorAll('[data-l]').forEach(b => b.classList.toggle('chosen', +b.dataset.l === level));
  $('levels').onclick = $('new-levels').onclick = e => {
    if (!e.target.dataset.l) return;
    level = +e.target.dataset.l; write('dificultad', level); markLevel();
    // en ajedrez la dificultad fija el nivel de Stockfish (se puede afinar en Ajustes)
    settings.level = [1320, 2000, 2600, 3200][level];
    if (level === 3) { settings.think = '5000'; send('setoption name Hash value 256'); }
    remember(); render();
  };
  markLevel();
  $('tiles').onclick = e => { const b = e.target.closest('[data-g]'); if (b) openGame(b.dataset.g); };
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
