// BotArena version comparison: version X vs version Y against the SAME three
// opponents on the SAME seeds. Reports the score difference per opponent and
// lists every order where the result changed between the two versions.

import { playDuelSeatSwap } from './duel-engine.js';

export const COMPARE_SEEDS = ['VGL-1', 'VGL-2', 'VGL-3', 'VGL-4', 'VGL-5', 'VGL-6'];

function changedOrdersBetween(logX, logY, opponentName) {
  const changed = [];
  for (let leg = 0; leg < 2; leg++) {
    for (let i = 0; i < 30; i++) {
      const ex = logX.legs[leg].entries[i];
      const ey = logY.legs[leg].entries[i];
      // The compared bot sits in Seat A in leg 1 and Seat B in leg 2.
      const wonX = leg === 0 ? ex.winnerSeat === 'A' : ex.winnerSeat === 'B';
      const wonY = leg === 0 ? ey.winnerSeat === 'A' : ey.winnerSeat === 'B';
      const bidX = leg === 0 ? ex.bidA : ex.bidB;
      const bidY = leg === 0 ? ey.bidA : ey.bidB;
      if (wonX !== wonY || (wonX && ex.profit !== ey.profit)) {
        changed.push({
          opponent: opponentName, seed: logX.seed, leg: leg + 1, orderIndex: i,
          size: ex.size, ceiling: ex.ceiling, cost: ex.cost,
          bidX, bidY, wonX, wonY,
          profitX: wonX ? ex.profit : 0, profitY: wonY ? ey.profit : 0,
          delta: (wonY ? ey.profit : 0) - (wonX ? ex.profit : 0),
        });
      }
    }
  }
  return changed;
}

export function compareBotVersions(versionX, versionY, opponents, seeds = COMPARE_SEEDS) {
  const perOpponent = [];
  const changedOrders = [];
  let totalX = 0;
  let totalY = 0;
  let winsX = 0;
  let winsY = 0;
  let draws = 0;
  for (const opponent of opponents) {
    let sumX = 0;
    let sumY = 0;
    let oppX = 0;
    let oppY = 0;
    for (const seed of seeds) {
      const duelSeed = seed + ':vs-' + opponent.id;
      const logX = playDuelSeatSwap(duelSeed, versionX, opponent);
      const logY = playDuelSeatSwap(duelSeed, versionY, opponent);
      sumX += logX.totalX; sumY += logY.totalX; oppX += logX.totalY; oppY += logY.totalY;
      if (logX.winner === versionX.id) winsX++; else if (logX.winner === 'draw') draws++;
      if (logY.winner === versionY.id) winsY++;
      changedOrders.push(...changedOrdersBetween(logX, logY, opponent.name));
    }
    totalX += sumX; totalY += sumY;
    perOpponent.push({
      opponent: opponent.name, color: opponent.color, duels: seeds.length,
      scoreX: sumX, scoreY: sumY, diff: sumY - sumX,
      avgX: sumX / seeds.length, avgY: sumY / seeds.length,
      concededX: oppX, concededY: oppY,
    });
  }
  // Biggest gains for version Y first, then the biggest losses.
  changedOrders.sort((a, b) => b.delta - a.delta);
  return {
    versionX: versionX.name, versionY: versionY.name,
    opponents: opponents.map((o) => o.name), seeds,
    perOpponent, totalX, totalY, diff: totalY - totalX,
    winsX, winsY, draws, changedOrders,
    changedCount: changedOrders.length,
  };
}
