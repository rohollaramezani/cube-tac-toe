import { CubeLogic } from './cube.js';
import { CubeView } from './render.js';

const canvas       = document.getElementById('scene');
const movesEl      = document.getElementById('moves-panel');
const bannerEl     = document.getElementById('banner');
const resetEl      = document.getElementById('reset');
const modalEl      = document.getElementById('mode-modal');
const modeSingleEl = document.getElementById('mode-single');
const modeTwoEl    = document.getElementById('mode-two');
const playerXEl    = document.querySelector('.player[data-slot="X"]');
const playerOEl    = document.querySelector('.player[data-slot="O"]');

const PHASE = { PLACE: 'PLACE', MOVE: 'MOVE', ANIM: 'ANIM', OVER: 'OVER' };
const MODE  = { SINGLE: 'SINGLE', TWO: 'TWO' };
const ALL_MOVES = ["U","U'","D","D'","L","L'","R","R'","F","F'","B","B'"];

const logic = new CubeLogic();
const view  = new CubeView(canvas, logic);

let mode = null;
let active = 'X';
let phase  = PHASE.PLACE;
let gameToken = 0;

const FACE_PANEL_ORDER = ['U', 'D', 'L', 'R', 'F', 'B'];

const FACE_DATA = {
  U: { label: 'Top',    visible: true,  slot: 'top'   },
  D: { label: 'Bottom', visible: false, slot: 'top'   },
  L: { label: 'Left',   visible: false, slot: 'right' },
  R: { label: 'Right',  visible: true,  slot: 'right' },
  F: { label: 'Front',  visible: true,  slot: 'left'  },
  B: { label: 'Back',   visible: false, slot: 'left'  },
};

const RHOMBUS_PATHS = {
  top:   'M 16,4 L 26,9 L 16,14 L 6,9 Z',
  right: 'M 16,14 L 26,9 L 26,19 L 16,24 Z',
  left:  'M 16,14 L 16,24 L 6,19 L 6,9 Z',
};

const RHOMBUS_CENTER = {
  top:   [16, 9],
  right: [21, 16.5],
  left:  [11, 16.5],
};

function buildMoveIcon(face, prime) {
  const data = FACE_DATA[face];
  const slot = data.slot;
  const [cx, cy] = RHOMBUS_CENTER[slot];
  const arrowChar = prime ? '↺' : '↻';
  const baseFills = { top: '#3a3a44', right: '#28282f', left: '#1c1c22' };
  if (data.visible) baseFills[slot] = '#ffd24a';
  const overlay = data.visible
    ? ''
    : `<path d="${RHOMBUS_PATHS[slot]}" fill="#ffd24a" fill-opacity="0.18" stroke="#ffd24a" stroke-width="1" stroke-dasharray="1.6 1.2"/>`;
  return `
    <svg viewBox="0 0 32 28" width="32" height="28" aria-hidden="true">
      <path d="${RHOMBUS_PATHS.top}"   fill="${baseFills.top}"   stroke="rgba(255,255,255,0.25)" stroke-width="0.5"/>
      <path d="${RHOMBUS_PATHS.right}" fill="${baseFills.right}" stroke="rgba(255,255,255,0.25)" stroke-width="0.5"/>
      <path d="${RHOMBUS_PATHS.left}"  fill="${baseFills.left}"  stroke="rgba(255,255,255,0.25)" stroke-width="0.5"/>
      ${overlay}
      <text x="${cx}" y="${cy + 3}" font-size="9" font-weight="700" text-anchor="middle"
        fill="${data.visible ? '#0a0a0a' : '#ffd24a'}">${arrowChar}</text>
    </svg>
  `;
}

function buildMovesPanel() {
  movesEl.innerHTML = '';
  for (const face of FACE_PANEL_ORDER) {
    const data = FACE_DATA[face];
    const group = document.createElement('div');
    group.className = 'move-group';
    group.innerHTML = `
      <h4>${data.label}</h4>
      <div class="move-buttons">
        <button data-move="${face}" aria-label="Rotate ${data.label} clockwise">${buildMoveIcon(face, false)}</button>
        <button data-move="${face}'" aria-label="Rotate ${data.label} counter-clockwise">${buildMoveIcon(face, true)}</button>
      </div>
    `;
    movesEl.appendChild(group);
  }
}

