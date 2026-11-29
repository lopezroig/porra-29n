// Partits per defecte per al Congrés (29-N 2026).
// `pos` ordena l'hemicicle d'esquerra (0) a dreta (100).
// `aliases` serveix per reconèixer el partit a les dades de l'escrutini.
export const DEFAULT_PARTIES = [
  { id: 'pp', name: 'PP', color: '#1d84ce', pos: 80, aliases: ['PP', 'PARTIDO POPULAR'] },
  { id: 'psoe', name: 'PSOE', color: '#e30613', pos: 40, aliases: ['PSOE', 'PSC', 'PSDEG', 'PSE', 'PARTIDO SOCIALISTA'] },
  { id: 'vox', name: 'Vox', color: '#5ac035', pos: 95, aliases: ['VOX'] },
  { id: 'fa', name: 'Front Ampli', color: '#e5197e', pos: 25, aliases: ['FA', 'FRENTE AMPLIO', 'FRONT AMPLI', 'FRONTE AMPLA', 'ARAMES', 'SUMAR', 'COMUNS', 'MES', 'IU', 'COMPROMIS'] },
  { id: 'erc', name: 'ERC', color: '#f5a623', pos: 30, aliases: ['ERC', 'ESQUERRA'] },
  { id: 'junts', name: 'Junts', color: '#2ec4c6', pos: 65, aliases: ['JUNTS', 'JXCAT'] },
  { id: 'bildu', name: 'EH Bildu', color: '#b7c92a', pos: 22, aliases: ['BILDU'] },
  { id: 'pnv', name: 'PNV', color: '#2e7d32', pos: 60, aliases: ['PNV', 'EAJ'] },
  { id: 'podemos', name: 'Podemos', color: '#6c3483', pos: 10, aliases: ['PODEMOS'] },
  { id: 'bng', name: 'BNG', color: '#7fb8e6', pos: 24, aliases: ['BNG'] },
  { id: 'cc', name: 'CC', color: '#f2cf2e', pos: 62, aliases: ['CC', 'CCA', 'COALICION CANARIA'] },
  { id: 'upn', name: 'UPN', color: '#2a4f8f', pos: 76, aliases: ['UPN'] },
  { id: 'salf', name: 'SALF', color: '#8d6e63', pos: 98, aliases: ['SALF', 'SE ACABO LA FIESTA'] },
  { id: 'aa', name: 'Adelante Andalucía', color: '#0f9d8a', pos: 15, aliases: ['ADELANTE'] },
  { id: 'alhora', name: 'Alhora', color: '#3f51b5', pos: 70, aliases: ['ALHORA'] },
  { id: 'otros', name: 'Altres', color: '#9e9e9e', pos: 50, aliases: [] }
];

export const TOTAL_SEATS = 350;

export function norm(s) {
  return String(s || '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .replace(/\./g, '')
    .replace(/[^A-Z0-9]+/g, ' ')
    .trim();
}

// Devuelve el id del partido que corresponde a un nombre del escrutinio, o null.
export function matchParty(rawName, parties) {
  const n = norm(rawName);
  if (!n) return null;
  const tokens = new Set(n.split(' '));
  // Els partits petits primer: "ERC-PODEMOS" és ERC, "UPN-PP" és UPN, "NC-BC, PODEMOS…" no és PP.
  const late = ['pp', 'psoe', 'fa', 'podemos'];
  const rank = p => (p.id === 'erc' ? -1 : late.includes(p.id) ? 1 + late.indexOf(p.id) : 0);
  const ordered = [...parties].sort((a, b) => rank(a) - rank(b));
  for (const p of ordered) {
    for (const a of p.aliases || []) {
      const na = norm(a);
      if (!na) continue;
      if (na.includes(' ') ? (' ' + n + ' ').includes(' ' + na + ' ') : tokens.has(na)) return p.id;
    }
  }
  return null;
}

export function cleanParties(list) {
  if (!Array.isArray(list) || !list.length) return DEFAULT_PARTIES;
  const seen = new Set();
  const out = [];
  for (const p of list) {
    const id = String(p.id || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 16);
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push({
      id,
      name: String(p.name || id).slice(0, 30),
      color: /^#[0-9a-f]{6}$/i.test(p.color) ? p.color : '#9e9e9e',
      pos: Math.max(0, Math.min(100, Number(p.pos) || 50)),
      aliases: (Array.isArray(p.aliases) ? p.aliases : String(p.aliases || '').split(','))
        .map(a => String(a).trim()).filter(Boolean).slice(0, 12)
    });
  }
  return out.length ? out : DEFAULT_PARTIES;
}
