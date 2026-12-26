// BotArena UI: Arena (live duel), Replay (seed + hash, why won/lost),
// Leaderboard (round-robin), Version comparison, Developer (bot interface +
// JSON export/import). Every screen is driven by the real duel engine.

import { playDuelSeatSwap, shortHash, DUEL_RULES } from './duel-engine.js';
import { REFERENCE_BOTS, botById, BOT_INTERFACE } from './reference-bots.js';
import { runRoundRobinLeaderboard } from './leaderboard.js';
import { compareBotVersions } from './version-compare.js';
import { exportDuelLogJson, downloadDuelLogJson, importDuelLogJson, verifyDuelLogHash } from './duel-log-io.js';

const params = new URLSearchParams(location.search);
const state = {
  tab: params.get('shot') || 'arena',
  botX: 'taktik',
  botY: 'marge',
  seed: params.get('seed') || 'ARENA-3',
  cursor: 0,
  playing: false,
  timer: null,
  importedLog: null,
  importMessage: '',
};
if (state.tab === 'arena') state.cursor = Number(params.get('step') || 17);
if (state.tab === 'replay') state.cursor = Number(params.get('step') || 47);

let log = playDuelSeatSwap(state.seed, botById(state.botX), botById(state.botY));
const league = runRoundRobinLeaderboard(REFERENCE_BOTS);
const comparison = compareBotVersions(
  botById('taktik'), botById('taktik-v2'),
  [botById('sprint'), botById('marge'), botById('zufall-fix')],
);

function allEntries() {
  return [...log.legs[0].entries, ...log.legs[1].entries];
}
function currentEntry() {
  const entries = allEntries();
  return entries[Math.max(0, Math.min(entries.length, state.cursor) - 1)] || null;
}
function esc(text) {
  return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;');
}
function botOptions(selected) {
  return REFERENCE_BOTS.map((b) =>
    '<option value="' + b.id + '"' + (b.id === selected ? ' selected' : '') + '>' + b.name + '</option>').join('');
}
function rebuild() {
  log = state.importedLog || playDuelSeatSwap(state.seed, botById(state.botX), botById(state.botY));
  state.cursor = Math.max(0, Math.min(60, state.cursor));
}
function stopPlaying() {
  state.playing = false;
  if (state.timer) clearInterval(state.timer);
  state.timer = null;
}

function bannerHtml() {
  const winnerName = log.winner === 'draw' ? 'DRAW' : botById(log.winner).name + ' wins';
  return '<div class="banner">' +
    '<div><div class="lbl">Seed — same seed + bots = same log</div><div class="big seed">' + esc(log.seed) + '</div></div>' +
    '<div><div class="lbl">Duel-log hash</div><div class="big hash">' + shortHash(log) + '</div></div>' +
    '<div class="verdict">' + botById(log.botX).name + ' <b>' + log.totalX + '</b> : <b>' + log.totalY + '</b> ' + botById(log.botY).name +
    '<br><b>' + winnerName + '</b> · hash verified: ' + (verifyDuelLogHash(log) ? 'YES ✓' : 'NO') + '</div></div>';
}

function botPanelHtml(seat, entry) {
  const leg = entry ? entry.leg : 1;
  const botId = leg === 1 ? (seat === 'A' ? log.botX : log.botY) : (seat === 'A' ? log.botY : log.botX);
  const bot = botById(botId);
  const bid = entry ? (seat === 'A' ? entry.bidA : entry.bidB) : null;
  const valid = entry ? (seat === 'A' ? entry.validA : entry.validB) : false;
  const won = entry && entry.winnerSeat === seat;
  const score = entry ? (seat === 'A' ? entry.scoreA : entry.scoreB) : 0;
  const capacity = entry ? (seat === 'A' ? entry.capacityA : entry.capacityB) : DUEL_RULES.startCapacity;
  const total = botId === log.botX ? log.totalX : log.totalY;
  return '<div class="bot-panel ' + (entry ? (won ? 'winner' : 'loser') : '') + '">' +
    '<div class="seat">SEAT ' + seat + (seat === 'A' ? ' · WINS TIES (FIXED PRIORITY)' : '') + (won ? ' · ★ WON THIS ORDER' : '') + '</div>' +
    '<div class="bot-name" style="color:' + bot.color + '">' + bot.name + '</div>' +
    '<div class="bot-tag">' + bot.tagline + '</div>' +
    '<div class="bid-row"><span class="bid-lbl">SEALED BID</span>' +
    (bid === null || bid === undefined
      ? '<span class="bid pass">PASS</span>'
      : '<span class="bid" style="color:' + (valid ? '#fff' : '#ff6b6b') + '">' + bid + '</span>') +
    (won ? '<span class="profit">+' + entry.profit + ' pts profit</span>' : '') + '</div>' +
    '<div class="score-row"><span>Running score<br><b>' + score + '</b></span>' +
    '<span>Capacity left<br><b>' + capacity + '</b> / 24</span>' +
    '<span>Duel total (2 legs)<br><b>' + total + '</b></span></div>' +
    '<div class="cap-bar"><div class="cap-fill" style="width:' + (capacity / 24 * 100) + '%;background:' + bot.color + '"></div></div>' +
    '<div class="cap-txt">capacity ' + capacity + ' of 24 units · cost 3 pts/unit</div></div>';
}

