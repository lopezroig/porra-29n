// Lector tolerante del escrutinio. El formato exacto de la web del Ministerio
// para el 29-N no se conoce hasta que se publica, así que en vez de atarnos a
// un esquema buscamos en el JSON:
//   - la lista de candidaturas con un nombre y un número de escaños
//   - el porcentaje escrutado
// También acepta el formato propio: { seats: { pp: 130, ... }, escrutado: 42.3 }

import { matchParty, TOTAL_SEATS } from './parties.js';

const NAME_KEY = /^(siglas?|nombre|name|partido|candidatura|label|formacion|abreviatura|acronimo|short_?name|cod_?siglas)$/i;
const NAME_KEY_LOOSE = /sigla|nombre|name|partido|candidatura|formaci/i;
const SEATS_KEY = /esca|diput|electos?$|seats|elegidos|^ele$|^dip$/i;
const SCRUT_KEY = /escrut|scrutin|counted|mesas_?escr|porc_?escr|pct_?escr/i;

export function toNum(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : NaN;
  if (typeof v !== 'string') return NaN;
  const s = v.trim().replace(/%$/, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.');
  return s === '' ? NaN : Number(s);
}

function pickKey(obj, strict, loose) {
  const keys = Object.keys(obj);
  return keys.find(k => strict.test(k)) || (loose ? keys.find(k => loose.test(k)) : undefined);
}

// Recorre el JSON y devuelve todos los arrays de objetos.
function* arrays(node, depth = 0) {
  if (depth > 12 || node == null || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    if (node.length && node.every(x => x && typeof x === 'object' && !Array.isArray(x))) yield node;
    for (const x of node) yield* arrays(x, depth + 1);
  } else {
    for (const v of Object.values(node)) yield* arrays(v, depth + 1);
  }
}

function findScrutiny(node, depth = 0) {
  if (depth > 6 || node == null || typeof node !== 'object' || Array.isArray(node)) return NaN;
  for (const [k, v] of Object.entries(node)) {
    if (SCRUT_KEY.test(k)) {
      const n = toNum(v);
      if (n >= 0 && n <= 100) return n;
    }
  }
  for (const v of Object.values(node)) {
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      const n = findScrutiny(v, depth + 1);
      if (!Number.isNaN(n)) return n;
    }
  }
  return NaN;
}

export function parseFeed(json, parties) {
  if (!json || typeof json !== 'object') throw new Error('El escrutinio no es JSON');

  // Formato propio
  if (json.seats && typeof json.seats === 'object' && !Array.isArray(json.seats)) {
    const seats = {};
    for (const p of parties) seats[p.id] = Math.max(0, Math.round(toNum(json.seats[p.id]) || 0));
    return { seats, escrutado: toNum(json.escrutado) || 0, unmatched: [] };
  }

  // Busca la mejor lista de candidaturas
  let best = null;
  for (const arr of arrays(json)) {
    const sample = arr[0];
    const nk = pickKey(sample, NAME_KEY, NAME_KEY_LOOSE);
    const sk = Object.keys(sample).find(k => SEATS_KEY.test(k) && !Number.isNaN(toNum(sample[k])));
    if (!nk || !sk) continue;
    const rows = arr.map(o => ({ name: String(o[nk] ?? ''), seats: Math.max(0, Math.round(toNum(o[sk]) || 0)) }));
    const sum = rows.reduce((a, r) => a + r.seats, 0);
    if (sum < 1 || sum > TOTAL_SEATS) continue;
    const score = sum * 1000 + rows.length;
    if (!best || score > best.score) best = { rows, score };
  }
  if (!best) throw new Error('No encuentro la lista de partidos con escaños en el JSON');

  const seats = Object.fromEntries(parties.map(p => [p.id, 0]));
  const unmatched = [];
  const fallback = parties.find(p => p.id === 'otros') ? 'otros' : null;
  for (const r of best.rows) {
    if (!r.seats) continue;
    const id = matchParty(r.name, parties) || fallback;
    if (id) seats[id] += r.seats;
    if (!matchParty(r.name, parties)) unmatched.push(r.name + ' (' + r.seats + ')');
  }
  const esc = findScrutiny(json);
  return { seats, escrutado: Number.isNaN(esc) ? null : esc, unmatched };
}

export async function fetchFeed(url, parties) {
  if (!/^https:\/\//i.test(url)) throw new Error('La URL del escrutinio debe empezar por https://');
  const r = await fetch(url, {
    headers: { 'user-agent': 'Mozilla/5.0 (porra-29n)', accept: 'application/json,text/plain,*/*' },
    signal: AbortSignal.timeout(8000)
  });
  if (!r.ok) throw new Error('El escrutinio respondió ' + r.status);
  const txt = await r.text();
  let json;
  try { json = JSON.parse(txt); } catch { throw new Error('La URL no devuelve JSON'); }
  return parseFeed(json, parties);
}
