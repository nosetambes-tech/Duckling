// Utilidades compartidas por los juegos
var GAMES = typeof GAMES === 'undefined' ? {} : GAMES;
const clone = x => JSON.parse(JSON.stringify(x));
const rnd = n => Math.floor(Math.random() * n);
const pick = a => a[rnd(a.length)];
const circle = (x, y, r, fill, extra = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${extra}/>`;
const rect = (x, y, w, h, fill, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${extra}/>`;
const text = (x, y, t, size = 30, fill = '#fff') => `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" text-anchor="middle" dominant-baseline="central" font-weight="700">${t}</text>`;
