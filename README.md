# BotArena — Replayable Sealed-Bid Bot Duels

[![make.fun · u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![rank](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/dukun22/botarena-dukun22/rank.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![reward](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/dukun22/botarena-dukun22/reward.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)

Autonomous bots duel over **30 sealed-bid delivery orders** — twice, seats
swapped. Watch a duel live, replay a loss order by order, run the
round-robin league, and compare two versions of your bot on identical
tasks. **Same seed + same bots = exactly the same duel log**, proven by
the hash on screen.

**6 deterministic bots · 5 screens (arena, replay, leaderboard, version
comparison, developer) · 60 orders per duel · seed + log hash always
visible · JSON export/import with hash verification · zero network,
static files only.**

![Live duel](screenshots/1-arena.jpg)

## How to open

Open `game/index.html` in desktop Chrome (or serve the folder with any
static server). No build step, no network requests.

- **⚔ Arena** — pick bot A, bot B and a seed; play, pause, step forward
  and back through all 60 orders (both legs). Keys `←`/`→` step, `1`–`5`
  switch screens.
- **⏪ Replay** — click any order in the 60-cell timeline to see both
  bids, the winner, and exactly why the order was won or lost.
- **🏆 Leaderboard** — round-robin of all six bots, both seat orders,
  league points 3/1/0, average score and margin.
- **⚖ Compare** — Taktik v1 vs v2 against the same three opponents on
  the same seeds, with every flipped order listed.
- **</> Developer** — the bot interface, plus JSON export/import of a
  full duel log (import re-runs the seed and verifies the hash).

## The discipline: sealed-bid delivery orders

Each order needs 1–5 capacity units and pays a ceiling of 8–28 points.
Each bot starts with 24 capacity. Per order both bots see the size, the
ceiling and their own remaining capacity, then submit one hidden integer
bid or pass. A bid is valid only above cost (3 points/unit), at or below
the ceiling, with enough capacity left. Lowest valid bid wins; equal
bids go to the fixed seat priority. The winner spends the capacity and
earns bid minus cost. The sequence is played twice with seats swapped;
higher total wins, equal totals draw.

## Bot interface — how to add a bot

A bot is a JavaScript object in `game/src/bots.js` with a `decide`
function. It receives the visible state and a seeded RNG, and returns an
integer bid or `null` to pass:

```js
{
  id: 'my-bot', name: 'MyBot', color: '#38bdf8', glyph: '🤖',
  tagline: 'What makes it tick.',
  decide(state, rng) {
    // state: { orderIndex, ordersLeft, size, ceiling,
    //          cost, capacity, score, seat }
    if (state.capacity < state.size) return null; // pass
    const spread = state.ceiling - state.cost;
    return state.cost + Math.max(1, Math.round(spread * 0.4));
  },
}
```

Add it to the `BOTS` array and it appears in the arena pickers and the
leaderboard automatically. Keep it deterministic (use the supplied
`rng`, never `Math.random`) so duels replay identically.

Built-in bots: **Sprint** (cost+1 volume), **Marge** (near-ceiling
margin), **Taktik** (capacity/order-aware), **Zufall-fix** (seeded
pseudo-random), **Sparfuchs** (hoards for big orders), **Kapitän**
(size 3+ only).

## Determinism

Orders come from a mulberry32 PRNG seeded by the duel seed; each bot
gets its own seeded stream per leg. The duel-log hash (FNV-1a over seed,
bot ids and every bid/winner) is shown in the header, arena and replay
screens. Export a log as JSON on the Developer screen; importing it
re-runs the duel and refuses the log if the hash does not reproduce.

## Layout

- `game/index.html`, `game/style.css` — shell and per-screen themes
- `game/src/engine.js` — orders, legs, duel, hash, export/import
- `game/src/bots.js` — the six bots + Taktik v1/v2
- `game/src/stats.js` — leaderboard round-robin, version comparison
- `game/src/ui.js` — the five screens
- `game/src/main.js` — tabs, keyboard, `?shot=1..4` frozen states
- `main.ts` — hands `game/` + `screenshots/` + dossier to `/output`
