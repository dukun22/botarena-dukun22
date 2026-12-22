// BotArena engine — deterministic sealed-bid delivery duels.
// Same seed + same two bots always produce exactly the same duel log.

export const ORDERS_PER_DUEL = 30;
export const START_CAPACITY = 24;
export const COST_PER_UNIT = 3;

// mulberry32: tiny seeded PRNG, identical in every JS engine.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// FNV-1a 32-bit hash of a string, as 8 hex chars. Used for the duel-log hash.
export function hashString(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

// The 30 delivery orders for a seed: size 1-5 units, ceiling 8-28 points,
// always above the fulfilment cost so a profitable bid exists.
export function makeOrders(seed) {
  const rng = mulberry32(seed * 2654435761);
  const orders = [];
  for (let i = 0; i < ORDERS_PER_DUEL; i++) {
    const size = 1 + Math.floor(rng() * 5);
    const cost = size * COST_PER_UNIT;
    const headroom = 2 + Math.floor(rng() * 12); // 2..13 points above cost
    const ceiling = Math.max(8, Math.min(28, cost + headroom));
    orders.push({ index: i, size, ceiling, cost });
  }
  return orders;
}

function validBid(bid, order, capacity) {
  return Number.isInteger(bid) && bid > order.cost && bid <= order.ceiling
    && capacity >= order.size;
}

// One leg: both bots bid on every order; seatPriority ('A' or 'B') wins ties.
function runLeg(botA, botB, orders, seed, legIndex, seatPriority) {
  const rngA = mulberry32(seed * 97 + legIndex * 131 + 7);
  const rngB = mulberry32(seed * 193 + legIndex * 137 + 11);
  let capA = START_CAPACITY, capB = START_CAPACITY;
  let scoreA = 0, scoreB = 0;
  const rounds = [];
  for (const order of orders) {
    const stateA = { orderIndex: order.index, ordersLeft: ORDERS_PER_DUEL - order.index,
      size: order.size, ceiling: order.ceiling, cost: order.cost,
      capacity: capA, score: scoreA, seat: seatPriority === 'A' ? 0 : 1 };
    const stateB = { orderIndex: order.index, ordersLeft: ORDERS_PER_DUEL - order.index,
      size: order.size, ceiling: order.ceiling, cost: order.cost,
      capacity: capB, score: scoreB, seat: seatPriority === 'B' ? 0 : 1 };
    const rawA = botA.decide(stateA, rngA);
    const rawB = botB.decide(stateB, rngB);
    const bidA = validBid(rawA, order, capA) ? rawA : null;
    const bidB = validBid(rawB, order, capB) ? rawB : null;
    let winner = null, why = '';
    if (bidA !== null && bidB !== null) {
      if (bidA < bidB) { winner = 'A'; why = `${botA.name} underbid ${botB.name} ${bidA} < ${bidB}`; }
      else if (bidB < bidA) { winner = 'B'; why = `${botB.name} underbid ${botA.name} ${bidB} < ${bidA}`; }
      else {
        winner = seatPriority;
        why = `equal bids ${bidA} — seat priority gives it to ${(winner === 'A' ? botA : botB).name}`;
      }
    } else if (bidA !== null) { winner = 'A'; why = `${botB.name} passed or bid invalid`; }
    else if (bidB !== null) { winner = 'B'; why = `${botA.name} passed or bid invalid`; }
    else why = 'both passed — order unfilled';
    let profit = 0;
    if (winner === 'A') { profit = bidA - order.cost; capA -= order.size; scoreA += profit; }
    if (winner === 'B') { profit = bidB - order.cost; capB -= order.size; scoreB += profit; }
    rounds.push({ index: order.index, size: order.size, ceiling: order.ceiling,
      cost: order.cost, bidA, bidB, winner, profit, why,
      capA, capB, scoreA, scoreB });
  }
  return { legIndex, seatPriority, rounds, scoreA, scoreB, capA, capB };
}

// A full duel: the same order sequence played twice, seats swapped.
// Higher combined score wins; equal totals are a draw.
export function runDuel(botA, botB, seed) {
  const orders = makeOrders(seed);
  const legs = [
    runLeg(botA, botB, orders, seed, 0, 'A'),
    runLeg(botA, botB, orders, seed, 1, 'B'),
  ];
  const totalA = legs[0].scoreA + legs[1].scoreA;
  const totalB = legs[0].scoreB + legs[1].scoreB;
  const winner = totalA > totalB ? 'A' : totalB > totalA ? 'B' : 'draw';
  const duel = { seed, botA: botA.id, botB: botB.id, orders, legs, totalA, totalB, winner };
  duel.hash = hashString(JSON.stringify([seed, botA.id, botB.id,
    legs.map((l) => l.rounds.map((r) => [r.bidA, r.bidB, r.winner]))]));
  return duel;
}

// Flattened round list across both legs, for steppers and replay.
export function allRounds(duel) {
  return duel.legs.flatMap((leg) =>
    leg.rounds.map((r) => ({ ...r, leg: leg.legIndex, seatPriority: leg.seatPriority })));
}

// Export / import a full duel log as JSON (developer page).
export function exportDuel(duel) {
  return JSON.stringify({ app: 'BotArena', version: 1, seed: duel.seed,
    botA: duel.botA, botB: duel.botB, hash: duel.hash,
    totalA: duel.totalA, totalB: duel.totalB, winner: duel.winner,
    legs: duel.legs }, null, 2);
}

export function importDuel(text, botsById) {
  const data = JSON.parse(text);
  if (data.app !== 'BotArena') throw new Error('not a BotArena duel log');
  const botA = botsById[data.botA], botB = botsById[data.botB];
  if (!botA || !botB) throw new Error('unknown bot in log');
  const duel = runDuel(botA, botB, data.seed);
  if (duel.hash !== data.hash) throw new Error('hash mismatch — log does not reproduce');
  return duel;
}
