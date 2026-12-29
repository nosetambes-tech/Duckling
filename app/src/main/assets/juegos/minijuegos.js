// Juegos cortos de memoria y reflejos
(() => {
  const area = () => $('m-area');
  let game = null, token = 0;
  let records = read('records', {});
  const LEVELS = ['Fácil', 'Medio', 'Difícil', 'Máximo'];
  let level = read('nivel', 1);
  // Elige el valor que corresponde a la dificultad actual
  const by = (...values) => values[level];
  // Los récords de «Medio» conservan la clave que ya tenían
  const key = () => level === 1 ? game.id : game.id + ':' + level;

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
  const recordText = () => records[key()] === undefined ? `Sin récord en ${LEVELS[level]}` : `Récord en ${LEVELS[level]}: ${game.show(records[key()])}`;
  // Termina la partida y guarda el récord (low: gana el número más bajo)
  function end(score, message) {
    const old = records[key()], best = old === undefined || (game.low ? score < old : score > old);
    if (best && (game.low || score > 0)) { records[key()] = score; write('records', records); }
    token++;
    say(message + (best && old !== undefined ? ' ¡Nuevo récord!' : ''), best ? 'feliz' : 'triste');
    info(recordText());
    $('m-start').textContent = 'Jugar otra vez';
    showStart();
  }
  // Vuelve a mostrar el botón; espera un momento para que no se pulse sin querer
  function showStart() {
    stopPresses();
    const button = $('m-start');
    button.style.display = '';
    button.disabled = true;
    $('m-tray').querySelector('.m-mode')?.setAttribute('disabled', '');
    setTimeout(() => button.disabled = false, 700);
  }
  // En los juegos de acertar el momento sirve el botón de abajo o cualquier parte de la pantalla
  function presses(hit) {
    $('mini').classList.add('press');
    $('m-start').style.display = 'none'; // su sitio lo ocupa «¡Presiona!»
    $('mini').onpointerdown = e => { if (!e.target.closest('header, #m-levels, #m-start')) hit(); };
  }
  function stopPresses() {
    $('mini').classList.remove('press');
    $('mini').onpointerdown = null;
  }
  function cells(count, columns, html = () => '') {
    area().innerHTML = `<div class="m-grid" style="--cols:${columns};--rows:${Math.ceil(count / columns)}">${Array.from({ length: count }, (_, i) => `<button data-i="${i}">${html(i)}</button>`).join('')}</div>`;
    return [...area().querySelectorAll('button')];
  }
  const tap = fn => area().onpointerdown = e => { const b = e.target.closest('button'); if (b) fn(+b.dataset.i, b); };

  // ---------- Memoria ----------
  function pairs() {
    const duck = n => `<img src="patos/${n}.png" alt="">`;
    const faces = [piece('K'), duck('pato'), piece('r'), duck('feliz'), piece('n'), duck('triste'), piece('Q'), piece('b'), piece('R'), piece('p'), piece('N'), piece('q')].slice(0, by(6, 8, 10, 12));
    const deck = shuffle([...faces.keys(), ...faces.keys()]);
    let open = [], found = 0, moves = 0;
    const list = cells(deck.length, by(3, 4, 4, 4), () => '');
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
      } else after(by(1100, 800, 600, 400), () => {
        for (const k of open) { list[k].innerHTML = ''; list[k].classList.remove('up'); }
        open = [];
      });
    });
  }

  function sequence() {
    const colors = ['#e5484d', '#3b82f6', '#2aa98a', '#f7c031', '#8a6bd1', '#e8833a', '#d9668f', '#62a83c', '#8a8f99'];
    const size = by(4, 4, 6, 9), step = by(700, 500, 390, 290);
    const list = cells(size, size === 4 ? 2 : 3);
    list.forEach((b, i) => b.style.setProperty('--c', colors[i]));
    area().firstChild.classList.add('pads');
    const order = [];
    let pos = 0, turn = false;
    const light = i => { list[i].classList.add('lit'); after(step * .6, () => list[i].classList.remove('lit')); };
    function round() {
      turn = false; pos = 0;
      do order.push(Math.random() * size | 0); while (order.length < by(1, 1, 2, 3));
      info('Ronda ' + order.length);
      say('Mira bien…');
      order.forEach((i, k) => after(600 + k * step, () => light(i)));
      after(600 + order.length * step, () => { turn = true; say('Ahora repite.'); });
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
    const first = by(3, 4, 5, 6);
    let length = first;
    function round() {
      const number = Array.from({ length }, (_, i) => Math.random() * (i ? 10 : 9) + (i ? 0 : 1) | 0).join('');
      let typed = '';
      info(`${length} cifras`);
      say('Memoriza el número.');
      area().onpointerdown = null;
      area().innerHTML = `<div class="m-big">${number}</div>`;
      after(by(1200, 800, 600, 400) + length * by(700, 550, 400, 300), () => {
        say('Escríbelo.');
        area().innerHTML = '<div class="m-big" id="m-typed">&nbsp;</div>';
        const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', '✓'];
        area().insertAdjacentHTML('beforeend', `<div class="m-grid keys" style="--cols:3">${keys.map((k, i) => `<button data-i="${i}">${k}</button>`).join('')}</div>`);
        tap(i => {
          if (keys[i] === '✓') {
            area().onpointerdown = null;
            if (typed !== number) return end(length > first ? length - 1 : 0, `Era ${number}.`);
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
    let stage = 1, lives = by(5, 3, 3, 1);
    function round() {
      const count = stage + by(1, 2, 4, 6), side = count < 6 ? 4 : count < 10 ? 5 : 6;
      const list = cells(side * side, side), lit = new Set(shuffle([...list.keys()]).slice(0, count));
      let ready = false, hits = 0;
      info(`Nivel ${stage} · Vidas: ${'♥'.repeat(lives)}`);
      say('Recuerda las casillas encendidas.');
      after(400, () => lit.forEach(i => list[i].classList.add('lit')));
      after(by(1800, 1200, 900, 700) + count * 150, () => { lit.forEach(i => list[i].classList.remove('lit')); ready = true; say(`Toca las ${count} casillas.`); });
      tap((i, b) => {
        if (!ready || b.classList.contains('good') || b.classList.contains('bad')) return;
        if (lit.has(i)) {
          b.classList.add('good');
          if (++hits === count) { ready = false; say('¡Muy bien!', 'feliz'); stage++; after(900, round); }
          return;
        }
        b.classList.add('bad');
        ready = false;
        lives--;
        lit.forEach(k => list[k].classList.add('lit'));
        if (!lives) return end(stage - 1, `Llegaste al nivel ${stage}.`);
        say('Esa no era.', 'triste');
        after(1400, round);
      });
    }
    round();
  }

  // ---------- Reflejos ----------
  function reaction() {
    const times = [], decoys = by(0, 0, 1, 3);
    function round() {
      let green = 0, waiting = true;
      const mine = ++token;
      const still = () => alive(mine) && waiting;
      area().innerHTML = '<button class="m-light">Espera…</button>';
      const light = area().firstChild;
      info(`Intento ${times.length + 1} de 5`);
      say(decoys ? 'Toca solo con el VERDE. Los otros colores son trampa.' : 'Toca apenas se ponga verde.');
      let wait = by(900, 1200, 900, 700) + Math.random() * by(1500, 2800, 2000, 1500);
      // Colores trampa antes del verde
      for (let i = 0; i < decoys; i++) {
        const at = wait, trap = ['#3b82f6', '#f7c031', '#8a6bd1'][Math.random() * 3 | 0];
        setTimeout(() => { if (still()) { light.style.background = trap; light.textContent = 'No'; } }, at);
        setTimeout(() => { if (still()) { light.style.background = ''; light.textContent = 'Espera…'; } }, at + 450);
        wait += 900 + Math.random() * 900;
      }
      setTimeout(() => {
        if (!still()) return;
        green = performance.now(); light.style.background = ''; light.classList.add('go'); light.textContent = '¡YA!';
        // En las dificultades altas el verde dura poco
        if (level > 1) setTimeout(() => {
          if (!still()) return;
          waiting = false; light.textContent = 'Muy lento';
          say('¡Se fue el verde! Repite.', 'triste'); after(1100, round);
        }, by(0, 0, 600, 420));
      }, wait);
      presses(() => {
        if (!waiting) return;
        waiting = false;
        if (!green) { say('¡Muy pronto! Repite.', 'triste'); light.textContent = 'Muy pronto'; return after(1100, round); }
        const ms = Math.round(performance.now() - green);
        times.push(ms);
        light.textContent = ms + ' ms';
        if (times.length < 5) { say('¡Bien!', 'feliz'); return after(1100, round); }
        const mean = Math.round(times.reduce((a, b) => a + b) / 5);
        end(mean, `Tu promedio: ${mean} ms.`);
      });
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
    const size = by(9, 9, 16, 16);
    const list = cells(size, Math.sqrt(size));
    let score = 0, current = -1, bad = false, left = 30;
    const show = () => info(`Tiempo: ${left} · Puntos: ${score}`);
    function pop() {
      if (current >= 0) list[current].innerHTML = '';
      let next; do next = Math.random() * size | 0; while (next === current);
      current = next; bad = Math.random() < by(.15, .25, .35, .45);
      list[current].innerHTML = `<img src="patos/${bad ? 'triste' : 'pato'}.png" alt="">`;
      after(Math.max(by(850, 520, 430, 340), by(1350, 950, 750, 600) - score * 15), pop);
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
    const total = by(16, 25, 36, 49);
    const numbers = shuffle(Array.from({ length: total }, (_, i) => i + 1));
    cells(total, Math.sqrt(total), i => numbers[i]);
    const began = performance.now();
    let next = 1;
    say(`Toca los números del 1 al ${total}, en orden.`);
    (function tick() { info(`Busca el ${next} · ${secs(performance.now() - began)}`); after(100, tick); })();
    tap((i, b) => {
      if (numbers[i] !== next) return;
      b.classList.add('good');
      if (next++ < total) return;
      area().onpointerdown = null;
      const time = Math.round(performance.now() - began);
      end(time, `¡Listo en ${secs(time)}!`);
    });
  }

  function stroop() {
    const colors = [['ROJO', '#e5484d'], ['AZUL', '#3b82f6'], ['VERDE', '#35a852'], ['AMARILLO', '#f7c031'], ['MORADO', '#8a4bd1'], ['NARANJA', '#f07b16']].slice(0, by(4, 4, 5, 6));
    const size = colors.length, limit = by(0, 0, 2500, 1600);
    let word = 0;
    let score = 0, left = 30, ink = 0, turn = 0;
    area().innerHTML = '<div class="m-big" id="m-word"></div><div class="m-grid answers" style="--cols:2">' +
      colors.map(([name], i) => `<button data-i="${i}">${name}</button>`).join('') + '</div>';
    const show = () => info(`Tiempo: ${left} · Puntos: ${score}`);
    function next() {
      ink = Math.random() * size | 0;
      word = Math.random() < by(.5, .25, .15, .1) ? ink : (ink + 1 + (Math.random() * (size - 1) | 0)) % size;
      const mine = ++turn;
      if (limit) after(limit, () => {
        if (mine !== turn || !area().onpointerdown) return;
        score = Math.max(0, score - 1);
        say('¡Muy lento!', 'triste'); show(); next();
      });
      $('m-word').textContent = colors[word][0];
      $('m-word').style.color = colors[ink][1];
    }
    say('Responde el COLOR de las letras, no lo que dice.' + (limit ? ' ¡Rápido!' : ''));
    tap(i => {
      score = Math.max(0, score + (i === ink ? 1 : -1));
      say(i === ink ? '¡Bien!' : 'Mira el color de las letras.', i === ink ? 'feliz' : 'triste');
      show(); next();
    });
    clock(s => { left = s; show(); }, () => { area().onpointerdown = null; end(score, `Conseguiste ${score} puntos.`); });
    next();
  }

  function dial() {
    const size = by(60, 42, 28, 18), base = by(100, 150, 210, 280);
    let lives = by(5, 3, 3, 2), score = 0, angle = 0, speed = base, way = 1, target = 0, last = performance.now(), running = true;
    const at = (deg, r) => [150 + r * Math.sin(deg * Math.PI / 180), 150 - r * Math.cos(deg * Math.PI / 180)];
    area().innerHTML = `<svg class="m-dial" viewBox="0 0 300 300">
      <circle cx="150" cy="150" r="144" fill="#fff8e6" stroke="#2b2118" stroke-width="8"/>
      <path id="m-zone" fill="none" stroke="#35a852" stroke-width="22"/>
      <line id="m-hand" x1="150" y1="166" x2="150" y2="20" stroke="#e5484d" stroke-width="8" stroke-linecap="round"/>
      <circle cx="150" cy="150" r="13" fill="#f7c031" stroke="#2b2118" stroke-width="5"/></svg>`;
    const show = () => info(`Aciertos: ${score} · Vidas: ${'♥'.repeat(lives)}`);
    function place() {
      // La nueva zona queda por delante de la manecilla, para dar tiempo
      target = (angle + way * (110 + Math.random() * 200) + 720) % 360;
      const [x1, y1] = at(target - size / 2, 129), [x2, y2] = at(target + size / 2, 129);
      $('m-zone').setAttribute('d', `M${x1} ${y1}A129 129 0 0 1 ${x2} ${y2}`);
    }
    const mine = token;
    function spin(now) {
      if (!alive(mine) || !running) return;
      angle = (angle + way * speed * Math.min(now - last, 50) / 1000 + 360) % 360;
      last = now;
      $('m-hand').setAttribute('transform', `rotate(${angle} 150 150)`);
      requestAnimationFrame(spin);
    }
    say('Toca cuando la manecilla roja pase por la zona verde.');
    show(); place();
    requestAnimationFrame(spin);
    presses(() => {
      if (!running) return;
      const off = Math.abs((angle - target + 540) % 360 - 180);
      if (off <= size / 2 + 2) {
        score++;
        say(off <= size / 6 ? '¡Perfecto!' : '¡Bien!', 'feliz');
        speed = Math.min(base * 1.8, base + score * base * .04);
        if (level > 1) way = -way;
        place();
      } else {
        lives--;
        say('¡Fallaste!', 'triste');
        if (!lives) {
          running = false; show();
          return end(score, `Acertaste ${score} veces.`);
        }
      }
      show();
    });
  }

  // La marca va y viene por la raya; hay que tocar cuando pase por el punto verde
  function line() {
    const size = by(16, 10, 6, 3.5), base = by(50, 75, 110, 150);
    let lives = by(5, 3, 3, 2), score = 0, pos = 0, speed = base, way = 1, target = 0, last = performance.now(), running = true;
    area().innerHTML = '<div class="m-track"><div class="m-line"><div id="m-spot"></div><div id="m-mark"></div></div></div>';
    const show = () => info(`Aciertos: ${score} · Vidas: ${'♥'.repeat(lives)}`);
    function place() {
      // El nuevo punto queda lejos de la marca, para dar tiempo
      do target = 8 + Math.random() * 84; while (Math.abs(target - pos) < 30);
      $('m-spot').style.left = target - size / 2 + '%';
      $('m-spot').style.width = size + '%';
    }
    const mine = token;
    function move(now) {
      if (!alive(mine) || !running) return;
      pos += way * speed * Math.min(now - last, 50) / 1000;
      last = now;
      if (pos >= 100) { pos = 200 - pos; way = -1; }
      if (pos <= 0) { pos = -pos; way = 1; }
      $('m-mark').style.left = pos + '%';
      requestAnimationFrame(move);
    }
    say('Toca cuando la marca roja pase por el punto verde.');
    show(); place();
    requestAnimationFrame(move);
    presses(() => {
      if (!running) return;
      const off = Math.abs(pos - target);
      if (off <= size / 2 + .8) {
        score++;
        say(off <= size / 6 ? '¡Perfecto!' : '¡Bien!', 'feliz');
        speed = Math.min(base * 1.8, base + score * base * .04);
        place();
      } else {
        lives--;
        say('¡Fallaste!', 'triste');
        if (!lives) {
          running = false; show();
          return end(score, `Acertaste ${score} veces.`);
        }
      }
      show();
    });
  }

  // ---------- Buscaminas ----------
  const flagArt = '<svg viewBox="0 0 24 24"><path d="M7 3v18M3 21h9" stroke="#2b2118" stroke-width="2.5" stroke-linecap="round"/><path d="M8 3l12 4.5L8 12z" fill="#e5484d" stroke="#2b2118" stroke-width="1.5" stroke-linejoin="round"/></svg>';
  const mineArt = '<svg viewBox="0 0 24 24"><path d="M12 2v20M2 12h20M5 5l14 14M19 5L5 19" stroke="#2b2118" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="12" r="6.5" fill="#2b2118"/><circle cx="10" cy="10" r="2" fill="#fff"/></svg>';
  function mines() {
    const [cols, rows, total] = by([8, 8, 8], [9, 12, 18], [10, 13, 28], [12, 16, 42]);
    const size = cols * rows, mine = new Array(size).fill(false), shown = new Set(), flags = new Set();
    let began = 0, flagging = false, over = false, held = false, timer = 0;
    area().innerHTML = `<div class="m-mines" style="--cols:${cols};--rows:${rows}">${Array.from({ length: size }, (_, i) => `<button data-i="${i}"></button>`).join('')}</div>`;
    if (!$('m-tray').querySelector('.m-mode')) $('m-tray').insertAdjacentHTML('afterbegin', '<button class="m-mode"></button>');
    const list = [...area().querySelectorAll('.m-mines button')], mode = $('m-tray').querySelector('.m-mode');
    mode.disabled = false;
    mode.onclick = () => { flagging = !flagging; paintMode(); };
    const around = i => {
      const x = i % cols, y = i / cols | 0, result = [];
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++)
        if ((dx || dy) && x + dx >= 0 && x + dx < cols && y + dy >= 0 && y + dy < rows) result.push(i + dy * cols + dx);
      return result;
    };
    const near = i => around(i).filter(k => mine[k]).length;
    const show = () => info(`Minas: ${total - flags.size} · Tiempo: ${began ? Math.floor((performance.now() - began) / 1000) : 0} s`);
    const paintMode = () => { mode.innerHTML = flagging ? flagArt + 'Poniendo banderas' : mineArt + 'Destapando'; mode.classList.toggle('on', flagging); };
    // Las minas se reparten tras el primer toque, lejos de él
    function plant(first) {
      const safe = new Set([first, ...around(first)]);
      shuffle([...list.keys()].filter(i => !safe.has(i))).slice(0, total).forEach(i => mine[i] = true);
      began = performance.now();
      (function tick() { if (over) return; show(); after(500, tick); })();
    }
    function flag(i) {
      if (over || shown.has(i)) return;
      flags.has(i) ? flags.delete(i) : flags.add(i);
      list[i].innerHTML = flags.has(i) ? flagArt : '';
      show();
    }
    function lose(hit) {
      over = true; token++;
      mode.disabled = true;
      list.forEach((b, i) => {
        if (mine[i] && !flags.has(i)) b.innerHTML = mineArt;
        if (!mine[i] && flags.has(i)) b.classList.add('wrong');
      });
      list[hit].classList.add('boom');
      say('¡Bum! Pisaste una mina.', 'triste');
      info(recordText());
      $('m-start').textContent = 'Jugar otra vez';
      showStart();
    }
    function open_(start) {
      const queue = [start];
      while (queue.length) {
        const i = queue.pop();
        if (shown.has(i) || flags.has(i)) continue;
        if (mine[i]) return lose(i);
        shown.add(i);
        const n = near(i);
        list[i].classList.add('open');
        if (n) { list[i].textContent = n; list[i].dataset.n = n; } else queue.push(...around(i));
      }
      if (shown.size < size - total) return;
      over = true;
      mode.disabled = true;
      list.forEach((b, i) => { if (mine[i]) b.innerHTML = flagArt; });
      const time = Math.round(performance.now() - began);
      end(time, `¡Ganaste en ${secs(time)}!`);
    }
    function press(i) {
      if (over) return;
      if (shown.has(i)) {
        // Tocar un número con todas sus banderas destapa las vecinas
        const n = around(i);
        if (n.filter(k => flags.has(k)).length === near(i)) for (const k of n) if (!over) open_(k);
        return;
      }
      if (flagging) return flag(i);
      if (flags.has(i)) return;
      if (!began) plant(i);
      open_(i);
    }
    const cancel = () => clearTimeout(timer);
    area().onpointerdown = e => {
      const b = e.target.closest('.m-mines button');
      held = false; cancel();
      if (b) timer = setTimeout(() => { if (b.isConnected) { held = true; flag(+b.dataset.i); navigator.vibrate?.(30); } }, 380);
    };
    area().onpointerup = area().onpointercancel = area().onpointerleave = cancel;
    area().oncontextmenu = e => e.preventDefault();
    area().onclick = e => {
      cancel();
      const b = e.target.closest('.m-mines button');
      if (b && !held) press(+b.dataset.i);
      held = false;
    };
    say('Destapa todo sin pisar minas. Deja oprimido para poner una bandera.');
    paintMode(); show();
  }

  const card = (x, y, fill) => rect(x, y, 36, 46, fill, 'rx="7" stroke="var(--ink)" stroke-width="3"');
  const MINIS = [
    { id: 'parejas', group: 'memoria', name: 'Parejas', a: '#d9668f', b: '#8a2f55', run: pairs, low: true, show: v => v + ' intentos',
      help: 'Encuentra todas las parejas en los menos intentos posibles.', art: card(10, 20, 'url(#white)') + card(54, 34, 'url(#gold)') },
    { id: 'secuencia', group: 'memoria', name: 'Secuencia', a: '#4f8fd0', b: '#23508a', run: sequence, show: v => v + ' seguidos',
      help: 'Repite las luces en el mismo orden. Cada ronda hay una más.',
      art: [[30, 30, '#e5484d'], [70, 30, '#3b82f6'], [30, 70, '#2aa98a'], [70, 70, '#f7c031']].map(([x, y, c]) => circle(x, y, 18, c, 'stroke="var(--ink)" stroke-width="3"')).join('') },
    { id: 'numeros', group: 'memoria', name: 'Números', a: '#c98a2e', b: '#7d5212', run: digits, show: v => v + ' cifras',
      help: 'Memoriza el número y escríbelo. Cada vez es más largo.', art: rect(8, 26, 84, 48, 'url(#white)', 'rx="10" stroke="var(--ink)" stroke-width="3"') + text(50, 62, '729', 32, 'var(--ink)') },
    { id: 'casillas', group: 'memoria', name: 'Casillas', a: '#3aa39a', b: '#16605a', run: squares, show: v => 'nivel ' + v,
      help: 'Recuerda qué casillas se encendieron.',
      art: Array.from({ length: 9 }, (_, i) => rect(14 + i % 3 * 26, 14 + (i / 3 | 0) * 26, 22, 22, [0, 4, 5].includes(i) ? 'url(#gold)' : 'url(#white)', 'rx="5" stroke="var(--ink)" stroke-width="3"')).join('') },
    { id: 'minas', group: 'logica', name: 'Buscaminas', a: '#7a8a3a', b: '#3d4a14', run: mines, low: true, show: secs,
      help: 'Destapa todas las casillas sin pisar una mina. Los números dicen cuántas minas hay alrededor.',
      art: circle(46, 56, 28, '#2b2118') + '<path d="M46 20v72M10 56h72M21 31l50 50M71 31L21 81" stroke="#2b2118" stroke-width="7" stroke-linecap="round"/>' + circle(36, 46, 8, '#fff') + '<path d="M68 8v34" stroke="var(--ink)" stroke-width="5"/><path d="M70 8l24 9-24 10z" fill="#e5484d" stroke="var(--ink)" stroke-width="3"/>' },
    { id: 'reaccion', group: 'reflejos', name: 'Reacción', a: '#62a83c', b: '#2f6318', run: reaction, low: true, show: v => v + ' ms',
      help: 'Espera el verde y toca lo más rápido que puedas.', art: '<path d="M56 6L22 56h22l-6 38 40-54H54z" fill="url(#gold)" stroke="var(--ink)" stroke-width="4" stroke-linejoin="round"/>' },
    { id: 'reloj', group: 'reflejos', name: 'El reloj', a: '#5b6fc4', b: '#27346e', run: dial, show: v => v + ' aciertos',
      help: 'La manecilla da vueltas: toca cuando esté en la zona verde.',
      art: circle(50, 50, 43, '#fff8e6', 'stroke="var(--ink)" stroke-width="5"') + '<path d="M62 14A38 38 0 0 1 84 34" fill="none" stroke="#35a852" stroke-width="10"/><path d="M50 50V20M50 50L72 30" stroke="#e5484d" stroke-width="6" stroke-linecap="round"/>' + circle(50, 50, 6, 'url(#gold)', 'stroke="var(--ink)" stroke-width="3"') },
    { id: 'raya', group: 'reflejos', name: 'La raya', a: '#2f9c8f', b: '#10524b', run: line, show: v => v + ' aciertos',
      help: 'La marca va de lado a lado: toca cuando esté justo en el punto verde.',
      art: rect(4, 42, 92, 16, '#fff8e6', 'rx="8" stroke="var(--ink)" stroke-width="4"') + rect(58, 40, 18, 20, '#35a852', 'stroke="var(--ink)" stroke-width="3"') + '<path d="M30 24V76" stroke="#e5484d" stroke-width="9" stroke-linecap="round"/>' },
    { id: 'atrapa', group: 'reflejos', name: 'Atrapa al pato', a: '#8a6bd1', b: '#48308a', run: whack, show: v => v + ' puntos',
      help: 'Tienes 30 segundos para atrapar patos. No toques al triste.', art: '<image href="patos/pato.png" x="12" y="4" width="76" height="94"/>' },
    { id: 'orden', group: 'reflejos', name: 'En orden', a: '#d5703c', b: '#8a3a12', run: inOrder, low: true, show: secs,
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
    ready();
  }
  // Pantalla previa a jugar, con la dificultad elegida
  function ready() {
    token++;
    stopPresses();
    $('m-tray').querySelector('.m-mode')?.remove();
    $('m-start').disabled = false;
    [...$('m-levels').children].forEach((b, i) => b.classList.toggle('on', i === level));
    area().onpointerdown = area().onpointerup = area().onpointercancel = area().onpointerleave = area().onclick = area().oncontextmenu = null;
    area().innerHTML = `<svg viewBox="0 0 100 100">${game.art}</svg>`;
    say(game.help);
    info(recordText());
    $('m-start').textContent = 'Empezar';
    $('m-start').style.display = '';
    if (game.id === 'minas') $('m-tray').insertAdjacentHTML('afterbegin', `<button class="m-mode" disabled>${mineArt}Destapando</button>`);
  }
  $('m-levels').innerHTML = LEVELS.map((name, i) => `<button data-n="${i}">${name}</button>`).join('');
  $('m-levels').onclick = e => {
    const b = e.target.closest('[data-n]');
    if (b) { level = +b.dataset.n; write('nivel', level); ready(); }
  };
  $('m-start').onclick = () => {
    token++;
    $('m-start').disabled = true;
    game.run();
  };
  for (const group of ['memoria', 'reflejos', 'logica']) {
    $(group).innerHTML = MINIS.filter(m => m.group === group).map(m => `<button data-m="${m.id}" style="--a:${m.a};--b:${m.b}"><svg viewBox="0 0 100 100">${baked(m.id, m.art)}</svg><span>${m.name}</span></button>`).join('');
    $(group).onclick = e => { const b = e.target.closest('[data-m]'); if (b) openMini(b.dataset.m); };
  }
})();
