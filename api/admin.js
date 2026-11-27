import { send, readBody, safeEqual, getParties, getSettings, getBets, getResults } from '../lib/core.js';
import { getJSON, setJSON, hdel } from '../lib/store.js';
import { cleanParties, DEFAULT_PARTIES, TOTAL_SEATS } from '../lib/parties.js';
import { fetchFeed, toNum } from '../lib/feed.js';

// POST { adminCode, action, ... }
export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'Fes servir POST' });
  const b = readBody(req);
  const code = process.env.ADMIN_CODE;
  if (!code) return send(res, 403, { error: 'Falta la variable ADMIN_CODE a Vercel' });
  if (!safeEqual(b.adminCode, code)) return send(res, 403, { error: 'Codi d\'admin incorrecte' });

  try {
    const parties = await getParties();
    switch (b.action) {
      case 'load': {
        const [settings, bets, manual, results] = await Promise.all([getSettings(), getBets(), getJSON('manual', null), getResults(parties)]);
        return send(res, 200, { settings, bets, manual, results, parties });
      }
      case 'results': {
        const seats = {};
        let sum = 0;
        for (const p of parties) {
          const n = Math.max(0, Math.round(toNum(b.seats?.[p.id]) || 0));
          seats[p.id] = n; sum += n;
        }
        if (sum > TOTAL_SEATS) return send(res, 400, { error: `Sumen ${sum}, més de ${TOTAL_SEATS}` });
        const esc = Math.max(0, Math.min(100, toNum(b.escrutado) || 0));
        await setJSON('manual', { seats, escrutado: esc, updatedAt: new Date().toISOString() });
        return send(res, 200, { ok: true });
      }
      case 'settings': {
        const s = await getSettings();
        if (b.mode === 'auto' || b.mode === 'manual') s.mode = b.mode;
        if (typeof b.feedUrl === 'string') {
          const u = b.feedUrl.trim();
          if (u && !/^https:\/\//i.test(u)) return send(res, 400, { error: 'La URL ha de començar per https://' });
          s.feedUrl = u;
        }
        await setJSON('settings', { mode: s.mode, feedUrl: s.feedUrl });
        await setJSON('feedcache', null);
        return send(res, 200, { ok: true, settings: s });
      }
      case 'testFeed': {
        const parsed = await fetchFeed(String(b.feedUrl || ''), parties);
        return send(res, 200, { ok: true, parsed });
      }
      case 'deleteBet': {
        await hdel('bets', String(b.id || ''));
        return send(res, 200, { ok: true });
      }
      case 'parties': {
        const list = b.reset ? DEFAULT_PARTIES : cleanParties(b.parties);
        await setJSON('parties', list);
        return send(res, 200, { ok: true, parties: list });
      }
      default:
        return send(res, 400, { error: 'Acció desconeguda' });
    }
  } catch (e) {
    send(res, 500, { error: e.message });
  }
}