function chipsHtml(entry) {
  const leg = entry ? entry.leg : 1;
  const entries = log.legs[leg - 1].entries;
  const revealed = entry ? entry.orderIndex : -1;
  return '<div class="chips">' + entries.map((e) => {
    let cls = 'chip';
    if (e.orderIndex <= revealed) cls += e.winnerSeat === 'A' ? ' done-a' : e.winnerSeat === 'B' ? ' done-b' : ' done-none';
    if (entry && e.orderIndex === entry.orderIndex) cls += ' now';
    return '<div class="' + cls + '"><b>' + (e.orderIndex + 1) + '</b>' + e.size + 'u·≤' + e.ceiling + '</div>';
  }).join('') + '</div>';
}

function duelScreenHtml(isReplay) {
  const entry = currentEntry();
  const leg = entry ? entry.leg : 1;
  const order = entry || { orderIndex: 0, size: log.orders[0].size, ceiling: log.orders[0].ceiling, cost: log.orders[0].cost };
  const recent = allEntries().slice(Math.max(0, state.cursor - 6), state.cursor);
  let html = bannerHtml();
  html += '<div class="controls">' +
    '<label>Bot X</label><select id="botX">' + botOptions(state.botX) + '</select>' +
    '<label>Bot Y</label><select id="botY">' + botOptions(state.botY) + '</select>' +
    '<label>Seed</label><input type="text" id="seed" value="' + esc(state.seed) + '">' +
    '<button class="btn primary" id="newDuel">▶ New duel</button>' +
    '<button class="btn" id="back">⏮ Back</button>' +
    '<button class="btn" id="playPause">' + (state.playing ? '⏸ Pause' : '▶ Play') + '</button>' +
    '<button class="btn" id="fwd">Step ⏭</button>' +
    '<span class="leg-pill">LEG ' + leg + ' / 2 · SEATS ' + (leg === 1 ? 'X=A, Y=B' : 'SWAPPED: Y=A, X=B') + ' · ORDER ' + (order.orderIndex + 1) + '/30</span></div>';
  html += '<div class="arena-grid">' + botPanelHtml('A', entry) +
    '<div class="order-card"><div class="order-no">ORDER ' + (order.orderIndex + 1) + ' OF 30 · LEG ' + leg + '</div>' +
    '<div class="order-size">' + order.size + '<span style="font-size:30px"> units</span></div>' +
    '<div class="order-meta">ceiling <b>≤ ' + order.ceiling + ' pts</b><br>cost <b>' + order.cost + ' pts</b> (3/unit)<br>' +
    'valid bid: <b>' + (order.cost + 1) + '…' + order.ceiling + '</b> · lowest wins</div></div>' +
    botPanelHtml('B', entry) + '</div>';
  if (entry) {
    html += '<div class="why"><span class="why-lbl">WHY — </span>' + esc(entry.why) +
      (entry.winnerSeat ? ' · profit ' + entry.profit + ' pts, capacity spent ' + entry.size : '') + '</div>';
  }
  html += chipsHtml(entry);
  html += '<table class="log-table"><tr><th>LEG·ORDER</th><th>SIZE</th><th>CEILING</th><th>COST</th><th>BID A</th><th>BID B</th><th>WINNER</th><th>PROFIT</th><th>SCORE A:B</th><th>CAPACITY A:B</th></tr>' +
    recent.map((e) => '<tr' + (entry && e === entry ? ' class="now"' : '') + '><td>L' + e.leg + '·#' + (e.orderIndex + 1) + '</td><td>' + e.size + 'u</td><td>≤' + e.ceiling + '</td><td>' + e.cost + '</td>' +
      '<td>' + (e.bidA ?? 'pass') + '</td><td>' + (e.bidB ?? 'pass') + '</td>' +
      '<td>' + (e.winnerSeat ? 'Seat ' + e.winnerSeat : 'nobody') + '</td><td>' + (e.winnerSeat ? '+' + e.profit : '—') + '</td>' +
      '<td>' + e.scoreA + ':' + e.scoreB + '</td><td>' + e.capacityA + ':' + e.capacityB + '</td></tr>').join('') + '</table>';
  if (isReplay) {
    html += '<div class="foot">Replay is re-derived from the seed alone: seed <b>' + esc(log.seed) + '</b> + ' +
      botById(log.botX).name + ' vs ' + botById(log.botY).name + ' always reproduces log ' + shortHash(log) +
      ' — step through all 60 orders (30 × 2 seat-swap legs) with Back / Step.</div>';
  }
  return html;
}

