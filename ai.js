/* ══════════════════════════════════════════════
   AI ENGINE — Quantum Grid
   Minimax + Alpha-Beta Pruning
   Personalities: Aggressive · Defensive · Adaptive
   AI Coach Mode
══════════════════════════════════════════════ */

let totalNodes = 0;
let aiPersonality = 'adaptive'; // 'aggressive' | 'defensive' | 'adaptive'

// ── Player history for Adaptive AI ──
const HISTORY_KEY = 'qg_playerHistory';
let playerHistory = { moves: [], cardUsage: {}, wins: 0, losses: 0 };

function loadPlayerHistory() {
  try {
    playerHistory = JSON.parse(localStorage.getItem(HISTORY_KEY) || '{"moves":[],"cardUsage":{},"wins":0,"losses":0}');
  } catch (e) {}
}

function savePlayerHistory() {
  try { localStorage.setItem(HISTORY_KEY, JSON.stringify(playerHistory)); } catch (e) {}
}

function recordPlayerMove(idx) {
  playerHistory.moves.push(idx);
  if (playerHistory.moves.length > 100) playerHistory.moves = playerHistory.moves.slice(-100);
  savePlayerHistory();
}

function recordResult(result) {
  if (result === 'win') playerHistory.wins++;
  else if (result === 'loss') playerHistory.losses++;
  savePlayerHistory();
}

// ── Adaptive AI decision: shift aggression based on history ──
function getAdaptiveBias() {
  const total = playerHistory.wins + playerHistory.losses;
  if (total < 3) return { aggression: 0.5, block: 0.5 };
  const winRate = playerHistory.wins / total;
  // If player wins a lot → be more aggressive; if player loses a lot → be more defensive
  if (winRate > 0.6) return { aggression: 0.8, block: 0.6 };
  if (winRate < 0.35) return { aggression: 0.3, block: 0.8 };
  return { aggression: 0.5, block: 0.5 };
}

// ── Detect player's preferred moves (most-used cells) ──
function getPlayerFavoriteCells() {
  const freq = {};
  playerHistory.moves.forEach(m => { freq[m] = (freq[m] || 0) + 1; });
  return Object.entries(freq).sort((a, b) => b[1] - a[1]).slice(0, 3).map(e => parseInt(e[0]));
}

// ─────────────────── WIN LINES ───────────────────
function getWinLines(size) {
  const lines = [];
  // Rows
  for (let r = 0; r < size; r++) {
    lines.push(Array.from({ length: size }, (_, c) => r * size + c));
  }
  // Cols
  for (let c = 0; c < size; c++) {
    lines.push(Array.from({ length: size }, (_, r) => r * size + c));
  }
  // Diagonals
  lines.push(Array.from({ length: size }, (_, i) => i * size + i));
  lines.push(Array.from({ length: size }, (_, i) => i * size + (size - 1 - i)));
  return lines;
}

// ─────────────────── HEURISTIC ───────────────────
function heuristic(b, size, personality) {
  const WIN_LINES = getWinLines(size);
  let score = 0;

  WIN_LINES.forEach(line => {
    const vals = line.map(i => b[i]);
    const oCount = vals.filter(v => v === 'O').length;
    const xCount = vals.filter(v => v === 'X').length;
    const nCount = vals.filter(v => v === null).length;

    if (personality === 'aggressive') {
      // Maximize AI winning threats, less worried about defense
      if (xCount === 0 && oCount === size - 1 && nCount === 1) score += 8;
      if (xCount === 0 && oCount === size - 2 && nCount === 2) score += 2;
      if (oCount === 0 && xCount === size - 1 && nCount === 1) score -= 3;
    } else if (personality === 'defensive') {
      // Strongly block player threats
      if (oCount === 0 && xCount === size - 1 && nCount === 1) score -= 10;
      if (oCount === 0 && xCount === size - 2 && nCount === 2) score -= 3;
      if (xCount === 0 && oCount === size - 1 && nCount === 1) score += 5;
    } else {
      // Balanced (adaptive)
      if (xCount === 0 && oCount === size - 1 && nCount === 1) score += 6;
      if (xCount === 0 && oCount === 1 && nCount === size - 1) score += 1;
      if (oCount === 0 && xCount === size - 1 && nCount === 1) score -= 7;
      if (oCount === 0 && xCount === 1 && nCount === size - 1) score -= 1;
    }
  });

  // Center preference
  const center = Math.floor(b.length / 2);
  if (b[center] === 'O') score += 2;
  if (b[center] === 'X') score -= 2;

  return score;
}

