// BotArena reference bots + the developer bot interface.
// BOT INTERFACE: a bot is { id, name, bid(state) } where bid receives the visible
// state { orderIndex, ordersLeft, orderSize, ceiling, cost, capacityLeft, ownScore,
// seat, leg, seed, random } and returns an integer bid or null to pass.
// A returned bid only counts if cost < bid <= ceiling and capacityLeft >= orderSize.

export const BOT_INTERFACE = 'bid(state) -> integer bid | null (pass); state = {orderIndex, ordersLeft, orderSize, ceiling, cost, capacityLeft, ownScore, seat, leg, seed, random}';

function clampBid(state, wanted) {
  if (state.capacityLeft < state.orderSize) return null;
  const bid = Math.min(state.ceiling, Math.max(state.cost + 1, Math.round(wanted)));
  return bid > state.cost && bid <= state.ceiling ? bid : null;
}

export function botSprintBid(state) {
  // Sprint: bids low to win volume — just above cost, a slice of headroom.
  const headroom = state.ceiling - state.cost;
  if (headroom < 1) return null;
  return clampBid(state, state.cost + Math.max(2, Math.ceil(headroom * 0.18)));
}

export function botMargeBid(state) {
  // Marge: bids for margin — wants at least ~55% of the ceiling headroom.
  const headroom = state.ceiling - state.cost;
  if (headroom < 4) return null;
  return clampBid(state, state.cost + Math.ceil(headroom * 0.55));
}

export function botTaktikBid(state) {
  // Taktik v1: adapts to remaining capacity vs orders left.
  const pace = state.capacityLeft / Math.max(1, state.ordersLeft);
  const headroom = state.ceiling - state.cost;
  if (headroom < 2) return null;
  if (pace > 1.1) return clampBid(state, state.cost + 2);
  if (pace < 0.45) return headroom >= 7 ? clampBid(state, state.cost + Math.ceil(headroom * 0.6)) : null;
  return clampBid(state, state.cost + Math.ceil(headroom * 0.35));
}

export function botTaktikV2Bid(state) {
  // Taktik v2: v1 + endgame burn (spend leftover capacity late) + cheap-order sniping.
  const headroom = state.ceiling - state.cost;
  if (headroom < 1) return null;
  const pace = state.capacityLeft / Math.max(1, state.ordersLeft);
  if (state.ordersLeft <= 6 && state.capacityLeft >= state.orderSize) {
    return clampBid(state, state.cost + Math.max(2, Math.ceil(headroom * 0.25)));
  }
  if (state.orderSize <= 2 && headroom >= 5) return clampBid(state, state.cost + Math.ceil(headroom * 0.4));
  if (pace > 1.0) return clampBid(state, state.cost + Math.ceil(headroom * 0.38));
  if (pace < 0.4) return headroom >= 6 ? clampBid(state, state.cost + Math.ceil(headroom * 0.62)) : null;
  return clampBid(state, state.cost + Math.max(3, Math.ceil(headroom * 0.48)));
}

export function botZufallFixBid(state) {
  // Zufall-fix: seeded pseudo-random — state.random is deterministic per seed/order.
  const headroom = state.ceiling - state.cost;
  if (headroom < 1 || state.capacityLeft < state.orderSize) return null;
  if (state.random() < 0.18) return null;
  return clampBid(state, state.cost + 1 + Math.floor(state.random() * headroom));
}

export function botSparsamBid(state) {
  // Sparsam: hoards capacity for fat ceilings, bids high when it plays.
  const headroom = state.ceiling - state.cost;
  if (headroom < 8) return null;
  return clampBid(state, state.cost + Math.ceil(headroom * 0.7));
}

export const REFERENCE_BOTS = [
  { id: 'sprint', name: 'Sprint', tagline: 'low bids, wins volume', color: '#ffb020', bid: botSprintBid },
  { id: 'marge', name: 'Marge', tagline: 'bids for margin', color: '#37d67a', bid: botMargeBid },
  { id: 'taktik', name: 'Taktik', tagline: 'adaptive capacity / orders left', color: '#4da3ff', bid: botTaktikBid },
  { id: 'taktik-v2', name: 'Taktik v2', tagline: 'v1 + endgame burn + sniping', color: '#b78bff', bid: botTaktikV2Bid },
  { id: 'zufall-fix', name: 'Zufall-fix', tagline: 'seeded pseudo-random', color: '#ff6b9d', bid: botZufallFixBid },
  { id: 'sparsam', name: 'Sparsam', tagline: 'hoards capacity, fat ceilings only', color: '#2dd4d4', bid: botSparsamBid },
];

export function botById(id) {
  return REFERENCE_BOTS.find((bot) => bot.id === id) || REFERENCE_BOTS[0];
}
