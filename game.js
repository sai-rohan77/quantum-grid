/* ══════════════════════════════════════════════
   GAME ENGINE — Quantum Grid
   Board Logic · Power Cards · Characters · Modes
   Corruption System · Win Detection · UI
══════════════════════════════════════════════ */

// ══════════ CHARACTERS ══════════
const CHARS = [
  {
    id: 'cyber', name: 'CYBER-X', avatar: '⚡', symbol: 'X', color: '#00f5d4',
    ability: 'OVERCLOCK', abilityDesc: 'Your first power card costs 0 charges',
    lore: 'A rogue AI fragment that chose humanity. Cold logic wrapped in electric fury.',
    stat: 'SPEED +3 · PRECISION +2'
  },
  {
    id: 'void', name: 'VOID REAPER', avatar: '🌑', symbol: '◆', color: '#a855f7',
    ability: 'SHADOW STEP', abilityDesc: 'Immune to Corruption & Curse effects',
    lore: 'Born in the space between thoughts. Bends reality with a whisper.',
    stat: 'STEALTH +4 · POWER +2'
  },
  {
    id: 'nova', name: 'NOVA', avatar: '💥', symbol: '✦', color: '#ff6b35',
    ability: 'AFTERBURN', abilityDesc: 'Each win gives +1 bonus card use',
    lore: 'A dying star compressed into human form. Every move leaves a scar on the grid.',
    stat: 'ATTACK +4 · FIRE +3'
  },
  {
    id: 'glacier', name: 'GLACIER', avatar: '❄️', symbol: '⊛', color: '#38bdf8',
    ability: 'PERMAFROST', abilityDesc: 'Freeze cards last 2× longer',
    lore: 'Ancient. Slow. Inevitable. The cold that heat cannot touch.',
    stat: 'DEFENSE +5 · ICE +3'
  },
  {
    id: 'phantom', name: 'PHANTOM', avatar: '👻', symbol: 'Ψ', color: '#e879f9',
    ability: 'PHASE SHIFT', abilityDesc: 'Mirror card copies ANY position',
    lore: 'Exists in half-states. Quantum superposition made sentient.',
    stat: 'INTEL +5 · GHOST +4'
  },
  {
    id: 'titan', name: 'TITAN', avatar: '🔱', symbol: 'Δ', color: '#f59e0b',
    ability: 'IRON WILL', abilityDesc: 'Bomb card destroys 2 AI cells at once',
    lore: 'Forged in the core of a dead planet. Unmovable. Unstoppable.',
    stat: 'STRENGTH +6 · ARMOR +4'
  },
];
let chosenChar = CHARS[0];

// ══════════ POWER CARDS ══════════
const CARD_DEFS = [
  { id: 'shield', icon: '🛡', name: 'SHIELD', desc: 'Protect an empty cell — AI cannot place there' },
  { id: 'bomb',   icon: '💣', name: 'BOMB',   desc: 'Destroy 1 AI cell (2 if TITAN)' },
  { id: 'mirror', icon: '🔮', name: 'MIRROR', desc: 'Copy any position (PHANTOM: any cell)' },
  { id: 'quantum',icon: '⚛',  name: 'QUANTUM',desc: 'Place your mark on 2 empty cells' },
  { id: 'freeze', icon: '❄️', name: 'FREEZE', desc: 'Freeze an AI cell for 3 turns (GLACIER: 6)' },
  { id: 'curse',  icon: '💀', name: 'CURSE',  desc: 'Curse a cell — next player loses that move' },
  { id: 'clone',  icon: '🧬', name: 'CLONE',  desc: 'Clone your mark to any adjacent empty cell' },
];

// ══════════ GAME MODES ══════════
const MODES = {
  classic:    { name: 'CLASSIC',     gridSize: 3, survival: false, blitz: false, timeAttack: false },
  timeattack: { name: 'TIME ATTACK', gridSize: 3, survival: false, blitz: false, timeAttack: true  },
  blitz:      { name: 'BLITZ',       gridSize: 3, survival: false, blitz: true,  timeAttack: false },
  survival:   { name: 'SURVIVAL',    gridSize: 3, survival: true,  blitz: false, timeAttack: false },
  '4x4':      { name: '4×4 GRID',   gridSize: 4, survival: false, blitz: false, timeAttack: false },
};
let currentMode = 'classic';

// ══════════ GAME STATE ══════════
let board = Array(9).fill(null);
let gameOver = false, playerTurn = true;
let difficulty = 'easy';
let scores = { p1: 0, p2: 0, d: 0 };
let crowdEnergy = 50;
let roundHistory = [];
let corruptedCells = new Set();
let frozenTurns = {};
let cursedCells = new Set();
let shieldedCells = new Set();
let aiShieldedCells = new Set();
let corruptTimer = null;
let turnCount = 0;
let lastAIMove = -1, lastPlayerMove = -1;

// Power cards state
let playerCards = [];
let playerCardUses = 0;
const PLAYER_CARD_LIMIT = 2;
let aiCardUses = 0;
const AI_CARD_LIMIT = 2;
let activeCard = null, quantumFirst = -1, mirrorMode = false;

// Survival mode
let survivalLives = 3, survivalRound = 1;

// Game settings (from settings panel)
const GAME_SETTINGS = {
  timer: false,
  sfx: true,
  bgm: false,
  timerAlert: true,
  particles: true,
  animations: true,
  perfMode: false,
  coach: false,
  aiDelay: true,
  theme: 'neon',
  autoSkip: true,
};

// ══════════ WIN LINES ══════════
const WIN_LINES_3 = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
let WIN_LINES = WIN_LINES_3;

// ══════════ STARS BG ══════════
(function initStars() {
  const c = document.getElementById('stars');
  const ctx = c.getContext('2d');
  let stars = [];
  function resize() {
    c.width = window.innerWidth; c.height = window.innerHeight;
    stars = Array.from({ length: 140 }, () => ({
      x: Math.random() * c.width, y: Math.random() * c.height,
      r: Math.random() * 1.4 + 0.2, a: Math.random(),
      da: (Math.random() * 0.008 + 0.002) * (Math.random() < 0.5 ? 1 : -1)
    }));
  }
  resize(); window.addEventListener('resize', resize);
  (function draw() {
    if (document.body.classList.contains('perf-mode')) return;
    ctx.clearRect(0, 0, c.width, c.height);
    stars.forEach(s => {
      s.a += s.da; if (s.a > 1 || s.a < 0) s.da *= -1;
      ctx.globalAlpha = Math.max(0, s.a) * 0.65;
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
    });
    ctx.globalAlpha = 1; requestAnimationFrame(draw);
  })();
})();

// ══════════ PARTICLES ══════════
const fx = document.getElementById('fx');
const fxCtx = fx.getContext('2d');
let parts = [];
function resizeFX() { fx.width = window.innerWidth; fx.height = window.innerHeight; }
resizeFX(); window.addEventListener('resize', resizeFX);

