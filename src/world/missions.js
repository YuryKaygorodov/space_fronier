import { mulberry32, hash2, hashStr } from '../core/rng.js';
import { GOODS, GOODB } from '../data/goods.js';
import { PIRATE_NAMES } from '../data/factions.js';
import { player, sys, game, missions, setMissions, bountyPending, setBountyPending } from '../game/state.js';
import { Snd } from '../core/audio.js';
import { cargoMass } from './economy.js';

let missionSeq = 1;

export function getStationMissions(st) {
  if (!st) return [];
  const day = Math.floor(game.time / 86400);
  if (st._mDay !== day || !st._missions) {
    const r = mulberry32(hash2(hashStr(st.id), day, game.galaxySeed));
    const list = [];
    const n = 2 + ((r() * 2) | 0);
    for (let i = 0; i < n; i++) {
      const roll = r();
      if (roll < 0.65) {
        const g = GOODS[(r() * 8) | 0];
        const qty = 2 + ((r() * 9) | 0);
        const dest = sys.stations.filter(s => s !== st)[(r() * (sys.stations.length - 1)) | 0] || st;
        const reward = Math.round(qty * g.base * 1.6 + 300 + r() * 400);
        list.push({
          idx: i, type: 'delivery', icon: '📦',
          title: 'Доставка: ' + GOODB[g.id].n + ' ×' + qty + 'т',
          desc: '→ ' + dest.name, destId: dest.id, destName: dest.name,
          good: g.id, qty, reward,
          deadline: game.time + 3600 * 8 + r() * 3600 * 20,
        });
      } else {
        const nm = 'Пират «' + PIRATE_NAMES[(r() * PIRATE_NAMES.length) | 0] + '»';
        const reward = 800 + ((r() * 2700) | 0);
        list.push({
          idx: i, type: 'bounty', icon: '💀',
          title: 'Охота: ' + nm, desc: 'уничтожить пирата в системе',
          targetName: nm, reward, deadline: game.time + 86400,
        });
      }
    }
    st._missions = list;
    st._mDay = day;
  }
  return st._missions.filter(m => !missions.find(x => x.srcKey === st.id + ':' + m.idx));
}

export function acceptMission(idx, log, toast) {
  const st = player.dockStation;
  if (!st) return;
  const m = getStationMissions(st).find(x => x.idx === idx);
  if (!m) return;
  const id = missionSeq++;
  const nm = { ...m, id, srcKey: st.id + ':' + idx, status: 'active' };
  if (m.type === 'delivery') {
    if (cargoMass() + m.qty > player.cargoCap) { toast('Недостаточно места в трюме', 'warn', 3); return; }
    player.missionCargo.push({ id, qty: m.qty, destId: m.destId, destName: m.destName });
  } else {
    setBountyPending({ id, targetName: m.targetName });
  }
  missions.push(nm);
  log('МИССИЯ', 'Принят контракт: ' + m.title + ' (' + m.reward + ' кр)', '#7fe08a');
  toast('Контракт принят: ' + m.title, 'ok', 3);
}

export function abandonMission(id, log) {
  const m = missions.find(x => x.id === id);
  if (!m) return;
  setMissions(missions.filter(x => x !== m));
  player.missionCargo = player.missionCargo.filter(mc => mc.id !== id);
  log('МИССИЯ', 'Контракт расторгнут: ' + m.title, '#ffb454');
}

export function checkDeliveryMissions(st, log, toast) {
  for (const m of [...missions]) {
    if (m.type === 'delivery' && m.destId === st.id && m.status === 'active') {
      player.missionCargo = player.missionCargo.filter(mc => mc.id !== m.id);
      player.credits += m.reward;
      setMissions(missions.filter(x => x !== m));
      log('МИССИЯ', 'Доставка завершена: +' + m.reward + ' кр', '#7fe08a');
      toast('МИССИЯ ВЫПОЛНЕНА: +' + m.reward + ' кр', 'ok', 5);
      Snd.dock();
    }
  }
}
