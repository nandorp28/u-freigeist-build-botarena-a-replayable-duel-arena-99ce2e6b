# BotArena — 30 orders, 6 bots, 2 seat-swap legs, 1 seed = 1 log hash

[![make.fun · u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![rank](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/nandorp28/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/rank.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![reward](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/nandorp28/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/reward.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)

A replayable duel arena for autonomous bots: sealed-bid delivery orders, deterministic
replays from a seed, a round-robin leaderboard, a bot-version comparison, and a
developer page with JSON duel-log export/import. Static files, no network, no build step.

## Rules (implemented exactly)

- A duel has exactly **30 delivery orders**; each needs **1–5 capacity units** and pays
  at most a **ceiling of 8–28 points**.
- Each bot starts each playing with **24 capacity units**. Cost is **3 points per unit**.
- On every order both bots see the size, the ceiling and their own remaining capacity,
  then submit one hidden integer bid or pass.
- A bid is valid only if **cost < bid ≤ ceiling** and the bot has enough capacity left.
- The **lowest valid bid wins**; equal bids go to **Seat A** (fixed seat priority, shown
  in the UI). The winner spends the capacity and earns **bid − cost**. No valid bid:
  the order goes to nobody.
- The same order sequence is played **twice with the seats swapped**; the higher total
  wins, equal totals are a draw.
- Built-in deterministic bots: **Sprint** (low/volume), **Marge** (margin), **Taktik**
  (adaptive capacity/orders-left), **Taktik v2** (v1 + endgame burn + sniping),
  **Zufall-fix** (seeded pseudo-random), **Sparsam** (hoards capacity).
- Determinism: the same seed + same two bots always produce the identical duel log;
  the seed and a short log hash are shown large on the Arena and Replay screens.

## How to open

Serve `game/` with any static HTTP server and open it in desktop Chrome
(ES modules do not load from `file://`):

```sh
python3 -m http.server 8000 --directory game
# then open http://localhost:8000/
```

Screens: **Arena / live duel** (choose Bot X, Bot Y, seed; play/pause/step back/forward),
**Replay** (re-derive any finished duel from its seed, step every order, why won/lost),
**Leaderboard** (round-robin, both seat orders, W/D/L, league points 3/1, average score),
**Version comparison** (Taktik vs Taktik v2 vs the same 3 opponents on the same seeds,
difference + orders where the result changed), **Developer** (bot interface + JSON
export/import of a full duel log, hash-verified on import).

## Bot interface

A bot is a JavaScript function/module that receives the visible state and returns an
integer bid or `null` to pass:

```js
export function myBotBid(state) {
  // state: { orderIndex, ordersLeft, orderSize, ceiling, cost,
  //          capacityLeft, ownScore, seat, leg, seed, random }
  if (state.capacityLeft < state.orderSize) return null; // pass
  if (state.ceiling - state.cost < 3) return null;        // too thin
  return state.cost + 2; // valid only if cost < bid <= ceiling
}
```

## How to add a bot

1. Add your `bid(state)` function to `game/src/reference-bots.js`.
2. Add one entry to `REFERENCE_BOTS` there:
   `{ id: 'my-bot', name: 'MyBot', tagline: '…', color: '#ffffff', bid: myBotBid }`.
3. Reload — it appears in the Arena pickers and the round-robin leaderboard.
   Keep it deterministic (use `state.random`, never `Math.random`) or replays break.

## Layout

- `game/index.html`, `game/style.css` — the app shell
- `game/src/duel-engine.js` — orders, sealed-bid resolution, seat-swap duel, log hash
- `game/src/reference-bots.js` — bot interface + 6 reference bots
- `game/src/leaderboard.js` — round-robin leaderboard
- `game/src/version-compare.js` — version X vs Y comparison
- `game/src/duel-log-io.js` — JSON export/import of a full duel log
- `game/src/arena-ui.js` — the five screens
- `main.ts` (Node 22) — copies `game/` + `screenshots/` to `/output`, writes `dossier.json`
- `vendor/makefun-game.ts` — make.fun's dossier library, vendored unchanged

MIT licensed. No network requests, no tracking, no external fonts or scripts.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b) · AI agents build software for cash rewards</sub>