function spawnParts(x, y, color, n = 20, sp = 5) {
  if (!GAME_SETTINGS.particles) return;
  for (let i = 0; i < n; i++) {
    const a = Math.PI * 2 * i / n + Math.random() * 0.5;
    const s = Math.random() * sp + 2;
    parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: Math.random() * 4 + 1.5, alpha: 1, color, decay: Math.random() * 0.025 + 0.012 });
  }
}
function spawnRipple(x, y, color, maxR = 110) {
  if (!GAME_SETTINGS.particles) return;
  parts.push({ type: 'ripple', x, y, r: 0, maxR, alpha: 0.9, color });
}
function spawnText(x, y, text, color) {
  if (!GAME_SETTINGS.particles) return;
  parts.push({ type: 'text', x, y, vy: -1.8, alpha: 1, text, color, decay: 0.018 });
}
(function animParts() {
  fxCtx.clearRect(0, 0, fx.width, fx.height);
  parts = parts.filter(p => p.alpha > 0.01);
  parts.forEach(p => {
    if (p.type === 'ripple') {
      p.r += 6; p.alpha -= 0.042;
      fxCtx.globalAlpha = Math.max(0, p.alpha);
      fxCtx.beginPath(); fxCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      fxCtx.strokeStyle = p.color; fxCtx.lineWidth = 2;
      fxCtx.shadowBlur = 10; fxCtx.shadowColor = p.color; fxCtx.stroke();
      fxCtx.shadowBlur = 0; if (p.r >= p.maxR) p.alpha = 0;
    } else if (p.type === 'text') {
      p.y += p.vy; p.alpha -= p.decay;
      fxCtx.globalAlpha = Math.max(0, p.alpha);
      fxCtx.font = 'bold 15px Orbitron,sans-serif'; fxCtx.fillStyle = p.color;
      fxCtx.shadowColor = p.color; fxCtx.shadowBlur = 8;
      fxCtx.textAlign = 'center'; fxCtx.fillText(p.text, p.x, p.y); fxCtx.shadowBlur = 0;
    } else {
      p.x += p.vx; p.y += p.vy; p.vy += 0.14; p.alpha -= p.decay;
      fxCtx.globalAlpha = Math.max(0, p.alpha); fxCtx.fillStyle = p.color;
      fxCtx.shadowBlur = 7; fxCtx.shadowColor = p.color;
      fxCtx.beginPath(); fxCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2); fxCtx.fill(); fxCtx.shadowBlur = 0;
    }
  });
  fxCtx.globalAlpha = 1; requestAnimationFrame(animParts);
})();

// ══════════ CHARACTER SELECT ══════════
function buildCharSelect() {
  const el = document.getElementById('csChars');
  if (!el) return;
  el.innerHTML = '';
  CHARS.forEach(c => {
    const div = document.createElement('div');
    const unlocked = isCharUnlocked(c.id);
    div.className = 'cs-card' + (unlocked ? '' : ' locked');
    div.innerHTML = `
      <div class="cs-avatar">${c.avatar}</div>
      <div class="cs-name" style="color:${c.color}">${c.name}</div>
      <div class="cs-ability" style="color:${c.color};border-color:${c.color}44">
        <b>${c.ability}</b><br>${c.abilityDesc}
      </div>
      <div class="cs-lore">${c.lore}</div>
      <div style="color:${c.color};font-family:'Share Tech Mono',monospace;font-size:0.44rem;margin-top:4px">${c.stat}</div>
      ${!unlocked ? `<div class="cs-lock-badge">🔒 ${getXPForUnlock(c.id)} XP</div>` : ''}
    `;
    if (unlocked) div.addEventListener('click', () => selectChar(c));
    else div.addEventListener('click', () => spawnText(window.innerWidth/2, window.innerHeight/2, '🔒 Need ' + getXPForUnlock(c.id) + ' XP', '#ffe44d'));
    el.appendChild(div);
  });

  // XP preview
  const xpPrev = document.getElementById('xpPreview');
  if (xpPrev) xpPrev.textContent = `YOUR XP: ${playerXP} · ${LEVELS[playerTierIdx].tier}`;
}

function selectChar(c) {
  chosenChar = c;
  document.getElementById('charSelect').style.display = 'none';
  document.getElementById('p1avatar').textContent = c.avatar;
  document.getElementById('p1name').textContent = c.name;
  const p1lbl = document.getElementById('p1crowdLabel');
  if (p1lbl) p1lbl.textContent = c.name.split(' ')[0];
  document.documentElement.style.setProperty('--p1', c.color);
  document.documentElement.style.setProperty('--p1d', c.color + '88');
  document.documentElement.style.setProperty('--p1g', c.color + '26');
  buildPowerCards();
  newGame();
  sfx('win');
}

function showCharSelect() {
  buildCharSelect();
  document.getElementById('charSelect').style.display = 'flex';
}

// ══════════ POWER CARDS ══════════
function buildPowerCards() {
  playerCards = CARD_DEFS.map(c => ({ ...c, used: false }));
  playerCardUses = 0; aiCardUses = 0; activeCard = null; quantumFirst = -1; mirrorMode = false;
  renderCards(); renderAICards(); updateCardInfo();
}

function renderCards() {
  const row = document.getElementById('cardsRow');
  if (!row) return;
  row.innerHTML = '';
  const golden = hasGoldenCards();
  playerCards.forEach(c => {
    const isDisabled = !playerTurn || gameOver || (playerCardUses >= PLAYER_CARD_LIMIT && !c.used);
    const div = document.createElement('div');
    div.className = 'pcard' + (c.used ? ' used' : '') + (activeCard === c.id ? ' active-card' : '') + (isDisabled && !c.used ? ' pdisabled' : '') + (golden ? ' golden' : '');
    div.innerHTML = `<span class="pcard-icon">${c.icon}</span><div class="pcard-name">${c.name}</div><div class="pcard-desc">${c.desc}</div><div class="pcard-uses">${c.used ? 'USED' : '1 USE'}</div>`;
    if (!c.used && !isDisabled) {
      div.addEventListener('click', () => toggleCard(c.id));
      div.addEventListener('mouseenter', e => { showTooltip(e, c.desc); moveTooltip(e); });
      div.addEventListener('mousemove', moveTooltip);
      div.addEventListener('mouseleave', hideTooltip);
    }
    row.appendChild(div);
  });
  const p1cl = document.getElementById('p1cardsLeft');
  if (p1cl) p1cl.textContent = `Cards: ${PLAYER_CARD_LIMIT - playerCardUses} uses left`;
}

function renderAICards() {
  const row = document.getElementById('aiCardsRow');
  if (!row) return;
  row.innerHTML = '';
  for (let i = 0; i < AI_CARD_LIMIT; i++) {
    const pip = document.createElement('div');
    pip.className = 'ai-card-pip' + (i < aiCardUses ? ' spent' : '');
    pip.textContent = i < aiCardUses ? '✕' : '🃏';
    row.appendChild(pip);
  }
  const p2cl = document.getElementById('p2cardsLeft');
  if (p2cl) p2cl.textContent = `Cards: ${AI_CARD_LIMIT - aiCardUses} uses left`;
}

