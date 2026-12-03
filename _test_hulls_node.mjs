import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { readdirSync, readFileSync } = require('node:fs');
const kestrelRaw = require('./src/data/ships/kestrel-mk2.json');

import { listHulls, getHull, debugPrintHulls } from './src/shipyard-core/hulls.js';
import { computeShipStats } from './src/shipyard-core/stats.js';
import { registerWeapon } from './src/shipyard-core/catalog.js';

// import.meta.glob недоступен в чистом node — регистрируем оружие из JSON вручную.
for (const f of readdirSync('./src/data/weapons')) {
  if (f.endsWith('.json') && !f.startsWith('_')) registerWeapon(JSON.parse(readFileSync('./src/data/weapons/' + f, 'utf8')), f);
}

let fails = 0;
const ok = (n, c, e='') => { if(c) console.log('  ✓ '+n); else { console.log('  ✗ '+n+' '+e); fails++; } };

console.log('=== shipyard-core node test ===');
debugPrintHulls();

const k = kestrelRaw;
ok('kestrel JSON parses (direct import)', !!k && k.id === 'kestrel-mk2');
ok('kestrel has 10 slots', Array.isArray(k.slots) && k.slots.length === 10, ''+k?.slots?.length);
ok('all slot pos in [0..1]', k.slots.every(s => Array.isArray(s.pos) && s.pos.length === 2 && s.pos[0] >= 0 && s.pos[0] <= 1 && s.pos[1] >= 0 && s.pos[1] <= 1));
ok('outline optional/absent on kestrel', k.outline === undefined || Array.isArray(k.outline));

const fit = { W1:'pulse-laser-t1', W2:'missile-rack-t1', T1:'thruster-aft-t2', T2:'thruster-aft-t2', E1:'fueltank-t1', R1:'radiator-t1', I1:'reactor-t2', I2:'cpu-t1', C1:'cargo-t1' };
const r = computeShipStats(k, fit);
ok('starter fit ok on real kestrel JSON', r.ok, JSON.stringify(r.errors));
if (r.stats) console.log('  starter TTX: mass', r.stats.mass.toFixed(0), 'thrust', r.stats.thrust, 'power', r.stats.powerOut+'/'+r.stats.powerUse, 'cpu', r.stats.cpuMade+'/'+r.stats.cpuUsed, 'cargo', r.stats.cargoCap);

console.log(fails === 0 ? '\nALL PASS' : '\n' + fails + ' FAILED');
process.exit(fails === 0 ? 0 : 1);