// ─────────────────── MINIMAX ───────────────────
function minimax(b, depth, isMax, alpha, beta, maxDepth, size, personality) {
  totalNodes++;
  const WL = getWinLines(size);
  const result = checkWinnerAI(b, WL);
  if (result === 'O') return 100 - depth;
  if (result === 'X') return depth - 100;
  if (result === 'draw') return 0;

  const empty = b.reduce((a, v, i) => v === null ? [...a, i] : a, []);
  if (empty.length === 0) return 0;
  if (depth >= maxDepth) return heuristic(b, size, personality);

  if (isMax) {
    let best = -Infinity;
    for (const i of empty) {
      b[i] = 'O';
      const sc = minimax(b, depth + 1, false, alpha, beta, maxDepth, size, personality);
      b[i] = null;
      if (sc > best) best = sc;
      if (best > alpha) alpha = best;
      if (beta <= alpha) break;
    }
    return best;
  } else {
    let best = Infinity;
    for (const i of empty) {
      b[i] = 'X';
      const sc = minimax(b, depth + 1, true, alpha, beta, maxDepth, size, personality);
      b[i] = null;
      if (sc < best) best = sc;
      if (best < beta) beta = best;
      if (beta <= alpha) break;
    }
    return best;
  }
}

function checkWinnerAI(b, lines) {
  for (const line of lines) {
    const first = b[line[0]];
    if (first && line.every(i => b[i] === first)) return first;
  }
  if (b.every(v => v !== null)) return 'draw';
  return null;
}