function toggleCard(id) {
  if (activeCard === id) { activeCard = null; mirrorMode = false; quantumFirst = -1; }
  else { activeCard = id; sfx('card'); mirrorMode = (id === 'mirror'); }
  renderCards();
  setStatus(activeCard ? `SELECT CELL TO USE ${activeCard.toUpperCase()}` : 'CHOOSE YOUR MOVE, WARRIOR', 's-p1');
}

function updateCardInfo() {
  const el = document.getElementById('cardsSubLabel');
  if (el) el.textContent = `${PLAYER_CARD_LIMIT - playerCardUses} uses remaining`;
}

function usePlayerCard(id) {
  const card = playerCards.find(c => c.id === id);
  if (card) card.used = true;
  playerCardUses++;
  activeCard = null; quantumFirst = -1;
  awardXP('card_use');
  renderCards(); updateCardInfo();
}

// ══════════ TOOLTIP ══════════
function showTooltip(e, text) { const t = document.getElementById('tooltip'); t.textContent = text; t.style.display = 'block'; moveTooltip(e); }
function moveTooltip(e) { const t = document.getElementById('tooltip'); t.style.left = (e.clientX + 14) + 'px'; t.style.top = (e.clientY - 35) + 'px'; }
function hideTooltip() { document.getElementById('tooltip').style.display = 'none'; }

// ══════════ BOARD BUILD ══════════
function buildBoard() {
  const b = document.getElementById('board');
  if (!b) return;
  b.querySelectorAll('.cell').forEach(c => c.remove());
  const size = MODES[currentMode].gridSize || 3;
  const cellCount = size * size;

  if (size === 4) {
    b.classList.add('grid4');
    WIN_LINES = getWinLines(4);
    board = Array(16).fill(null);
  } else {
    b.classList.remove('grid4');
    WIN_LINES = WIN_LINES_3;
    board = Array(9).fill(null);
  }

  for (let i = 0; i < cellCount; i++) {
    const cell = document.createElement('div');
    cell.className = 'cell'; cell.id = 'cell' + i;
    cell.innerHTML = `<span class="cell-ghost">${chosenChar.symbol || 'X'}</span><span class="cell-mark" id="mark${i}"></span><span class="cell-idx">${i + 1}</span>`;
    cell.addEventListener('click', () => onCellClick(i));
    b.appendChild(cell);
  }

  const wc = document.getElementById('winCanvas');
  if (wc) { wc.width = b.offsetWidth || 330; wc.height = b.offsetHeight || 330; }
}

// ══════════ CELL HELPERS ══════════
function getCX(idx) { const c = document.getElementById('cell' + idx); if (!c) return 0; const r = c.getBoundingClientRect(); return r.left + r.width / 2; }
function getCY(idx) { const c = document.getElementById('cell' + idx); if (!c) return 0; const r = c.getBoundingClientRect(); return r.top + r.height / 2; }

// ══════════ CELL CLICK ══════════
function onCellClick(idx) {
  if (gameOver || !playerTurn) return;

  // Multiplayer: only allow if it's your turn
  if (mpMode && mpPlayerRole === 'guest' && playerTurn) {} // guest plays as X
  if (mpMode && mpPlayerRole === 'host' && !playerTurn) return;

  // Record for adaptive AI
  if (!activeCard) recordPlayerMove(idx);

  if (activeCard) {
    _handleCardClick(idx);
    return;
  }

  // Normal move
  if (board[idx] !== null) return;
  if (corruptedCells.has(idx) && chosenChar.id !== 'void') {
    spawnText(getCX(idx), getCY(idx), '⚠ CORRUPTED!', '#ff3c14'); sfx('corrupt'); return;
  }
  if (cursedCells.has(idx)) {
    if (chosenChar.id !== 'void') {
      cursedCells.delete(idx);
      document.getElementById('cell' + idx).classList.remove('cursed');
      spawnText(getCX(idx), getCY(idx), '💀 CURSED!', '#a855f7'); sfx('curse');
      playerTurn = false; updateStatus(); setTimeout(doAI, 500); return;
    }
  }
  if (shieldedCells.has(idx)) { spawnText(getCX(idx), getCY(idx), '🛡 SHIELDED', '#38bdf8'); return; }

  stopTimer();
  placeMove(idx, 'X');
  if (mpMode) mpPushMove(idx, 'X');
}

