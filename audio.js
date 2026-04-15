/* ══════════════════════════════════════════════
   AUDIO ENGINE — Quantum Grid
   Web Audio API · SFX · BGM · Sound Toggles
══════════════════════════════════════════════ */

let audioCtx = null;
let bgmNode = null, bgmGain = null;
let bgmRunning = false;

const AUDIO_SETTINGS = {
  sfx: true,
  bgm: false,
  timerAlert: true
};

function getAC() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  // Resume if suspended (browser autoplay policy)
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

const SFX_DEFS = {
  place:     { type: 'sine',       f: [440, 260],    dur: 0.18, vol: 0.14 },
  ai:        { type: 'square',     f: [180, 340],    dur: 0.15, vol: 0.07 },
  win:       { chord: [[440,0],[554,0.1],[659,0.2],[880,0.32]], dur: 0.6 },
  lose:      { type: 'sawtooth',   f: [320, 80],     dur: 0.55, vol: 0.10 },
  draw:      { type: 'triangle',   f: [330, 330],    dur: 0.38, vol: 0.09 },
  power:     { type: 'sine',       f: [900, 1400],   dur: 0.22, vol: 0.11 },
  corrupt:   { type: 'square',     f: [140, 90],     dur: 0.28, vol: 0.07 },
  freeze:    { type: 'sine',       f: [800, 400],    dur: 0.30, vol: 0.10 },
  card:      { type: 'sine',       f: [650, 900],    dur: 0.14, vol: 0.09 },
  curse:     { type: 'sawtooth',   f: [200, 500],    dur: 0.30, vol: 0.08 },
  bomb:      { type: 'sawtooth',   f: [300, 60],     dur: 0.40, vol: 0.12 },
  clone:     { type: 'sine',       f: [500, 700],    dur: 0.25, vol: 0.10 },
  time:      { type: 'triangle',   f: [600, 300],    dur: 0.35, vol: 0.09 },
  timer_tick:{ type: 'sine',       f: [880, 880],    dur: 0.06, vol: 0.06 },
  timer_warn:{ type: 'square',     f: [440, 220],    dur: 0.20, vol: 0.12 },
  level_up:  { chord: [[523,0],[659,0.12],[784,0.24],[1046,0.38]], dur: 0.7 },
  room_join: { type: 'sine',       f: [440, 660],    dur: 0.25, vol: 0.12 },
  xp_gain:   { type: 'triangle',   f: [440, 550],    dur: 0.16, vol: 0.08 },
  click:     { type: 'sine',       f: [660, 660],    dur: 0.05, vol: 0.05 },
  error:     { type: 'sawtooth',   f: [200, 100],    dur: 0.20, vol: 0.08 },
};

function sfx(type) {
  if (!AUDIO_SETTINGS.sfx) return;
  try {
    const ctx = getAC();
    const now = ctx.currentTime;
    const def = SFX_DEFS[type];
    if (!def) return;

    if (def.chord) {
      def.chord.forEach(([freq, delay]) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.connect(g); g.connect(ctx.destination);
        o.type = 'sine';
        o.frequency.value = freq;
        g.gain.setValueAtTime(0.18, now + delay);
        g.gain.exponentialRampToValueAtTime(0.001, now + delay + def.dur);
        o.start(now + delay);
        o.stop(now + delay + def.dur);
      });
      return;
    }

    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.connect(g); g.connect(ctx.destination);
    o.type = def.type;
    o.frequency.setValueAtTime(def.f[0], now);
    o.frequency.exponentialRampToValueAtTime(def.f[1], now + def.dur);
    g.gain.setValueAtTime(def.vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + def.dur);
    o.start(now);
    o.stop(now + def.dur);
  } catch (e) {}
}

/* ── BACKGROUND MUSIC (Procedural Ambient) ── */
function startBGM() {
  if (bgmRunning || !AUDIO_SETTINGS.bgm) return;
  try {
    const ctx = getAC();
    bgmGain = ctx.createGain();
    bgmGain.gain.value = 0.04;
    bgmGain.connect(ctx.destination);

    const notes = [55, 82.4, 110, 164.8, 220]; // A1, E2, A2, E3, A3
    bgmRunning = true;

    function playNote() {
      if (!bgmRunning) return;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      const now = ctx.currentTime;
      const note = notes[Math.floor(Math.random() * notes.length)];
      const dur = 2.5 + Math.random() * 3;
      o.type = 'triangle';
      o.frequency.value = note;
      g.gain.setValueAtTime(0, now);
      g.gain.linearRampToValueAtTime(0.4, now + 0.5);
      g.gain.linearRampToValueAtTime(0, now + dur);
      o.connect(g); g.connect(bgmGain);
      o.start(now); o.stop(now + dur);
      if (bgmRunning) setTimeout(playNote, (dur - 0.5) * 1000 + Math.random() * 1500);
    }
    playNote();
  } catch (e) {}
}

function stopBGM() {
  bgmRunning = false;
  if (bgmGain) {
    try { bgmGain.gain.linearRampToValueAtTime(0, getAC().currentTime + 0.5); } catch (e) {}
    bgmGain = null;
  }
}

/* ── SETTINGS MANAGEMENT ── */
function loadAudioSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem('qg_audioSettings') || '{}');
    Object.assign(AUDIO_SETTINGS, saved);
  } catch (e) {}
}

function saveAudioSettings() {
  try { localStorage.setItem('qg_audioSettings', JSON.stringify(AUDIO_SETTINGS)); } catch (e) {}
}

function toggleAudioMaster() {
  AUDIO_SETTINGS.sfx = !AUDIO_SETTINGS.sfx;
  const btn = document.getElementById('btnAudio');
  if (btn) btn.textContent = AUDIO_SETTINGS.sfx ? '🔊' : '🔇';
  updateSFXToggleUI();
  saveAudioSettings();
  if (AUDIO_SETTINGS.sfx) sfx('click');
}

function updateSFXToggleUI() {
  const t = document.getElementById('toggleSFX');
  if (t) t.dataset.on = AUDIO_SETTINGS.sfx;
  const t2 = document.getElementById('toggleBGM');
  if (t2) t2.dataset.on = AUDIO_SETTINGS.bgm;
  const t3 = document.getElementById('toggleTimerAlert');
  if (t3) t3.dataset.on = AUDIO_SETTINGS.timerAlert;
  const btn = document.getElementById('btnAudio');
  if (btn) btn.textContent = AUDIO_SETTINGS.sfx ? '🔊' : '🔇';
}

// Init audio settings on load
loadAudioSettings();
