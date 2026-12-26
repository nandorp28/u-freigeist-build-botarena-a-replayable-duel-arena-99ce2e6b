// BotArena developer IO: JSON export and import of a full duel log.
// Export serialises seed, bots, all 30 orders, both seat-swap legs with every
// bid / winner / capacity / running score, totals and the log hash. Import
// re-derives the hash and rejects a log whose contents were tampered with.

import { hashDuelLog } from './duel-engine.js';

export function exportDuelLogJson(log) {
  return JSON.stringify(log, null, 2);
}

export function downloadDuelLogJson(log) {
  const blob = new Blob([exportDuelLogJson(log)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'botarena-duel-' + log.seed + '-' + log.hash.slice(0, 10) + '.json';
  link.click();
  URL.revokeObjectURL(url);
}

export function importDuelLogJson(jsonText) {
  const log = JSON.parse(jsonText);
  if (log.game !== 'BotArena' || !Array.isArray(log.orders) || log.orders.length !== 30) {
    throw new Error('Not a BotArena duel log (needs game:"BotArena" and exactly 30 orders)');
  }
  if (!Array.isArray(log.legs) || log.legs.length !== 2) {
    throw new Error('Duel log must contain both seat-swap legs');
  }
  const recomputed = hashDuelLog(log);
  if (recomputed !== log.hash) {
    throw new Error('Hash mismatch: log says ' + log.hash + ', contents hash to ' + recomputed);
  }
  return log;
}

export function verifyDuelLogHash(log) {
  return hashDuelLog(log) === log.hash;
}