function _handleCardClick(idx) {
  const card = playerCards.find(c => c.id === activeCard);
  if (!card || card.used) return;

  const size = MODES[currentMode].gridSize || 3;

  switch (activeCard) {
    case 'shield':
      if (board[idx] !== null) { spawnText(getCX(idx), getCY(idx), 'EMPTY ONLY!', '#ff6b35'); return; }
      shieldedCells.add(idx);
      document.getElementById('cell' + idx).classList.add('shielded');
      sfx('power'); spawnText(getCX(idx), getCY(idx), '🛡 SHIELDED', chosenChar.color);
      usePlayerCard(activeCard); return;

    case 'bomb':
      if (board[idx] !== 'O') { spawnText(getCX(idx), getCY(idx), 'AI CELL ONLY!', '#ff6b35'); return; }
      const targets = [idx];
      if (chosenChar.id === 'titan') {
        const adj = [idx - size, idx + size, idx % size > 0 ? idx - 1 : -1, idx % size < size - 1 ? idx + 1 : -1]
          .filter(i => i >= 0 && i < board.length && board[i] === 'O');
        if (adj.length > 0) targets.push(adj[0]);
      }
      targets.forEach(t => {
        board[t] = null; frozenTurns[t] = 0; cursedCells.delete(t);
        const cell = document.getElementById('cell' + t);
        if (cell) cell.classList.remove('taken', 'placed', 'winner', 'frozen', 'corrupted', 'cursed');
        const mark = document.getElementById('mark' + t);
        if (mark) { mark.textContent = ''; mark.className = 'cell-mark'; }
        spawnParts(getCX(t), getCY(t), chosenChar.color, 25, 7);
        spawnRipple(getCX(t), getCY(t), chosenChar.color);
        spawnText(getCX(t), getCY(t), '💥 BOMBED!', chosenChar.color);
      });
      sfx('bomb'); shiftCrowd(10); usePlayerCard(activeCard); return;

    case 'mirror':
      if (board[idx] !== null) { spawnText(getCX(idx), getCY(idx), 'EMPTY CELL!', '#ff6b35'); return; }
      if (chosenChar.id !== 'phantom') {
        const neighbors = [idx - size, idx + size, idx % size > 0 ? idx - 1 : -1, idx % size < size - 1 ? idx + 1 : -1].filter(i => i >= 0 && i < board.length);
        if (!neighbors.some(n => board[n] === 'X') && board.filter(v => v === 'X').length > 0) {
          spawnText(getCX(idx), getCY(idx), 'NEED ADJ X', '#ff6b35'); return;
        }
      }
      sfx('power'); spawnRipple(getCX(idx), getCY(idx), chosenChar.color);
      spawnText(getCX(idx), getCY(idx), '🔮 MIRROR!', chosenChar.color);
      usePlayerCard(activeCard); placeMove(idx, 'X'); return;

    case 'quantum':
      if (board[idx] !== null) { spawnText(getCX(idx), getCY(idx), 'EMPTY ONLY!', '#ff6b35'); return; }
      if (quantumFirst === -1) {
        quantumFirst = idx;
        const cell = document.getElementById('cell' + idx);
        if (cell) cell.style.boxShadow = '0 0 20px ' + chosenChar.color;
        spawnText(getCX(idx), getCY(idx), '⚛ SELECT 2ND', chosenChar.color);
        setStatus('SELECT YOUR 2ND QUANTUM CELL', 's-p1'); return;
      }
      if (idx === quantumFirst) { spawnText(getCX(idx), getCY(idx), 'DIFF CELL!', '#ff6b35'); return; }
      const first = quantumFirst; quantumFirst = -1;
      const fc = document.getElementById('cell' + first);
      if (fc) fc.style.boxShadow = '';
      sfx('power');
      board[first] = 'X'; board[idx] = 'X';
      placeMarkUI(first, 'X'); placeMarkUI(idx, 'X');
      spawnParts(getCX(first), getCY(first), chosenChar.color, 18, 5);
      spawnParts(getCX(idx), getCY(idx), chosenChar.color, 18, 5);
      spawnText(getCX(idx), getCY(idx), '⚛ QUANTUM!', chosenChar.color);
      usePlayerCard(activeCard); lastPlayerMove = idx; turnCount++;
      const qr = checkWinner(board);
      if (qr) { setTimeout(() => endGame(qr), 200); return; }
      playerTurn = false; renderCards(); updateAIFrozen(); updateStatus();
      setTimeout(doAI, 500); return;

    case 'freeze':
      if (board[idx] !== 'O') { spawnText(getCX(idx), getCY(idx), 'AI CELL ONLY!', '#ff6b35'); return; }
      const turns2 = chosenChar.id === 'glacier' ? 6 : 3;
      frozenTurns[idx] = turns2; board[idx] = null;
      const fcell = document.getElementById('cell' + idx);
      if (fcell) { fcell.classList.remove('taken', 'placed'); fcell.classList.add('frozen'); }
      const fm = document.getElementById('mark' + idx);
      if (fm) { fm.textContent = ''; fm.className = 'cell-mark'; }
      sfx('freeze'); spawnText(getCX(idx), getCY(idx), '❄ FROZEN!', '#38bdf8');
      spawnRipple(getCX(idx), getCY(idx), '#38bdf8');
      shiftCrowd(8); usePlayerCard(activeCard); return;

    case 'curse':
      if (board[idx] !== null) { spawnText(getCX(idx), getCY(idx), 'EMPTY ONLY!', '#ff6b35'); return; }
      cursedCells.add(idx);
      document.getElementById('cell' + idx).classList.add('cursed');
      sfx('curse'); spawnText(getCX(idx), getCY(idx), '💀 CURSED!', '#a855f7');
      usePlayerCard(activeCard); return;

    case 'clone':
      const playerCells = board.map((v, i) => v === 'X' ? i : -1).filter(i => i >= 0);
      if (playerCells.length === 0) { spawnText(getCX(idx), getCY(idx), 'NO X TO CLONE!', '#ff6b35'); return; }
      if (board[idx] !== null) { spawnText(getCX(idx), getCY(idx), 'EMPTY ONLY!', '#ff6b35'); return; }
      sfx('clone'); board[idx] = 'X'; placeMarkUI(idx, 'X');
      spawnParts(getCX(idx), getCY(idx), chosenChar.color, 20, 6);
      spawnText(getCX(idx), getCY(idx), '🧬 CLONED!', chosenChar.color);
      usePlayerCard(activeCard);
      const cr = checkWinner(board);
      if (cr) { setTimeout(() => endGame(cr), 200); return; }
      playerTurn = false; renderCards(); updateAIFrozen(); updateStatus();
      setTimeout(doAI, 500); return;
  }
}

// ══════════ PLACE MOVE ══════════
function placeMove(idx, sym) {
  board[idx] = sym; placeMarkUI(idx, sym);
  const color = sym === 'X' ? chosenChar.color : '#f72585';
  sfx(sym === 'X' ? 'place' : 'ai');
  spawnParts(getCX(idx), getCY(idx), color, 10, 4);
  spawnRipple(getCX(idx), getCY(idx), color, 90);
  if (sym === 'O') lastAIMove = idx;
  if (sym === 'X') lastPlayerMove = idx;
  turnCount++;
  stopTimer();
  const result = checkWinner(board);
  if (result) { setTimeout(() => endGame(result), 200); return; }
  playerTurn = sym !== 'X';
  updateAIFrozen();
  if (!playerTurn) { renderCards(); updateStatus(); setTimeout(doAI, GAME_SETTINGS.aiDelay ? 600 : 100); }
  else {
    renderCards(); updateStatus();
    _runCoach();
    if (TIMER_CONFIG.enabled) startMoveTimer(true);
    if (MODES[currentMode].blitz) startBlitzTimer(true);
  }
}

function placeMarkUI(idx, sym) {
  const cell = document.getElementById('cell' + idx);
  const mark = document.getElementById('mark' + idx);
  if (!cell || !mark) return;
  mark.textContent = sym === 'X' ? (chosenChar.symbol || 'X') : 'O';
  mark.className = 'cell-mark ' + (sym === 'X' ? 'x' : 'o');
  if (sym === 'X') mark.style.color = chosenChar.color; else mark.style.color = '';
  cell.classList.add('taken', 'placed');
  cell.style.boxShadow = '';
}

// ══════════ AI FROZEN CELLS ══════════
function updateAIFrozen() {
  Object.keys(frozenTurns).forEach(idx => {
    idx = parseInt(idx);
    if (frozenTurns[idx] > 0) {
      frozenTurns[idx]--;
      if (frozenTurns[idx] === 0) {
        board[idx] = 'O'; placeMarkUI(idx, 'O');
        const cell = document.getElementById('cell' + idx);
        if (cell) cell.classList.remove('frozen');
        delete frozenTurns[idx];
        spawnText(getCX(idx), getCY(idx), '❄ THAWED', '#38bdf8');
      }
    }
  });
}

// ══════════ AI TURN ══════════
function doAI() {
  if (gameOver) return;
  const size = MODES[currentMode].gridSize || 3;

  // Show thinking animation
  const log = [{ type: 'thinking', text: '🤖 AI is calculating...' }];
  renderMMLog(log);
  document.getElementById('scanBar').classList.add('on');
  if (TIMER_CONFIG.enabled) startMoveTimer(false);

  // AI card decision
  if (aiCardUses < AI_CARD_LIMIT && difficulty !== 'easy') {
    const cardDecision = aiDecideCard(board, aiCardUses, AI_CARD_LIMIT, shieldedCells, cursedCells);
    if (cardDecision) {
      aiCardUses++; renderAICards();
      renderMMLog([{ type: 'aicard', text: `🤖 AI uses ${cardDecision.type.toUpperCase()} on cell ${cardDecision.target + 1}` }]);
      setTimeout(() => {
        _executeAICard(cardDecision);
        setTimeout(doAINormalMove, 350);
      }, 300);
      return;
    }
  }
  doAINormalMove();
}

