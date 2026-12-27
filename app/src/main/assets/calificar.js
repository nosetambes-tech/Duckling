// Niveles de calidad de una jugada (los usan el ajedrez y los demás juegos)
const GRADES = [['Brillante', '#12b0a6'], ['Genial', '#4f8fbf'], ['Mejor', '#8bc53f'], ['Excelente', '#8bc53f'], ['Buena', '#93b185'],
  ['Teoría', '#ab8560'], ['Imprecisión', '#f7c031'], ['Error', '#f28c0f'], ['Oportunidad perdida', '#ff6352'], ['Error grave', '#d9262e']];

// loss: puntos de probabilidad de ganar perdidos (0-100). prevLoss: lo que perdió el rival justo antes
function classify({ loss, best, only, brilliant, book, prevLoss = 0 }) {
  if (book) return 5;
  if (brilliant) return 0;
  if (best && only) return 1;
  if (best) return 2;
  if (loss < 2) return 3;
  if (loss < 5) return 4;
  if (loss >= 10 && prevLoss >= 10 && loss <= prevLoss + 5) return 8; // el rival dio una ocasión y no se aprovechó
  return loss < 10 ? 6 : loss < 20 ? 7 : 9;
}

// Ícono redondo de cada nivel
function badge(k, cls = 'badge') {
  const t = s => `<text x="12" y="12.8" font-size="${s.length > 1 ? 12.5 : 16}" font-weight="900" font-family="system-ui,sans-serif" fill="#fff" text-anchor="middle" dominant-baseline="central">${s}</text>`;
  const art = [t('!!'), t('!'),
    '<path fill="#fff" d="M12 4.5l2.1 4.6 5 .6-3.7 3.4 1 5-4.4-2.5-4.4 2.5 1-5-3.7-3.4 5-.6z"/>',
    '<path fill="#fff" d="M6 11h2.6v7H6zM9.6 18v-7l3-5.5c1.6-.6 2.4.6 2 2.2l-.5 2.3h3.6c1 0 1.6.9 1.3 1.9l-1.6 5c-.2.7-.8 1.1-1.5 1.1z"/>',
    '<path fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" d="M6.5 12.5l4 4 7-8"/>',
    '<path fill="#fff" d="M4.5 7q4-1.8 7 .6v10q-3-2-7-.8zM19.5 7q-4-1.8-7 .6v10q3-2 7-.8z"/>',
    t('?!'), t('?'),
    '<path stroke="#fff" stroke-width="3.6" stroke-linecap="round" d="M8 8l8 8M16 8l-8 8"/>',
    t('??')][k];
  return `<svg class="${cls}" viewBox="0 0 24 24"><circle cx="12" cy="12" r="11.4" fill="${GRADES[k][1]}" stroke="#0007" stroke-width="1"/>${art}</svg>`;
}

