// Built-in deterministic bots. A bot is an object with decide(state, rng):
// state = { orderIndex, ordersLeft, size, ceiling, cost, capacity, score, seat }
// Return an integer bid (cost < bid <= ceiling) or null to pass.

function canAfford(state) { return state.capacity >= state.size; }

export const BOTS = [
  {
    id: 'sprint', name: 'Sprint', color: '#22d3ee', glyph: '⚡',
    tagline: 'Bids cost+1, wins on volume, burns capacity fast.',
    decide(state) {
      if (!canAfford(state)) return null;
      return state.cost + 1;
    },
  },
  {
    id: 'marge', name: 'Marge', color: '#f472b6', glyph: '◆',
    tagline: 'Bids near the ceiling — few orders, fat margin each.',
    decide(state) {
      if (!canAfford(state)) return null;
      const spread = state.ceiling - state.cost;
      if (spread < 4) return null; // not worth the capacity
      return state.ceiling - Math.floor(spread / 5);
    },
  },
  {
    id: 'taktik', name: 'Taktik', color: '#facc15', glyph: '♞',
    tagline: 'Adapts to remaining capacity and orders left.',
    decide(state) {
      if (!canAfford(state)) return null;
      const spread = state.ceiling - state.cost;
      // Capacity per remaining order: scarce capacity -> demand more margin.
      const scarcity = state.capacity / Math.max(1, state.ordersLeft);
      const factor = scarcity < 0.7 ? 0.75 : scarcity < 1.4 ? 0.45 : 0.2;
      const bid = state.cost + Math.max(1, Math.round(spread * factor));
      return Math.min(state.ceiling, bid);
    },
  },
  {
    id: 'zufall', name: 'Zufall-fix', color: '#a78bfa', glyph: '⚄',
    tagline: 'Seeded pseudo-random bids — same seed, same chaos.',
    decide(state, rng) {
      if (!canAfford(state)) return null;
      if (rng() < 0.15) return null;
      const spread = state.ceiling - state.cost;
      return state.cost + 1 + Math.floor(rng() * spread);
    },
  },
];

// Two extra league bots so the round-robin table has real depth.
BOTS.push(
  {
    id: 'sparfuchs', name: 'Sparfuchs', color: '#34d399', glyph: '🦊',
    tagline: 'Hoards capacity for big orders, snipes cheap small ones.',
    decide(state) {
      if (!canAfford(state)) return null;
      const spread = state.ceiling - state.cost;
      if (state.size >= 4) return state.cost + Math.max(1, Math.floor(spread / 3));
      if (spread >= 7) return state.cost + 2;
      return null;
    },
  },
  {
    id: 'kapitaen', name: 'Kapitän', color: '#fb923c', glyph: '⚓',
    tagline: 'Only sails on size 3+ orders, bids mid-spread.',
    decide(state) {
      if (!canAfford(state) || state.size < 3) return null;
      const spread = state.ceiling - state.cost;
      return state.cost + Math.max(1, Math.round(spread * 0.55));
    },
  },
);

// Version-comparison pair: Taktik v1 (fixed factor) vs v2 (scarcity-aware).
export const TAKTIK_V1 = {
  id: 'taktik-v1', name: 'Taktik v1', color: '#facc15', glyph: '♞',
  tagline: 'Original: always bids cost + 45% of spread.',
  decide(state) {
    if (!canAfford(state)) return null;
    const spread = state.ceiling - state.cost;
    return Math.min(state.ceiling, state.cost + Math.max(1, Math.round(spread * 0.45)));
  },
};
export const TAKTIK_V2 = {
  id: 'taktik-v2', name: 'Taktik v2', color: '#fde047', glyph: '♞',
  tagline: 'New: scarcity-aware factor + late-game capacity dump.',
  decide(state) {
    if (!canAfford(state)) return null;
    const spread = state.ceiling - state.cost;
    if (state.ordersLeft <= 5 && state.capacity >= state.size * 2) return state.cost + 1;
    const scarcity = state.capacity / Math.max(1, state.ordersLeft);
    const factor = scarcity < 0.7 ? 0.75 : scarcity < 1.4 ? 0.45 : 0.2;
    return Math.min(state.ceiling, state.cost + Math.max(1, Math.round(spread * factor)));
  },
};

export const BOTS_BY_ID = Object.fromEntries(
  [...BOTS, TAKTIK_V1, TAKTIK_V2].map((b) => [b.id, b]));
