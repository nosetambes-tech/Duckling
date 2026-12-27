// Conversación con los motores externos (una petición a la vez por motor)
const waiting = {}, ready = {};
if (typeof window !== 'undefined') window.onProc = (name, line) => {
  const w = waiting[name];
  if (line === '__dead__') delete ready[name];
  if (!w) return;
  if (line === '__dead__') { delete waiting[name]; clearTimeout(w.timer); w.reject(new Error(name)); }
  else if (w.done(line)) { delete waiting[name]; clearTimeout(w.timer); w.resolve(line); }
};
function ask(name, lines, done, ms = 45000) {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.Engine?.run) return reject(new Error('sin motor'));
    if (waiting[name]) { clearTimeout(waiting[name].timer); waiting[name].reject(new Error('cancelado')); }
    waiting[name] = { done, resolve, reject, timer: setTimeout(() => { delete waiting[name]; delete ready[name]; reject(new Error(name + ' no responde')); }, ms) };
    for (const line of lines) window.Engine.run(name, line);
  });
}
