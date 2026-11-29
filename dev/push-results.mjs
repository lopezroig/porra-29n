// Ús: node dev/push-results.mjs '<json {fecha, esc, rows:[[sigles, escons],…]}>'
// Escriu lib/results.js amb els escons agrupats pels partits de la porra.
import fs from 'node:fs';
import { DEFAULT_PARTIES, matchParty } from '../lib/parties.js';
const d = JSON.parse(process.argv[2]);
const seats = Object.fromEntries(DEFAULT_PARTIES.map(p => [p.id, 0]));
const unmatched = [];
for (const [name, n] of d.rows) {
  const id = matchParty(name, DEFAULT_PARTIES) || 'otros';
  seats[id] += n;
  if (!matchParty(name, DEFAULT_PARTIES)) unmatched.push(name);
}
const out = { seats, escrutado: d.esc, updatedAt: new Date(d.fecha).toISOString() };
fs.writeFileSync(new URL('../lib/results.js', import.meta.url),
  '// Resultats copiats de la web oficial (es fan servir si la lectura automàtica falla).\n' +
  'export default ' + JSON.stringify(out, null, 1) + ';\n');
console.log(JSON.stringify(out), unmatched.length ? 'sense reconèixer: ' + unmatched.join(', ') : '');
