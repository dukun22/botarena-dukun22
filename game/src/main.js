// BotArena entry point — tabs, keyboard, deterministic screenshot states.
import { state, refreshDuel, RENDERERS } from './ui.js';

function show(screen) {
  state.screen = screen;
  document.body.dataset.screen = screen;
  document.querySelectorAll('#tabs button').forEach((b) =>
    b.classList.toggle('active', b.dataset.tab === screen));
  RENDERERS[screen]();
}

document.querySelectorAll('#tabs button').forEach((b) => {
  b.onclick = () => show(b.dataset.tab);
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowRight') { state.step = Math.min(59, state.step + 1); RENDERERS[state.screen](); }
  if (e.key === 'ArrowLeft') { state.step = Math.max(0, state.step - 1); RENDERERS[state.screen](); }
  const tabs = ['arena', 'replay', 'league', 'compare', 'dev'];
  if (e.key >= '1' && e.key <= '5') show(tabs[Number(e.key) - 1]);
});

// ?shot=1..4 freezes a dramatic, deterministic state for screenshots:
// 1 live duel mid-leg, 2 replay inspection, 3 leaderboard, 4 comparison.
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (params.get('seed')) state.seed = Number(params.get('seed')) || 42;
refreshDuel();
if (shot === '1') { state.step = 16; show('arena'); }
else if (shot === '2') { state.step = 41; show('replay'); }
else if (shot === '3') show('league');
else if (shot === '4') show('compare');
else if (shot === '5') show('dev');
else show('arena');