buildMovesPanel();

const ICON_HUMAN = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 11.5a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-7 9.5c0-3.6 3.1-6 7-6s7 2.4 7 6v0.5H5V21z"/></svg>`;
const ICON_ROBOT = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v2M7 7h10a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2zm2 4a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4zm6 0a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4zM9 15h6v1.5H9z" fill-rule="evenodd"/></svg>`;
const ICON_PLACE = `<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="1.6"/><path d="M8 1v3M8 12v3M1 8h3M12 8h3" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" fill="none"/></svg>`;
const ICON_ROTATE = `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M13 8a5 5 0 1 1-1.5-3.5" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round"/><path d="M11 1.5L13.5 4 10.5 5"  stroke="currentColor" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const ICON_SPINNER = `<svg viewBox="0 0 16 16" aria-hidden="true" class="spinning"><path d="M13 8a5 5 0 1 1-5-5" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round"/></svg>`;

function setPlayerAvatar(el, kind, name, mark) {
  el.querySelector('.player-avatar').innerHTML = kind === 'robot' ? ICON_ROBOT : ICON_HUMAN;
  el.querySelector('.player-avatar').setAttribute('data-mark', mark);
  el.querySelector('.player-name').textContent = name;
}

function setPlayerAction(el, actionSvg) {
  el.querySelector('.player-action').innerHTML = actionSvg;
}

function clearPlayerAction(el) {
  el.querySelector('.player-action').innerHTML = '';
}

function isAiTurn() {
  return mode === MODE.SINGLE && active === 'O';
}

function playerName(p) {
  if (mode === MODE.SINGLE) {
    return p === 'X' ? 'You (X)' : 'Computer (O)';
  }
  return p === 'X' ? 'Player 1 (X)' : 'Player 2 (O)';
}

function updateHUD() {
  if (mode === MODE.SINGLE) {
    setPlayerAvatar(playerXEl, 'human', 'You', 'X');
    setPlayerAvatar(playerOEl, 'robot', 'Computer', 'O');
  } else {
    setPlayerAvatar(playerXEl, 'human', mode === MODE.TWO ? 'Player 1' : 'Player 1', 'X');
    setPlayerAvatar(playerOEl, 'human', mode === MODE.TWO ? 'Player 2' : 'Player 2', 'O');
  }

  const gameRunning = mode !== null && phase !== PHASE.OVER;
  playerXEl.classList.toggle('active', gameRunning && active === 'X');
  playerOEl.classList.toggle('active', gameRunning && active === 'O');

  const activeEl = active === 'X' ? playerXEl : playerOEl;
  const inactiveEl = active === 'X' ? playerOEl : playerXEl;
  clearPlayerAction(inactiveEl);

  if (!gameRunning) {
    clearPlayerAction(activeEl);
  } else if (isAiTurn() && phase !== PHASE.ANIM) {
    setPlayerAction(activeEl, ICON_SPINNER);
  } else if (phase === PHASE.PLACE) {
    setPlayerAction(activeEl, ICON_PLACE);
  } else if (phase === PHASE.MOVE) {
    setPlayerAction(activeEl, ICON_ROTATE);
  } else {
    setPlayerAction(activeEl, ICON_SPINNER);
  }

  for (const btn of movesEl.querySelectorAll('button')) {
    btn.disabled = phase !== PHASE.MOVE || isAiTurn();
  }
}

function showBanner(text) {
  bannerEl.textContent = text;
  bannerEl.hidden = false;
}

function setPhase(p) {
  phase = p;
  resetIdleTimer();
  updateHUD();
}

const IDLE_NUDGE_MS = 15000;
let lastActionTime = performance.now();

function resetIdleTimer() {
  lastActionTime = performance.now();
}

