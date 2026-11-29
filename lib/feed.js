// Lector tolerante del escrutinio. El formato exacto de la web del Ministerio
// para el 29-N no se conoce hasta que se publica, así que en vez de atarnos a
// un esquema buscamos en el JSON:
//   - la lista de candidaturas con un nombre y un número de escaños
//   - el porcentaje escrutado
// También acepta el formato propio: { seats: { pp: 130, ... }, escrutado: 42.3 }

import { matchParty, TOTAL_SEATS } from './parties.js';

const NAME_KEY = /^(siglas?|nombre|name|partido|candidatura|label|formacion|abreviatura|acronimo|short_?name|cod_?siglas)$/i;
const NAME_KEY_LOOSE = /sigla|nombre|name|partido|candidatura|formaci/i;
const SEATS_KEY = /esca|diput|electos?$|seats|elegidos|^ele$|^dip$|^cargos$/i;
const SCRUT_PCT = /^(porc|pct|percent).*escrut|escrutad.*(porc|pct|percent)/i;
const SCRUT_KEY = /escrut|scrutin|counted|mesas_?escr|porc_?escr|pct_?escr/i;

export function toNum(v) {
  // La web del Ministeri dona molts valors com { pro, def }: agafem el provisional.
  if (v && typeof v === 'object' && !Array.isArray(v) && ('pro' in v || 'def' in v)) v = v.pro ?? v.def;
  if (typeof v === 'number') return Number.isFinite(v) ? v : NaN;
  if (typeof v !== 'string') return NaN;
  const s = v.trim().replace(/%$/, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.');
  return s === '' ? NaN : Number(s);
}

function pickKey(obj, strict, loose) {
  const keys = Object.keys(obj);
  return keys.find(k => strict.test(k)) || (loose ? keys.find(k => loose.test(k)) : undefined);
}

// Claus que no volem mirar: dades de l'elecció anterior (…Ant) i el mapa per províncies.
const SKIP_KEY = /Ant$|anterior|previous|^mapa$|avances/i;
const CODE_KEY = /^(codigo|cod|codPartido|idPartido|partido|agrupacion|codAgrupacion|id|candidatura|codCandidatura)$/i;

// Recorre el JSON y devuelve todos los arrays de objetos.
function* arrays(node, depth = 0) {
  if (depth > 12 || node == null || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    if (node.length && node.every(x => x && typeof x === 'object' && !Array.isArray(x))) yield node;
    for (const x of node) yield* arrays(x, depth + 1);
  } else {
    for (const [k, v] of Object.entries(node)) if (!SKIP_KEY.test(k)) yield* arrays(v, depth + 1);
  }
}

// Nom d'una fila: un camp de text amb sigles/nom, o un codi que traduïm amb el nomenclàtor.
function rowName(o, codeMap) {
  for (const k of Object.keys(o)) {
    if (NAME_KEY.test(k) && typeof o[k] === 'string' && o[k].trim()) return o[k];
  }
  for (const k of Object.keys(o)) {
    if (NAME_KEY_LOOSE.test(k) && typeof o[k] === 'string' && o[k].trim() && !/^\d+$/.test(o[k])) return o[k];
  }
  if (codeMap) {
    for (const k of Object.keys(o)) {
      if (CODE_KEY.test(k) && o[k] != null && typeof o[k] !== 'object' && codeMap[String(o[k])]) return codeMap[String(o[k])];
    }
  }
  return '';
}

function findScrutiny(node, depth = 0, re = SCRUT_PCT) {
  if (depth > 6 || node == null || typeof node !== 'object' || Array.isArray(node)) return NaN;
  for (const [k, v] of Object.entries(node)) {
    if (SKIP_KEY.test(k)) continue;
    if (re.test(k)) {
      const n = toNum(v);
      if (n >= 0 && n <= 100) return n;
    }
  }
  for (const [k, v] of Object.entries(node)) {
    if (SKIP_KEY.test(k)) continue;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      const n = findScrutiny(v, depth + 1, re);
      if (!Number.isNaN(n)) return n;
    }
  }
  return NaN;
}

