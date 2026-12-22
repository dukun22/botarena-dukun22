// BotArena UI — five screens over the deterministic engine.
import { runDuel, allRounds, exportDuel, importDuel, START_CAPACITY } from './engine.js';
import { BOTS, BOTS_BY_ID, TAKTIK_V1, TAKTIK_V2 } from './bots.js';
import { leaderboard } from './stats.js';
import { compareVersions } from './stats.js';

export const state = {
  screen: 'arena', botAId: 'taktik', botBId: 'sprint', seed: 42,
  duel: null, step: 16, playing: false, timer: null,
};

export function refreshDuel() {
  state.duel = runDuel(BOTS_BY_ID[state.botAId], BOTS_BY_ID[state.botBId], state.seed);
  state.step = Math.min(state.step, 59);
  document.getElementById('chip-seed').textContent = state.seed;
  document.getElementById('chip-hash').textContent = '#' + state.duel.hash;
}

const $screen = () => document.getElementById('screen');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function totalsAt(duel, step) {
  const rounds = allRounds(duel);
  let a = 0, b = 0;
  for (let i = 0; i <= step; i++) {
    if (rounds[i].winner === 'A') a += rounds[i].profit;
    if (rounds[i].winner === 'B') b += rounds[i].profit;
  }
  return { a, b, round: rounds[step], rounds };
}

function botCard(bot, score, capacity, bid, won, side) {
  const pct = Math.round((capacity / START_CAPACITY) * 100);
  const bidHtml = bid === null
    ? '<div class="bidbubble pass">✋ PASS</div>'
    : `<div class="bidbubble ${won ? 'won' : ''}">${won ? '🏆 ' : ''}BID ${bid} pts</div>`;
  return `<section class="card botcard" style="--bot:${bot.color}">
    <div class="botface">${bot.glyph}</div>
    <div class="botname">${esc(bot.name)}</div>
    <div class="bottag">${esc(bot.tagline)}</div>
    <div class="bigscore">${score}</div>
    <div class="scorelabel">points · bot ${side}</div>
    <div class="capbar"><div class="capfill" style="width:${pct}%"></div></div>
    <div class="captext">capacity <b>${capacity} / ${START_CAPACITY}</b> units left</div>
    ${bidHtml}
  </section>`;
}

function botOptions(selected) {
  return BOTS.map((b) =>
    `<option value="${b.id}" ${b.id === selected ? 'selected' : ''}>${b.glyph} ${b.name}</option>`).join('');
}

function controlsHtml() {
  return `<div class="card controls">
    <div class="field"><label>Bot A</label><select id="sel-a">${botOptions(state.botAId)}</select></div>
    <div class="field"><label>Bot B</label><select id="sel-b">${botOptions(state.botBId)}</select></div>
    <div class="field"><label>Seed</label><input id="inp-seed" type="number" value="${state.seed}" style="width:84px"></div>
    <button class="ctl" id="btn-back">⏮</button>
    <button class="ctl primary" id="btn-play">${state.playing ? '⏸ Pause' : '▶ Play'}</button>
    <button class="ctl" id="btn-fwd">⏭</button>
    <button class="ctl" id="btn-new">🎲 New seed</button>
  </div>`;
}

function wireControls(render) {
  const on = (id, ev, fn) => { const el = document.getElementById(id); if (el) el[ev] = fn; };
  on('sel-a', 'onchange', (e) => { state.botAId = e.target.value; state.step = 0; refreshDuel(); render(); });
  on('sel-b', 'onchange', (e) => { state.botBId = e.target.value; state.step = 0; refreshDuel(); render(); });
  on('inp-seed', 'onchange', (e) => { state.seed = Number(e.target.value) || 0; state.step = 0; refreshDuel(); render(); });
  on('btn-back', 'onclick', () => { stopPlay(); state.step = Math.max(0, state.step - 1); render(); });
  on('btn-fwd', 'onclick', () => { stopPlay(); state.step = Math.min(59, state.step + 1); render(); });
  on('btn-new', 'onclick', () => { state.seed = Math.floor(Math.random() * 100000); state.step = 0; refreshDuel(); render(); });
  on('btn-play', 'onclick', () => {
    if (state.playing) { stopPlay(); render(); return; }
    state.playing = true;
    if (state.step >= 59) state.step = 0;
    state.timer = setInterval(() => {
      if (state.step >= 59) { stopPlay(); }
      else state.step++;
      render();
    }, 650);
    render();
  });
}
function stopPlay() {
  state.playing = false;
  if (state.timer) clearInterval(state.timer);
  state.timer = null;
}