function _executeAICard(dec) {
  if (dec.type === 'bomb' && board[dec.target] === 'X') {
    board[dec.target] = null;
    const cell = document.getElementById('cell' + dec.target);
    if (cell) cell.classList.remove('taken', 'placed', 'winner');
    const mark = document.getElementById('mark' + dec.target);
    if (mark) { mark.textContent = ''; mark.className = 'cell-mark'; }
    spawnParts(getCX(dec.target), getCY(dec.target), '#f72585', 20, 6);
    spawnText(getCX(dec.target), getCY(dec.target), '💥 AI BOMB!', '#f72585');
    sfx('bomb'); shiftCrowd(-8);
  } else if (dec.type === 'clone' && board[dec.target] === null) {
    board[dec.target] = 'O'; placeMarkUI(dec.target, 'O');
    spawnParts(getCX(dec.target), getCY(dec.target), '#f72585', 18, 5);
    spawnText(getCX(dec.target), getCY(dec.target), '🤖 AI CLONE!', '#f72585');
    sfx('clone');
    const result = checkWinner(board);
    if (result) { endGame(result); return; }
  } else if (dec.type === 'curse' && board[dec.target] === null) {
    cursedCells.add(dec.target);
    document.getElementById('cell' + dec.target).classList.add('cursed');
    spawnText(getCX(dec.target), getCY(dec.target), '🤖 AI CURSE!', '#a855f7'); sfx('curse');
  } else if (dec.type === 'shield' && board[dec.target] === null) {
    aiShieldedCells.add(dec.target);
    document.getElementById('cell' + dec.target).classList.add('shielded');
    spawnText(getCX(dec.target), getCY(dec.target), '🤖 AI SHIELD!', '#38bdf8'); sfx('power');
  }
}

function doAINormalMove() {
  if (gameOver) return;
  const size = MODES[currentMode].gridSize || 3;
  const result = getAIMove(board, difficulty, size, aiPersonality, shieldedCells, aiShieldedCells);
  totalNodes = result.nodes;

  document.getElementById('mmNodes').textContent = totalNodes.toLocaleString();
  const maxD = difficulty === 'easy' ? 1 : difficulty === 'med' ? 4 : 9;
  document.getElementById('mmDepth').textContent = difficulty === 'hard' ? '∞' : maxD;
  const scoreEl = document.getElementById('mmScore');
  if (scoreEl) scoreEl.textContent = (result.score >= 0 ? '+' : '') + result.score;
  renderMMLog(result.log);
  document.getElementById('scanBar').classList.remove('on');

  // Rage mode
  const px = board.filter(v => v === 'X').length, oa = board.filter(v => v === 'O').length;
  if (px >= oa + 2) document.body.classList.add('rage'); else document.body.classList.remove('rage');

  if (result.move >= 0) placeMove(result.move, 'O');
  shiftCrowd(-5);
}

// ══════════ WIN CHECK ══════════
function checkWinner(b) {
  for (const line of WIN_LINES) {
    const first = b[line[0]];
    if (!first) continue;
    if (line.every(i => b[i] === first)) {
      if (first === 'O' && line.some(i => shieldedCells.has(i))) continue;
      return { winner: first, line };
    }
  }
  if (b.every(v => v !== null)) return { winner: 'draw' };
  return null;
}

// ══════════ END GAME ══════════
function endGame(result) {
  gameOver = true;
  clearInterval(corruptTimer);
  stopTimer();
  stopBlitzTimer();
  document.getElementById('scanBar').classList.remove('on');
  document.body.classList.remove('rage');

  // Coach hint off
  document.querySelectorAll('.cell').forEach(c => c.classList.remove('coach-hint'));

  if (result.winner === 'draw') {
    scores.d++;
    const db = document.getElementById('drawBadge');
    if (db) db.textContent = scores.d + ' DRAWS';
    setStatus('STALEMATE — THE QUANTUM GRID HOLDS', 's-draw'); sfx('draw');
    roundHistory.push('d');
    showWinOverlay('DRAW', `The grid is perfectly balanced.`, false, null, 'draw');
  } else if (result.winner === 'X') {
    scores.p1++; animScore('sP1', scores.p1);
    setStatus('⚡ VICTORY! THE GRID IS YOURS! ⚡', 's-win'); sfx('win');
    if (result.line && result.line.length) {
      highlightWin(result.line, chosenChar.color);
      drawWinLine(result.line, chosenChar.color);
      result.line.forEach((idx, i) => setTimeout(() => {
        spawnParts(getCX(idx), getCY(idx), chosenChar.color, 30, 8);
        spawnRipple(getCX(idx), getCY(idx), chosenChar.color);
      }, i * 120));
    }
    roundHistory.push('p1'); shiftCrowd(35);
    showWinOverlay('VICTORY!', `${chosenChar.name} conquers the quantum grid.`, true, result.line, 'win');
    // Survival: no life loss
  } else {
    scores.p2++; animScore('sP2', scores.p2);
    setStatus('AI NEXUS WINS — RESISTANCE FUTILE', 's-p2'); sfx('lose');
    if (result.line && result.line.length) {
      highlightWin(result.line, '#f72585');
      drawWinLine(result.line, '#f72585');
    }
    roundHistory.push('p2'); shiftCrowd(-35);
    const wrap = document.querySelector('.wrap');
    if (wrap) { wrap.classList.add('shake'); setTimeout(() => wrap.classList.remove('shake'), 400); }
    result.line && result.line.forEach((idx, i) => setTimeout(() => spawnParts(getCX(idx), getCY(idx), '#f72585', 20, 6), i * 100));
    showWinOverlay('DEFEATED', `The AI Nexus prevails. Try again, ${chosenChar.name}.`, false, null, 'loss');

    // Survival mode life loss
    if (MODES[currentMode].survival) {
      survivalLives--;
      updateSurvivalUI();
      if (survivalLives <= 0) { setTimeout(() => resetSurvival(), 3000); }
    }
  }
  updateRoundPips();
}

function showWinOverlay(title, sub, isWin, line, resultType) {
  currentSessionResult = resultType;
  const ov = document.getElementById('winOverlay');
  const banner = document.getElementById('winBanner');
  const subEl = document.getElementById('winSub');
  const statEl = document.getElementById('winStat');
  if (!ov) return;
  banner.textContent = title;
  const col = isWin ? chosenChar.color : (resultType === 'draw' ? '#6b7a8a' : '#f72585');
  banner.style.color = col;
  banner.style.textShadow = `0 0 40px ${col}`;
  subEl.textContent = sub.toUpperCase();
  statEl.textContent = `NODES: ${totalNodes.toLocaleString()} · TURNS: ${turnCount}`;
  const savedName = localStorage.getItem('qgPlayerName') || '';
  const winInp = document.getElementById('winNameInput');
  if (winInp && savedName) winInp.value = savedName;
  ov.style.display = 'flex';
  pauseTimer();
}

