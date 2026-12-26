// BotArena leaderboard: round-robin of all built-in bots.
// Every pair meets in BOTH seat orders (duel X-vs-Y and duel Y-vs-X), and each
// duel itself plays the same 30 orders twice with seats swapped. League points:
// 3 per win, 1 per draw. Average score = mean duel total per bot.

import { playDuelSeatSwap } from './duel-engine.js';

export const LEAGUE_SEEDS = ['LIGA-1', 'LIGA-2', 'LIGA-3', 'LIGA-4'];

export function runRoundRobinLeaderboard(bots, seeds = LEAGUE_SEEDS) {
  const table = new Map(bots.map((bot) => [bot.id, {
    id: bot.id, name: bot.name, color: bot.color, tagline: bot.tagline,
    played: 0, wins: 0, draws: 0, losses: 0, leaguePoints: 0, scoreSum: 0, avgScore: 0,
  }]));
  const matrix = {};
  let duels = 0;
  for (const botX of bots) {
    for (const botY of bots) {
      if (botX.id === botY.id) continue;
      for (const seed of seeds) {
        const log = playDuelSeatSwap(seed + ':' + botX.id + '-vs-' + botY.id, botX, botY);
        duels++;
        const rowX = table.get(botX.id);
        const rowY = table.get(botY.id);
        rowX.played++; rowY.played++;
        rowX.scoreSum += log.totalX; rowY.scoreSum += log.totalY;
        matrix[botX.id + '>' + botY.id] = (matrix[botX.id + '>' + botY.id] || 0) + (log.winner === botX.id ? 1 : 0);
        if (log.winner === 'draw') {
          rowX.draws++; rowY.draws++; rowX.leaguePoints += 1; rowY.leaguePoints += 1;
        } else if (log.winner === botX.id) {
          rowX.wins++; rowY.losses++; rowX.leaguePoints += 3;
        } else {
          rowY.wins++; rowX.losses++; rowY.leaguePoints += 3;
        }
      }
    }
  }
  const rows = [...table.values()];
  for (const row of rows) row.avgScore = row.played ? row.scoreSum / row.played : 0;
  rows.sort((a, b) => b.leaguePoints - a.leaguePoints || b.avgScore - a.avgScore || a.name.localeCompare(b.name));
  rows.forEach((row, i) => { row.rank = i + 1; });
  return { rows, matrix, duels, seeds };
}
