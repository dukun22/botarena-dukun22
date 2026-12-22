// Leaderboard round-robin and version comparison, built on the engine.
import { runDuel, allRounds } from './engine.js';

// Every pair plays one duel (which itself is both seat orders).
// League points: 3 per win, 1 per draw. Sorted by points, then avg score.
export function leaderboard(bots, baseSeed = 42) {
  const table = new Map(bots.map((b) => [b.id, {
    bot: b, played: 0, wins: 0, draws: 0, losses: 0,
    points: 0, scoreFor: 0, scoreAgainst: 0,
  }]));
  const matches = [];
  let pairIndex = 0;
  for (let i = 0; i < bots.length; i++) {
    for (let j = i + 1; j < bots.length; j++) {
      const seed = baseSeed + pairIndex * 17;
      pairIndex++;
      const duel = runDuel(bots[i], bots[j], seed);
      matches.push({ a: bots[i], b: bots[j], seed, duel });
      const rowA = table.get(bots[i].id), rowB = table.get(bots[j].id);
      rowA.played++; rowB.played++;
      rowA.scoreFor += duel.totalA; rowA.scoreAgainst += duel.totalB;
      rowB.scoreFor += duel.totalB; rowB.scoreAgainst += duel.totalA;
      if (duel.winner === 'A') { rowA.wins++; rowB.losses++; rowA.points += 3; }
      else if (duel.winner === 'B') { rowB.wins++; rowA.losses++; rowB.points += 3; }
      else { rowA.draws++; rowB.draws++; rowA.points++; rowB.points++; }
    }
  }
  const rows = [...table.values()].map((r) => ({
    ...r, avgScore: r.scoreFor / r.played,
    margin: (r.scoreFor - r.scoreAgainst) / r.played,
  })).sort((x, y) => y.points - x.points || y.avgScore - x.avgScore);
  return { rows, matches };
}

// Version comparison: X and Y each face the same opponents on the same
// seeds. Reports score difference and every order whose winner changed.
export function compareVersions(botX, botY, opponents, seeds = [42, 7, 99]) {
  const perOpponent = [];
  const changedOrders = [];
  let totalX = 0, totalY = 0, winsX = 0, winsY = 0;
  for (const opponent of opponents) {
    let scoreX = 0, scoreY = 0, oppScoreVsX = 0, oppScoreVsY = 0;
    for (const seed of seeds) {
      const duelX = runDuel(botX, opponent, seed);
      const duelY = runDuel(botY, opponent, seed);
      scoreX += duelX.totalA; oppScoreVsX += duelX.totalB;
      scoreY += duelY.totalA; oppScoreVsY += duelY.totalB;
      const roundsX = allRounds(duelX), roundsY = allRounds(duelY);
      for (let k = 0; k < roundsX.length; k++) {
        const rx = roundsX[k], ry = roundsY[k];
        // Winner from the version bot's perspective: 'A' = version bot.
        if (rx.winner !== ry.winner) {
          changedOrders.push({ opponent: opponent.name, seed, leg: rx.leg + 1,
            order: rx.index + 1, size: rx.size, ceiling: rx.ceiling,
            bidX: rx.bidA, bidY: ry.bidA, oppBid: rx.bidB,
            winnerX: rx.winner, winnerY: ry.winner });
        }
      }
    }
    totalX += scoreX; totalY += scoreY;
    if (scoreX > oppScoreVsX) winsX++;
    if (scoreY > oppScoreVsY) winsY++;
    perOpponent.push({ opponent, scoreX, scoreY, oppScoreVsX, oppScoreVsY,
      diff: scoreY - scoreX });
  }
  return { perOpponent, changedOrders, totalX, totalY,
    diff: totalY - totalX, winsX, winsY, seeds };
}
