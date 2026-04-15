/* ══════════════════════════════════════════════
   LEADERBOARD SYSTEM — Quantum Grid
   localStorage · Filters · Stats
   (Firebase Firestore optional)
══════════════════════════════════════════════ */

const LB_KEY = 'quantumGridLB_v3';
let lbFilter = 'all';
let currentSessionResult = null;

// Firestore reference (only if Firebase configured)
let firestoreDB = null;

function initFirestore() {
  try {
    if (typeof firebase !== 'undefined' && firebaseEnabled) {
      firestoreDB = firebase.firestore();
    }
  } catch (e) {}
}

/* ── Local Storage ── */
function getLBData() {
  try { return JSON.parse(localStorage.getItem(LB_KEY) || '[]'); } catch (e) { return []; }
}
function saveLBData(data) {
  try { localStorage.setItem(LB_KEY, JSON.stringify(data)); } catch (e) {}
}

function upsertPlayer(name, result, diff, charData, xpGained) {
  if (!name || !name.trim()) return;
  name = name.trim().toUpperCase().slice(0, 16);
  localStorage.setItem('qgPlayerName', name);

  const data = getLBData();
  let entry = data.find(e => e.name === name);
  if (!entry) {
    entry = {
      name, avatar: charData.avatar, charName: charData.name, color: charData.color,
      wins: 0, losses: 0, draws: 0, bestStreak: 0, currentStreak: 0,
      xp: 0, level: 'BRONZE', lastDiff: diff, lastPlayed: Date.now()
    };
    data.push(entry);
  }

  entry.avatar = charData.avatar;
  entry.charName = charData.name;
  entry.color = charData.color;
  entry.lastDiff = diff;
  entry.lastPlayed = Date.now();
  entry.xp = (entry.xp || 0) + (xpGained || 0);

  if (result === 'win') {
    entry.wins++;
    entry.currentStreak++;
    if (entry.currentStreak > entry.bestStreak) entry.bestStreak = entry.currentStreak;
  } else if (result === 'loss') {
    entry.losses++;
    entry.currentStreak = 0;
  } else {
    entry.draws++;
    entry.currentStreak = 0;
  }

  // Level badge
  const tier = LEVELS.find(l => entry.xp >= l.min && entry.xp <= l.max) || LEVELS[0];
  entry.level = tier.icon + tier.tier;

  saveLBData(data);
  _syncToFirestore(entry);
}

function _syncToFirestore(entry) {
  if (!firestoreDB) return;
  try {
    firestoreDB.collection('leaderboard').doc(entry.name).set(entry, { merge: true });
  } catch (e) {}
}

/* ── Overlay ── */
function openLB() {
  sfx('click');
  const saved = localStorage.getItem('qgPlayerName') || '';
  if (saved) document.getElementById('lbNameInput').value = saved;
  renderLBStats();
  renderLBRows();
  document.getElementById('lbOverlay').style.display = 'flex';
}
function closeLB() {
  sfx('click');
  document.getElementById('lbOverlay').style.display = 'none';
}

function lbManualSave() {
  const name = document.getElementById('lbNameInput').value.trim();
  if (!name) return;
  upsertPlayer(name, 'draw', typeof difficulty !== 'undefined' ? difficulty : 'easy',
    typeof chosenChar !== 'undefined' ? chosenChar : { avatar: '⚡', name: 'WARRIOR', color: '#00f5d4' }, 0);
  renderLBRows(); renderLBStats();
  sfx('card');
}

function clearLB() {
  const name = localStorage.getItem('qgPlayerName');
  if (!name) { alert('No saved data found.'); return; }
  const data = getLBData().filter(e => e.name !== name.toUpperCase().slice(0, 16));
  saveLBData(data);
  localStorage.removeItem('qgPlayerName');
  renderLBRows(); renderLBStats();
  sfx('error');
}

/* ── Win Overlay Save ── */
function saveToLeaderboard() {
  const input = document.getElementById('winNameInput');
  if (!input) return;
  const name = input.value.trim();
  if (!name) { input.style.borderColor = 'var(--p2)'; setTimeout(() => { input.style.borderColor = ''; }, 800); return; }
  if (currentSessionResult) {
    const xpType = currentSessionResult === 'win' ? 'win' : currentSessionResult === 'draw' ? 'draw' : 'loss';
    const xpGained = awardXP(xpType);
    upsertPlayer(name, currentSessionResult,
      typeof difficulty !== 'undefined' ? difficulty : 'easy',
      typeof chosenChar !== 'undefined' ? chosenChar : { avatar: '⚡', name: 'WARRIOR', color: '#00f5d4' },
      xpGained);
    showWinXP(xpGained, currentSessionResult);
    recordResult(currentSessionResult);
  }
  document.getElementById('lbNameInput').value = name;
  sfx('win');
  closeWin();
}