function leagueHtml() {
  let html = '<div class="panel"><h2>Leaderboard — round-robin, both seat orders</h2>' +
    '<p>' + REFERENCE_BOTS.length + ' bots · every pair meets as X-vs-Y <b>and</b> Y-vs-X · ' + league.seeds.length +
    ' seeds per pairing · ' + league.duels + ' duels total · each duel = 30 orders × 2 seat-swap legs · league points 3/win, 1/draw.</p>' +
    '<table class="data-table"><tr><th>#</th><th>BOT</th><th>STYLE</th><th class="num">PLAYED</th><th class="num">W</th><th class="num">D</th><th class="num">L</th><th class="num">LEAGUE PTS</th><th class="num">AVG SCORE</th></tr>' +
    league.rows.map((r) => '<tr' + (r.rank === 1 ? ' class="rank1"' : '') + '><td>' + r.rank + '</td>' +
      '<td><span class="dot" style="background:' + r.color + '"></span><b>' + r.name + '</b></td><td>' + r.tagline + '</td>' +
      '<td class="num">' + r.played + '</td><td class="num">' + r.wins + '</td><td class="num">' + r.draws + '</td><td class="num">' + r.losses + '</td>' +
      '<td class="num"><b>' + r.leaguePoints + '</b></td><td class="num">' + r.avgScore.toFixed(1) + '</td></tr>').join('') +
    '</table></div>';
  html += '<div class="panel"><h2>Head-to-head wins (row beat column, both seat orders)</h2>' +
    '<table class="data-table"><tr><th></th>' + REFERENCE_BOTS.map((b) => '<th class="num">' + b.name + '</th>').join('') + '</tr>' +
    REFERENCE_BOTS.map((row) => '<tr><td><b>' + row.name + '</b></td>' + REFERENCE_BOTS.map((col) =>
      '<td class="num">' + (row.id === col.id ? '—' : (league.matrix[row.id + '>' + col.id] || 0)) + '</td>').join('') + '</tr>').join('') +
    '</table><p style="margin-top:8px">Deterministic: seeds ' + league.seeds.join(', ') + ' — re-running this page always shows this exact table.</p></div>';
  return html;
}

