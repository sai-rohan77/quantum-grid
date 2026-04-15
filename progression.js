/* ══════════════════════════════════════════════
   PROGRESSION SYSTEM — Quantum Grid
   XP · Levels · Tiers · Unlocks
══════════════════════════════════════════════ */

const LEVELS = [
  { tier: 'BRONZE',  icon: '🥉', min: 0,    max: 99,   color: '#cd7f32' },
  { tier: 'SILVER',  icon: '🥈', min: 100,  max: 299,  color: '#c0c0c0' },
  { tier: 'GOLD',    icon: '🥇', min: 300,  max: 599,  color: '#ffd700' },
  { tier: 'DIAMOND', icon: '💎', min: 600,  max: 999,  color: '#b9f2ff' },
  { tier: 'LEGEND',  icon: '👑', min: 1000, max: 99999, color: '#ffe44d' },
];

const XP_TABLE = {
  win: 50,
  draw: 20,
  loss: 10,
  card_use: 5,
  survival_round: 15,
};

const UNLOCK_MILESTONES = [
  { xp: 50,  desc: 'Unlocked: VOID REAPER character skin', type: 'skin' },
  { xp: 100, desc: 'Unlocked: NOVA character', type: 'char' },
  { xp: 200, desc: 'Unlocked: Golden Card Skins', type: 'card_skin' },
  { xp: 300, desc: 'Unlocked: GLACIER character', type: 'char' },
  { xp: 500, desc: 'Unlocked: PHANTOM character', type: 'char' },
  { xp: 750, desc: 'Unlocked: TITAN character', type: 'char' },
  { xp: 1000, desc: 'Unlocked: LEGEND Badge', type: 'badge' },
];

let playerXP = 0;
let playerLevel = 1;
let playerTierIdx = 0;
let unlockedMilestones = new Set();

/* ── Load/Save ── */
function loadProgression() {
  try {
    const data = JSON.parse(localStorage.getItem('qg_progression') || '{}');
    playerXP = data.xp || 0;
    unlockedMilestones = new Set(data.unlocked || []);
    recalcLevel();
  } catch (e) {}
}

function saveProgression() {
  try {
    localStorage.setItem('qg_progression', JSON.stringify({
      xp: playerXP,
      unlocked: [...unlockedMilestones],
    }));
  } catch (e) {}
}

/* ── XP Award ── */
function awardXP(type, bonus = 0) {
  const base = XP_TABLE[type] || 0;
  const gained = base + bonus;
  if (gained <= 0) return gained;

  const prevXP = playerXP;
  const prevTier = playerTierIdx;
  playerXP += gained;

  recalcLevel();
  checkUnlocks(prevXP, playerXP);
  saveProgression();

  // Level up animation
  if (playerTierIdx > prevTier) {
    showLevelUpOverlay();
  }

  sfx('xp_gain');
  return gained;
}

function recalcLevel() {
  playerTierIdx = 0;
  for (let i = LEVELS.length - 1; i >= 0; i--) {
    if (playerXP >= LEVELS[i].min) { playerTierIdx = i; break; }
  }
  const tier = LEVELS[playerTierIdx];
  const range = tier.max - tier.min;
  const progress = playerXP - tier.min;
  playerLevel = Math.floor(progress / Math.max(1, range / 10)) + 1;
  updateXPUI();
}

function updateXPUI() {
  const tier = LEVELS[playerTierIdx];
  const range = tier.max - tier.min;
  const progress = Math.min(playerXP - tier.min, range);
  const pct = Math.max(0, Math.min(100, (progress / range) * 100));

  const headerXP = document.getElementById('headerXP');
  const headerLevel = document.getElementById('headerLevel');
  const headerXPBar = document.getElementById('headerXPBar');
  const headerTierIcon = document.getElementById('headerTierIcon');

  if (headerXP) headerXP.textContent = playerXP + ' XP';
  if (headerLevel) headerLevel.textContent = tier.tier + ' LV.' + playerLevel;
  if (headerXPBar) headerXPBar.style.width = pct + '%';
  if (headerTierIcon) headerTierIcon.textContent = tier.icon;
}

/* ── Win overlay XP display ── */
function showWinXP(xpGained, mode) {
  const section = document.getElementById('winXpSection');
  const gainedEl = document.getElementById('winXpGained');
  const barEl = document.getElementById('winXpBar');
  const infoEl = document.getElementById('winLevelInfo');
  if (!section) return;

  section.style.display = 'flex';
  if (gainedEl) gainedEl.textContent = '+' + xpGained + ' XP';

  const tier = LEVELS[playerTierIdx];
  const range = tier.max - tier.min;
  const progress = Math.min(playerXP - tier.min, range);
  const pct = Math.max(0, Math.min(100, (progress / range) * 100));
  if (barEl) {
    setTimeout(() => { barEl.style.width = pct + '%'; }, 100);
  }
  if (infoEl) infoEl.textContent = tier.icon + ' ' + tier.tier + ' · LV.' + playerLevel + ' · ' + playerXP + ' XP';
}

/* ── Milestone Unlocks ── */
function checkUnlocks(prevXP, newXP) {
  UNLOCK_MILESTONES.forEach(m => {
    if (!unlockedMilestones.has(m.xp) && prevXP < m.xp && newXP >= m.xp) {
      unlockedMilestones.add(m.xp);
      setTimeout(() => showUnlockToast(m.desc), 2000);
    }
  });
}

function showUnlockToast(desc) {
  sfx('level_up');
  const toast = document.createElement('div');
  toast.style.cssText = `
    position:fixed;bottom:80px;left:50%;transform:translateX(-50%);
    background:rgba(255,228,77,0.12);border:1px solid #ffe44d;border-radius:10px;
    padding:12px 20px;font-family:'Share Tech Mono',monospace;font-size:0.65rem;
    color:#ffe44d;letter-spacing:2px;z-index:400;text-align:center;
    animation:lbRowIn 0.3s ease;max-width:90%;
  `;
  toast.textContent = '🔓 ' + desc;
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 4000);
}

/* ── Level Up Overlay ── */
function showLevelUpOverlay() {
  const overlay = document.getElementById('levelUpOverlay');
  const tierEl = document.getElementById('levelUpTier');
  const unlockEl = document.getElementById('levelUpUnlock');
  if (!overlay) return;
  const tier = LEVELS[playerTierIdx];
  if (tierEl) tierEl.textContent = tier.icon + ' ' + tier.tier + ' TIER REACHED';
  overlay.style.display = 'flex';
  sfx('level_up');
  const milestone = UNLOCK_MILESTONES.find(m => playerXP >= m.xp && !unlockedMilestones.has(m.xp - 1));
  if (unlockEl) unlockEl.textContent = milestone ? '🔓 ' + milestone.desc : 'Keep climbing the ranks!';
  setTimeout(() => { overlay.style.display = 'none'; }, 3200);
}

/* ── Unlock checking for characters ── */
function isCharUnlocked(charId) {
  const unlockMap = {
    cyber: 0,
    void: 0,       // always unlocked (first two free)
    nova: 100,
    glacier: 300,
    phantom: 500,
    titan: 750,
  };
  const required = unlockMap[charId] ?? 0;
  return playerXP >= required;
}

function getXPForUnlock(charId) {
  const unlockMap = { nova: 100, glacier: 300, phantom: 500, titan: 750 };
  return unlockMap[charId] ?? 0;
}

/* ── Card skin: golden if unlocked ── */
function hasGoldenCards() {
  return playerXP >= 200;
}

loadProgression();
