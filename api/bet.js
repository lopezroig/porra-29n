import { send, readBody, safeEqual, hashPin, slug, getParties, isClosed } from '../lib/core.js';
import { hgetJSON, hsetJSON } from '../lib/store.js';
import { TOTAL_SEATS } from '../lib/parties.js';

// POST { op: 'save' | 'get', name, pin, code, seats }
export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'Usa POST' });
  try {
    const b = readBody(req);
    const name = String(b.name || '').trim().replace(/\s+/g, ' ');
    const pin = String(b.pin || '').trim();
    const id = slug(name);
    if (name.length < 2 || name.length > 24 || !id) return send(res, 400, { error: 'Pon un nombre de 2 a 24 letras' });
    if (!/^\d{4}$/.test(pin)) return send(res, 400, { error: 'El PIN son 4 números' });

    const existing = await hgetJSON('bets', id);
    const pinOk = existing && safeEqual(existing.pin, hashPin(id, pin));

    if (b.op === 'get') {
      if (!existing) return send(res, 404, { error: 'No hay apuesta con ese nombre' });
      if (!pinOk) return send(res, 403, { error: 'PIN incorrecto' });
      return send(res, 200, { name: existing.name, seats: existing.seats, at: existing.at });
    }

    if (isClosed()) return send(res, 403, { error: 'Las apuestas ya están cerradas' });
    const group = process.env.GROUP_CODE;
    if (group && !safeEqual(String(b.code || '').trim().toLowerCase(), group.trim().toLowerCase())) {
      return send(res, 403, { error: 'Código del grupo incorrecto' });
    }
    if (existing && !pinOk) return send(res, 403, { error: 'Ese nombre ya tiene apuesta. Pon su PIN para cambiarla.' });

    const parties = await getParties();
    const seats = {};
    let sum = 0;
    for (const p of parties) {
      const n = Number(b.seats?.[p.id] ?? 0);
      if (!Number.isInteger(n) || n < 0 || n > TOTAL_SEATS) return send(res, 400, { error: 'Escaños no válidos en ' + p.name });
      seats[p.id] = n;
      sum += n;
    }
    if (sum !== TOTAL_SEATS) return send(res, 400, { error: `Tienen que sumar ${TOTAL_SEATS} (ahora ${sum})` });

    const record = { name, seats, pin: hashPin(id, pin), at: existing?.at || new Date().toISOString(), editedAt: new Date().toISOString() };
    await hsetJSON('bets', id, record);
    send(res, 200, { ok: true, id, name, seats });
  } catch (e) {
    send(res, 500, { error: e.message });
  }
}
