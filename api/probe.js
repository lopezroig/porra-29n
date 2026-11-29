import { send, getParties, OFFICIAL_FEED } from '../lib/core.js';
import { fetchFeed } from '../lib/feed.js';

// Diagnòstic: comprova si el servidor arriba a l'escrutini oficial i si el sap llegir.
export default async function handler(req, res) {
  const t = Date.now();
  try {
    const r = await fetch(OFFICIAL_FEED, { headers: { 'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36', accept: 'application/json, text/plain, */*', referer: 'https://resultados.29neleccionesgenerales.es/' }, signal: AbortSignal.timeout(8000) });
    const status = r.status;
    let parsed = null, parseError = null;
    try { parsed = await fetchFeed(OFFICIAL_FEED, await getParties()); } catch (e) { parseError = e.message; }
    send(res, 200, { status, ms: Date.now() - t, parsed, parseError });
  } catch (e) {
    send(res, 200, { status: null, error: e.message });
  }
}
