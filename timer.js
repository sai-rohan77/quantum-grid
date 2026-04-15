/* ══════════════════════════════════════════════
   TIMER SYSTEM — Quantum Grid
   Per-Move Timer · Blitz Mode · Visual Alerts
══════════════════════════════════════════════ */

const TIMER_CONFIG = {
  enabled: false,
  moveSeconds: 10,
  autoSkip: true,
  blitzSeconds: 60,    // total per player in blitz mode
};

let timerInterval = null;
let timerPaused = false;
let moveTimeLeft = 0;
let blitzTimeP1 = 60;
let blitzTimeP2 = 60;
const CIRCUMFERENCE = 100; // used as stroke-dasharray value

/* ── Load/Save timer config ── */
function loadTimerConfig() {
  try {
    const saved = JSON.parse(localStorage.getItem('qg_timerConfig') || '{}');
    Object.assign(TIMER_CONFIG, saved);
  } catch (e) {}
}

function saveTimerConfig() {
  try { localStorage.setItem('qg_timerConfig', JSON.stringify(TIMER_CONFIG)); } catch (e) {}
}

/* ── Start/Stop ── */
function startMoveTimer(isPlayer) {
  if (!TIMER_CONFIG.enabled) return;
  stopTimer();
  moveTimeLeft = TIMER_CONFIG.moveSeconds;
  timerPaused = false;
  _updateTimerUI(isPlayer);
  timerInterval = setInterval(() => {
    if (timerPaused) return;
    moveTimeLeft--;
    _updateTimerUI(isPlayer);
    if (moveTimeLeft <= 3 && moveTimeLeft > 0) {
      if (AUDIO_SETTINGS.timerAlert) sfx('timer_tick');
    }
    if (moveTimeLeft <= 0) {
      stopTimer();
      _onTimerExpire(isPlayer);
    }
  }, 1000);
}

function stopTimer() {
  if (timerInterval) { clearInterval(timerInterval); timerInterval = null; }
  _hideTimerUI();
}

function pauseTimer() { timerPaused = true; }
function resumeTimer() { timerPaused = false; }

function _onTimerExpire(isPlayer) {
  if (AUDIO_SETTINGS.timerAlert) sfx('timer_warn');
  if (isPlayer) {
    if (TIMER_CONFIG.autoSkip) {
      // Skip player turn
      setStatus('⏰ TIME OUT — AI MOVES!', 's-p2');
      if (typeof playerTurn !== 'undefined') {
        playerTurn = false;
        renderCards && renderCards();
        updateStatus && updateStatus();
        setTimeout(doAI, 400);
      }
    }
  } else {
    // AI timeout — force immediate move
    if (typeof doAINormalMove !== 'undefined') doAINormalMove();
  }
}

function _updateTimerUI(isPlayer) {
  const side = isPlayer ? 'p1' : 'p2';
  const wrap = document.getElementById(side + 'TimerWrap');
  const ring = document.getElementById(side + 'TimerRing');
  const num = document.getElementById(side + 'TimerNum');
  if (!wrap) return;

  wrap.style.display = 'flex';
  const total = TIMER_CONFIG.moveSeconds;
  const pct = moveTimeLeft / total;
  const offset = CIRCUMFERENCE - (pct * CIRCUMFERENCE);
  if (ring) ring.style.strokeDashoffset = offset;
  if (num) num.textContent = Math.max(0, moveTimeLeft);

  // Color change
  if (ring && num) {
    if (moveTimeLeft <= 3) {
      ring.classList.remove('warn'); ring.classList.add('danger');
      num.classList.add('danger');
    } else if (moveTimeLeft <= Math.ceil(total / 2)) {
      ring.classList.remove('danger'); ring.classList.add('warn');
      num.classList.remove('danger');
    } else {
      ring.classList.remove('danger', 'warn');
      num.classList.remove('danger');
    }
  }
}

function _hideTimerUI() {
  ['p1', 'p2'].forEach(side => {
    const w = document.getElementById(side + 'TimerWrap');
    if (w) w.style.display = 'none';
    const r = document.getElementById(side + 'TimerRing');
    if (r) { r.classList.remove('danger', 'warn'); r.style.strokeDashoffset = 0; }
    const n = document.getElementById(side + 'TimerNum');
    if (n) { n.classList.remove('danger'); n.textContent = TIMER_CONFIG.moveSeconds; }
  });
}

/* ── BLITZ MODE ── */
let blitzInterval = null;
let blitzPaused = false;

function startBlitzTimer(isPlayerTurn) {
  stopBlitzTimer();
  blitzPaused = false;
  blitzInterval = setInterval(() => {
    if (blitzPaused) return;
    if (typeof playerTurn === 'undefined') return;
    if (playerTurn) blitzTimeP1 = Math.max(0, blitzTimeP1 - 1);
    else blitzTimeP2 = Math.max(0, blitzTimeP2 - 1);
    _updateBlitzUI();
    if (blitzTimeP1 <= 0 || blitzTimeP2 <= 0) _onBlitzExpire();
  }, 1000);
}

function stopBlitzTimer() {
  if (blitzInterval) { clearInterval(blitzInterval); blitzInterval = null; }
}

function resetBlitzTimers() {
  blitzTimeP1 = TIMER_CONFIG.blitzSeconds;
  blitzTimeP2 = TIMER_CONFIG.blitzSeconds;
  _updateBlitzUI();
}

function _updateBlitzUI() {
  const p1El = document.getElementById('blitzP1Time');
  const p2El = document.getElementById('blitzP2Time');
  const p1Fill = document.getElementById('blitzP1Fill');
  const p2Fill = document.getElementById('blitzP2Fill');
  const total = TIMER_CONFIG.blitzSeconds;
  if (p1El) p1El.textContent = blitzTimeP1 + 's';
  if (p2El) p2El.textContent = blitzTimeP2 + 's';
  if (p1Fill) p1Fill.style.width = (blitzTimeP1 / total * 50) + '%';
  if (p2Fill) p2Fill.style.width = (blitzTimeP2 / total * 50) + '%';
}

function _onBlitzExpire() {
  stopBlitzTimer();
  if (blitzTimeP1 <= 0 && typeof endGame !== 'undefined') {
    if (AUDIO_SETTINGS.timerAlert) sfx('timer_warn');
    endGame({ winner: 'O', line: [], blitz: true });
  } else if (blitzTimeP2 <= 0 && typeof endGame !== 'undefined') {
    if (AUDIO_SETTINGS.timerAlert) sfx('timer_warn');
    endGame({ winner: 'X', line: [], blitz: true });
  }
}

/* ── Settings adjustment ── */
function adjustTimer(delta) {
  TIMER_CONFIG.moveSeconds = Math.max(5, Math.min(60, TIMER_CONFIG.moveSeconds + delta));
  const el = document.getElementById('timerValDisplay');
  if (el) el.textContent = TIMER_CONFIG.moveSeconds;
  saveTimerConfig();
}

function applyTimerSettings() {
  const el = document.getElementById('timerValDisplay');
  if (el) el.textContent = TIMER_CONFIG.moveSeconds;
  const toggle = document.getElementById('toggleTimer');
  if (toggle) toggle.dataset.on = TIMER_CONFIG.enabled;
  const autoSkip = document.getElementById('toggleAutoSkip');
  if (autoSkip) autoSkip.dataset.on = TIMER_CONFIG.autoSkip;
}

loadTimerConfig();
