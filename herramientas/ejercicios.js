// Junta la salida de ejercicios.cpp, comprueba cada ejercicio con las reglas del juego (chess.js)
// y escribe juegos/ejercicios.js (100 por nivel, de menos a más piezas).
// Uso: node herramientas/ejercicios.js salida1.txt salida2.txt
const fs = require('fs'), path = require('path');
const assets = path.join(__dirname, '../app/src/main/assets');
const { fromFEN, legal, apply, uci } = require(assets + '/chess.js');
const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const IDS = ['captura', 'mate1', 'torres', 'dama', 'caballo', 'mate1b', 'doble', 'torre', 'mate2', 'sacrificio'];
const other = s => ({ ...s, turn: s.turn === 'w' ? 'b' : 'w', ep: -1 });
const inCheck = s => { const k = s.b.indexOf(s.turn === 'w' ? 'K' : 'k'); return legal(other(s)).some(m => m.to === k); };
const isMate = s => !legal(s).length && inCheck(s);
const mates1 = s => legal(s).filter(m => isMate(apply(s, m)));
const forced2 = (s, m) => { const n = apply(s, m), r = legal(n); return r.length > 0 && r.every(x => mates1(apply(n, x)).length > 0); };

// ¿La solución es correcta (y única donde debe serlo)?
function check(id, s, solution) {
  if (['torres', 'dama', 'torre'].includes(id)) return legal(s).length > 0 && !mates1(s).length;
  const m = legal(s).find(x => uci(x) === solution);
  if (!m) return false;
  if (id === 'captura') return !!s.b[m.to] && VAL[s.b[m.to].toLowerCase()] >= 3 && !legal(apply(s, m)).some(r => r.to === m.to);
  if (id === 'mate1' || id === 'mate1b') { const all = mates1(s); return all.length === 1 && uci(all[0]) === solution; }
  if (id === 'mate2' || id === 'sacrificio') { const all = legal(s).filter(x => forced2(s, x)); return !mates1(s).length && all.length === 1 && uci(all[0]) === solution; }
  // ataques dobles: la pieza movida amenaza dos cosas
  const n = apply(s, m), again = { ...n, turn: s.turn, ep: -1 };
  const hits = legal(again).filter(x => x.from === m.to && again.b[x.to] && VAL[again.b[x.to].toLowerCase()] > VAL[n.b[m.to].toLowerCase()]).length + (inCheck(n) ? 1 : 0);
  return hits >= 2 && (id !== 'caballo' || s.b[m.from].toLowerCase() === 'n');
}

const lines = process.argv.slice(2).map(f => fs.readFileSync(f, 'utf8').trim().split('\n'));
const all = [];
for (let i = 0; i < Math.max(...lines.map(l => l.length)); i++) for (const l of lines) if (l[i]) all.push(l[i].split('|'));
const out = Object.fromEntries(IDS.map(id => [id, []])), seen = new Set();
let bad = 0;
for (const [id, fen, solution] of all) {
  const key = fen.split(' ')[0];
  if (out[id].length >= 100 || seen.has(key)) continue;
  if (!check(id, fromFEN(fen), solution)) { bad++; console.log('MAL', id, fen, solution); continue; }
  seen.add(key);
  out[id].push([fen, solution]);
}
const pieces = fen => fen.split(' ')[0].replace(/[^a-z]/gi, '').length;
for (const id of IDS) out[id].sort((a, b) => pieces(a[0]) - pieces(b[0]));
fs.writeFileSync(assets + '/juegos/ejercicios.js', '// Generado por herramientas/ejercicios.js: [posición, solución]\nconst EJERCICIOS = ' +
  JSON.stringify(out).replace(/\],\[/g, '],\n[') + ';\nif (typeof module !== \'undefined\') module.exports = EJERCICIOS;\n');
console.log(IDS.map(id => id + ':' + out[id].length).join(' '), '| descartados', bad);
