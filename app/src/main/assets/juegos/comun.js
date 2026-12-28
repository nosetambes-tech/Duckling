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
