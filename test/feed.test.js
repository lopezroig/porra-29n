import assert from 'node:assert/strict';
import { parseFeed } from '../lib/feed.js';
import { DEFAULT_PARTIES, matchParty } from '../lib/parties.js';
const P = DEFAULT_PARTIES;

// Nombres típicos del escrutinio
const cases = { 'PP': 'pp', 'PSOE': 'psoe', 'PSC-PSOE': 'psoe', 'VOX': 'vox', 'ERC-PODEMOS': 'erc', 'JxCAT-JUNTS': 'junts',
  'EH Bildu': 'bildu', 'EAJ-PNV': 'pnv', 'B.N.G.': 'bng', 'CCa': 'cc', 'UPN': 'upn', 'SALF': 'salf', 'Se Acabó La Fiesta': 'salf',
  'FRENTE AMPLIO': 'fa', 'COMUNS': 'fa', 'PODEMOS': 'podemos', 'ADELANTE ANDALUCÍA': 'aa', 'PACMA': null, 'ALHORA': 'alhora', 'COMUNS-FRONT AMPLI': 'fa' };
for (const [n, id] of Object.entries(cases)) assert.equal(matchParty(n, P), id, n);

// Estructura tipo Ministerio (anidada, strings con coma)
const feed = { totales: { mesas: { porcentajeEscrutado: '42,35' } }, partidos: [
  { siglas: 'PP', votos: '7.000.000', diputados: 131 }, { siglas: 'PSOE', votos: '6.100.000', diputados: 108 },
  { siglas: 'VOX', votos: 1, diputados: '66' }, { siglas: 'FRENTE AMPLIO', diputados: 12 }, { siglas: 'ERC', diputados: 7 },
  { siglas: 'JxCAT-JUNTS', diputados: 7 }, { siglas: 'EH Bildu', diputados: 6 }, { siglas: 'EAJ-PNV', diputados: 5 },
  { siglas: 'BNG', diputados: 2 }, { siglas: 'CCa', diputados: 1 }, { siglas: 'UPN', diputados: 1 }, { siglas: 'ADELANTE ANDALUCÍA', diputados: 2 },
  { siglas: 'TERUEL EXISTE', diputados: 2 }, { siglas: 'PACMA', diputados: 0 } ] };
const r = parseFeed(feed, P);
assert.equal(r.escrutado, 42.35);
assert.equal(r.seats.pp, 131); assert.equal(r.seats.vox, 66); assert.equal(r.seats.otros, 2);
assert.equal(Object.values(r.seats).reduce((a, b) => a + b, 0), 350);
assert.deepEqual(r.unmatched, ['TERUEL EXISTE (2)']);

// Formato propio
const own = parseFeed({ seats: { pp: 130, psoe: 110 }, escrutado: 12 }, P);
assert.equal(own.seats.psoe, 110); assert.equal(own.escrutado, 12);

// Sin datos útiles
assert.throws(() => parseFeed({ a: [{ x: 1 }] }, P));
console.log('feed tests ok');

// Format de la web del Ministeri: valors { pro, def }, codis de partit, dades anteriors (…Ant) i mapa
const codeMap = { '7': 'PP', '1': 'PSOE', '6': 'VOX', '13': 'FA', '67': 'UPN-PP', '43': 'ERC', '30': 'NC-BC, PODEMOS, IU, SUMAR', '48': 'ALHORA' };
const min = { scope: {
  escrutinio: { porcMesasEscrutadas: { pro: 12.5, def: 12.5 }, partidos: [
    { codigo: 7, votos: { pro: 1 }, escanos: { pro: 140, def: 140 } }, { codigo: 1, escanos: { pro: 110, def: 110 } },
    { codigo: 6, escanos: { pro: 60, def: 60 } }, { codigo: 13, escanos: { pro: 20, def: 20 } }, { codigo: 67, escanos: { pro: 2, def: 2 } },
    { codigo: 43, escanos: { pro: 8, def: 8 } }, { codigo: 30, escanos: { pro: 1, def: 1 } }, { codigo: 48, escanos: { pro: 1, def: 1 } }, { codigo: 99, escanos: { pro: 8, def: 8 } } ] },
  escrutinioAnt: { porcMesasEscrutadas: 100, partidos: [{ codigo: 7, escanos: 137 }, { codigo: 1, escanos: 213 }] } },
  mapa: [{ escrutinio: { partidos: [{ codigo: 7, escanos: { pro: 3 } }] } }] };
const m = parseFeed(min, P, codeMap);
assert.equal(m.escrutado, 12.5);
assert.equal(m.seats.pp, 140); assert.equal(m.seats.upn, 2); assert.equal(m.seats.fa, 21); assert.equal(m.seats.alhora, 1); assert.equal(m.seats.otros, 8);
assert.equal(matchParty('UPN-PP', P), 'upn'); assert.equal(matchParty('CCa-1ºCAN', P), 'cc'); assert.equal(matchParty('PSE-EE (PSOE)', P), 'psoe');
console.log('ministeri tests ok');

// Dades reals del Ministeri (9,43% escrutat): codis + "cargos"
const real = { scope: { escrutinio: { envio: 19, censoNocheEscrutado: { pro: 82358 }, mesasEscrutadas: { pro: 40 }, porcMesasEscrutadas: { pro: 9.43, def: 9.43 }, cargos: { pro: 350 },
  partidos: [['7',121],['1',114],['6',51],['43',11],['13',10],['133',8],['42',5],['4',4],['70',3],['77',3],['109',2],['67',1],['5',0]].map(([c, n]) => ({ codigo: c, cargos: { pro: n, def: n }, votos: { pro: 0 } })) } }, mapa: [] };
const cm = { '7':'PP','1':'PSOE','6':'VOX','43':'ERC','13':'FA','133':'EH BILDU','42':'JxCat','4':'ADELANTE ANDALUCÍA','70':'EAJ-PNV','77':'COMPROMIS-EUPV-PODEM-ERPV','109':'BNG','67':'UPN-PP','5':'PACMA' };
const rr = parseFeed(real, P, cm);
assert.equal(rr.escrutado, 9.43);
assert.deepEqual([rr.seats.pp, rr.seats.psoe, rr.seats.vox, rr.seats.erc, rr.seats.fa, rr.seats.bildu, rr.seats.junts, rr.seats.aa, rr.seats.pnv, rr.seats.bng, rr.seats.upn, rr.seats.otros], [121,114,51,11,13,8,5,4,3,2,1,0]);
console.log('dades reals ok');
