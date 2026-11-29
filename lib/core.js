import crypto from 'node:crypto';
import { DEFAULT_PARTIES, cleanParties } from './parties.js';
import { getJSON, setJSON, hgetAllJSON, hasStore } from './store.js';
import { fetchFeed } from './feed.js';

// Escrutini del Congrés, àmbit Espanya, a la web oficial del Ministeri de l'Interior.
export const OFFICIAL_FEED = 'https://resultados.29neleccionesgenerales.es/backend-difu/scope/data/getScopeData/00000000000000000000000b/1/2/0/1/30';

export const deadline = () => process.env.DEADLINE || '2026-11-29T20:00:00+01:00';
export const isClosed = () => Date.now() >= Date.parse(deadline());

export function send(res, status, body) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.status(status).send(JSON.stringify(body));
}

export function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  try { return JSON.parse(req.body || '{}'); } catch { return {}; }
}

export function safeEqual(a, b) {
  const x = Buffer.from(String(a || '')), y = Buffer.from(String(b || ''));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

export function hashPin(id, pin) {
  return crypto.createHash('sha256').update('porra29n|' + id + '|' + pin).digest('hex');
}

export function slug(name) {
  return String(name).normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30);
}

export async function getParties() {
  return cleanParties(await getJSON('parties', DEFAULT_PARTIES));
}

export async function getSettings() {
  const s = Object.assign({ mode: 'auto', feedUrl: '' }, await getJSON('settings', {}));
  if (!s.feedUrl) s.feedUrl = process.env.RESULTS_URL || OFFICIAL_FEED;
  return s;
}

// Resultados: automáticos (URL del escrutinio, con caché de 20 s) o manuales.
export async function getResults(parties) {
  const settings = await getSettings();
  const manual = await getJSON('manual', null);
  if (settings.mode === 'auto' && settings.feedUrl) {
    const cache = await getJSON('feedcache', null);
    if (cache && Date.now() - cache.at < 20000 && cache.url === settings.feedUrl) return cache.data;
    try {
      const parsed = await fetchFeed(settings.feedUrl, parties);
      const data = { seats: parsed.seats, escrutado: parsed.escrutado, updatedAt: new Date().toISOString(), source: 'auto' };
      await setJSON('feedcache', { at: Date.now(), url: settings.feedUrl, data });
      return data;
    } catch (e) {
      if (cache) return { ...cache.data, stale: true, error: e.message };
      if (manual) return { ...manual, source: 'manual', error: e.message };
      return { seats: null, escrutado: 0, source: null, error: e.message };
    }
  }
  if (manual) return { ...manual, source: 'manual' };
  return { seats: null, escrutado: 0, source: null };
}

export async function getBets() {
  const all = await hgetAllJSON('bets');
  return Object.entries(all)
    .map(([id, b]) => ({ id, name: b.name, seats: b.seats || {}, at: b.at }))
    .sort((a, b) => String(a.at).localeCompare(String(b.at)));
}

export { hasStore };