/* ── Filters ── */
function setLBFilter(f) {
  lbFilter = f;
  document.querySelectorAll('.lb-filter').forEach(el => el.classList.remove('active'));
  const el = document.getElementById('lbf-' + f);
  if (el) el.classList.add('active');
  renderLBRows();
}

/* ── Stats ── */
function renderLBStats() {
  const data = getLBData();
  const totalEl = document.getElementById('lbTotalPlayers');
  const gamesEl = document.getElementById('lbTotalGames');
  const wrEl = document.getElementById('lbTopWR');
  const streakEl = document.getElementById('lbTopStreak');

  if (totalEl) totalEl.textContent = data.length;
  const totalGames = data.reduce((s, e) => s + e.wins + e.losses + e.draws, 0);
  if (gamesEl) gamesEl.textContent = totalGames;
  const topWR = data.reduce((best, e) => {
    const g = e.wins + e.losses + e.draws;
    const wr = g > 0 ? Math.round(e.wins / g * 100) : 0;
    return wr > best ? wr : best;
  }, 0);
  if (wrEl) wrEl.textContent = topWR + '%';
  const topStreak = data.reduce((best, e) => e.bestStreak > best ? e.bestStreak : best, 0);
  if (streakEl) streakEl.textContent = topStreak;
}

/* ── Render Rows ── */
function renderLBRows() {
  let data = getLBData();
  if (lbFilter === 'hard') data = data.filter(e => e.lastDiff === 'hard');
  if (lbFilter === 'wins') data.sort((a, b) => b.wins - a.wins);
  else if (lbFilter === 'wr') data.sort((a, b) => {
    const ga = a.wins + a.losses + a.draws || 1;
    const gb = b.wins + b.losses + b.draws || 1;
    return b.wins / gb - a.wins / ga;
  });
  else if (lbFilter === 'streak') data.sort((a, b) => b.bestStreak - a.bestStreak);
  else data.sort((a, b) => b.wins - a.wins);

  const myName = (localStorage.getItem('qgPlayerName') || '').toUpperCase().slice(0, 16);
  const rows = document.getElementById('lbRows');
  if (!rows) return;
  rows.innerHTML = '';

  if (data.length === 0) {
    rows.innerHTML = '<div class="lb-empty">NO LEGENDS YET — BE THE FIRST</div>';
    return;
  }

  data.forEach((e, i) => {
    const g = e.wins + e.losses + e.draws || 1;
    const wr = Math.round(e.wins / g * 100);
    const rankCls = i === 0 ? 'r1' : i === 1 ? 'r2' : i === 2 ? 'r3' : 'rn';
    const rankIcon = i === 0 ? '👑' : i === 1 ? '🥈' : i === 2 ? '🥉' : `#${i + 1}`;
    const isMe = e.name === myName;
    const diffColor = e.lastDiff === 'hard' ? '#f72585' : e.lastDiff === 'med' ? '#ffe44d' : '#00f5d4';

    const row = document.createElement('div');
    row.className = 'lb-row' + (isMe ? ' me' : '');
    row.style.animationDelay = (i * 40) + 'ms';
    row.innerHTML = `
      <div class="lb-rank ${rankCls}">${rankIcon}</div>
      <div class="lb-player">
        <span class="lb-avatar">${e.avatar || '⚡'}</span>
        <div>
          <div class="lb-pname" style="color:${e.color || 'var(--p1)'}">${e.name}${isMe ? ' ◀' : ''}</div>
          <div class="lb-pchar">${e.charName || 'WARRIOR'}</div>
        </div>
      </div>
      <div class="lb-cell lvl">${e.level || '🥉'}</div>
      <div class="lb-cell wins">${e.wins}</div>
      <div class="lb-cell losses">${e.losses}</div>
      <div class="lb-cell draws">${e.draws}</div>
      <div class="lb-cell wr">${wr}%</div>
      <div class="lb-cell streak">${e.bestStreak > 0 ? '🔥' + e.bestStreak : e.bestStreak}</div>
    `;
    rows.appendChild(row);
  });
}

// Init Firestore connection
setTimeout(initFirestore, 1000);