// ─────────────────── MAIN AI DECISION ───────────────────
function getAIMove(board, difficulty, gridSize, personality, shieldedCells = new Set(), aiShieldedCells = new Set()) {
  totalNodes = 0;
  const log = [];
  const size = gridSize || 3;
  const WL = getWinLines(size);
  const minToWin = size; // need `size` in a row

  // Build a clean board (respecting shields)
  const b = [...board];

  const empty = b.reduce((a, v, i) => v === null ? [...a, i] : a, []);
  if (empty.length === 0) return { move: -1, log, nodes: 0, score: 0 };

  let maxDepth;
  if (difficulty === 'easy') maxDepth = 1;
  else if (difficulty === 'med') maxDepth = 4;
  else maxDepth = 9 + size; // Unbeatable

  // ── EASY: semi-random ──
  if (difficulty === 'easy') {
    // Check immediate win
    for (const idx of empty) {
      b[idx] = 'O';
      const r = checkWinnerAI(b, WL);
      b[idx] = null;
      if (r === 'O') {
        log.push({ type: 'chosen', text: `▶ Instant win at cell ${idx + 1}` });
        return { move: idx, log, nodes: totalNodes, score: 100 };
      }
    }
    // Check immediate block
    for (const idx of empty) {
      b[idx] = 'X';
      const r = checkWinnerAI(b, WL);
      b[idx] = null;
      if (r === 'X') {
        log.push({ type: 'chosen', text: `▶ Blocking player at cell ${idx + 1}` });
        return { move: idx, log, nodes: totalNodes, score: 0 };
      }
    }
    // Center or random
    const center = Math.floor(b.length / 2);
    let move;
    if (b[center] === null && Math.random() < 0.3) move = center;
    else move = empty[Math.floor(Math.random() * empty.length)];
    log.push({ type: 'check', text: `Easy mode → cell ${move + 1}` });
    log.push({ type: 'chosen', text: `▶ Move: cell ${move + 1}` });
    return { move, log, nodes: totalNodes, score: 0 };
  }

  // ── MEDIUM / HARD: Full Minimax with personality ──
  const effectivePersonality = personality === 'adaptive'
    ? _resolveAdaptivePersonality()
    : personality;

  let bestMove = -1, bestScore = -Infinity;

  // Personality-based move ordering
  let candidates = [...empty];

  if (effectivePersonality === 'aggressive') {
    // Prioritize cells that advance AI
    candidates.sort((a, b) => {
      const scoreA = _aggressiveHint(board, a, size, WL);
      const scoreB = _aggressiveHint(board, b, size, WL);
      return scoreB - scoreA;
    });
  } else if (effectivePersonality === 'defensive') {
    // Prioritize blocking player's best cells
    candidates.sort((a, b) => {
      const scoreA = _defensiveHint(board, a, size, WL);
      const scoreB = _defensiveHint(board, b, size, WL);
      return scoreB - scoreA;
    });
  }

  for (const idx of candidates) {
    // Skip AI-shielded targets
    if (aiShieldedCells && aiShieldedCells.has(idx)) continue;
    b[idx] = 'O';
    const score = minimax(b, 0, false, -Infinity, Infinity, maxDepth, size, effectivePersonality);
    b[idx] = null;
    const label = score > bestScore ? 'best' : 'check';
    log.push({ type: label, text: `Cell ${idx + 1} → ${score >= 0 ? '+' : ''}${score}` });
    if (score > bestScore) { bestScore = score; bestMove = idx; }
  }

  if (bestMove === -1 && empty.length > 0) bestMove = empty[0];

  log.push({ type: 'chosen', text: `▶ Best: cell ${bestMove + 1} (score ${bestScore >= 0 ? '+' : ''}${bestScore})` });
  _updatePersonalityBadge(effectivePersonality);

  return { move: bestMove, log, nodes: totalNodes, score: bestScore };
}

function _resolveAdaptivePersonality() {
  const bias = getAdaptiveBias();
  const roll = Math.random();
  if (roll < bias.aggression * 0.5) return 'aggressive';
  if (roll < bias.block * 0.6) return 'defensive';
  return 'adaptive';
}

function _aggressiveHint(board, idx, size, WL) {
  let score = 0;
  WL.forEach(line => {
    if (!line.includes(idx)) return;
    const oCount = line.filter(i => board[i] === 'O').length;
    score += oCount * 2;
  });
  return score;
}

function _defensiveHint(board, idx, size, WL) {
  let score = 0;
  WL.forEach(line => {
    if (!line.includes(idx)) return;
    const xCount = line.filter(i => board[i] === 'X').length;
    score += xCount * 3;
  });
  return score;
}

function _updatePersonalityBadge(p) {
  const badge = document.getElementById('aiPersonalityBadge');
  if (!badge) return;
  const icons = { aggressive: '⚔', defensive: '🛡', adaptive: '🧠' };
  badge.textContent = (icons[p] || '🧠') + ' ' + p.toUpperCase();
}