function triggerIdleNudge() {
  view.shakeCube();
  const activeEl = active === 'X' ? playerXEl : playerOEl;
  const svg = activeEl.querySelector('.player-action svg');
  if (svg && !svg.classList.contains('spinning')) {
    svg.classList.add('nudging');
    setTimeout(() => svg.classList.remove('nudging'), 2500);
  }
}

setInterval(() => {
  if (mode === null || phase === PHASE.OVER || phase === PHASE.ANIM) return;
  if (isAiTurn()) return;
  if (performance.now() - lastActionTime > IDLE_NUDGE_MS) {
    lastActionTime = performance.now();
    triggerIdleNudge();
  }
}, 1000);

function placeMark(stickerId, player) {
  const sticker = logic.stickers[stickerId];
  if (sticker.mark !== null) return false;
  sticker.mark = player;
  view.setMark(stickerId, player);
  return true;
}

function handleStickerClick(stickerId) {
  if (mode === null) return;
  if (phase !== PHASE.PLACE || isAiTurn()) return;
  if (!placeMark(stickerId, active)) return;
  setPhase(PHASE.MOVE);
}

async function doMove(move) {
  const token = gameToken;
  setPhase(PHASE.ANIM);
  const { axis, angle, affectedIds } = logic.applyMove(move);
  await view.animateFaceTurn(axis, angle, affectedIds);
  if (token !== gameToken) return;

  const winner = logic.checkWin(active);
  if (winner) {
    setPhase(PHASE.OVER);
    const winLines = logic.findWinningLines().filter(w => w.mark === winner);
    view.highlightWinningLines(winLines);
    showBanner(`${playerName(winner)} wins!`);
    if (winLines.length > 0) {
      await view.presentWinningFace(winLines[0].face);
      if (token !== gameToken) return;
    }
    view.startConfetti();
    return;
  }

  active = active === 'X' ? 'O' : 'X';

  if (logic.isFull()) {
    setPhase(PHASE.OVER);
    showBanner('Draw — cube is full');
    return;
  }

  setPhase(PHASE.PLACE);
  if (isAiTurn()) aiTurn();
}