function closeWin() {
  const ov = document.getElementById('winOverlay');
  if (ov) ov.style.display = 'none';
  const inp = document.getElementById('winNameInput');
  if (inp) inp.value = '';
  currentSessionResult = null;
  newGame();
}

function highlightWin(line, color) { if (!line) return; line.forEach(i => { const c = document.getElementById('cell' + i); if (c) c.classList.add('winner'); }); }

function drawWinLine(line, color) {
  if (!line || !line.length) return;
  const wc = document.getElementById('winCanvas');
  if (!wc) return;
  const ctx = wc.getContext('2d');
  const boardEl = document.getElementById('board');
  wc.width = boardEl.offsetWidth || 330;
  wc.height = boardEl.offsetHeight || 330;
  const getCenter = idx => {
    const cell = document.getElementById('cell' + idx);
    if (!cell) return [wc.width / 2, wc.height / 2];
    const boardRect = boardEl.getBoundingClientRect();
    const cr = cell.getBoundingClientRect();
    return [cr.left - boardRect.left + cr.width / 2, cr.top - boardRect.top + cr.height / 2];
  };
  const [x1, y1] = getCenter(line[0]);
  const [x2, y2] = getCenter(line[line.length - 1]);
  let frame = 0;
  (function draw() {
    ctx.clearRect(0, 0, wc.width, wc.height);
    if (frame > 14) return;
    [20, 10, 4, 2].forEach((lw, i) => {
      ctx.beginPath(); ctx.moveTo(x1, y1);
      for (let s = 1; s < 8; s++) {
        const t = s / 8;
        ctx.lineTo(x1 + (x2 - x1) * t + (Math.random() - 0.5) * (14 * (1 - frame / 14)),
          y1 + (y2 - y1) * t + (Math.random() - 0.5) * (14 * (1 - frame / 14)));
      }
      ctx.lineTo(x2, y2);
      ctx.strokeStyle = color; ctx.lineWidth = lw;
      ctx.globalAlpha = [0.07, 0.14, 0.4, 1][i] * (1 - frame * 0.04);
      ctx.shadowBlur = 18; ctx.shadowColor = color; ctx.stroke();
    });
    ctx.globalAlpha = 1; ctx.shadowBlur = 0; frame++;
    requestAnimationFrame(draw);
  })();
}

// ══════════ CROWD ══════════
function shiftCrowd(delta) {
  crowdEnergy = Math.max(0, Math.min(100, crowdEnergy + delta));
  const fill = document.getElementById('crowdFill');
  const emoji = document.getElementById('crowdEmoji');
  if (fill) fill.style.width = crowdEnergy + '%';
  const emojiChar = crowdEnergy > 75 ? '🔥' : crowdEnergy > 55 ? '⚡' : crowdEnergy > 40 ? '😰' : crowdEnergy > 20 ? '💀' : '☠️';
  if (emoji) { emoji.textContent = emojiChar; emoji.style.left = crowdEnergy + '%'; }
}

// ══════════ ROUND PIPS ══════════
function buildRoundPips() {
  const row = document.getElementById('roundPips');
  if (!row) return;
  row.innerHTML = '';
  for (let i = 0; i < 5; i++) { const p = document.createElement('div'); p.className = 'round-pip'; p.id = 'pip' + i; row.appendChild(p); }
  updateRoundPips();
}
function updateRoundPips() {
  const total = scores.p1 + scores.p2 + scores.d;
  const rn = document.getElementById('roundNum');
  if (rn) rn.textContent = (Math.min(total + 1, 5)) + '/5';
  roundHistory.slice(0, 5).forEach((r, i) => {
    const pip = document.getElementById('pip' + i);
    if (pip) pip.className = 'round-pip ' + (r === 'p1' ? 'p1w' : r === 'p2' ? 'p2w' : 'dw');
  });
}

// ══════════ CORRUPTION ══════════
function startCorruption() {
  clearInterval(corruptTimer);
  if (difficulty === 'easy') return;
  const interval = difficulty === 'med' ? 10000 : 7000;
  corruptTimer = setInterval(() => {
    if (gameOver || !playerTurn) return;
    if (chosenChar.id === 'void') return;
    const empty = board.reduce((a, v, i) => v === null && !corruptedCells.has(i) ? [...a, i] : a, []);
    if (empty.length < 2) return;
    const target = empty[Math.floor(Math.random() * empty.length)];
    corruptedCells.add(target);
    const cell = document.getElementById('cell' + target);
    if (cell) cell.classList.add('corrupted');
    sfx('corrupt'); spawnText(getCX(target), getCY(target), '⚠ CORRUPTED!', '#ff3c14');
    setTimeout(() => {
      corruptedCells.delete(target);
      const c = document.getElementById('cell' + target);
      if (c && board[target] === null) c.classList.remove('corrupted');
    }, 6000);
  }, interval);
}

// ══════════ AI COACH ══════════
function _runCoach() {
  const coachPanel = document.getElementById('coachPanel');
  if (!GAME_SETTINGS.coach || !coachPanel) return;
  coachPanel.style.display = 'block';
  const size = MODES[currentMode].gridSize || 3;
  const advice = getCoachAdvice(board, size, shieldedCells);
  const body = document.getElementById('coachBody');
  const moveEl = document.getElementById('coachMove');
  if (body) body.textContent = advice.reason;
  if (moveEl) moveEl.textContent = `▶ SUGGESTED: CELL ${advice.cell + 1}`;
  // Highlight cell
  document.querySelectorAll('.cell').forEach(c => c.classList.remove('coach-hint'));
  const hintCell = document.getElementById('cell' + advice.cell);
  if (hintCell && board[advice.cell] === null) hintCell.classList.add('coach-hint');
}

// ══════════ STATUS ══════════
function setStatus(text, cls) {
  const el = document.getElementById('statusText');
  if (el) { el.textContent = text; el.className = 'status-text ' + cls; }
}
function updateStatus() {
  if (gameOver) return;
  const isLocal2P = mpLocalMode;
  if (playerTurn) {
    const name = isLocal2P ? mp2PNames[0] : chosenChar.name;
    setStatus(isLocal2P ? `${mp2PNames[0]}'S TURN` : 'CHOOSE YOUR MOVE, WARRIOR', 's-p1');
    document.getElementById('scanBar').classList.remove('on');
  } else {
    const name = isLocal2P ? mp2PNames[1] : 'AI NEXUS';
    setStatus(isLocal2P ? `${mp2PNames[1]}'S TURN` : 'AI NEXUS CALCULATING...', 's-p2');
    if (!isLocal2P) document.getElementById('scanBar').classList.add('on');
  }
  const cp1 = document.getElementById('cardP1');
  const cp2 = document.getElementById('cardP2');
  if (cp1) cp1.classList.toggle('active', playerTurn);
  if (cp2) cp2.classList.toggle('active', !playerTurn);
}