function versionsHtml() {
  const c = comparison;
  let html = '<div class="cards">' +
    '<div class="card"><div class="k">VERSION X · TAKTIK</div><div class="v">' + c.totalX + '</div><div class="s">' + c.winsX + ' duel wins vs same 3 opponents</div></div>' +
    '<div class="card"><div class="k">VERSION Y · TAKTIK v2</div><div class="v pos">' + c.totalY + '</div><div class="s">' + c.winsY + ' duel wins · same seeds ' + c.seeds.join(', ') + '</div></div>' +
    '<div class="card"><div class="k">DIFFERENCE Y − X</div><div class="v ' + (c.diff >= 0 ? 'pos' : 'neg') + '">' + (c.diff >= 0 ? '+' : '') + c.diff + ' pts</div><div class="s">over ' + (c.seeds.length * 3) + ' duels each</div></div>' +
    '<div class="card"><div class="k">ORDERS CHANGED</div><div class="v">' + c.changedCount + '</div><div class="s">orders where the result flipped</div></div></div>';
  html += '<div class="panel"><h2>Taktik vs Taktik v2 — same 3 opponents, same seeds</h2>' +
    '<table class="data-table"><tr><th>OPPONENT</th><th class="num">DUELS</th><th class="num">X TOTAL</th><th class="num">Y TOTAL</th><th class="num">DIFF</th><th class="num">X AVG</th><th class="num">Y AVG</th></tr>' +
    c.perOpponent.map((o) => '<tr><td><span class="dot" style="background:' + o.color + '"></span><b>' + o.opponent + '</b></td>' +
      '<td class="num">' + o.duels + '</td><td class="num">' + o.scoreX + '</td><td class="num">' + o.scoreY + '</td>' +
      '<td class="num ' + (o.diff >= 0 ? 'pos' : 'neg') + '"><b>' + (o.diff >= 0 ? '+' : '') + o.diff + '</b></td>' +
      '<td class="num">' + o.avgX.toFixed(1) + '</td><td class="num">' + o.avgY.toFixed(1) + '</td></tr>').join('') + '</table>' +
    '<h2 style="margin-top:14px">Orders where the result changed (biggest swings)</h2>' +
    '<table class="data-table"><tr><th>OPPONENT</th><th>SEED</th><th class="num">LEG·ORDER</th><th class="num">SIZE</th><th class="num">CEILING</th><th class="num">X BID→PROFIT</th><th class="num">Y BID→PROFIT</th><th class="num">Δ</th></tr>' +
    c.changedOrders.slice(0, 5).map((o) => '<tr><td>' + o.opponent + '</td><td>' + esc(o.seed) + '</td>' +
      '<td class="num">L' + o.leg + '·#' + (o.orderIndex + 1) + '</td><td class="num">' + o.size + 'u</td><td class="num">≤' + o.ceiling + '</td>' +
      '<td class="num">' + (o.bidX ?? 'pass') + ' → ' + o.profitX + '</td><td class="num">' + (o.bidY ?? 'pass') + ' → ' + o.profitY + '</td>' +
      '<td class="num ' + (o.delta >= 0 ? 'pos' : 'neg') + '"><b>' + (o.delta >= 0 ? '+' : '') + o.delta + '</b></td></tr>').join('') + '</table></div>';
  html += developerStripHtml();
  return html;
}

function developerStripHtml() {
  return '<div class="dev-strip"><div class="panel" style="margin-top:0"><h2>Developer — bot interface</h2>' +
    '<pre>// a bot is a JS function: visible state in, bid/pass out\n' +
    'export const myBot = { id: "my-bot", name: "MyBot",\n' +
    '  bid(state) { // {orderSize, ceiling, cost, capacityLeft,\n' +
    '               //  ordersLeft, ownScore, seat, random}\n' +
    '    if (state.capacityLeft &lt; state.orderSize) return null; // pass\n' +
    '    return state.cost + 2; // integer, cost &lt; bid ≤ ceiling\n  } };</pre></div>' +
    '<div class="panel" style="margin-top:0"><h2>Duel-log JSON export / import</h2>' +
    '<p>Full log: seed, both bots, 30 orders, both legs, every bid, totals, hash <b>' + shortHash(log) + '</b>.</p>' +
    '<p style="margin-top:10px"><button class="btn primary" id="exportBtn">⬇ Export duel log JSON</button> ' +
    '<button class="btn" id="gotoDev">Import…</button></p>' +
    '<p style="margin-top:8px">Import re-hashes the log and rejects tampered files. Interface: <code>' + esc(BOT_INTERFACE) + '</code></p></div></div>';
}

