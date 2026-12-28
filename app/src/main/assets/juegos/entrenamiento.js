// Entrenamiento de ajedrez: niveles de ejercicios (ejercicios.js) y finales contra una defensa sencilla
(() => {
  const LEVELS = [
    ['captura', 'Piezas regaladas', 'Come la pieza que el rival dejó sin defensa.', 'Antes de mover, mira qué piezas del rival no tienen quien las proteja.'],
    ['mate1', 'Jaque mate en 1', 'Da jaque mate en una jugada.', 'El rey no puede escapar, taparse ni comer la pieza que da jaque.'],
    ['torres', 'Mate con dos torres', 'Da jaque mate en 20 jugadas o menos.', 'Haz la «escalera»: una torre corta una fila y la otra da jaque en la siguiente.', 20],
    ['dama', 'Mate con dama', 'Da jaque mate en 25 jugadas o menos.', 'Encierra al rey con la dama, acerca tu rey y cuidado con ahogarlo.', 25],
    ['caballo', 'Tenedor de caballo', 'Ataca dos cosas a la vez con el caballo y gana material.', 'Busca casillas desde las que el caballo toque al rey y a otra pieza.'],
    ['mate1b', 'Mate en 1 en plena partida', 'Hay muchas piezas: encuentra el único mate.', 'Revisa todos los jaques posibles, uno por uno.'],
    ['doble', 'Ataques dobles', 'Haz una jugada que amenace dos cosas y gane material.', 'La dama, los alfiles, las torres y los peones también atacan dos cosas a la vez.'],
    ['torre', 'Mate con torre', 'Da jaque mate en 35 jugadas o menos.', 'Pon los reyes frente a frente y entonces da jaque con la torre.', 35],
    ['mate2', 'Jaque mate en 2', 'Da jaque mate en dos jugadas.', 'La primera jugada debe dejar al rival sin ninguna defensa. No siempre es un jaque.'],
    ['sacrificio', 'Sacrificios', 'Mate en 2 entregando una pieza.', 'No tengas miedo de regalar material si al final hay mate.']
  ].map(([id, name, goal, tip, limit]) => ({ id, name, goal, tip, limit }));

  // El Profe Pato: el entrenador, con gorra, gafas y silbato. Cambia de cara según lo que pase
  function duck(mood = 'normal') {
    const ink = 'stroke="var(--ink)" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"';
    const line = d => `<path d="${d}" fill="none" ${ink}/>`;
    const eyes = mood === 'happy' ? line('M42 52q6-8 12 0') + line('M68 52q6-8 12 0')
      : [48, 74].map(x => `<circle cx="${x + (mood === 'think' ? 2 : 0)}" cy="${mood === 'think' ? 47 : 51}" r="4.5" fill="var(--ink)"/>`).join('');
    const extra = {
      happy: '<path d="M12 24l3 8 8 3-8 3-3 8-3-8-8-3 8-3zM108 46l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" fill="#ffd766"/>',
      sad: line('M40 40l13 4M82 40l-13 4') + `<path d="M99 36q9 13 0 16q-9-3 0-16z" fill="#8fd0f5" ${ink}/>`,
      think: '<text x="104" y="36" font-size="30" font-weight="900" text-anchor="middle" fill="#ffd766" stroke="var(--ink)" stroke-width="5" paint-order="stroke">?</text>'
    }[mood] || '';
    return `<svg viewBox="0 0 120 124" role="img" aria-label="Profe Pato">
      <path d="M26 118q-8-34 10-46h50q20 14 10 46z" fill="#fffaf0" ${ink}/>
      <ellipse cx="61" cy="54" rx="35" ry="33" fill="#fffaf0" ${ink}/>
      <path d="M29 37q0-26 32-26t32 26q-32-9-64 0z" fill="#2aa98a" ${ink}/>
      <path d="M31 37q30-9 60 0q14 1 21 9q-20 4-33-4q-26-5-48-5z" fill="#1f8a70" ${ink}/>
      <circle cx="61" cy="11" r="4" fill="#ffd766" ${ink}/>
      <g fill="#eef8ff" fill-opacity=".55" ${ink}><circle cx="48" cy="51" r="11"/><circle cx="74" cy="51" r="11"/></g>${line('M59 49q2-3 4 0')}
      ${eyes}
      <path d="M46 68q15-10 30 0q-6 12-15 12t-15-12z" fill="#ffd766" ${ink}/>${line('M49 69q12 4 24 0')}
      ${line('M42 84q19 18 38 0')}<circle cx="64" cy="99" r="8" fill="#e5484d" ${ink}/><rect x="68" y="93" width="14" height="7" rx="2" fill="#e5484d" ${ink}/>
      <path d="M94 ${mood === 'happy' ? '96q22-6 18-30q-16 2-20 16' : '86q18 6 14 28q-14 0-18-10'}" fill="#fffaf0" ${ink}/>
      ${extra}</svg>`;
  }

  let progress = read('entreno', {}), lv = 0, num = 0, s, start, picked = -1, last = null, busy = false;
  let second = false, moves = 0, helped = false, done = false, token = 0, hintFrom = -1;
  const level = () => LEVELS[lv];
  const list = () => EJERCICIOS[level().id];
  const solved = id => Object.keys(progress[id] || {}).length;
  const need = () => 10; // ejercicios del nivel anterior para abrir el siguiente
  const unlocked = i => i === 0 || solved(LEVELS[i - 1].id) >= need(i - 1) || solved(LEVELS[i].id) > 0;

  function renderLevels() {
    const total = LEVELS.reduce((t, l) => t + solved(l.id), 0);
    $('l-duck').innerHTML = duck(total ? 'happy' : 'normal');
    $('l-say').textContent = total ? `¡Vas muy bien! Llevas ${total} ejercicios resueltos.` : '¡Hola! Soy el Profe Pato. Empecemos por el nivel 1.';
    $('levels-list').innerHTML = LEVELS.map((l, i) => {
      const total = EJERCICIOS[l.id].length, n = solved(l.id), stars = Object.values(progress[l.id] || {}).filter(v => v === 2).length;
      return `<button data-i="${i}" ${unlocked(i) ? '' : 'disabled'}><b>${unlocked(i) ? i + 1 : '🔒'}</b><span><strong>${l.name}</strong><small>${unlocked(i) ? l.goal : `Resuelve ${need(i - 1)} del nivel ${i}`}</small></span><em>${n}/${total}<br>★ ${stars}</em></button>`;
    }).join('');
  }

  function load(i) {
    token++;
    num = (i + list().length) % list().length;
    s = start = fromFEN(list()[num][0]);
    picked = hintFrom = -1; last = null; busy = second = helped = done = false; moves = 0;
    draw();
    say('');
  }
  // Lo que dice el entrenador; sin mensaje, muestra el consejo del nivel
  function say(message, grade, mood = grade === 2 ? 'happy' : grade === 9 ? 'sad' : 'normal') {
    $('t-msg').innerHTML = (grade === undefined ? '' : badge(grade)) + message;
    $('t-tip').style.display = message ? 'none' : '';
    $('t-duck').innerHTML = duck(mood);
  }
  const flipped = () => start.turn === 'b';

  function draw() {
    const l = level(), board = $('t-board');
    $('t-title').textContent = `Nivel ${lv + 1} · ${l.name}`;
    $('t-goal').textContent = `Juegan las ${start.turn === 'w' ? 'blancas' : 'negras'}. ${l.goal}`;
    $('t-tip').textContent = l.tip;
    $('t-count').textContent = l.limit ? `Jugadas: ${moves}/${l.limit}` : '';
    $('t-dots').innerHTML = list().map((_, i) => `<span data-n="${i}" class="${i === num ? 'on ' : ''}${progress[l.id]?.[i] === 2 ? 'ok' : progress[l.id]?.[i] ? 'help' : ''}">${i + 1}</span>`).join('');
    const strip = $('t-dots'), current = strip.querySelector('.on');
    strip.scrollLeft = current.offsetLeft - (strip.clientWidth - current.offsetWidth) / 2;
    $('t-number').textContent = `Ejercicio ${num + 1} de ${list().length}`;
    const targets = picked < 0 ? [] : legal(s).filter(m => m.from === picked).map(m => m.to);
    board.innerHTML = '';
    for (let k = 0; k < 64; k++) {
      const i = flipped() ? 63 - k : k, d = document.createElement('div');
      d.className = 'sq' + ((i + (i >> 3)) % 2 ? ' d' : '') + (last && (last.from === i || last.to === i) ? ' last' : '') +
        (picked === i || hintFrom === i ? ' sel' : '') + (targets.includes(i) ? ' to' + (s.b[i] ? ' cap' : '') : '') +
        (s.b[i].toLowerCase() === 'k' && colorOf(s.b[i]) === s.turn && inCheck(s) ? ' check' : '');
      d.dataset.i = i;
      if (s.b[i]) d.innerHTML = piece(s.b[i]);
      if (k % 8 === 0) d.insertAdjacentHTML('beforeend', `<small>${8 - (i >> 3)}</small>`);
      board.appendChild(d);
    }
    $('t-next').disabled = false;
    $('t-hint').disabled = $('t-solve').disabled = done;
    $('t-hint').style.display = $('t-solve').style.display = l.limit ? 'none' : '';
  }

  function win() {
    done = true;
    const p = progress[level().id] ||= {};
    p[num] = Math.max(p[num] || 0, helped ? 1 : 2);
    write('entreno', progress);
    renderLevels(); draw();
    const all = solved(level().id) === list().length;
    say(all ? '¡Nivel completado!' : helped ? 'Resuelto. Sin errores ni pistas ganas la estrella ★' : '¡Correcto! ★', 2);
  }
  // Ejecuta algo después, salvo que ya se haya cambiado de ejercicio o cerrado la pantalla
  function later(fn, ms = 700) {
    const mine = token;
    busy = true;
    setTimeout(() => { if (mine !== token || !$('drill').classList.contains('on')) return; busy = false; fn(); }, ms);
  }
  const isMate = t => !legal(t).length && inCheck(t);
  function fail(message) {
    helped = true;
    say(message, 9);
    later(() => { const i = num; load(i); helped = true; say('Inténtalo otra vez.'); }, 1400);
  }

  // Defensa del rey solo: come lo que pueda y si no, busca el centro y el máximo de casillas
  function defend() {
    const options = legal(s);
    const score = m => {
      if (s.b[m.to]) return 1000;
      const t = apply(s, m), room = legal({ ...t, turn: s.turn, ep: -1 }).length;
      return room * 2 - (Math.abs(m.to % 8 - 3.5) + Math.abs((m.to >> 3) - 3.5)) * 3 + Math.random();
    };
    return options.map(m => [score(m), m]).sort((a, b) => b[0] - a[0])[0][1];
  }
  function reply(m, then) {
    later(() => { s = apply(s, m); last = m; draw(); then?.(); });
  }

  function play(m) {
    const l = level(), solution = list()[num][1], before = s;
    s = apply(s, m); last = m; picked = hintFrom = -1;
    if (l.limit) {
      moves++; draw();
      if (isMate(s)) return win();
      if (!legal(s).length) return fail('Rey ahogado: son tablas.');
      if (moves >= l.limit) return fail('Se acabaron las jugadas.');
      return reply(defend(), () => { if (!s.b.some(p => p === 'R' || p === 'Q')) fail('Perdiste la pieza.'); });
    }
    draw();
    if (l.id.startsWith('mate1') || second) return isMate(s) ? win() : fail('Eso no es mate.');
    if (uci(m) !== solution) return fail('No es esa jugada.');
    if (l.id !== 'mate2' && l.id !== 'sacrificio') return win();
    second = true;
    say('¡Bien! Ahora remata.', 2);
    const answers = legal(s);
    reply(answers.find(a => s.b[a.to]) || answers[Math.random() * answers.length | 0]);
  }

  // La jugada correcta en la posición actual
  function answer() {
    const all = legal(s);
    return second || level().id.startsWith('mate1') ? all.find(m => isMate(apply(s, m))) : all.find(m => uci(m) === list()[num][1]);
  }

  $('t-board').onclick = e => {
    const sq = e.target.closest('.sq');
    if (!sq || busy || done) return;
    const i = +sq.dataset.i;
    const options = legal(s).filter(m => m.from === picked && m.to === i);
    if (options.length) return play(options.find(m => uci(m) === list()[num][1]) || options[0]);
    picked = colorOf(s.b[i]) === s.turn && i !== picked ? i : -1;
    draw();
  };
  $('t-hint').onclick = () => {
    const m = !busy && answer();
    if (!m) return;
    helped = true; picked = -1; hintFrom = m.from; draw();
    say('Mueve la pieza marcada.', undefined, 'think');
  };
  $('t-solve').onclick = () => {
    const m = !busy && answer();
    if (!m) return;
    helped = true;
    say(`La jugada es ${san(s, m)}.`, undefined, 'think');
    picked = -1; hintFrom = m.from; draw();
    later(() => play(m), 900);
  };
  $('t-reset').onclick = () => { const h = helped; load(num); helped = h; };
  $('t-next').onclick = () => load(num + 1);
  $('t-dots').onclick = e => { if (e.target.dataset.n) load(+e.target.dataset.n); };
  $('levels-list').onclick = e => {
    const b = e.target.closest('[data-i]');
    if (!b || b.disabled) return;
    lv = +b.dataset.i;
    open('drill');
    // sigue en el primer ejercicio sin resolver
    const first = list().findIndex((_, i) => !progress[level().id]?.[i]);
    load(Math.max(0, first));
  };
  drawWood('t-wood');
  window.openTraining = () => { renderLevels(); open('train'); };
})();