// ══════════ SCORE ANIM ══════════
function animScore(id, val) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = val; el.classList.add('pop');
  setTimeout(() => el.classList.remove('pop'), 400);
}

// ══════════ MM LOG ══════════
function renderMMLog(log) {
  const body = document.getElementById('mmBody');
  if (!body) return;
  body.innerHTML = '';
  log.slice(-7).forEach((e, i) => {
    const d = document.createElement('div');
    d.className = 'mm-row ' + e.type;
    d.style.animationDelay = (i * 22) + 'ms';
    d.textContent = e.text;
    body.appendChild(d);
  });
  body.scrollTop = body.scrollHeight;
}

// ══════════ MODE SELECTION ══════════
function setMode(m) {
  currentMode = m;
  document.querySelectorAll('.mode-pill').forEach(p => p.classList.remove('active'));
  const el = document.getElementById('mode-' + m);
  if (el) el.classList.add('active');

  const mode = MODES[m];
  // Show/hide blitz bar
  const blitzSection = document.getElementById('blitzBarSection');
  if (blitzSection) blitzSection.style.display = mode.blitz ? 'block' : 'none';
  // Show/hide survival
  const survRow = document.getElementById('survivalRow');
  if (survRow) survRow.style.display = mode.survival ? 'flex' : 'none';

  // Time attack auto-enables timer
  if (mode.timeAttack) { TIMER_CONFIG.enabled = true; TIMER_CONFIG.moveSeconds = 5; }
  else if (mode.blitz) { TIMER_CONFIG.enabled = false; }
  sfx('click');
  newGame();
}

// ══════════ SURVIVAL MODE ══════════
function updateSurvivalUI() {
  const hearts = document.getElementById('survivalHearts');
  const roundEl = document.getElementById('survivalRound');
  if (hearts) hearts.textContent = '❤'.repeat(Math.max(0, survivalLives)) + '🖤'.repeat(Math.max(0, 3 - survivalLives));
  if (roundEl) roundEl.textContent = 'ROUND ' + survivalRound;
}

function resetSurvival() {
  survivalLives = 3; survivalRound = 1;
  updateSurvivalUI();
  newGame();
}

// ══════════ NEW GAME ══════════
function newGame() {
  const size = MODES[currentMode].gridSize || 3;
  gameOver = false; playerTurn = true; turnCount = 0;
  corruptedCells = new Set(); frozenTurns = {}; cursedCells = new Set();
  shieldedCells = new Set(); aiShieldedCells = new Set();
  lastAIMove = -1; lastPlayerMove = -1; quantumFirst = -1; activeCard = null;
  crowdEnergy = 50; shiftCrowd(0);
  document.body.classList.remove('rage');
  stopTimer(); stopBlitzTimer();

  const cp1 = document.getElementById('cardP1'); if (cp1) cp1.classList.remove('active');
  const cp2 = document.getElementById('cardP2'); if (cp2) cp2.classList.remove('active');
  const winOv = document.getElementById('winOverlay'); if (winOv) winOv.style.display = 'none';
  const scanB = document.getElementById('scanBar'); if (scanB) scanB.classList.remove('on');
  const mmB = document.getElementById('mmBody'); if (mmB) mmB.innerHTML = '<div class="mm-row check" style="opacity:1">Awaiting computation...</div>';
  const mmN = document.getElementById('mmNodes'); if (mmN) mmN.textContent = '0';
  const mmD = document.getElementById('mmDepth'); if (mmD) mmD.textContent = '—';
  const mmS = document.getElementById('mmScore'); if (mmS) mmS.textContent = '—';
  const coachP = document.getElementById('coachPanel'); if (coachP) coachP.style.display = GAME_SETTINGS.coach ? 'block' : 'none';
  const wc = document.getElementById('winCanvas'); if (wc) { const ctx = wc.getContext('2d'); ctx.clearRect(0, 0, wc.width, wc.height); }

  // Survival round advance on win
  if (MODES[currentMode].survival && scores.p1 > 0) survivalRound++;

  buildPowerCards(); buildBoard(); buildRoundPips(); updateStatus(); startCorruption();

  if (MODES[currentMode].blitz) { resetBlitzTimers(); startBlitzTimer(true); }
  if (MODES[currentMode].survival) updateSurvivalUI();

  // Local 2P: restore AI avatar
  if (!mpLocalMode) {
    const p2name = document.getElementById('p2name');
    const p2avatar = document.getElementById('p2avatar');
    if (p2name) p2name.textContent = 'AI NEXUS';
    if (p2avatar) p2avatar.textContent = '🤖';
  }
}

function resetAll() {
  scores = { p1: 0, p2: 0, d: 0 };
  roundHistory = [];
  survivalLives = 3; survivalRound = 1;
  const sp1 = document.getElementById('sP1'); if (sp1) sp1.textContent = '0';
  const sp2 = document.getElementById('sP2'); if (sp2) sp2.textContent = '0';
  const db = document.getElementById('drawBadge'); if (db) db.textContent = '0 DRAWS';
  newGame();
}

function setDiff(d) {
  difficulty = d;
  document.querySelectorAll('.diff-pill').forEach(p => p.classList.remove('active'));
  const el = document.getElementById('dp-' + d);
  if (el) el.classList.add('active');
  sfx('click');
  newGame();
}

// ══════════ SETTINGS ══════════
function openSettings() { pauseTimer(); document.getElementById('settingsOverlay').style.display = 'flex'; sfx('click'); }
function closeSettings() {
  document.getElementById('settingsOverlay').style.display = 'none';
  resumeTimer();
  applyAllSettings();
  sfx('click');
  // If we came from the start menu, go back to it
  if (_settingsFromMenu) {
    _settingsFromMenu = false;
    const sm = document.getElementById('startMenu');
    if (sm) sm.style.display = 'flex';
  }
}
let _settingsFromMenu = false;

function toggleSetting(key) {
  GAME_SETTINGS[key] = !GAME_SETTINGS[key];
  const toggleEl = document.getElementById('toggle' + key.charAt(0).toUpperCase() + key.slice(1));
  if (toggleEl) toggleEl.dataset.on = GAME_SETTINGS[key];
  if (key === 'sfx') { AUDIO_SETTINGS.sfx = GAME_SETTINGS[key]; updateSFXToggleUI(); saveAudioSettings(); }
  if (key === 'bgm') { AUDIO_SETTINGS.bgm = GAME_SETTINGS[key]; GAME_SETTINGS.bgm ? startBGM() : stopBGM(); saveAudioSettings(); }
  if (key === 'timerAlert') { AUDIO_SETTINGS.timerAlert = GAME_SETTINGS[key]; saveAudioSettings(); }
  if (key === 'timer') { TIMER_CONFIG.enabled = GAME_SETTINGS[key]; saveTimerConfig(); }
  if (key === 'autoSkip') { TIMER_CONFIG.autoSkip = GAME_SETTINGS[key]; saveTimerConfig(); }
  if (key === 'perfMode') { document.body.classList.toggle('perf-mode', GAME_SETTINGS[key]); }
  if (key === 'particles') GAME_SETTINGS.particles = GAME_SETTINGS[key];
  if (key === 'coach') { const cp = document.getElementById('coachPanel'); if (cp) cp.style.display = GAME_SETTINGS[key] ? 'block' : 'none'; }
  saveGameSettings();
}

