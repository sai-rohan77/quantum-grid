/* ══════════════════════════════════════════════
   MULTIPLAYER SYSTEM — Quantum Grid
   Firebase Realtime Database Room System
   Local 2P Fallback
══════════════════════════════════════════════ */

// ── Firebase Config — quantum-grid-efbcb ──
// Project: quantum-grid | Realtime DB + Firestore enabled in test mode
const FIREBASE_CONFIG = {
  apiKey: "AIzaSyCCCWx3h1Dia_YFlLupVSNULANvhpUpwr0",
  authDomain: "quantum-grid-efbcb.firebaseapp.com",
  databaseURL: "https://quantum-grid-efbcb-default-rtdb.firebaseio.com",
  projectId: "quantum-grid-efbcb",
  storageBucket: "quantum-grid-efbcb.firebasestorage.app",
  messagingSenderId: "1079708944790",
  appId: "1:1079708944790:web:d3c95bd0178c85705635b7",
  measurementId: "G-VP39P3G2QQ"
};

let firebaseApp = null;
let firebaseDB = null;
let firebaseEnabled = false;

function initFirebase() {
  try {
    if (typeof firebase === 'undefined') {
      console.warn('[Quantum Grid] Firebase SDK not loaded yet, retrying...');
      setTimeout(initFirebase, 1000);
      return;
    }
    if (!firebase.apps || !firebase.apps.length) {
      firebaseApp = firebase.initializeApp(FIREBASE_CONFIG);
    } else {
      firebaseApp = firebase.apps[0];
    }
    firebaseDB = firebase.database();
    firebaseEnabled = true;
    console.log('[Quantum Grid] ✅ Firebase connected — quantum-grid-efbcb');
    _showFirebaseStatus(true);
  } catch (e) {
    console.warn('[Quantum Grid] Firebase error:', e.message);
    _showFirebaseStatus(false);
  }
}

function _showFirebaseStatus(ok) {
  // Show a subtle badge in the MP lobby
  const tag = document.getElementById('mpFirebaseTag');
  if (tag) {
    tag.textContent = ok ? '🟢 FIREBASE CONNECTED' : '🔴 FIREBASE OFFLINE';
    tag.style.color = ok ? 'var(--p1)' : 'var(--p2)';
  }
}

function _generateCode() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let code = '';
  for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}

// ── Multiplayer state ──
let mpMode = false;         // are we in online multiplayer?
let mpLocalMode = false;    // local 2P?
let mpPlayerRole = null;    // 'host' | 'guest'
let mpRoomId = null;
let mpRoomRef = null;
let mpListener = null;
let mpCurrentTab = 'create';
let mp2PNames = ['PLAYER 1', 'PLAYER 2'];

/* ── UI helpers ── */
function openMpLobby() {
  sfx('click');
  document.getElementById('mpLobby').style.display = 'flex';
  document.getElementById('mpRoomDisplay').style.display = 'none';
  document.getElementById('mpJoinStatus').textContent = '';
}

function closeMpLobby() {
  sfx('click');
  document.getElementById('mpLobby').style.display = 'none';
}

function mpShowTab(tab) {
  mpCurrentTab = tab;
  document.querySelectorAll('.mp-tab').forEach(t => t.classList.remove('active'));
  document.getElementById('mpTab' + tab.charAt(0).toUpperCase() + tab.slice(1)).classList.add('active');
  document.querySelectorAll('.mp-panel').forEach(p => { p.style.display = 'none'; p.classList.remove('active'); });
  const panel = document.getElementById('mpPanel' + tab.charAt(0).toUpperCase() + tab.slice(1));
  if (panel) { panel.style.display = 'flex'; panel.classList.add('active'); }
}

/* ── Room creation ── */
function mpCreateRoom() {
  if (!firebaseEnabled) {
    document.getElementById('mpJoinStatus').textContent = '⚠ Firebase not configured. Use Local 2P.';
    _showLocalFallbackRoom();
    return;
  }
  const code = _generateCode();
  mpRoomId = code;
  mpPlayerRole = 'host';

  const display = document.getElementById('mpRoomDisplay');
  const codeEl = document.getElementById('mpRoomCode');
  const statusEl = document.getElementById('mpRoomStatus');
  codeEl.textContent = code;
  display.style.display = 'flex';
  statusEl.textContent = '⏳ Waiting for opponent...';
  sfx('room_join');

  const roomRef = firebaseDB.ref('rooms/' + code);
  mpRoomRef = roomRef;
  roomRef.set({
    host: 'Player 1',
    guest: null,
    board: Array(9).fill(null),
    turn: 'X',
    status: 'waiting',
    cards: {},
    created: Date.now(),
  });

  // Listen for guest joining
  roomRef.child('guest').on('value', snap => {
    if (snap.val()) {
      statusEl.textContent = '✅ Opponent joined! Starting...';
      sfx('room_join');
      setTimeout(() => {
        closeMpLobby();
        startMPGame();
      }, 1200);
    }
  });

  // Clean up room after 10 min if no guest
  setTimeout(() => { if (!mpMode) { roomRef.remove(); } }, 600000);
}