async function handleMove(move) {
  if (phase !== PHASE.MOVE || isAiTurn()) return;
  await doMove(move);
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

function emptyVisibleStickerIds() {
  const ids = [];
  for (const s of logic.stickers) {
    if (s.mark === null && logic.isStickerVisible(s)) ids.push(s.id);
  }
  return ids;
}

function placementWouldWin(stickerId, player) {
  const sticker = logic.stickers[stickerId];
  sticker.mark = player;
  const won = logic.checkWin(player) === player;
  sticker.mark = null;
  return won;
}

function aiChoosePlacement() {
  const candidates = emptyVisibleStickerIds();
  if (candidates.length === 0) return null;
  for (const id of candidates) if (placementWouldWin(id, 'O')) return id;
  for (const id of candidates) if (placementWouldWin(id, 'X')) return id;
  return candidates[Math.floor(Math.random() * candidates.length)];
}

function snapshotCubies() {
  return logic.cubies.map(c => ({ pos: c.position.clone(), q: c.quaternion.clone() }));
}

function restoreCubies(snap) {
  for (let i = 0; i < logic.cubies.length; i++) {
    logic.cubies[i].position.copy(snap[i].pos);
    logic.cubies[i].quaternion.copy(snap[i].q);
  }
}

function moveWouldWinFor(move, player) {
  const snap = snapshotCubies();
  logic.applyMove(move);
  const won = logic.checkWin(player) === player;
  restoreCubies(snap);
  return won;
}

function moveLetsOpponentWin(move, opponent) {
  const snap = snapshotCubies();
  logic.applyMove(move);
  const empties = emptyVisibleStickerIds();
  let opponentCanWin = false;
  for (const id of empties) {
    if (placementWouldWin(id, opponent)) { opponentCanWin = true; break; }
  }
  restoreCubies(snap);
  return opponentCanWin;
}

function aiChooseMove() {
  for (const m of ALL_MOVES) if (moveWouldWinFor(m, 'O')) return m;
  const noOppWin = ALL_MOVES.filter(m => !moveWouldWinFor(m, 'X'));
  const pool1 = noOppWin.length > 0 ? noOppWin : ALL_MOVES;
  const safe = pool1.filter(m => !moveLetsOpponentWin(m, 'X'));
  const pool2 = safe.length > 0 ? safe : pool1;
  return pool2[Math.floor(Math.random() * pool2.length)];
}

async function aiTurn() {
  if (!isAiTurn() || phase === PHASE.OVER) return;
  const token = gameToken;
  updateHUD();
  await sleep(550);
  if (token !== gameToken || !isAiTurn()) return;
  const sid = aiChoosePlacement();
  if (sid === null) return;
  placeMark(sid, 'O');
  setPhase(PHASE.MOVE);
  await sleep(550);
  if (token !== gameToken || !isAiTurn()) return;
  const move = aiChooseMove();
  await doMove(move);
}

function startGame(selectedMode) {
  mode = selectedMode;
  modalEl.hidden = true;
  gameToken++;
  view.stopConfetti();
  logic.resetState();
  view.resetVisuals();
  view.hideMovePreview();
  view.clearWinHighlight();
  active = 'X';
  bannerEl.hidden = true;
  setPhase(PHASE.PLACE);
}

function resetGame() {
  gameToken++;
  view.stopConfetti();
  logic.resetState();
  view.resetVisuals();
  view.hideMovePreview();
  view.clearWinHighlight();
  active = 'X';
  mode = null;
  bannerEl.hidden = true;
  modalEl.hidden = false;
  setPhase(PHASE.PLACE);
}

let down = null;
const CLICK_DIST = 7;
const CLICK_TIME = 350;

canvas.addEventListener('pointerdown', e => {
  down = { x: e.clientX, y: e.clientY, t: performance.now() };
});

canvas.addEventListener('pointerup', e => {
  if (!down) return;
  const dx = e.clientX - down.x;
  const dy = e.clientY - down.y;
  const dist = Math.hypot(dx, dy);
  const dt = performance.now() - down.t;
  down = null;
  if (dist > CLICK_DIST || dt > CLICK_TIME) return;
  if (phase !== PHASE.PLACE || isAiTurn()) return;
  const id = view.raycastSticker(e.clientX, e.clientY);
  if (id !== null) handleStickerClick(id);
});

canvas.addEventListener('pointercancel', () => { down = null; });

movesEl.addEventListener('click', e => {
  const btn = e.target.closest('button[data-move]');
  if (!btn || btn.disabled) return;
  handleMove(btn.dataset.move);
});

movesEl.addEventListener('mouseover', e => {
  const btn = e.target.closest('button[data-move]');
  if (!btn || btn.disabled) {
    view.hideMovePreview();
    return;
  }
  view.showMovePreview(btn.dataset.move);
});

movesEl.addEventListener('mouseout', e => {
  const btn = e.target.closest('button[data-move]');
  if (!btn) return;
  const next = e.relatedTarget && e.relatedTarget.closest
    ? e.relatedTarget.closest('button[data-move]')
    : null;
  if (next && !next.disabled) return;
  view.hideMovePreview();
});

resetEl.addEventListener('click', resetGame);

modeSingleEl.addEventListener('click', () => startGame(MODE.SINGLE));
modeTwoEl.addEventListener('click', () => startGame(MODE.TWO));

modalEl.addEventListener('click', e => {
  const btn = e.target.closest('.picker-options button[data-value]');
  if (!btn) return;
  const picker = btn.closest('.picker');
  if (!picker) return;
  for (const sibling of picker.querySelectorAll('.picker-options button')) {
    sibling.classList.toggle('selected', sibling === btn);
  }
  const value = btn.dataset.value;
  if (picker.dataset.picker === 'cube') view.applyCubeTheme(value);
  else if (picker.dataset.picker === 'playground') view.applyPlayground(value);
});

window.addEventListener('keydown', e => {
  if (e.key === 'r' || e.key === 'R') {
    if (!e.ctrlKey && !e.metaKey && !e.altKey) resetGame();
  }
});

updateHUD();