export function renderArena() {
  const duel = state.duel;
  const { a, b, round, rounds } = totalsAt(duel, state.step);
  const botA = BOTS_BY_ID[state.botAId], botB = BOTS_BY_ID[state.botBId];
  const pips = rounds.map((r, i) => {
    const cls = i > state.step ? '' : r.winner === 'A' ? 'a' : r.winner === 'B' ? 'b' : 'none';
    return `<div class="pip ${cls} ${i === state.step ? 'now' : ''}"></div>`;
  }).join('');
  $screen().innerHTML = `
  <div class="arena-grid">
    ${botCard(botA, a, round.capA, round.bidA, round.winner === 'A', 'A')}
    <div class="vs-col">
      <section class="card ordercard">
        <div class="ordertitle">Leg ${round.leg + 1} of 2 · seats ${round.leg === 0 ? 'A priority' : 'swapped, B priority'} · order ${round.index + 1} / 30</div>
        <div class="boxes">${'📦'.repeat(round.size)}</div>
        <div class="orderbig">${round.size} units · ceiling <span class="ceil">${round.ceiling} pts</span></div>
        <div class="ordermeta">fulfilment cost ${round.cost} pts · lowest valid bid wins · seed <b>${duel.seed}</b> · log hash <b>#${duel.hash}</b></div>
        <div class="whyline">${round.winner ? '🏆 ' : ''}${esc(round.why)}${round.profit ? ` · +${round.profit} pts profit` : ''}</div>
        <div class="pips">${pips}</div>
        <div class="legend"><span>■ ${esc(botA.name)} wins</span><span>60 orders · both legs</span><span>${esc(botB.name)} wins ■</span></div>
      </section>
      ${controlsHtml()}
    </div>
    ${botCard(botB, b, round.capB, round.bidB, round.winner === 'B', 'B')}
  </div>`;
  document.getElementById('statusbar').textContent =
    `Final if played out: ${botA.name} ${duel.totalA} — ${duel.totalB} ${botB.name}` +
    (duel.winner === 'draw' ? ' · draw' : ` · ${(duel.winner === 'A' ? botA : botB).name} takes the duel`) +
    ' · same seed always replays identically';
  wireControls(renderArena);
}

export function renderReplay() {
  const duel = state.duel;
  const { round, rounds } = totalsAt(duel, state.step);
  const botA = BOTS_BY_ID[state.botAId], botB = BOTS_BY_ID[state.botBId];
  const cells = rounds.map((r, i) => {
    const cls = r.winner === 'A' ? 'a' : r.winner === 'B' ? 'b' : '';
    const label = r.winner === 'A' ? botA.name : r.winner === 'B' ? botB.name : '—';
    return `<div class="tcell ${cls} ${i === state.step ? 'sel' : ''}" data-step="${i}">
      ${r.leg === 0 ? 'L1' : 'L2'}·${r.index + 1}<small>${esc(label)} ${r.profit ? '+' + r.profit : ''}</small></div>`;
  }).join('');
  $screen().innerHTML = `
  <h2 class="screen-title">⏪ Replay — every bid, move by move</h2>
  <p class="screen-sub">${esc(botA.name)} vs ${esc(botB.name)} · seed <b>${duel.seed}</b> · duel-log hash <b>#${duel.hash}</b> · final ${duel.totalA} — ${duel.totalB}. Click any order to inspect why it was won or lost.</p>
  <div class="split">
    <section class="card"><div class="timeline">${cells}</div></section>
    <section class="card">
      <div class="ordertitle">Leg ${round.leg + 1} · order ${round.index + 1} / 30 · seat priority ${round.seatPriority}</div>
      <div class="orderbig">${'📦'.repeat(round.size)} ${round.size}u · ceiling <span class="ceil">${round.ceiling}</span></div>
      <table>
        <tr><td>${esc(botA.name)} bid</td><td><b>${round.bidA ?? 'PASS'}</b></td></tr>
        <tr><td>${esc(botB.name)} bid</td><td><b>${round.bidB ?? 'PASS'}</b></td></tr>
        <tr><td>Cost to fulfil</td><td>${round.cost} pts</td></tr>
        <tr><td>Winner profit</td><td><b>${round.profit} pts</b></td></tr>
        <tr><td>Capacity after</td><td>${round.capA} vs ${round.capB}</td></tr>
        <tr><td>Leg score after</td><td>${round.scoreA} — ${round.scoreB}</td></tr>
      </table>
      <div class="whyline">💡 ${esc(round.why)}</div>
      <div class="controls" style="margin-top:10px">
        <button class="ctl" id="btn-back">⏮ Prev order</button>
        <button class="ctl primary" id="btn-fwd">Next order ⏭</button>
      </div>
    </section>
  </div>`;
  document.getElementById('statusbar').textContent =
    `Replay is pure re-computation from seed ${duel.seed} — hash #${duel.hash} proves the log is identical every time.`;
  document.querySelectorAll('.tcell').forEach((el) => {
    el.onclick = () => { state.step = Number(el.dataset.step); renderReplay(); };
  });
  wireControls(renderReplay);
}