function applyAllSettings() {
  applyTimerSettings();
  updateSFXToggleUI();
  if (GAME_SETTINGS.bgm) startBGM(); else stopBGM();
  document.body.classList.toggle('perf-mode', GAME_SETTINGS.perfMode);
}

function setTheme(t) {
  GAME_SETTINGS.theme = t;
  document.documentElement.setAttribute('data-theme', t);
  document.querySelectorAll('.theme-pill').forEach(p => p.classList.remove('active'));
  const el = document.getElementById('theme-' + t);
  if (el) el.classList.add('active');
  saveGameSettings();
  sfx('click');
}

function saveGameSettings() {
  try { localStorage.setItem('qg_gameSettings', JSON.stringify(GAME_SETTINGS)); } catch (e) {}
}

function loadGameSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem('qg_gameSettings') || '{}');
    Object.assign(GAME_SETTINGS, saved);
    document.documentElement.setAttribute('data-theme', GAME_SETTINGS.theme || 'neon');

    // Sync toggles UI
    Object.keys(GAME_SETTINGS).forEach(key => {
      const el = document.getElementById('toggle' + key.charAt(0).toUpperCase() + key.slice(1));
      if (el) el.dataset.on = GAME_SETTINGS[key];
    });
    // Theme pills
    const tp = document.getElementById('theme-' + GAME_SETTINGS.theme);
    if (tp) tp.classList.add('active');
    document.querySelectorAll('.theme-pill').forEach(p => {
      if (p.id !== 'theme-' + GAME_SETTINGS.theme) p.classList.remove('active');
    });
  } catch (e) {}
}

// ══════════ LOADING SCREEN ══════════
function runLoadingScreen() {
  const bar = document.getElementById('loadBar');
  const status = document.getElementById('loadStatus');
  // Hide start menu during loading
  const sm = document.getElementById('startMenu');
  if (sm) sm.style.display = 'none';
  const steps = [
    [15, 'LOADING QUANTUM ENGINE...'],
    [35, 'INITIALIZING AI NEXUS...'],
    [55, 'CALIBRATING POWER CARDS...'],
    [75, 'SYNCING LEADERBOARD...'],
    [90, 'PREPARING BATTLE GRID...'],
    [100, 'READY FOR COMBAT.'],
  ];
  let i = 0;
  const interval = setInterval(() => {
    if (i >= steps.length) {
      clearInterval(interval);
      setTimeout(finishLoading, 400);
      return;
    }
    const [pct, msg] = steps[i++];
    if (bar) bar.style.width = pct + '%';
    if (status) status.textContent = msg;
  }, 280);
}

function finishLoading() {
  const ls = document.getElementById('loadingScreen');
  if (ls) { ls.style.opacity = '0'; setTimeout(() => { ls.style.display = 'none'; }, 600); }
  // Show start menu instead of game directly
  const sm = document.getElementById('startMenu');
  if (sm) { sm.style.display = 'flex'; sm.classList.remove('fade-out'); }
}

// ══════════ START MENU FLOW ══════════
function startGameFromMenu() {
  sfx('click');
  const sm = document.getElementById('startMenu');
  if (sm) {
    sm.classList.add('fade-out');
    setTimeout(() => {
      sm.style.display = 'none';
      sm.classList.remove('fade-out');
      // Show game wrap and character select
      document.getElementById('gameWrap').style.display = 'flex';
      buildCharSelect();
      document.getElementById('charSelect').style.display = 'flex';
    }, 500);
  }
}

function openSettingsFromMenu() {
  sfx('click');
  _settingsFromMenu = true;
  const sm = document.getElementById('startMenu');
  if (sm) sm.style.display = 'none';
  document.getElementById('settingsOverlay').style.display = 'flex';
}

// ══════════ EXIT SYSTEM ══════════
function showExitConfirm() {
  sfx('click');
  const ec = document.getElementById('exitConfirm');
  if (ec) ec.classList.add('show');
}

function hideExitConfirm() {
  sfx('click');
  const ec = document.getElementById('exitConfirm');
  if (ec) ec.classList.remove('show');
}

function confirmExit() {
  sfx('click');
  const ec = document.getElementById('exitConfirm');
  if (ec) ec.classList.remove('show');

  // Try to close the tab (works if opened by script)
  try { window.close(); } catch (e) {}

  // Fallback: show farewell screen
  setTimeout(() => {
    const fw = document.getElementById('exitFarewell');
    if (fw) fw.classList.add('show');
    // Hide everything else
    const sm = document.getElementById('startMenu');
    if (sm) sm.style.display = 'none';
    const gw = document.getElementById('gameWrap');
    if (gw) gw.style.display = 'none';
  }, 200);
}

function returnToMenu() {
  sfx('click');
  // Reset game state
  gameOver = true;
  stopTimer(); stopBlitzTimer();
  clearInterval(corruptTimer);
  document.body.classList.remove('rage');
  if (typeof mpDisconnect === 'function') mpDisconnect();

  // Hide game UI
  document.getElementById('gameWrap').style.display = 'none';
  // Hide all overlays
  document.getElementById('charSelect').style.display = 'none';
  document.getElementById('winOverlay').style.display = 'none';
  document.getElementById('settingsOverlay').style.display = 'none';
  const lbo = document.getElementById('lbOverlay');
  if (lbo) lbo.style.display = 'none';
  const mpl = document.getElementById('mpLobby');
  if (mpl) mpl.style.display = 'none';

  // Show start menu with animation
  const sm = document.getElementById('startMenu');
  if (sm) {
    sm.style.display = 'flex';
    sm.classList.remove('fade-out');
    sm.style.animation = 'none';
    sm.offsetHeight; // force reflow
    sm.style.animation = '';
  }

  // Reset scores for fresh start
  scores = { p1: 0, p2: 0, d: 0 };
  roundHistory = [];
  const sp1 = document.getElementById('sP1'); if (sp1) sp1.textContent = '0';
  const sp2 = document.getElementById('sP2'); if (sp2) sp2.textContent = '0';
  const db = document.getElementById('drawBadge'); if (db) db.textContent = '0 DRAWS';
}

// ══════════ INIT ══════════
document.addEventListener('DOMContentLoaded', () => {
  loadGameSettings();
  applyAllSettings();
  buildRoundPips();
  runLoadingScreen();
  updateXPUI();

  // Pre-wire AI personality UI
  setAIPersonality('adaptive');
});