// Aperturas conocidas: una jugada es "Teoría" mientras la partida siga una de estas líneas
const BOOK = `e2e4 e7e5 g1f3 b8c6 f1b5 a7a6 b5a4 g8f6 e1g1 f8e7 f1e1 b7b5 a4b3 d7d6 c2c3 e8g8
e2e4 e7e5 g1f3 b8c6 f1b5 g8f6 e1g1 f6e4 d2d4 e4d6 b5c6 d7c6
e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 c2c3 g8f6 d2d3 d7d6 e1g1 e8g8
e2e4 e7e5 g1f3 b8c6 f1c4 g8f6 d2d3 f8e7 e1g1 e8g8
e2e4 e7e5 g1f3 b8c6 f1c4 g8f6 f3g5 d7d5 e4d5 c6a5
e2e4 e7e5 g1f3 b8c6 d2d4 e5d4 f3d4 g8f6 d4c6 b7c6 e4e5
e2e4 e7e5 g1f3 b8c6 b1c3 g8f6 f1b5 f8b4
e2e4 e7e5 b1c3 g8f6 f2f4 d7d5
e2e4 e7e5 g1f3 g8f6 f3e5 d7d6 e5f3 f6e4 d2d4 d6d5
e2e4 e7e5 g1f3 d7d6 d2d4 e5d4 f3d4
e2e4 e7e5 f2f4 e5f4 g1f3 g7g5
e2e4 e7e5 f1c4 g8f6 d2d3 b8c6
e2e4 e7e5 d2d4 e5d4 d1d4 b8c6 d4e3
e2e4 c7c5 g1f3 d7d6 d2d4 c5d4 f3d4 g8f6 b1c3 a7a6 c1e3 e7e5 d4b3 c8e6
e2e4 c7c5 g1f3 d7d6 d2d4 c5d4 f3d4 g8f6 b1c3 g7g6 c1e3 f8g7 f2f3
e2e4 c7c5 g1f3 b8c6 d2d4 c5d4 f3d4 g8f6 b1c3 e7e5 d4b5 d7d6
e2e4 c7c5 g1f3 b8c6 f1b5 g7g6 e1g1 f8g7
e2e4 c7c5 g1f3 e7e6 d2d4 c5d4 f3d4 a7a6
e2e4 c7c5 b1c3 b8c6 g2g3 g7g6 f1g2 f8g7
e2e4 c7c5 c2c3 g8f6 e4e5 f6d5 d2d4 c5d4
e2e4 e7e6 d2d4 d7d5 b1c3 g8f6 c1g5 f8e7
e2e4 e7e6 d2d4 d7d5 b1c3 f8b4 e4e5 c7c5 a2a3 b4c3 b2c3
e2e4 e7e6 d2d4 d7d5 e4e5 c7c5 c2c3 b8c6 g1f3 d8b6
e2e4 e7e6 d2d4 d7d5 b1d2 g8f6 e4e5 f6d7
e2e4 c7c6 d2d4 d7d5 b1c3 d5e4 c3e4 c8f5 e4g3 f5g6
e2e4 c7c6 d2d4 d7d5 e4e5 c8f5 g1f3 e7e6 f1e2
e2e4 d7d5 e4d5 d8d5 b1c3 d5a5 d2d4 g8f6
e2e4 d7d6 d2d4 g8f6 b1c3 g7g6 g1f3 f8g7
e2e4 g8f6 e4e5 f6d5 d2d4 d7d6 g1f3
d2d4 d7d5 c2c4 e7e6 b1c3 g8f6 c1g5 f8e7 e2e3 e8g8 g1f3
d2d4 d7d5 c2c4 c7c6 g1f3 g8f6 b1c3 d5c4 a2a4 c8f5
d2d4 d7d5 c2c4 d5c4 g1f3 g8f6 e2e3 e7e6 f1c4 c7c5
d2d4 d7d5 g1f3 g8f6 c1f4 c7c5 e2e3 b8c6 c2c3
d2d4 d7d5 c1f4 g8f6 e2e3 c7c5 c2c3 b8c6 b1d2
d2d4 g8f6 c2c4 g7g6 b1c3 f8g7 e2e4 d7d6 g1f3 e8g8 f1e2 e7e5 e1g1 b8c6
d2d4 g8f6 c2c4 g7g6 b1c3 d7d5 c4d5 f6d5 e2e4 d5c3 b2c3 f8g7
d2d4 g8f6 c2c4 e7e6 b1c3 f8b4 e2e3 e8g8 f1d3 d7d5 g1f3 c7c5
d2d4 g8f6 c2c4 e7e6 g1f3 b7b6 g2g3 c8a6
d2d4 g8f6 c2c4 e7e6 g2g3 d7d5 f1g2 f8e7 g1f3 e8g8 e1g1 d5c4
d2d4 g8f6 c2c4 c7c5 d4d5 e7e6 b1c3 e6d5 c4d5 d7d6
d2d4 g8f6 g1f3 e7e6 c1g5 c7c5 e2e3
d2d4 f7f5 g2g3 g8f6 f1g2 g7g6
c2c4 e7e5 b1c3 g8f6 g1f3 b8c6 g2g3 d7d5 c4d5 f6d5
c2c4 c7c5 g1f3 g8f6 b1c3 b8c6 g2g3 g7g6
c2c4 g8f6 b1c3 e7e6 g1f3 d7d5 d2d4
g1f3 d7d5 g2g3 g8f6 f1g2 c7c6 e1g1 c8f5
g1f3 g8f6 c2c4 g7g6 g2g3 f8g7 f1g2 e8g8`.split('\n').map(line => line + ' ');
const inBook = ucis => { const t = ucis.join(' ') + ' '; return BOOK.some(line => line.startsWith(t)); };
if (typeof module !== 'undefined') module.exports = { GRADES, classify, badge, BOOK, inBook };
