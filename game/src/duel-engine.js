// BotArena duel engine: 30 sealed-bid delivery orders, played twice with seats swapped.
// Rules: order size 1-5 capacity, ceiling 8-28 points, cost 3/unit, start capacity 24.
// A bid is valid only if cost < bid <= ceiling and the bot has enough capacity left.
// Lowest valid bid wins; equal bids go to Seat A (fixed seat priority, shown in the UI).
// Winner spends the capacity and earns bid - cost. No valid bid: nobody wins the order.

export const DUEL_RULES = {
  ordersPerDuel: 30,
  minOrderSize: 1,
  maxOrderSize: 5,
  minCeiling: 8,
  maxCeiling: 28,
  costPerUnit: 3,
  startCapacity: 24,
  tieSeat: 'A',
};

export function hashSeedString(seedText) {
  let h = 2166136261 >>> 0;
  const text = String(seedText);
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function seededRandomFrom(seedText) {
  let state = hashSeedString(seedText) || 1;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createOrderSequence(seed) {
  const random = seededRandomFrom('orders:' + seed);
  const orders = [];
  for (let i = 0; i < DUEL_RULES.ordersPerDuel; i++) {
    const size = DUEL_RULES.minOrderSize + Math.floor(random() * 5);
    const ceiling = DUEL_RULES.minCeiling + Math.floor(random() * 21);
    orders.push({ index: i, size, ceiling, cost: size * DUEL_RULES.costPerUnit });
  }
  return orders;
}

export function validateBid(bid, order, capacityLeft) {
  if (bid === null || bid === undefined || bid === 'pass') return { valid: false, reason: 'pass' };
  if (!Number.isInteger(bid)) return { valid: false, reason: 'not an integer bid' };
  if (capacityLeft < order.size) return { valid: false, reason: 'not enough capacity (' + capacityLeft + ' < ' + order.size + ')' };
  if (bid <= order.cost) return { valid: false, reason: 'bid ' + bid + ' not above cost ' + order.cost };
  if (bid > order.ceiling) return { valid: false, reason: 'bid ' + bid + ' above ceiling ' + order.ceiling };
  return { valid: true, reason: 'valid' };
}

export function resolveSealedBid(order, bidA, bidB, capacityA, capacityB) {
  const checkA = validateBid(bidA, order, capacityA);
  const checkB = validateBid(bidB, order, capacityB);
  let winnerSeat = null;
  let why;
  if (checkA.valid && checkB.valid) {
    if (bidA < bidB) { winnerSeat = 'A'; why = 'Seat A bid lower (' + bidA + ' < ' + bidB + ')'; }
    else if (bidB < bidA) { winnerSeat = 'B'; why = 'Seat B bid lower (' + bidB + ' < ' + bidA + ')'; }
    else { winnerSeat = DUEL_RULES.tieSeat; why = 'Equal bids ' + bidA + ' — fixed seat priority: Seat A wins ties'; }
  } else if (checkA.valid) {
    winnerSeat = 'A'; why = 'Only Seat A bid validly (Seat B: ' + checkB.reason + ')';
  } else if (checkB.valid) {
    winnerSeat = 'B'; why = 'Only Seat B bid validly (Seat A: ' + checkA.reason + ')';
  } else {
    why = 'No valid bid (A: ' + checkA.reason + '; B: ' + checkB.reason + ') — order goes to nobody';
  }
  const winningBid = winnerSeat === 'A' ? bidA : winnerSeat === 'B' ? bidB : null;
  return {
    winnerSeat,
    why,
    validA: checkA.valid,
    validB: checkB.valid,
    reasonA: checkA.reason,
    reasonB: checkB.reason,
    profit: winningBid === null ? 0 : winningBid - order.cost,
  };
}

function visibleStateForBot(bot, seat, leg, order, capacityLeft, ownScore, seed) {
  return {
    botId: bot.id,
    seat,
    leg,
    seed: String(seed),
    orderIndex: order.index,
    ordersLeft: DUEL_RULES.ordersPerDuel - order.index,
    orderSize: order.size,
    ceiling: order.ceiling,
    cost: order.cost,
    capacityLeft,
    startCapacity: DUEL_RULES.startCapacity,
    ownScore,
    // Deterministic per (seed, bot, leg, order): Zufall-fix stays replayable.
    random: seededRandomFrom(seed + ':' + bot.id + ':leg' + leg + ':order' + order.index),
  };
}

export function playOneLeg(seed, orders, botSeatA, botSeatB, leg) {
  let capacityA = DUEL_RULES.startCapacity;
  let capacityB = DUEL_RULES.startCapacity;
  let scoreA = 0;
  let scoreB = 0;
  const entries = [];
  for (const order of orders) {
    const bidA = botSeatA.bid(visibleStateForBot(botSeatA, 'A', leg, order, capacityA, scoreA, seed));
    const bidB = botSeatB.bid(visibleStateForBot(botSeatB, 'B', leg, order, capacityB, scoreB, seed));
    const result = resolveSealedBid(order, bidA, bidB, capacityA, capacityB);
    if (result.winnerSeat === 'A') { capacityA -= order.size; scoreA += result.profit; }
    if (result.winnerSeat === 'B') { capacityB -= order.size; scoreB += result.profit; }
    entries.push({
      leg, orderIndex: order.index, size: order.size, ceiling: order.ceiling, cost: order.cost,
      bidA: bidA ?? null, bidB: bidB ?? null,
      validA: result.validA, validB: result.validB,
      winnerSeat: result.winnerSeat, profit: result.profit, why: result.why,
      capacityA, capacityB, scoreA, scoreB,
    });
  }
  return { leg, seatA: botSeatA.id, seatB: botSeatB.id, entries, scoreA, scoreB, capacityA, capacityB };
}

export function playDuelSeatSwap(seed, botX, botY) {
  const orders = createOrderSequence(seed);
  const leg1 = playOneLeg(seed, orders, botX, botY, 1);
  const leg2 = playOneLeg(seed, orders, botY, botX, 2);
  const totalX = leg1.scoreA + leg2.scoreB;
  const totalY = leg1.scoreB + leg2.scoreA;
  const log = {
    game: 'BotArena', version: 1, seed: String(seed),
    botX: botX.id, botY: botY.id, tieSeat: DUEL_RULES.tieSeat,
    rules: { ...DUEL_RULES }, orders, legs: [leg1, leg2],
    totalX, totalY,
    winner: totalX > totalY ? botX.id : totalY > totalX ? botY.id : 'draw',
  };
  log.hash = hashDuelLog(log);
  return log;
}

export function hashDuelLog(log) {
  const canonical = JSON.stringify({
    seed: log.seed, botX: log.botX, botY: log.botY, orders: log.orders,
    legs: log.legs.map((leg) => leg.entries.map((e) => [e.bidA, e.bidB, e.winnerSeat, e.scoreA, e.scoreB, e.capacityA, e.capacityB])),
    totalX: log.totalX, totalY: log.totalY,
  });
  let h1 = 2166136261 >>> 0;
  let h2 = 4242424242 >>> 0;
  for (let i = 0; i < canonical.length; i++) {
    const c = canonical.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 16777619);
    h2 = Math.imul(h2 ^ (c + i), 2654435761);
  }
  return (h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0');
}

export function shortHash(log) {
  return '#' + log.hash.slice(0, 10);
}