/* ── AI CARD DECISIONS ── */
function aiDecideCard(board, aiCardUses, AI_CARD_LIMIT, shieldedCells, cursedCells) {
  if (aiCardUses >= AI_CARD_LIMIT) return null;
  const size = board.length === 16 ? 4 : 3;
  const WL = getWinLines(size);
  const empty = board.reduce((a, v, i) => v === null ? [...a, i] : a, []);
  const playerCells = board.reduce((a, v, i) => v === 'X' ? [...a, i] : a, []);
  const aiCells = board.reduce((a, v, i) => v === 'O' ? [...a, i] : a, []);

  let playerWinCell = -1, aiWinCell = -1;
  for (const line of WL) {
    const vals = line.map(i => board[i]);
    const xc = vals.filter(v => v === 'X').length;
    const oc = vals.filter(v => v === 'O').length;
    const nc = vals.filter(v => v === null).length;
    const needWin = size - 1;
    if (xc === needWin && nc === 1 && playerWinCell < 0) playerWinCell = line[vals.indexOf(null)];
    if (oc === needWin && nc === 1 && aiWinCell < 0) aiWinCell = line[vals.indexOf(null)];
  }

  // Priority 1: Bomb player's winning cell
  if (playerWinCell >= 0 && playerCells.length >= 2) {
    for (const line of WL) {
      const vals = line.map(i => board[i]);
      const xc = vals.filter(v => v === 'X').length;
      const nc = vals.filter(v => v === null).length;
      if (xc === size - 1 && nc === 1) {
        const bombTarget = line.find(i => board[i] === 'X');
        if (bombTarget !== undefined) return { type: 'bomb', target: bombTarget };
      }
    }
  }
  // Priority 2: Clone to win
  if (aiWinCell >= 0 && aiCells.length >= 2) return { type: 'clone', target: aiWinCell };
  // Priority 3: Curse a strategic empty
  if (board[Math.floor(board.length / 2)] === 'X' && playerCells.length >= 2) {
    const corners = [0, size - 1, board.length - size, board.length - 1].find(i => board[i] === null);
    if (corners !== undefined && Math.random() < 0.6) return { type: 'curse', target: corners };
  }
  return null;
}

/* ── AI COACH ── */
function getCoachAdvice(board, gridSize, shieldedCells) {
  const size = gridSize || 3;
  const WL = getWinLines(size);
  const empty = board.reduce((a, v, i) => v === null ? [...a, i] : a, []);

  // Find player winning move
  for (const idx of empty) {
    const b = [...board]; b[idx] = 'X';
    if (checkWinnerAI(b, WL) === 'X') {
      return {
        cell: idx,
        reason: `🎯 Cell ${idx + 1} wins the game! Three in a row detected.`,
        type: 'win'
      };
    }
  }

  // Find blocking move (AI would win here)
  for (const idx of empty) {
    const b = [...board]; b[idx] = 'O';
    if (checkWinnerAI(b, WL) === 'O') {
      return {
        cell: idx,
        reason: `🛡 Block cell ${idx + 1}! AI would win there next turn.`,
        type: 'block'
      };
    }
  }

  // Strategic advice
  const center = Math.floor(board.length / 2);
  if (board[center] === null) {
    return { cell: center, reason: `⚛ Control the center (cell ${center + 1}). Best strategic position.`, type: 'strategy' };
  }

  // Corner preference
  const corners = [0, size - 1, board.length - size, board.length - 1];
  const freeCorner = corners.find(i => board[i] === null);
  if (freeCorner !== undefined) {
    return { cell: freeCorner, reason: `🔺 Corner play (cell ${freeCorner + 1}). Corners create forks.`, type: 'strategy' };
  }

  // Random from remaining
  const move = empty[Math.floor(Math.random() * empty.length)];
  return { cell: move, reason: `💡 Cell ${move + 1} maintains future options.`, type: 'neutral' };
}

function setAIPersonality(p) {
  aiPersonality = p;
  document.querySelectorAll('.ai-pill').forEach(el => el.classList.remove('active'));
  const el = document.getElementById('ai-' + p);
  if (el) el.classList.add('active');
  const badge = document.getElementById('aiPersonalityBadge');
  const icons = { aggressive: '⚔', defensive: '🛡', adaptive: '🧠' };
  if (badge) badge.textContent = (icons[p] || '🧠') + ' ' + p.toUpperCase();
  sfx('click');
}

loadPlayerHistory();
