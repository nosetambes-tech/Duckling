// Juegos cortos de memoria y reflejos
(() => {
  const area = () => $('m-area');
  let game = null, token = 0;
  let records = read('records', {});

  const alive = mine => mine === token && $('mini').classList.contains('on');
  // Ejecuta algo después, salvo que ya se haya salido del juego o empezado otro
  function after(ms, fn) {
    const mine = token;
    setTimeout(() => { if (alive(mine)) fn(); }, ms);
  }
  const shuffle = list => { for (let i = list.length - 1; i; i--) { const j = Math.random() * (i + 1) | 0; [list[i], list[j]] = [list[j], list[i]]; } return list; };
  const secs = ms => (ms / 1000).toFixed(1) + ' s';

  function say(message, mood = '') {
    $('m-say').textContent = message;
    const other = $('m-mood');
    if (mood && other.getAttribute('src') !== `patos/${mood}.png`) other.src = `patos/${mood}.png`;
    other.className = mood;
    other.parentNode.classList.toggle('with-mood', !!mood);
  }
  const info = text => $('m-info').textContent = text;
  const recordText = () => records[game.id] === undefined ? 'Sin récord todavía' : 'Récord: ' + game.show(records[game.id]);
  // Termina la partida y guarda el récord (low: gana el número más bajo)
  function end(score, message) {
    const old = records[game.id], best = old === undefined || (game.low ? score < old : score > old);
    if (best && (game.low || score > 0)) { records[game.id] = score; write('records', records); }
    token++;
    say(message + (best && old !== undefined ? ' ¡Nuevo récord!' : ''), best ? 'feliz' : 'triste');
    info(recordText());
    $('m-start').textContent = 'Jugar otra vez';
    $('m-start').style.display = '';
  }
  function cells(count, columns, html = () => '') {
    area().innerHTML = `<div class="m-grid" style="--cols:${columns}">${Array.from({ length: count }, (_, i) => `<button data-i="${i}">${html(i)}</button>`).join('')}</div>`;
    return [...area().querySelectorAll('button')];
  }
  const tap = fn => area().onpointerdown = e => { const b = e.target.closest('button'); if (b) fn(+b.dataset.i, b); };

  // ---------- Memoria ----------
  function pairs() {
    const faces = ['K', 'Q', 'r', 'n'].map(piece).concat(['pato', 'feliz', 'triste'].map(n => `<img src="patos/${n}.png" alt="">`), piece('b'));
    const deck = shuffle([...faces.keys(), ...faces.keys()]);
    let open = [], found = 0, moves = 0;
    const list = cells(16, 4, () => '');
    info('Intentos: 0');
    say('Voltea dos cartas iguales.');
    tap((i, b) => {
      if (open.length === 2 || b.classList.contains('up')) return;
      b.innerHTML = faces[deck[i]];
      b.classList.add('up');
      open.push(i);
      if (open.length < 2) return;
      info('Intentos: ' + ++moves);
      const [x, y] = open;
      if (deck[x] === deck[y]) {
        open = [];
        list[x].classList.add('good'); list[y].classList.add('good');
        if (++found === faces.length) end(moves, `¡Todas! En ${moves} intentos.`);
      } else after(800, () => {
        for (const k of open) { list[k].innerHTML = ''; list[k].classList.remove('up'); }
        open = [];
      });
    });
  }

  function sequence() {
    const colors = ['#e5484d', '#3b82f6', '#2aa98a', '#f7c031'];
    const list = cells(4, 2);
    list.forEach((b, i) => b.style.setProperty('--c', colors[i]));
    area().firstChild.classList.add('pads');
    const order = [];
    let pos = 0, turn = false;
    const light = i => { list[i].classList.add('lit'); after(300, () => list[i].classList.remove('lit')); };
    function round() {
      turn = false; pos = 0;
      order.push(Math.random() * 4 | 0);
      info('Ronda ' + order.length);
      say('Mira bien…');
      order.forEach((i, k) => after(600 + k * 500, () => light(i)));
      after(600 + order.length * 500, () => { turn = true; say('Ahora repite.'); });
    }
    tap(i => {
      if (!turn) return;
      light(i);
      if (i !== order[pos]) return end(order.length - 1, `Fallaste. Recordaste ${order.length - 1}.`);
      if (++pos === order.length) { turn = false; say('¡Bien!', 'feliz'); after(800, round); }
    });
    round();
  }

  function digits() {
    let length = 3;
    function round() {
      const number = Array.from({ length }, (_, i) => Math.random() * (i ? 10 : 9) + (i ? 0 : 1) | 0).join('');
      let typed = '';
      info(`${length} cifras`);
      say('Memoriza el número.');
      area().onpointerdown = null;
      area().innerHTML = `<div class="m-big">${number}</div>`;
      after(800 + length * 550, () => {
        say('Escríbelo.');
        area().innerHTML = '<div class="m-big" id="m-typed">&nbsp;</div>';
        const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', '✓'];
        area().insertAdjacentHTML('beforeend', `<div class="m-grid keys" style="--cols:3">${keys.map((k, i) => `<button data-i="${i}">${k}</button>`).join('')}</div>`);
        tap(i => {
          if (keys[i] === '✓') {
            area().onpointerdown = null;
            if (typed !== number) return end(length - 1 > 2 ? length - 1 : 0, `Era ${number}.`);
            say('¡Correcto!', 'feliz'); length++; return after(900, round);
          }
          typed = keys[i] === '⌫' ? typed.slice(0, -1) : (typed + keys[i]).slice(0, length);
          $('m-typed').textContent = typed || '\u00a0';
        });
      });
    }
    round();
  }

  function squares() {
    let level = 1, lives = 3;
    function round() {
      const count = level + 2, side = level < 4 ? 4 : level < 8 ? 5 : 6;
      const list = cells(side * side, side), lit = new Set(shuffle([...list.keys()]).slice(0, count));
      let ready = false, hits = 0;
      info(`Nivel ${level} · Vidas: ${'♥'.repeat(lives)}`);
      say('Recuerda las casillas encendidas.');
      after(400, () => lit.forEach(i => list[i].classList.add('lit')));
      after(1200 + count * 150, () => { lit.forEach(i => list[i].classList.remove('lit')); ready = true; say(`Toca las ${count} casillas.`); });
      tap((i, b) => {
        if (!ready || b.classList.contains('good') || b.classList.contains('bad')) return;
        if (lit.has(i)) {
          b.classList.add('good');
          if (++hits === count) { ready = false; say('¡Muy bien!', 'feliz'); level++; after(900, round); }
          return;
        }
        b.classList.add('bad');
        ready = false;
        lives--;
        lit.forEach(k => list[k].classList.add('lit'));
        if (!lives) return end(level - 1, `Llegaste al nivel ${level}.`);
        say('Esa no era.', 'triste');
        after(1400, round);
      });
    }
    round();
  }

  // ---------- Reflejos ----------
  function reaction() {
    const times = [];
    function round() {
      let green = 0, waiting = true;
      const mine = ++token;
      area().innerHTML = '<button class="m-light">Espera…</button>';
      const light = area().firstChild;
      info(`Intento ${times.length + 1} de 5`);
      say('Toca apenas se ponga verde.');
      setTimeout(() => {
        if (!alive(mine) || !waiting) return;
        green = performance.now(); light.classList.add('go'); light.textContent = '¡YA!';
      }, 1200 + Math.random() * 2800);
      area().onpointerdown = () => {
        if (!waiting) return;
        waiting = false;
        if (!green) { say('¡Muy pronto! Repite.', 'triste'); light.textContent = 'Muy pronto'; return after(1100, round); }
        const ms = Math.round(performance.now() - green);
        times.push(ms);
        light.textContent = ms + ' ms';
        if (times.length < 5) { say('¡Bien!', 'feliz'); return after(1100, round); }
        const mean = Math.round(times.reduce((a, b) => a + b) / 5);
        area().onpointerdown = null;
        end(mean, `Tu promedio: ${mean} ms.`);
      };
    }
    round();
  }

  // Cuenta regresiva de 30 segundos
  function clock(update, done) {
    const limit = performance.now() + 30000;
    (function tick() {
      const left = Math.ceil((limit - performance.now()) / 1000);
      if (left <= 0) return done();
      update(left);
      after(200, tick);
    })();
  }

  function whack() {
    const list = cells(9, 3);
    let score = 0, current = -1, bad = false, left = 30;
    const show = () => info(`Tiempo: ${left} · Puntos: ${score}`);
    function pop() {
      if (current >= 0) list[current].innerHTML = '';
      let next; do next = Math.random() * 9 | 0; while (next === current);
      current = next; bad = Math.random() < .25;
      list[current].innerHTML = `<img src="patos/${bad ? 'triste' : 'pato'}.png" alt="">`;
      after(Math.max(520, 950 - score * 15), pop);
    }
    say('Toca al pato. ¡Al triste no!');
    tap(i => {
      if (i !== current || !list[i].innerHTML) return;
      score = Math.max(0, score + (bad ? -2 : 1));
      say(bad ? '¡Ese estaba triste!' : '¡Bien!', bad ? 'triste' : 'feliz');
      list[i].innerHTML = '';
      show();
    });
    clock(s => { left = s; show(); }, () => { list.forEach(b => b.innerHTML = ''); area().onpointerdown = null; end(score, `Conseguiste ${score} puntos.`); });
    pop();
  }

  function inOrder() {
    const numbers = shuffle(Array.from({ length: 25 }, (_, i) => i + 1));
    cells(25, 5, i => numbers[i]);
    const began = performance.now();
    let next = 1;
    say('Toca los números del 1 al 25, en orden.');
    (function tick() { info(`Busca el ${next} · ${secs(performance.now() - began)}`); after(100, tick); })();
    tap((i, b) => {
      if (numbers[i] !== next) return;
      b.classList.add('good');
      if (next++ < 25) return;
      area().onpointerdown = null;
      const time = Math.round(performance.now() - began);
      end(time, `¡Listo en ${secs(time)}!`);
    });
  }

  function stroop() {
    const colors = [['ROJO', '#e5484d'], ['AZUL', '#3b82f6'], ['VERDE', '#35a852'], ['AMARILLO', '#f7c031']];
    let score = 0, left = 30, ink = 0;
    area().innerHTML = '<div class="m-big" id="m-word"></div><div class="m-grid answers" style="--cols:2">' +
      colors.map(([name], i) => `<button data-i="${i}">${name}</button>`).join('') + '</div>';
    const show = () => info(`Tiempo: ${left} · Puntos: ${score}`);
    function next() {
      ink = Math.random() * 4 | 0;
      const word = Math.random() < .25 ? ink : (ink + 1 + (Math.random() * 3 | 0)) % 4;
      $('m-word').textContent = colors[word][0];
      $('m-word').style.color = colors[ink][1];
    }
    say('Responde el COLOR de las letras, no lo que dice.');
    tap(i => {
      score = Math.max(0, score + (i === ink ? 1 : -1));
      say(i === ink ? '¡Bien!' : 'Mira el color de las letras.', i === ink ? 'feliz' : 'triste');
      show(); next();
    });
    clock(s => { left = s; show(); }, () => { area().onpointerdown = null; end(score, `Conseguiste ${score} puntos.`); });
    next();
  }

  const card = (x, y, fill) => rect(x, y, 36, 46, fill, 'rx="7" stroke="var(--ink)" stroke-width="3"');
  const MINIS = [
    { id: 'parejas', group: 'memoria', name: 'Parejas', a: '#d9668f', b: '#8a2f55', run: pairs, low: true, show: v => v + ' intentos',
      help: 'Encuentra las 8 parejas en los menos intentos posibles.', art: card(10, 20, 'url(#white)') + card(54, 34, 'url(#gold)') },
    { id: 'secuencia', group: 'memoria', name: 'Secuencia', a: '#4f8fd0', b: '#23508a', run: sequence, show: v => v + ' seguidos',
      help: 'Repite las luces en el mismo orden. Cada ronda hay una más.',
      art: [[30, 30, '#e5484d'], [70, 30, '#3b82f6'], [30, 70, '#2aa98a'], [70, 70, '#f7c031']].map(([x, y, c]) => circle(x, y, 18, c, 'stroke="var(--ink)" stroke-width="3"')).join('') },
    { id: 'numeros', group: 'memoria', name: 'Números', a: '#c98a2e', b: '#7d5212', run: digits, show: v => v + ' cifras',
      help: 'Memoriza el número y escríbelo. Cada vez es más largo.', art: rect(8, 26, 84, 48, 'url(#white)', 'rx="10" stroke="var(--ink)" stroke-width="3"') + text(50, 62, '729', 32, 'var(--ink)') },
    { id: 'casillas', group: 'memoria', name: 'Casillas', a: '#3aa39a', b: '#16605a', run: squares, show: v => 'nivel ' + v,
      help: 'Recuerda qué casillas se encendieron.',
      art: Array.from({ length: 9 }, (_, i) => rect(14 + i % 3 * 26, 14 + (i / 3 | 0) * 26, 22, 22, [0, 4, 5].includes(i) ? 'url(#gold)' : 'url(#white)', 'rx="5" stroke="var(--ink)" stroke-width="3"')).join('') },
    { id: 'reaccion', group: 'reflejos', name: 'Reacción', a: '#62a83c', b: '#2f6318', run: reaction, low: true, show: v => v + ' ms',
      help: 'Espera el verde y toca lo más rápido que puedas.', art: '<path d="M56 6L22 56h22l-6 38 40-54H54z" fill="url(#gold)" stroke="var(--ink)" stroke-width="4" stroke-linejoin="round"/>' },
    { id: 'atrapa', group: 'reflejos', name: 'Atrapa al pato', a: '#8a6bd1', b: '#48308a', run: whack, show: v => v + ' puntos',
      help: 'Tienes 30 segundos para atrapar patos. No toques al triste.', art: '<image href="patos/pato.png" x="12" y="4" width="76" height="94"/>' },
    { id: 'orden', group: 'reflejos', name: 'Del 1 al 25', a: '#d5703c', b: '#8a3a12', run: inOrder, low: true, show: secs,
      help: 'Encuentra y toca los números en orden lo más rápido posible.',
      art: [[14, 14, 1], [54, 14, 2], [14, 54, 3], [54, 54, 4]].map(([x, y, n]) => rect(x, y, 32, 32, 'url(#white)', 'rx="6" stroke="var(--ink)" stroke-width="3"') + text(x + 16, y + 24, n, 22, 'var(--ink)')).join('') },
    { id: 'colores', group: 'reflejos', name: 'Colores locos', a: '#d04f4a', b: '#7d201d', run: stroop, show: v => v + ' puntos',
      help: 'Toca el color con el que está escrita la palabra, no lo que dice.',
      art: rect(8, 20, 84, 60, 'url(#white)', 'rx="10" stroke="var(--ink)" stroke-width="3"') + text(50, 47, 'ROJO', 24, '#3b82f6') + text(50, 72, 'AZUL', 24, '#35a852') }
  ];

  function openMini(id) {
    game = MINIS.find(m => m.id === id);
    token++;
    open('mini');
    $('m-title').textContent = game.name;
    area().onpointerdown = null;
    area().innerHTML = `<svg viewBox="0 0 100 100">${game.art}</svg>`;
    say(game.help);
    info(recordText());
    $('m-start').textContent = 'Empezar';
    $('m-start').style.display = '';
  }
  $('m-start').onclick = () => {
    token++;
    $('m-start').style.display = 'none';
    game.run();
  };
  for (const group of ['memoria', 'reflejos']) {
    $(group).innerHTML = MINIS.filter(m => m.group === group).map(m => `<button data-m="${m.id}" style="--a:${m.a};--b:${m.b}"><svg viewBox="0 0 100 100">${m.art}</svg><span>${m.name}</span></button>`).join('');
    $(group).onclick = e => { const b = e.target.closest('[data-m]'); if (b) openMini(b.dataset.m); };
  }
})();