function developerHtml() {
  return '<div class="panel"><h2>Developer page — write a bot, export / import duel logs</h2>' +
    '<p>A bot is a JavaScript function (or module) that receives the visible state and returns an integer bid or <code>null</code> to pass. ' +
    'It sees the order size, the ceiling and its own remaining capacity — never the opponent bid (sealed bids). ' +
    'A bid counts only if <b>cost &lt; bid ≤ ceiling</b> and capacity suffices; lowest valid bid wins, Seat A wins ties.</p>' +
    '<pre style="margin-top:10px">// game/src/reference-bots.js — add your bot to REFERENCE_BOTS\n' +
    'export function myBotBid(state) {\n' +
    '  // state: { orderIndex, ordersLeft, orderSize, ceiling, cost,\n' +
    '  //          capacityLeft, ownScore, seat, leg, seed, random }\n' +
    '  if (state.capacityLeft &lt; state.orderSize) return null; // pass\n' +
    '  if (state.ceiling - state.cost &lt; 3) return null;        // too thin\n' +
    '  return state.cost + 2;\n}\n' +
    '// { id: "my-bot", name: "MyBot", tagline: "…", color: "#fff", bid: myBotBid }</pre></div>' +
    '<div class="dev-strip"><div class="panel" style="margin-top:0"><h2>Export full duel log (JSON)</h2>' +
    '<p>Seed <b>' + esc(log.seed) + '</b> · ' + botById(log.botX).name + ' vs ' + botById(log.botY).name + ' · hash <b>' + shortHash(log) + '</b></p>' +
    '<textarea id="exportText" readonly>' + esc(exportDuelLogJson(log).slice(0, 1400)) + '\n…</textarea>' +
    '<p style="margin-top:8px"><button class="btn primary" id="exportBtn">⬇ Download full JSON</button></p></div>' +
    '<div class="panel" style="margin-top:0"><h2>Import a duel log</h2>' +
    '<textarea id="importText" placeholder="Paste a BotArena duel-log JSON here…"></textarea>' +
    '<p style="margin-top:8px"><button class="btn" id="importBtn">Import + verify hash</button></p>' +
    '<p style="margin-top:8px">' + esc(state.importMessage) + '</p></div></div>';
}

function render() {
  rebuild();
  const tabs = [['arena', '⚔ Arena / live duel'], ['replay', '⏪ Replay'], ['league', '🏆 Leaderboard'], ['versions', '⇄ Version comparison'], ['developer', '</> Developer']];
  let html = '<div class="topbar"><div><div class="logo">BOT<span>ARENA</span></div>' +
    '<div class="tagline">replayable sealed-bid duels for autonomous bots</div></div>' +
    '<div class="rules-strip"><b>30 orders</b> · size 1–5u · ceiling 8–28 · cost <b>3/unit</b> · start capacity <b>24</b> · ' +
    'valid: cost &lt; bid ≤ ceiling · <b>lowest wins</b> · tie → <b>Seat A</b> · played <b>twice, seats swapped</b></div></div>';
  html += '<div class="tabs">' + tabs.map(([id, label]) =>
    '<button class="tab' + (state.tab === id ? ' active' : '') + '" data-tab="' + id + '">' + label + '</button>').join('') + '</div>';
  if (state.tab === 'arena') html += duelScreenHtml(false);
  else if (state.tab === 'replay') html += duelScreenHtml(true);
  else if (state.tab === 'league') html += leagueHtml();
  else if (state.tab === 'versions') html += versionsHtml();
  else html += developerHtml();
  document.getElementById('app').innerHTML = html;
  wire();
}

function wire() {
  document.querySelectorAll('[data-tab]').forEach((el) => {
    el.addEventListener('click', () => { stopPlaying(); state.tab = el.dataset.tab; render(); });
  });
  const on = (id, event, fn) => { const el = document.getElementById(id); if (el) el.addEventListener(event, fn); };
  on('newDuel', 'click', () => {
    state.botX = document.getElementById('botX').value;
    state.botY = document.getElementById('botY').value;
    state.seed = document.getElementById('seed').value.trim() || 'ARENA-3';
    state.importedLog = null; state.cursor = 0; stopPlaying(); render();
  });
  on('fwd', 'click', () => { state.cursor = Math.min(60, state.cursor + 1); render(); });
  on('back', 'click', () => { state.cursor = Math.max(0, state.cursor - 1); render(); });
  on('playPause', 'click', () => {
    if (state.playing) { stopPlaying(); render(); return; }
    state.playing = true;
    state.timer = setInterval(() => {
      if (state.cursor >= 60) { stopPlaying(); render(); return; }
      state.cursor++; render();
    }, 650);
    render();
  });
  on('exportBtn', 'click', () => downloadDuelLogJson(log));
  on('gotoDev', 'click', () => { state.tab = 'developer'; render(); });
  on('importBtn', 'click', () => {
    try {
      const imported = importDuelLogJson(document.getElementById('importText').value);
      state.importedLog = imported;
      state.seed = imported.seed; state.botX = imported.botX; state.botY = imported.botY;
      state.cursor = 60; state.tab = 'replay';
      state.importMessage = 'Imported ✓ hash ' + shortHash(imported) + ' verified.';
    } catch (err) {
      state.importMessage = 'Import rejected: ' + err.message;
    }
    render();
  });
}

render();
