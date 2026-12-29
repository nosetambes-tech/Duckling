// Utilidades compartidas por los juegos
var GAMES = typeof GAMES === 'undefined' ? {} : GAMES;
// Compara la jugada hecha con todas las posibles (valores en puntos de 0 a 100)
function fromScores(list, key) {
  const mine = list.find(x => x.key === key);
  if (!mine) return null;
  const others = list.filter(x => x.key !== key).map(x => x.v);
  const top = Math.max(mine.v, ...others), second = others.length ? Math.max(...others) : -Infinity;
  const best = mine.v >= top - .01;
  return { loss: Math.max(0, top - mine.v), best, only: best && others.length > 0 && mine.v - second >= 12, top: list.find(x => x.v === top) };
}
const clone = x => JSON.parse(JSON.stringify(x));
const rnd = n => Math.floor(Math.random() * n);
const pick = a => a[rnd(a.length)];
const circle = (x, y, r, fill, extra = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${extra}/>`;
const rect = (x, y, w, h, fill, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${extra}/>`;
// Colores planos con sombra de dibujo animado (dos tonos con borde duro)
const radial = (id, a, b) => `<radialGradient id="${id}" cx=".38" cy=".34" r=".72"><stop offset=".68" stop-color="${a}"/><stop offset=".69" stop-color="${b}"/></radialGradient>`;
const linear = (id, a, b) => `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset=".55" stop-color="${a}"/><stop offset=".56" stop-color="${b}"/></linearGradient>`;
if (typeof document !== 'undefined') document.body.insertAdjacentHTML('beforeend', '<svg width="0" height="0" style="position:absolute"><defs>' +
  radial('white', '#fffaf0', '#e8d9bd') + radial('black', '#514555', '#342b38') + radial('red', '#f4705c', '#c7442f') +
  radial('blue', '#6fb4ee', '#3f7fc4') + radial('gold', '#ffdf6e', '#eeb63a') + radial('peg', '#0004', '#0002') +
  linear('wood', '#a86b3c', '#8f5830') + linear('goban', '#f0cd85', '#e4bb6c') + linear('felt', '#3d8a68', '#347a5b') +
  linear('sea', '#59a7d6', '#4792c4') + linear('steel', '#d5dbe2', '#aeb8c4') +
  // temblor de lápiz para todas las líneas
  '<filter id="sketch" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.025" numOctaves="2" seed="7" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="4" xChannelSelector="R" yChannelSelector="G"/></filter>' +
  '</defs></svg>');
// Ficha dibujada: contorno grueso y brillo
const disc = (x, y, r, color, extra = '') => circle(x, y + r * .14, r, 'var(--ink)') +
  circle(x, y, r, `url(#${color})`, `stroke="var(--ink)" stroke-width="${r * .15}" ${extra}`) +
  `<path d="M${x - r * .58} ${y - r * .12}Q${x - r * .48} ${y - r * .55} ${x - r * .06} ${y - r * .62}" fill="none" stroke="#fff" stroke-width="${r * .13}" stroke-linecap="round" opacity=".75"/>`;
const text = (x, y, t, size = 30, fill = '#fff') => `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" text-anchor="middle" dominant-baseline="central" font-weight="700">${t}</text>`;
// Dibujo ya horneado en PNG (herramientas/imagenes.py): el trazo a mano no se calcula en el teléfono.
// El estilo retro no tiembla y usa otros colores, así que muestra el vector.
const baked = (name, vector) => `<g class="vec">${vector}</g><image class="pix" href="img/${name}.png" x="-4" y="-4" width="108" height="108"/>`;

// Trazo tembloroso de los tableros: se deforman las figuras una sola vez al dibujarlas,
// en lugar de aplicar un filtro que el teléfono recalcula todo el tiempo
function sketchShapes(svg, box) {
  if (document.body.classList.contains('retro')) return;
  const k = box / 360; // unidades del dibujo por píxel de pantalla
  const move = (x, y) => {
    const u = x / k, v = y / k;
    return (x + k * (.9 * Math.sin(u * .11 + v * .06) + .6 * Math.sin(v * .21 - u * .04 + 2))).toFixed(1) + ' ' +
      (y + k * (.9 * Math.sin(v * .12 - u * .07 + 1) + .6 * Math.sin(u * .19 + v * .05 + 4))).toFixed(1);
  };
  const line = (points, closed) => {
    const out = [];
    for (let i = 0; i < points.length - (closed ? 0 : 1); i++) {
      const [x, y] = points[i], [a, b] = points[(i + 1) % points.length];
      const steps = Math.max(1, Math.ceil(Math.hypot(a - x, b - y) / (16 * k)));
      for (let j = 0; j < steps; j++) out.push(move(x + (a - x) * j / steps, y + (b - y) * j / steps));
    }
    if (!closed) out.push(move(...points[points.length - 1]));
    return 'M' + out.join('L') + (closed ? 'Z' : '');
  };
  const corner = (cx, cy, r, from, count) => Array.from({ length: count + 1 }, (_, i) => {
    const a = from + i / count * Math.PI / 2;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  });
  const SKIP = ['cx', 'cy', 'r', 'x', 'y', 'width', 'height', 'rx', 'ry', 'x1', 'y1', 'x2', 'y2', 'points'];
  for (const el of svg.querySelectorAll('rect, circle, line, polygon, polyline')) {
    if (el.closest('defs, svg svg')) continue;
    const n = name => +el.getAttribute(name) || 0;
    let d;
    if (el.tagName === 'rect') {
      const x = n('x'), y = n('y'), w = n('width'), h = n('height'), r = Math.min(n('rx') || n('ry'), w / 2, h / 2);
      d = line(r ? [...corner(x + w - r, y + r, r, -Math.PI / 2, 4), ...corner(x + w - r, y + h - r, r, 0, 4),
        ...corner(x + r, y + h - r, r, Math.PI / 2, 4), ...corner(x + r, y + r, r, Math.PI, 4)] : [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], true);
    } else if (el.tagName === 'circle') {
      const cx = n('cx'), cy = n('cy'), r = n('r');
      if (r < 11 * k) continue;
      const count = Math.max(16, Math.ceil(r * 6.3 / (8 * k)));
      d = line(Array.from({ length: count }, (_, i) => [cx + r * Math.cos(i / count * 6.2832), cy + r * Math.sin(i / count * 6.2832)]), true);
    } else if (el.tagName === 'line') {
      d = line([[n('x1'), n('y1')], [n('x2'), n('y2')]], false);
    } else {
      const v = el.getAttribute('points').trim().split(/[\s,]+/).map(Number);
      d = line(Array.from({ length: v.length / 2 }, (_, i) => [v[2 * i], v[2 * i + 1]]), el.tagName === 'polygon');
    }
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    for (const a of el.attributes) if (!SKIP.includes(a.name)) path.setAttribute(a.name, a.value);
    path.setAttribute('d', d);
    path.append(...el.childNodes);
    el.replaceWith(path);
  }
}