function _showLocalFallbackRoom() {
  const display = document.getElementById('mpRoomDisplay');
  const codeEl = document.getElementById('mpRoomCode');
  const statusEl = document.getElementById('mpRoomStatus');
  codeEl.textContent = 'LOCAL';
  display.style.display = 'flex';
  statusEl.textContent = 'Firebase not configured — use Local 2P tab instead';
}

function mpJoinRoom() {
  const code = document.getElementById('mpCodeInput').value.trim().toUpperCase();
  if (code.length !== 6) {
    document.getElementById('mpJoinStatus').textContent = '⚠ Enter a valid 6-char code';
    return;
  }
  if (!firebaseEnabled) {
    document.getElementById('mpJoinStatus').textContent = '⚠ Firebase not configured.';
    return;
  }

  const statusEl = document.getElementById('mpJoinStatus');
  statusEl.textContent = '🔍 Searching for room...';

  const roomRef = firebaseDB.ref('rooms/' + code);
  roomRef.once('value', snap => {
    const data = snap.val();
    if (!data) {
      statusEl.textContent = '❌ Room not found. Check the code.';
      return;
    }
    if (data.status !== 'waiting') {
      statusEl.textContent = '❌ Room is full or game in progress.';
      return;
    }
    mpRoomId = code;
    mpPlayerRole = 'guest';
    mpRoomRef = roomRef;
    roomRef.update({ guest: 'Player 2', status: 'active' });
    statusEl.textContent = '✅ Joined! Starting game...';
    sfx('room_join');
    setTimeout(() => { closeMpLobby(); startMPGame(); }, 1000);
  });
}

function mpCopyCode() {
  const code = document.getElementById('mpRoomCode').textContent;
  navigator.clipboard.writeText(code).then(() => {
    const el = document.getElementById('mpRoomDisplay').querySelector('.mp-room-copy');
    if (el) { el.textContent = '✅ COPIED!'; setTimeout(() => { el.textContent = '📋 COPY CODE'; }, 2000); }
  }).catch(() => {});
}

/* ── Start MP game ── */
function startMPGame() {
  mpMode = true;
  mpLocalMode = false;
  if (typeof newGame === 'function') newGame();
  _listenToRoom();
}

function _listenToRoom() {
  if (!mpRoomRef) return;
  mpRoomRef.on('value', snap => {
    const data = snap.val();
    if (!data) return;
    // Sync board state from Firebase to local
    if (mpPlayerRole === 'guest' && typeof syncBoardFromRemote === 'function') {
      syncBoardFromRemote(data);
    }
    if (mpPlayerRole === 'host' && data.lastMover === 'guest' && typeof syncBoardFromRemote === 'function') {
      syncBoardFromRemote(data);
    }
  });
}

/* ── Push a move to Firebase ── */
function mpPushMove(idx, symbol) {
  if (!mpMode || !mpRoomRef) return;
  mpRoomRef.update({
    board: board,
    turn: symbol === 'X' ? 'O' : 'X',
    lastMove: idx,
    lastMover: mpPlayerRole,
  });
}

/* ── Sync from Firebase ── */
function syncBoardFromRemote(data) {
  if (!data || !data.board) return;
  // Only process if it's the other player's move
  const mySymbol = mpPlayerRole === 'host' ? 'X' : 'O';
  const expectedTurn = mpPlayerRole === 'host' ? 'O' : 'X';
  if (data.turn === mySymbol) return; // it's our turn

  if (typeof placeMarkUI === 'function' && data.lastMove !== undefined) {
    const idx = data.lastMove;
    if (board[idx] === null && data.board[idx] !== null) {
      board[idx] = data.board[idx];
      placeMarkUI(idx, data.board[idx]);
      sfx('ai');
      if (typeof checkWinner === 'function') {
        const result = checkWinner(board);
        if (result) { setTimeout(() => endGame(result), 200); return; }
      }
      playerTurn = true;
      if (typeof renderCards === 'function') renderCards();
      if (typeof updateStatus === 'function') updateStatus();
    }
  }
}

/* ── Local 2P ── */
function startLocal2P() {
  const n1 = document.getElementById('mp2p1Name').value.trim() || 'PLAYER 1';
  const n2 = document.getElementById('mp2p2Name').value.trim() || 'PLAYER 2';
  mp2PNames = [n1.toUpperCase(), n2.toUpperCase()];
  mpLocalMode = true;
  mpMode = false;
  closeMpLobby();
  // Update player names
  const p2name = document.getElementById('p2name');
  const p1name = document.getElementById('p1name');
  const p2avatar = document.getElementById('p2avatar');
  if (p1name) p1name.textContent = mp2PNames[0];
  if (p2name) p2name.textContent = mp2PNames[1];
  if (p2avatar) p2avatar.textContent = '👤';
  if (typeof newGame === 'function') newGame();
  sfx('room_join');
}

/* ── Disconnect cleanup ── */
function mpDisconnect() {
  if (mpRoomRef) { mpRoomRef.off(); }
  mpMode = false; mpLocalMode = false; mpPlayerRole = null;
  mpRoomId = null; mpRoomRef = null;
}

// Auto-disconnect on page unload
window.addEventListener('beforeunload', mpDisconnect);

// Init Firebase when page loads
window.addEventListener('DOMContentLoaded', initFirebase);
setTimeout(initFirebase, 500); // fallback