export function renderLeague() {
  const { rows, matches } = leaderboard(BOTS, 42);
  const medals = ['🥇', '🥈', '🥉'];
  const maxPts = Math.max(...rows.map((r) => r.points), 1);
  const podiumOrder = [rows[1], rows[0], rows[2]];
  const podium = podiumOrder.map((r, i) => `
    <div class="pod ${i === 1 ? 'first' : ''}" style="--bot:${r.bot.color}">
      <div class="face">${r.bot.glyph}</div>
      <div class="nm">${medals[i === 1 ? 0 : i === 0 ? 1 : 2]} ${esc(r.bot.name)}</div>
      <div class="pt">${r.points} pts</div>
      <div class="captext">${r.wins}W · ${r.draws}D · ${r.losses}L · avg ${r.avgScore.toFixed(1)}</div>
    </div>`).join('');
  const trs = rows.map((r, i) => `<tr class="${i === 0 ? 'champ' : ''}">
    <td><span class="rankmedal">${medals[i] ?? (i + 1) + '.'}</span> <b style="color:${r.bot.color}">${r.bot.glyph} ${esc(r.bot.name)}</b></td>
    <td>${r.played}</td><td>${r.wins}</td><td>${r.draws}</td><td>${r.losses}</td>
    <td><b>${r.points}</b></td><td>${r.avgScore.toFixed(1)}</td>
    <td class="${r.margin >= 0 ? 'diffpos' : 'diffneg'}">${r.margin >= 0 ? '+' : ''}${r.margin.toFixed(1)}</td>
    <td><div class="ptsbar"><div class="ptsfill" style="width:${Math.round(r.points / maxPts * 100)}%"></div></div></td>
  </tr>`).join('');
  $screen().innerHTML = `
  <h2 class="screen-title">🏆 Leaderboard — round-robin, both seat orders</h2>
  <p class="screen-sub">${BOTS.length} bots · ${matches.length} duels · 60 orders each · league points 3 per win, 1 per draw · seeds from 42, fully reproducible.</p>
  <div class="podium">${podium}</div>
  <section class="card"><table>
    <tr><th>Bot</th><th>P</th><th>W</th><th>D</th><th>L</th><th>League pts</th><th>Avg score</th><th>Avg margin</th><th></th></tr>
    ${trs}
  </table></section>`;
  document.getElementById('statusbar').textContent =
    `${rows[0].bot.name} tops the league on ${rows[0].points} points — rerun it any time, the table never changes.`;
}

