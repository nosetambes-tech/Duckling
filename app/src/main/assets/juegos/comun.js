// Utilidades compartidas por los juegos
var GAMES = typeof GAMES === 'undefined' ? {} : GAMES;
const clone = x => JSON.parse(JSON.stringify(x));
const rnd = n => Math.floor(Math.random() * n);
const pick = a => a[rnd(a.length)];
const circle = (x, y, r, fill, extra = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${extra}/>`;
const rect = (x, y, w, h, fill, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${extra}/>`;
// Degradados compartidos (se definen una vez en el documento)
const radial = (id, a, b) => `<radialGradient id="${id}" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></radialGradient>`;
const linear = (id, a, b) => `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
if (typeof document !== 'undefined') document.body.insertAdjacentHTML('beforeend', '<svg width="0" height="0" style="position:absolute"><defs>' +
  radial('white', '#ffffff', '#cfc6b2') + radial('black', '#6a625c', '#141210') + radial('red', '#ff8a7a', '#a51f18') +
  radial('blue', '#86c2ff', '#174a9c') + radial('gold', '#ffe69a', '#b9791a') + radial('peg', '#0007', '#0002') +
  linear('wood', '#a8713c', '#5a3417') + linear('goban', '#eac57a', '#c8964a') + linear('felt', '#1f6b52', '#0f3f30') +
  linear('sea', '#2577ad', '#0d3b63') + linear('steel', '#c5ced8', '#66717e') +
  '</defs></svg>');
// Ficha con relieve: sombra, canto y brillo
const disc = (x, y, r, color, extra = '') => circle(x, y + r * .13, r, '#0007') +
  circle(x, y, r, `url(#${color})`, `stroke="#0006" stroke-width="${r * .06}" ${extra}`) +
  `<ellipse cx="${x - r * .28}" cy="${y - r * .42}" rx="${r * .36}" ry="${r * .2}" fill="#fff" opacity=".35" transform="rotate(-28 ${x - r * .28} ${y - r * .42})"/>`;
const text = (x, y, t, size = 30, fill = '#fff') => `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" text-anchor="middle" dominant-baseline="central" font-weight="700">${t}</text>`;
