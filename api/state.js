import { send, getParties, getResults, getBets, isClosed, deadline, hasStore } from '../lib/core.js';

// Estado público. Antes del cierre solo se ven los nombres de quien ha apostado,
// no sus números, para que nadie copie.
export default async function handler(req, res) {
  try {
    const parties = await getParties();
    const closed = isClosed();
    const [results, bets] = await Promise.all([getResults(parties), getBets()]);
    send(res, 200, {
      now: new Date().toISOString(),
      deadline: deadline(),
      closed,
      store: hasStore,
      groupCode: Boolean(process.env.GROUP_CODE),
      parties: parties.map(({ id, name, color, pos }) => ({ id, name, color, pos })),
      bets: bets.map(b => (closed ? b : { id: b.id, name: b.name, at: b.at })),
      results
    });
  } catch (e) {
    send(res, 500, { error: e.message });
  }
}