export function renderCompare() {
  const opponents = [BOTS_BY_ID.sprint, BOTS_BY_ID.marge, BOTS_BY_ID.zufall];
  const cmp = compareVersions(TAKTIK_V1, TAKTIK_V2, opponents, [42, 7, 99]);
  const rows = cmp.perOpponent.map((r) => `<tr>
    <td><b style="color:${r.opponent.color}">${r.opponent.glyph} ${esc(r.opponent.name)}</b></td>
    <td>${r.scoreX} <span class="captext">vs ${r.oppScoreVsX}</span></td>
    <td>${r.scoreY} <span class="captext">vs ${r.oppScoreVsY}</span></td>
    <td class="${r.diff >= 0 ? 'diffpos' : 'diffneg'}">${r.diff >= 0 ? '+' : ''}${r.diff}</td>
  </tr>`).join('');
  const changed = cmp.changedOrders.slice(0, 6).map((c) => `<div>
    vs <b>${esc(c.opponent)}</b> seed ${c.seed} · leg ${c.leg} order ${c.order} (${c.size}u, ceiling ${c.ceiling}):
    v1 bid <b>${c.bidX ?? 'PASS'}</b> → ${c.winnerX === 'A' ? 'won' : c.winnerX === 'B' ? 'lost' : 'unfilled'};
    v2 bid <b>${c.bidY ?? 'PASS'}</b> → ${c.winnerY === 'A' ? 'won' : c.winnerY === 'B' ? 'lost' : 'unfilled'}
    <span class="captext">(opponent bid ${c.oppBid ?? 'PASS'})</span></div>`).join('');
  $screen().innerHTML = `
  <h2 class="screen-title">⚖ Version comparison — Taktik v1 vs v2</h2>
  <p class="screen-sub">Same three opponents, same seeds (42 · 7 · 99), both seat orders. Only the bot version changes — every flipped order is listed.</p>
  <div class="kpis">
    <div class="card kpi"><div class="v">${cmp.totalX}</div><div class="k">♞ Taktik v1 total</div></div>
    <div class="card kpi"><div class="v">${cmp.totalY}</div><div class="k">♞ Taktik v2 total</div></div>
    <div class="card kpi"><div class="v ${cmp.diff >= 0 ? 'diffpos' : 'diffneg'}">${cmp.diff >= 0 ? '+' : ''}${cmp.diff}</div><div class="k">v2 − v1 difference</div></div>
    <div class="card kpi"><div class="v">${cmp.changedOrders.length}</div><div class="k">orders flipped</div></div>
  </div>
  <div class="split">
    <section class="card"><table>
      <tr><th>Opponent</th><th>v1 score</th><th>v2 score</th><th>Diff</th></tr>${rows}
    </table></section>
    <section class="card"><label>Orders where the result changed</label>
      <div class="changed">${changed || '<div>No flips — versions played identically.</div>'}</div>
    </section>
  </div>`;
  document.getElementById('statusbar').textContent =
    cmp.diff >= 0 ? `Verdict: ship v2 — +${cmp.diff} points over v1 on identical tasks.`
                  : `Verdict: keep v1 — v2 loses ${-cmp.diff} points on identical tasks.`;
}

export function renderDev() {
  $screen().innerHTML = `
  <h2 class="screen-title">&lt;/&gt; Developer — write your own bot</h2>
  <p class="screen-sub">A bot is one JavaScript function. It sees only the visible state and returns a bid or passes. Deterministic bots replay perfectly.</p>
  <div class="split">
    <pre class="code">// game/src/bots.js — add an entry to BOTS:
{
  id: 'my-bot', name: 'MyBot', color: '#38bdf8', glyph: '🤖',
  tagline: 'What makes it tick.',
  decide(state, rng) {
    // state: { orderIndex, ordersLeft, size, ceiling,
    //          cost, capacity, score, seat }
    if (state.capacity &lt; state.size) return null; // pass
    const spread = state.ceiling - state.cost;
    return state.cost + Math.max(1, Math.round(spread * 0.4));
    // valid bid: cost &lt; bid &lt;= ceiling, integer
  },
}</pre>
    <section class="card">
      <label>Duel log — export / import (JSON)</label>
      <textarea id="logbox" spellcheck="false"></textarea>
      <div class="controls" style="margin-top:10px">
        <button class="ctl primary" id="btn-export">⬇ Export current duel</button>
        <button class="ctl" id="btn-import">⬆ Import &amp; verify hash</button>
      </div>
      <div class="whyline" id="devmsg">Current duel: seed ${state.duel.seed} · hash #${state.duel.hash} · ${state.duel.totalA} — ${state.duel.totalB}</div>
    </section>
  </div>`;
  document.getElementById('statusbar').textContent =
    'Import re-runs the duel from its seed and refuses the log if the hash does not reproduce.';
  document.getElementById('btn-export').onclick = () => {
    document.getElementById('logbox').value = exportDuel(state.duel);
  };
  document.getElementById('btn-import').onclick = () => {
    const msg = document.getElementById('devmsg');
    try {
      const duel = importDuel(document.getElementById('logbox').value, BOTS_BY_ID);
      state.botAId = duel.botA; state.botBId = duel.botB; state.seed = duel.seed;
      state.step = 59; refreshDuel();
      msg.textContent = `✅ Verified — hash #${duel.hash} reproduces exactly (${duel.totalA} — ${duel.totalB}).`;
    } catch (err) { msg.textContent = '❌ ' + err.message; }
  };
}

export const RENDERERS = { arena: renderArena, replay: renderReplay,
  league: renderLeague, compare: renderCompare, dev: renderDev };