export function parseFeed(json, parties, codeMap = null) {
  if (!json || typeof json !== 'object') throw new Error('L\'escrutini no és JSON');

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
    const sk = Object.keys(sample).find(k => SEATS_KEY.test(k) && !Number.isNaN(toNum(sample[k])));
    if (!sk || !rowName(sample, codeMap)) continue;
    const rows = arr.map(o => ({ name: String(rowName(o, codeMap)), seats: Math.max(0, Math.round(toNum(o[sk]) || 0)) }));
    const sum = rows.reduce((a, r) => a + r.seats, 0);
    if (sum < 1 || sum > TOTAL_SEATS) continue;
    const score = sum * 1000 + rows.length;
    if (!best || score > best.score) best = { rows, score };
  }
  if (!best) throw new Error('No trobo la llista de partits amb escons al JSON');

  const seats = Object.fromEntries(parties.map(p => [p.id, 0]));
  const unmatched = [];
  const fallback = parties.find(p => p.id === 'otros') ? 'otros' : null;
  for (const r of best.rows) {
    if (!r.seats) continue;
    const id = matchParty(r.name, parties) || fallback;
    if (id) seats[id] += r.seats;
    if (!matchParty(r.name, parties)) unmatched.push(r.name + ' (' + r.seats + ')');
  }
  let esc = findScrutiny(json);
  if (Number.isNaN(esc)) esc = findScrutiny(json, 0, SCRUT_KEY);
  return { seats, escrutado: Number.isNaN(esc) ? null : esc, unmatched };
}

const HEADERS = {
  'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
  accept: 'application/json, text/plain, */*',
  'accept-language': 'es-ES,es;q=0.9,ca;q=0.8'
};

async function getJSON(url) {
  const r = await fetch(url, { headers: { ...HEADERS, referer: new URL(url).origin + '/' }, signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error('L\'escrutini ha respost ' + r.status);
  const txt = await r.text();
  try { return JSON.parse(txt); } catch { throw new Error('La URL no retorna JSON'); }
}

// Nomenclàtor de partits de la web del Ministeri (codi -> sigles), per si l'escrutini
// només dona codis. Es guarda en memòria mentre la funció viu.
let codeCache = null;
async function getCodeMap(url) {
  if (!/backend-difu/.test(url)) return null;
  if (codeCache && Date.now() - codeCache.at < 3600e3) return codeCache.map;
  try {
    const j = await getJSON(new URL(url).origin + '/backend-difu/nomenclator/getPartidosColorAgrup');
    const el = (j.elecciones || []).find(e => Number(e.eleccion) === 2) || (j.elecciones || [])[0];
    const keys = Object.keys(el?.convocatoria || {}).sort((a, b) => a.slice(3).localeCompare(b.slice(3)) || a.localeCompare(b));
    const conv = el.convocatoria[keys[keys.length - 1]];
    const map = {};
    for (const [code, p] of Object.entries(conv.partidos || {})) {
      map[code] = p.siglas || p.nombre;
      if (p.agrupacion && !map['a' + p.agrupacion]) map['a' + p.agrupacion] = p.siglas || p.nombre;
    }
    codeCache = { at: Date.now(), map };
    return map;
  } catch { return null; }
}

// La web del Ministeri canvia la URL segons la fase de la nit (…/getScopeData/<àmbit>/<fase>/2/<fase-1>/1/30).
// Si ens donen una URL d'aquest tipus, la posem al dia amb la fase que diu getConfig.
const MIN_RE = /(\/backend-difu\/scope\/data\/)getScopeData\w*\/([0-9a-z]+)\/\d+\/(\d+)\/\d+\/(\d+)\/(\d+)$/i;
async function resolveUrl(url) {
  const m = url.match(MIN_RE);
  if (!m) return url;
  try {
    const cfg = await getJSON(new URL(url).origin + '/backend-difu/web/getConfig');
    const f = Number(cfg.numeroDeFase);
    if (Number.isInteger(f) && f >= 1) {
      return url.replace(MIN_RE, `$1getScopeData/$2/${f}/$3/${f - 1}/$4/$5`);
    }
  } catch { /* fem servir la URL tal qual */ }
  return url;
}

export async function fetchFeed(url, parties) {
  if (!/^https:\/\//i.test(url)) throw new Error('La URL de l\'escrutini ha de començar per https://');
  const real = await resolveUrl(url);
  const [json, codeMap] = await Promise.all([getJSON(real), getCodeMap(url)]);
  return parseFeed(json, parties, codeMap);
}
