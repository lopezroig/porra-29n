// Almacén mínimo sobre Upstash Redis (REST). Sin dependencias.
// Vercel inyecta KV_REST_API_URL / KV_REST_API_TOKEN al conectar Upstash;
// también vale UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN.
// Sin variables, usa memoria (solo para probar en local: se pierde al reiniciar).

const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const PREFIX = 'porra29n:';

const mem = globalThis.__porraMem || (globalThis.__porraMem = { kv: new Map(), h: new Map() });

export const hasStore = Boolean(URL_ && TOKEN);

async function cmd(...args) {
  if (!hasStore) return memCmd(args);
  const r = await fetch(URL_, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + TOKEN, 'content-type': 'application/json' },
    body: JSON.stringify(args)
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw new Error('Redis: ' + (j.error || r.status));
  return j.result;
}

function memCmd([op, key, ...rest]) {
  const O = String(op).toUpperCase();
  if (O === 'GET') return mem.kv.get(key) ?? null;
  if (O === 'SET') { mem.kv.set(key, rest[0]); return 'OK'; }
  if (O === 'DEL') { mem.kv.delete(key); mem.h.delete(key); return 1; }
  const h = mem.h.get(key) || new Map();
  mem.h.set(key, h);
  if (O === 'HSET') { h.set(rest[0], rest[1]); return 1; }
  if (O === 'HGET') return h.get(rest[0]) ?? null;
  if (O === 'HDEL') return h.delete(rest[0]) ? 1 : 0;
  if (O === 'HGETALL') return [...h.entries()].flat();
  throw new Error('op no soportada ' + O);
}

export async function getJSON(key, fallback = null) {
  const v = await cmd('GET', PREFIX + key);
  if (v == null) return fallback;
  try { return JSON.parse(v); } catch { return fallback; }
}
export async function setJSON(key, value) {
  return cmd('SET', PREFIX + key, JSON.stringify(value));
}
export async function hgetAllJSON(key) {
  const flat = (await cmd('HGETALL', PREFIX + key)) || [];
  const out = {};
  if (Array.isArray(flat)) {
    for (let i = 0; i < flat.length; i += 2) {
      try { out[flat[i]] = JSON.parse(flat[i + 1]); } catch { /* ignora basura */ }
    }
  } else if (flat && typeof flat === 'object') {
    for (const [k, v] of Object.entries(flat)) { try { out[k] = JSON.parse(v); } catch {} }
  }
  return out;
}
export async function hgetJSON(key, field) {
  const v = await cmd('HGET', PREFIX + key, field);
  if (v == null) return null;
  try { return JSON.parse(v); } catch { return null; }
}
export async function hsetJSON(key, field, value) {
  return cmd('HSET', PREFIX + key, field, JSON.stringify(value));
}
export async function hdel(key, field) {
  return cmd('HDEL', PREFIX + key, field);
}
