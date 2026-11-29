import { send, getParties, OFFICIAL_FEED } from '../lib/core.js';
import { fetchFeed } from '../lib/feed.js';

// Diagnòstic: comprova si el servidor arriba a l'escrutini oficial i si el sap llegir.
export default async function handler(req, res) {
  const t = Date.now();
  try {
    const r = await fetch(OFFICIAL_FEED, { headers: { 'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36', accept: 'application/json, text/plain, */*', referer: 'https://resultados.29neleccionesgenerales.es/' }, signal: AbortSignal.timeout(8000) });
    const status = r.status;
    const headers = Object.fromEntries([...r.headers].filter(([k]) => /waf|server|cache|cf-|x-|akamai|location|content-type|set-cookie/i.test(k)).map(([k, v]) => [k, k === 'set-cookie' ? '(hi ha cookie)' : v]));
    const bodyStart = (await r.text()).slice(0, 200);
    let parsed = null, parseError = null;
    try { parsed = await fetchFeed(OFFICIAL_FEED, await getParties()); } catch (e) { parseError = e.message; }
    send(res, 200, { status, headers, bodyStart, ms: Date.now() - t, parsed, parseError });
  } catch (e) {
    send(res, 200, { status: null, error: e.message });
  }
}
