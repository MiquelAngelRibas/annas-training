import {
  EQUIPMENT_OPTIONS,
  DAYS_OF_WEEK,
  MESOCYCLE_WEEKS,
  STRENGTH_VIDEOS,
  CARDIO_VIDEOS,
  RUN_SESSIONS,
  MOBILITY_VIDEOS,
  WEEKLY_BLUEPRINT,
  BODY_METRICS_CONFIG
} from './workouts.js';

const STORAGE_KEY = 'annas_training_state_v2';

function getMondayKey(date = new Date()) {
  const d = new Date(date);
  const diff = d.getDay() === 0 ? -6 : 1 - d.getDay();
  d.setDate(d.getDate() + diff);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

const DEFAULT_STATE = {
  trainingDays: [1, 3, 5], // Lunes, Miércoles, Viernes
  dayTimes: { 1: '18:00', 2: '18:00', 3: '18:00', 4: '18:00', 5: '17:30', 6: '11:00', 0: '11:00' },
  equipment: ['sin_material', 'gomas'],
  elbowProtection: true,
  spotifyUrl: '',
  cycleStartDate: getMondayKey(),
  completedDates: {}, // { 'YYYY-MM-DD': { sessionName, cardioType, completedAt } }
  blockChecks: {}, // { 'YYYY-MM-DD': { b1: bool, b2: bool, b3: bool } }
  measurements: {}, // { peso_kg: 54.0, cadera_cm: 92.5, ... }
  measurementsUpdatedAt: null
};

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_STATE);
    const parsed = JSON.parse(raw);
    return {
      ...structuredClone(DEFAULT_STATE),
      ...parsed,
      trainingDays: Array.isArray(parsed.trainingDays) && parsed.trainingDays.length ? parsed.trainingDays : DEFAULT_STATE.trainingDays,
      dayTimes: { ...DEFAULT_STATE.dayTimes, ...(parsed.dayTimes || {}) },
      equipment: Array.isArray(parsed.equipment) && parsed.equipment.length ? parsed.equipment : DEFAULT_STATE.equipment,
      completedDates: parsed.completedDates || {},
      blockChecks: parsed.blockChecks || {},
      measurements: parsed.measurements || {}
    };
  } catch {
    return structuredClone(DEFAULT_STATE);
  }
}

let state = loadState();
let inlinePlayers = { b1: false, b2: false, b3: false };
let nudgeDismissed = false;
let phasesExpanded = false;

// Calendar month cursor
const nowInit = new Date();
let calYear = nowInit.getFullYear();
let calMonth = nowInit.getMonth();

// Running timer state
let runTimerInterval = null;
let runTimerRunning = false;
let runPhaseIndex = 0;
let runRemaining = RUN_SESSIONS[0].phases[0].seconds;
let runVoiceEnabled = true;
let wakeLockSentinel = null;

// Wheel picker state
let activeWheelMode = null; // 'measure' | 'time'
let activeMeasureKey = null;
let activeTimeDayId = null;
let wheelValA = 0;
let wheelValB = 0;

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function getDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getWeekNumber(date = new Date()) {
  const start = new Date(date.getFullYear(), 0, 1);
  const diff = (date - start) / 86400000;
  return Math.floor((diff + start.getDay()) / 7);
}

function formatClock(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function playBeep(freq = 880, duration = 0.14) {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  } catch {
    // ignore audio block
  }
}

function showToast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => el.classList.remove('show'), 2300);
}

// --- SCIENTIFIC WEEKLY PLANNER ---
// Order days Monday (1) -> Sunday (0 at end)
function getSortedTrainingDays() {
  const order = [1, 2, 3, 4, 5, 6, 0];
  return order.filter((d) => state.trainingDays.includes(d));
}

function getWeeklyScheduleMap() {
  const sorted = getSortedTrainingDays();
  const map = {};
  sorted.forEach((dayId, slotIdx) => {
    const bp = WEEKLY_BLUEPRINT[slotIdx % WEEKLY_BLUEPRINT.length];
    map[dayId] = {
      slotIdx,
      blueprint: bp,
      time: state.dayTimes[dayId] || '18:00'
    };
  });
  return map;
}

function findRecentMissedDay() {
  const today = new Date();
  // Look back up to 3 days for the most recent missed planned training day
  for (let i = 1; i <= 3; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const dow = d.getDay();
    const key = getDateKey(d);
    if (state.trainingDays.includes(dow) && !state.completedDates[key]) {
      const dayObj = DAYS_OF_WEEK.find((x) => x.id === dow);
      return { dayId: dow, dayName: dayObj ? dayObj.name : 'tu último día', key };
    }
  }
  return null;
}

function getTodayAssignedSession() {
  const today = new Date();
  const dow = today.getDay();
  const map = getWeeklyScheduleMap();
  const missed = findRecentMissedDay();

  // Case 1: Today IS a scheduled training day
  if (map[dow]) {
    return { mode: 'planned', isPlannedToday: true, dayId: dow, targetDateKey: getDateKey(today), missed, ...map[dow] };
  }

  // Case 2: Today is a rest day, BUT she missed a recent training day -> load THAT missed workout to recover it!
  if (missed && map[missed.dayId]) {
    return {
      mode: 'recovery',
      isPlannedToday: false,
      dayId: missed.dayId,
      targetDateKey: missed.key,
      missed,
      ...map[missed.dayId]
    };
  }

  // Case 3: Rest day and she's up to date -> preview next upcoming training day
  const order = [1, 2, 3, 4, 5, 6, 0];
  const startIdx = order.indexOf(dow);
  for (let step = 1; step <= 7; step++) {
    const nextDay = order[(startIdx + step) % 7];
    if (map[nextDay]) {
      return { mode: 'rest', isPlannedToday: false, dayId: nextDay, targetDateKey: getDateKey(today), missed: null, ...map[nextDay] };
    }
  }
  return { mode: 'planned', isPlannedToday: true, dayId: 1, targetDateKey: getDateKey(today), missed: null, slotIdx: 0, blueprint: WEEKLY_BLUEPRINT[0], time: '18:00' };
}

// --- MESOCYCLE ENGINE (4 WEEKS PER CYCLE) ---
function getMesocycleInfo() {
  const startStr = state.cycleStartDate || getMondayKey();
  const [y, m, d] = startStr.split('-').map(Number);
  const startDate = new Date(y, m - 1, d);
  const currentMondayStr = getMondayKey();
  const [cy, cm, cd] = currentMondayStr.split('-').map(Number);
  const currentMonday = new Date(cy, cm - 1, cd);

  const weeksElapsed = Math.max(0, Math.floor((currentMonday - startDate) / (7 * 86400000)));
  const cycleNumber = Math.floor(weeksElapsed / 4) + 1;
  const weekIndex = weeksElapsed % 4; // 0..3
  return {
    cycleNumber,
    weekIndex,
    weekObj: MESOCYCLE_WEEKS[weekIndex]
  };
}

function setMesocycleWeek(targetWeekIdx) {
  // Shift cycleStartDate back by targetWeekIdx weeks from current Monday
  const curMonStr = getMondayKey();
  const [y, m, d] = curMonStr.split('-').map(Number);
  const dObj = new Date(y, m - 1, d);
  dObj.setDate(dObj.getDate() - targetWeekIdx * 7);
  state.cycleStartDate = getDateKey(dObj);
  saveState();
  renderTodayView();
  renderSettingsPlan();
  const w = MESOCYCLE_WEEKS[targetWeekIdx];
  showToast(`Fase cambiada a Semana ${w.week}: ${w.name} ${w.icon}`);
}

function pickStrengthVideo(blueprint, slotIdx, meso) {
  const byCat = STRENGTH_VIDEOS.filter((v) => v.category === blueprint.category);
  const byEquip = byCat.filter((v) => v.equipment.some((eq) => state.equipment.includes(eq)));
  const equipPool = byEquip.length ? byEquip : byCat;

  // Prioritize videos matching the current mesocycle week intensity
  for (const tier of meso.weekObj.preferredStrength) {
    const byTier = equipPool.filter((v) => v.intensity === tier);
    if (byTier.length) {
      return byTier[(meso.cycleNumber + meso.weekIndex + slotIdx) % byTier.length];
    }
  }
  return equipPool[(meso.cycleNumber + slotIdx) % equipPool.length];
}

function pickCardioVideo(slotIdx, meso) {
  for (const tier of meso.weekObj.preferredCardio) {
    const byTier = CARDIO_VIDEOS.filter((v) => v.intensity === tier);
    if (byTier.length) {
      return byTier[(meso.cycleNumber + meso.weekIndex + slotIdx) % byTier.length];
    }
  }
  return CARDIO_VIDEOS[(meso.cycleNumber + slotIdx) % CARDIO_VIDEOS.length];
}

function pickRunSession(meso) {
  return RUN_SESSIONS.find((r) => r.id === meso.weekObj.preferredRun) || RUN_SESSIONS[0];
}

function pickMobilityVideo(slotIdx, meso) {
  return MOBILITY_VIDEOS[(meso.weekIndex + slotIdx) % MOBILITY_VIDEOS.length];
}

function renderMesocycleCard(meso) {
  const wrap = document.getElementById('mesocycle-container');
  if (!wrap) return;
  const { cycleNumber, weekIndex, weekObj } = meso;

  const stepsHtml = MESOCYCLE_WEEKS.map((w, idx) => {
    const cls = idx === weekIndex ? 'current' : idx < weekIndex ? 'done' : '';
    return `<div class="meso-step ${cls}">${w.shortLabel} ${w.icon}</div>`;
  }).join('');

  let html = `
    <div class="meso-card">
      <div class="meso-top">
        <span class="meso-badge">Ciclo ${cycleNumber} · Semana ${weekObj.week} de 4</span>
        <span style="font-size:12px;font-weight:700;color:var(--mint-600);">${weekObj.icon} ${weekObj.name}</span>
      </div>
      <div class="meso-title">Fase actual: ${weekObj.name}</div>
      <p class="meso-desc">${weekObj.description}</p>
      <div class="meso-steps">${stepsHtml}</div>
    </div>
  `;

  if (weekObj.measureReminder) {
    html += `
      <div class="measure-nudge-card" style="margin-top:12px;">
        <div>
          <div style="font-size:13.5px;font-weight:800;color:var(--mint-800);">📏 Semana 4 · Revisión de medidas</div>
          <p class="card-subtitle" style="margin-top:3px;">Al terminar este mesociclo, actualiza tus perímetros en la silueta para ver cuánto has progresado en pierna y glúteo.</p>
        </div>
        <button type="button" class="btn-primary" id="btn-go-measures" style="padding:11px 14px;font-size:13.5px;">
          Ir a Mis Medidas (Silueta)
        </button>
      </div>
    `;
  }

  wrap.innerHTML = html;

  const goBtn = document.getElementById('btn-go-measures');
  if (goBtn) {
    goBtn.addEventListener('click', () => {
      document.querySelector('.tab-btn[data-tab="settings"]').click();
      document.querySelector('#settings-subtabs .segmented-btn[data-sub="medidas"]').click();
    });
  }
}

// --- NUDGE ("TIRÓN DE OREJAS") & TIME REMINDER ---
function renderNudges(sessionInfo) {
  const wrap = document.getElementById('nudge-container');
  if (!wrap) return;
  const todayKey = getDateKey();
  const isDoneToday = Boolean(state.completedDates[todayKey]);
  const parts = [];

  if (!isDoneToday) {
    if (sessionInfo.mode === 'recovery' && sessionInfo.missed) {
      parts.push(`
        <div class="nudge-banner">
          <div class="nudge-icon">👀</div>
          <div>
            <div class="nudge-title">¡Eh Anna, tirón de orejas!</div>
            <p class="nudge-text">Te saltaste el entreno del <strong>${sessionInfo.missed.dayName}</strong>. ¡Estás a tiempo! Te lo he dejado cargado justo aquí abajo para que lo recuperes hoy en 30 min 💪</p>
          </div>
        </div>
      `);
    } else if (sessionInfo.mode === 'planned' && sessionInfo.missed) {
      parts.push(`
        <div class="nudge-banner">
          <div class="nudge-icon">👀</div>
          <div>
            <div class="nudge-title">¡Eh Anna, no falles hoy!</div>
            <p class="nudge-text">Te saltaste el del <strong>${sessionInfo.missed.dayName}</strong>, así que hoy toca cumplir sí o sí para volver a la racha 💪</p>
          </div>
        </div>
      `);
    }

    if (sessionInfo.isPlannedToday) {
      parts.push(`
        <div class="reminder-banner">
          <div class="reminder-badge-icon">⏰</div>
          <div>
            <div style="font-size:13.5px;font-weight:700;color:var(--text-primary);">Entreno programado hoy a las ${sessionInfo.time}</div>
            <div style="font-size:12px;color:var(--text-secondary);">Pon la tele, dale al play y completa los 3 bloques 🌿</div>
          </div>
        </div>
      `);
    }
  }

  wrap.innerHTML = parts.join('');
}

// --- BLOCK CHECKS FOR TODAY ---
function getTodayBlocks() {
  const key = getDateKey();
  return state.blockChecks[key] || { b1: false, b2: false, b3: false };
}

function toggleBlockCheck(blockKey) {
  const key = getDateKey();
  const current = getTodayBlocks();
  current[blockKey] = !current[blockKey];
  state.blockChecks[key] = current;
  saveState();
  if (current[blockKey]) playBeep(780, 0.1);
  renderTodayView();
}

function speakSpanish(text) {
  if (!runVoiceEnabled || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'es-ES';
    utter.rate = 1.02;
    window.speechSynthesis.speak(utter);
  } catch {
    // ignore speech error
  }
}

async function acquireWakeLock() {
  try {
    if ('wakeLock' in navigator && !wakeLockSentinel) {
      wakeLockSentinel = await navigator.wakeLock.request('screen');
    }
  } catch {
    // ignore wake lock error
  }
}

function releaseWakeLock() {
  try {
    if (wakeLockSentinel) {
      wakeLockSentinel.release();
      wakeLockSentinel = null;
    }
  } catch {
    wakeLockSentinel = null;
  }
}

// --- RUNNING TIMER CONTROLS (IN-PLACE DOM UPDATES, ZERO FLICKER) ---
function updateRunTimerUI(sessionObj) {
  const phase = sessionObj.phases[runPhaseIndex] || sessionObj.phases[0];
  const pct = Math.max(0, Math.min(100, ((phase.seconds - runRemaining) / phase.seconds) * 100));

  const badgeEl = document.getElementById('run-phase-badge');
  const clockEl = document.getElementById('run-clock');
  const exEl = document.getElementById('run-exercise');
  const tipEl = document.getElementById('run-tip');
  const fillEl = document.getElementById('run-progress-fill');
  const toggleBtn = document.getElementById('btn-run-toggle');

  if (badgeEl) badgeEl.textContent = `Fase ${runPhaseIndex + 1} de ${sessionObj.phases.length}`;
  if (clockEl) clockEl.textContent = formatClock(runRemaining);
  if (exEl) exEl.textContent = phase.label;
  if (tipEl) tipEl.textContent = phase.pace;
  if (fillEl) fillEl.style.width = `${pct}%`;
  if (toggleBtn) toggleBtn.textContent = runTimerRunning ? '⏸ Pausar' : '▶ Empezar';

  document.querySelectorAll('.phase-row-item').forEach((row, idx) => {
    row.classList.toggle('active', idx === runPhaseIndex);
  });
}

function resetRunTimer(sessionObj) {
  clearInterval(runTimerInterval);
  runTimerInterval = null;
  runTimerRunning = false;
  runPhaseIndex = 0;
  runRemaining = sessionObj.phases[0].seconds;
  releaseWakeLock();
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  updateRunTimerUI(sessionObj);
}

function toggleRunTimer(sessionObj) {
  if (runTimerRunning) {
    clearInterval(runTimerInterval);
    runTimerInterval = null;
    runTimerRunning = false;
    releaseWakeLock();
    updateRunTimerUI(sessionObj);
    return;
  }

  runTimerRunning = true;
  acquireWakeLock();
  playBeep(660, 0.12);
  const currentPhase = sessionObj.phases[runPhaseIndex] || sessionObj.phases[0];
  const mins = Math.round(currentPhase.seconds / 60);
  speakSpanish(`Empezamos, Anna. ${currentPhase.label}, ${mins} ${mins === 1 ? 'minuto' : 'minutos'}. ${currentPhase.pace}`);
  updateRunTimerUI(sessionObj);

  runTimerInterval = setInterval(() => {
    runRemaining--;
    if (runRemaining > 0 && runRemaining <= 3) {
      playBeep(740, 0.08);
    }
    if (runRemaining <= 0) {
      if (runPhaseIndex >= sessionObj.phases.length - 1) {
        clearInterval(runTimerInterval);
        runTimerInterval = null;
        runTimerRunning = false;
        releaseWakeLock();
        playBeep(980, 0.25);
        speakSpanish('¡Carrera completada! Muy bien hecho, Anna.');
        showToast('¡Carrera completada! 🏃‍♀️✨');
        updateRunTimerUI(sessionObj);
        return;
      }
      runPhaseIndex++;
      const nextPhase = sessionObj.phases[runPhaseIndex];
      runRemaining = nextPhase.seconds;
      playBeep(920, 0.18);
      const nextMins = Math.round(nextPhase.seconds / 60);
      speakSpanish(`Cambio de ritmo. ${nextPhase.label}, ${nextMins} ${nextMins === 1 ? 'minuto' : 'minutos'}. ${nextPhase.pace}`);
    }
    updateRunTimerUI(sessionObj);
  }, 1000);
}

// --- RENDER HOY ---
function renderHeader() {
  const now = new Date();
  const formatted = now.toLocaleDateString('es-ES', {
    weekday: 'long',
    day: 'numeric',
    month: 'long'
  });
  document.getElementById('header-date').textContent =
    formatted.charAt(0).toUpperCase() + formatted.slice(1);
  document.getElementById('safety-pill').style.display = state.elbowProtection ? 'inline-flex' : 'none';
}

function renderVideoBlockHtml({ stepNum, stepLabel, blockKey, video }) {
  const ytUrl = `https://www.youtube.com/watch?v=${video.id}`;
  const thumbUrl = `https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`;
  const checks = getTodayBlocks();
  const isDone = Boolean(checks[blockKey]);
  const isInline = inlinePlayers[blockKey];

  return `
    <div class="block-head">
      <div class="block-step">
        <span class="step-num">${stepNum}</span>
        <span>${stepLabel}</span>
      </div>
      <button class="block-check-pill ${isDone ? 'done' : ''}" data-check="${blockKey}">
        ${isDone ? '✓ Hecho' : 'Hecho'}
      </button>
    </div>

    <div class="video-thumb-wrap">
      ${
        isInline
          ? `<iframe src="https://www.youtube.com/embed/${video.id}?autoplay=1&rel=0" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>`
          : `<img src="${thumbUrl}" alt="${video.title}" loading="lazy" />
             <button class="video-overlay-play" data-inline="${blockKey}" aria-label="Reproducir aquí">
               <span class="play-circle">▶</span>
             </button>
             <span class="duration-badge">${video.durationMin} min</span>`
      }
    </div>

    <div class="yt-mini-row">
      <a class="btn-yt-mini" href="${ytUrl}" target="_blank" rel="noopener noreferrer">
        📺 Abrir en YouTube
      </a>
      ${isInline ? `<button class="btn-yt-close" data-inline="${blockKey}">✕ Cerrar</button>` : ''}
    </div>
  `;
}

function handleCompleteDayClick() {
  const todayKey = getDateKey();
  if (state.completedDates[todayKey]) {
    const recoveredKey = state.completedDates[todayKey].recoveredFromKey;
    delete state.completedDates[todayKey];
    if (recoveredKey && state.completedDates[recoveredKey]?.recoveredOnToday) {
      delete state.completedDates[recoveredKey];
    }
    showToast('Entreno desmarcado');
  } else {
    const sessionInfo = getTodayAssignedSession();
    const entry = {
      sessionName: sessionInfo.blueprint.name,
      cardioType: sessionInfo.blueprint.cardioType,
      completedAt: new Date().toISOString()
    };
    if (sessionInfo.mode === 'recovery' && sessionInfo.missed) {
      entry.recoveredFromKey = sessionInfo.missed.key;
      entry.sessionName = `${sessionInfo.blueprint.name} (Recuperado del ${sessionInfo.missed.dayName})`;
      state.completedDates[sessionInfo.missed.key] = {
        sessionName: `${sessionInfo.blueprint.name} (Recuperado)`,
        cardioType: sessionInfo.blueprint.cardioType,
        recoveredOnToday: true,
        completedAt: new Date().toISOString()
      };
    }
    state.completedDates[todayKey] = entry;
    state.blockChecks[todayKey] = { b1: true, b2: true, b3: true };
    playBeep(880, 0.16);
    showToast(
      sessionInfo.mode === 'recovery'
        ? `¡Entreno del ${sessionInfo.missed.dayName} recuperado! 🌿🔥`
        : '¡Brava Anna! Entreno completado 🌿'
    );
  }
  saveState();
  renderTodayView();
  renderProgressView();
}

function maybeShowDynamicNudge(sessionInfo, isDoneToday) {
  if (nudgeDismissed || isDoneToday) return;
  if (!sessionInfo.missed) return;

  const modal = document.getElementById('nudgeModal');
  const titleEl = document.getElementById('nudgeModalTitle');
  const textEl = document.getElementById('nudgeModalText');
  if (!modal || !titleEl || !textEl) return;

  titleEl.textContent = '¡Eh Anna, tirón de orejas!';
  textEl.innerHTML =
    sessionInfo.mode === 'recovery'
      ? `Te saltaste el entreno del <strong>${sessionInfo.missed.dayName}</strong>. Te lo he dejado listo para que lo recuperes hoy en 30 minutos.`
      : `Te saltaste el del <strong>${sessionInfo.missed.dayName}</strong>, ¡hoy toca cumplir sí o sí para recuperar la racha!`;

  modal.classList.add('open');
}

function renderCommandBar(sessionInfo, isDoneToday) {
  const bar = document.getElementById('today-command-bar');
  if (!bar) return;

  const spotifyHref = (state.spotifyUrl && state.spotifyUrl.trim()) || 'https://open.spotify.com';
  let actionLabel = '✓ Completar entreno';
  if (isDoneToday) {
    actionLabel = '✓ Entreno completado';
  } else if (sessionInfo.mode === 'recovery' && sessionInfo.missed) {
    actionLabel = '✓ Recuperar entreno';
  }

  bar.innerHTML = `
    <a class="spotify-round-btn" href="${spotifyHref}" target="_blank" rel="noopener noreferrer" aria-label="Abrir Spotify" title="Abrir Spotify">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm4.58 14.42c-.18.3-.56.4-.86.21-2.36-1.44-5.33-1.77-8.83-.97-.34.08-.68-.13-.76-.47-.08-.34.13-.68.47-.76 3.83-.87 7.12-.5 9.77 1.13.3.18.39.56.21.86zm1.22-2.72c-.23.37-.71.49-1.08.26-2.7-1.66-6.82-2.14-10.01-1.17-.42.13-.86-.11-.99-.53-.13-.42.11-.86.53-.99 3.65-1.11 8.19-.57 11.29 1.34.37.23.49.72.26 1.09zm.1-2.83c-3.24-1.92-8.59-2.1-11.68-1.16-.5.15-1.02-.13-1.17-.62-.15-.5.13-1.02.62-1.17 3.55-1.08 9.46-.87 13.19 1.34.45.27.59.85.33 1.29-.27.45-.85.59-1.29.32z"/>
      </svg>
    </a>
    <button type="button" id="btn-cmd-complete" class="cmd-action-btn ${isDoneToday ? 'done' : ''}">
      ${actionLabel}
    </button>
  `;

  document.getElementById('btn-cmd-complete').addEventListener('click', handleCompleteDayClick);
}

function renderTodayView() {
  renderHeader();
  const meso = getMesocycleInfo();
  const sessionInfo = getTodayAssignedSession();
  const { blueprint, slotIdx } = sessionInfo;
  const todayKey = getDateKey();
  const isDoneToday = Boolean(state.completedDates[todayKey]);

  const strengthVid = pickStrengthVideo(blueprint, slotIdx, meso);
  const cardioVid = pickCardioVideo(slotIdx, meso);
  const runSess = pickRunSession(meso);
  const mobilityVid = pickMobilityVideo(slotIdx, meso);

  renderCommandBar(sessionInfo, isDoneToday);
  maybeShowDynamicNudge(sessionInfo, isDoneToday);

  // BLOQUE 1: Fuerza estática
  const b1 = document.getElementById('block-1-card');
  b1.innerHTML = renderVideoBlockHtml({
    stepNum: 1,
    stepLabel: `Fuerza estática · ${strengthVid.durationMin} min`,
    blockKey: 'b1',
    video: strengthVid
  });

  // BLOQUE 2: Cardio (Vídeo HIIT o Correr)
  const b2 = document.getElementById('block-2-card');
  if (blueprint.cardioType === 'hiit_video') {
    b2.innerHTML = renderVideoBlockHtml({
      stepNum: 2,
      stepLabel: `Cardio HIIT · ${cardioVid.durationMin} min`,
      blockKey: 'b2',
      video: cardioVid
    });
  } else {
    const checks = getTodayBlocks();
    const isB2Done = Boolean(checks.b2);
    if (runPhaseIndex >= runSess.phases.length) runPhaseIndex = 0;
    const phase = runSess.phases[runPhaseIndex] || runSess.phases[0];
    if (!runTimerRunning && (runRemaining <= 0 || runRemaining > phase.seconds)) {
      runRemaining = phase.seconds;
    }
    const pct = Math.max(0, Math.min(100, ((phase.seconds - runRemaining) / phase.seconds) * 100));

    const phasesListHtml = runSess.phases
      .map((p, idx) => {
        const mins = Math.round(p.seconds / 60);
        return `
          <div class="phase-row-item ${idx === runPhaseIndex ? 'active' : ''}">
            <strong>${mins} min · ${p.label}</strong>
            <span>${p.pace}</span>
          </div>
        `;
      })
      .join('');

    b2.innerHTML = `
      <div class="block-head">
        <div class="block-step">
          <span class="step-num">2</span>
          <span>Salir a correr · ${runSess.durationMin} min</span>
        </div>
        <button class="block-check-pill ${isB2Done ? 'done' : ''}" data-check="b2">
          ${isB2Done ? '✓ Hecho' : 'Hecho'}
        </button>
      </div>

      <div class="timer-box" style="margin-top:8px;">
        <div class="voice-toggle-row">
          <span id="run-phase-badge" class="timer-phase-pill" style="margin:0;">Fase ${runPhaseIndex + 1}/${runSess.phases.length}</span>
          <button type="button" id="btn-voice-toggle" class="voice-btn ${runVoiceEnabled ? '' : 'muted'}">
            ${runVoiceEnabled ? '🔊 Voz ON' : '🔇 Silencio'}
          </button>
        </div>
        <div id="run-clock" class="timer-clock">${formatClock(runRemaining)}</div>
        <div id="run-exercise" class="timer-exercise">${phase.label}</div>
        <p id="run-tip" class="timer-tip">${phase.pace}</p>
        <div class="timer-progress-bar">
          <div id="run-progress-fill" class="timer-progress-fill" style="width:${pct}%"></div>
        </div>
        <div class="timer-controls">
          <button class="btn-primary" id="btn-run-toggle" style="padding:11px 10px;font-size:14px;">
            ${runTimerRunning ? '⏸ Pausar' : '▶ Empezar'}
          </button>
          <button class="btn-secondary" id="btn-run-next">⏭ Fase</button>
          <button class="btn-secondary" id="btn-run-reset">↺ Reset</button>
        </div>
      </div>

      <button type="button" id="btn-phases-toggle" class="phases-accordion-btn">
        <span>📋 Fases (${runSess.phases.length})</span>
        <span id="phases-arrow">${phasesExpanded ? '▴' : '▾'}</span>
      </button>
      <div id="phases-accordion-list" class="phases-accordion-list ${phasesExpanded ? 'open' : ''}">
        ${phasesListHtml}
      </div>
    `;

    document.getElementById('btn-phases-toggle').addEventListener('click', () => {
      phasesExpanded = !phasesExpanded;
      document.getElementById('phases-accordion-list').classList.toggle('open', phasesExpanded);
      document.getElementById('phases-arrow').textContent = phasesExpanded ? '▴' : '▾';
    });

    document.getElementById('btn-voice-toggle').addEventListener('click', (e) => {
      runVoiceEnabled = !runVoiceEnabled;
      e.target.textContent = runVoiceEnabled ? '🔊 Voz ON' : '🔇 Silencio';
      e.target.classList.toggle('muted', !runVoiceEnabled);
      if (runVoiceEnabled) speakSpanish('Guía por voz activada.');
    });
    document.getElementById('btn-run-toggle').addEventListener('click', () => toggleRunTimer(runSess));
    document.getElementById('btn-run-next').addEventListener('click', () => {
      if (runPhaseIndex < runSess.phases.length - 1) {
        runPhaseIndex++;
        const nextP = runSess.phases[runPhaseIndex];
        runRemaining = nextP.seconds;
        playBeep(740, 0.1);
        speakSpanish(`${nextP.label}. ${nextP.pace}`);
        updateRunTimerUI(runSess);
      }
    });
    document.getElementById('btn-run-reset').addEventListener('click', () => resetRunTimer(runSess));
  }

  // BLOQUE 3: Movilidad y estiramientos
  const b3 = document.getElementById('block-3-card');
  b3.innerHTML = renderVideoBlockHtml({
    stepNum: 3,
    stepLabel: `Movilidad y estiramientos · ${mobilityVid.durationMin} min`,
    blockKey: 'b3',
    video: mobilityVid
  });

  // Wire inline players & block check pills
  document.querySelectorAll('[data-inline]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const k = btn.dataset.inline;
      inlinePlayers[k] = !inlinePlayers[k];
      renderTodayView();
    });
  });

  document.querySelectorAll('[data-check]').forEach((btn) => {
    btn.addEventListener('click', () => toggleBlockCheck(btn.dataset.check));
  });
}

// --- PROGRESO + CALENDARIO MENSUAL ---
function calcStreak() {
  let streak = 0;
  const today = new Date();
  for (let i = 0; i < 60; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const key = getDateKey(d);
    const dow = d.getDay();
    if (state.completedDates[key]) {
      streak++;
    } else if (i > 0 && state.trainingDays.includes(dow)) {
      break;
    }
  }
  return streak;
}

function getStartOfWeek(date = new Date()) {
  const d = new Date(date);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

function renderProgressView() {
  // Stats
  const weekStart = getStartOfWeek();
  let doneThisWeek = 0;
  for (let i = 0; i < 7; i++) {
    const d = new Date(weekStart);
    d.setDate(weekStart.getDate() + i);
    if (state.completedDates[getDateKey(d)]) doneThisWeek++;
  }
  document.getElementById('stat-week-count').textContent = `${doneThisWeek}/${state.trainingDays.length}`;
  document.getElementById('stat-streak-count').textContent = calcStreak();
  document.getElementById('stat-total-count').textContent = Object.keys(state.completedDates).length;

  // Monthly calendar
  const firstDay = new Date(calYear, calMonth, 1);
  const lastDay = new Date(calYear, calMonth + 1, 0);
  const monthLabel = firstDay.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
  document.getElementById('cal-month-title').textContent = monthLabel;

  const startOffset = (firstDay.getDay() + 6) % 7; // Monday = 0
  const todayKey = getDateKey();
  const todayMidnight = new Date();
  todayMidnight.setHours(0, 0, 0, 0);

  let html = '';
  for (let i = 0; i < startOffset; i++) {
    html += `<div class="cal-day empty"></div>`;
  }

  for (let day = 1; day <= lastDay.getDate(); day++) {
    const d = new Date(calYear, calMonth, day);
    const key = getDateKey(d);
    const dow = d.getDay();
    const isCompleted = Boolean(state.completedDates[key]);
    const isPlanned = state.trainingDays.includes(dow);
    const isToday = key === todayKey;
    const isPast = d < todayMidnight;

    let cls = 'cal-day';
    if (isCompleted) cls += ' completed';
    else if (isPlanned && isPast) cls += ' missed';
    else if (isPlanned) cls += ' planned';
    if (isToday) cls += ' today';

    html += `<div class="${cls}">${isCompleted ? '✓' : day}</div>`;
  }
  document.getElementById('cal-grid').innerHTML = html;

  // History list
  const historyKeys = Object.keys(state.completedDates).sort().reverse().slice(0, 12);
  const histEl = document.getElementById('history-list');
  if (!historyKeys.length) {
    histEl.innerHTML = `<p class="card-subtitle">Todavía no hay entrenamientos guardados. ¡Completa el de hoy para estrenar tu calendario! 🌿</p>`;
  } else {
    histEl.innerHTML = historyKeys
      .map((k) => {
        const entry = state.completedDates[k];
        const [y, m, d] = k.split('-');
        return `
          <div class="history-item">
            <div>
              <strong>${d}/${m}/${y}</strong>
              <div style="font-size:12px;color:var(--text-secondary);">${entry.sessionName || 'Entreno completo (3 bloques)'}</div>
            </div>
            <span class="chip chip-mint">✓ Hecho</span>
          </div>
        `;
      })
      .join('');
  }
}

// --- AJUSTES: PLAN, HORARIOS, RECORDATORIOS .ICS ---
function renderSettingsPlan() {
  document.getElementById('days-count-label').textContent = `${state.trainingDays.length} días por semana`;

  const daysWrap = document.getElementById('days-selector');
  daysWrap.innerHTML = DAYS_OF_WEEK.map((d) => {
    const selected = state.trainingDays.includes(d.id);
    return `<button class="day-toggle ${selected ? 'selected' : ''}" data-day="${d.id}">${d.short}</button>`;
  }).join('');

  daysWrap.querySelectorAll('button').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = Number(btn.dataset.day);
      if (state.trainingDays.includes(id)) {
        if (state.trainingDays.length === 1) {
          showToast('Deja al menos 1 día seleccionado');
          return;
        }
        state.trainingDays = state.trainingDays.filter((x) => x !== id);
      } else {
        state.trainingDays.push(id);
      }
      saveState();
      renderSettingsPlan();
      renderTodayView();
      renderProgressView();
    });
  });

  // Schedule time rows per selected day (opens Giant iOS Wheel Picker)
  const weekMap = getWeeklyScheduleMap();
  const sorted = getSortedTrainingDays();
  const timesWrap = document.getElementById('schedule-times-list');
  timesWrap.innerHTML = sorted
    .map((dId) => {
      const dObj = DAYS_OF_WEEK.find((x) => x.id === dId);
      const info = weekMap[dId];
      return `
        <div class="schedule-time-row">
          <div>
            <strong>${dObj.name}</strong>
            <small>${info.blueprint.name}</small>
          </div>
          <button type="button" class="ios-time-btn" data-daytime="${dId}">
            ⏰ ${info.time}
          </button>
        </div>
      `;
    })
    .join('');

  timesWrap.querySelectorAll('.ios-time-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      openTimeWheelModal(Number(btn.dataset.daytime));
    });
  });

  // Mesocycle week switcher in Settings (so Miquel/Anna can see or adjust phase)
  const meso = getMesocycleInfo();
  const mesoLabel = document.getElementById('settings-meso-label');
  const mesoSwitcher = document.getElementById('settings-meso-switcher');
  if (mesoLabel && mesoSwitcher) {
    mesoLabel.textContent = `Ciclo ${meso.cycleNumber} · Semana ${meso.weekObj.week} de 4 (${meso.weekObj.name})`;
    mesoSwitcher.innerHTML = MESOCYCLE_WEEKS.map(
      (w, idx) => `
      <button type="button" class="meso-step ${idx === meso.weekIndex ? 'current' : ''}" data-mesowk="${idx}" style="cursor:pointer;font-family:inherit;">
        ${w.shortLabel} ${w.icon}
      </button>`
    ).join('');
    mesoSwitcher.querySelectorAll('button').forEach((btn) => {
      btn.addEventListener('click', () => setMesocycleWeek(Number(btn.dataset.mesowk)));
    });
  }

  // Equipment
  const equipWrap = document.getElementById('equip-grid');
  equipWrap.innerHTML = EQUIPMENT_OPTIONS.map((eq) => {
    const selected = state.equipment.includes(eq.id);
    return `
      <button class="equip-toggle ${selected ? 'selected' : ''}" data-eq="${eq.id}">
        <span>${eq.icon}</span>
        <span>${eq.label}</span>
      </button>
    `;
  }).join('');

  equipWrap.querySelectorAll('button').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.eq;
      if (state.equipment.includes(id)) {
        if (state.equipment.length === 1) {
          showToast('Deja al menos 1 opción de material');
          return;
        }
        state.equipment = state.equipment.filter((x) => x !== id);
      } else {
        state.equipment.push(id);
      }
      saveState();
      renderSettingsPlan();
      renderTodayView();
    });
  });

  document.getElementById('toggle-elbow').checked = state.elbowProtection;
}

function generateIcsReminders() {
  const weekMap = getWeeklyScheduleMap();
  const sorted = getSortedTrainingDays();
  const now = new Date();
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Annas Training//iOS Reminders//ES',
    'CALSCALE:GREGORIAN',
    'X-WR-CALNAME:Anna\'s Training'
  ];

  sorted.forEach((dId) => {
    const dObj = DAYS_OF_WEEK.find((x) => x.id === dId);
    const info = weekMap[dId];
    const [hh, mm] = (info.time || '18:00').split(':').map(Number);

    // Find next occurrence of this weekday
    const nextDate = new Date(now);
    const diff = (dId - now.getDay() + 7) % 7;
    nextDate.setDate(now.getDate() + diff);
    nextDate.setHours(hh, mm, 0, 0);

    const endDate = new Date(nextDate.getTime() + 35 * 60000);
    const fmt = (dt) =>
      `${dt.getFullYear()}${String(dt.getMonth() + 1).padStart(2, '0')}${String(dt.getDate()).padStart(2, '0')}T${String(dt.getHours()).padStart(2, '0')}${String(dt.getMinutes()).padStart(2, '0')}00`;

    lines.push(
      'BEGIN:VEVENT',
      `UID:annas-training-${dObj.ics}@annastraining.local`,
      `DTSTART:${fmt(nextDate)}`,
      `DTEND:${fmt(endDate)}`,
      `RRULE:FREQ=WEEKLY;BYDAY=${dObj.ics}`,
      `SUMMARY:🌿 Anna's Training — ${info.blueprint.name}`,
      `DESCRIPTION:${info.blueprint.summary} (Codo protegido). ¡30 min y listo!`,
      'BEGIN:VALARM',
      'TRIGGER:-PT15M',
      'ACTION:DISPLAY',
      'DESCRIPTION:¡En 15 min toca entrenar, Anna! 🌿💪',
      'END:VALARM',
      'BEGIN:VALARM',
      'TRIGGER:PT0M',
      'ACTION:DISPLAY',
      'DESCRIPTION:¡Hora de entrenar! Pon la tele y dale al play 💪',
      'END:VALARM',
      'END:VEVENT'
    );
  });

  lines.push('END:VCALENDAR');
  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'Annas_Training_Recordatorios.ics';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  showToast('Recordatorios descargados para iPhone 🔔');
}

// --- MIS MEDIDAS + RULETA GIGANTE APPLE iOS ---
function renderMeasurements() {
  Object.keys(BODY_METRICS_CONFIG).forEach((key) => {
    const cfg = BODY_METRICS_CONFIG[key];
    const el = document.getElementById(`val-${key}`);
    if (!el) return;
    const val = state.measurements[key];
    if (val === undefined || val === null) {
      el.textContent = key === 'peso_kg' ? '— kg' : key === 'grasa_pct' ? '— %' : '—';
    } else {
      el.textContent = `${Number(val).toFixed(1).replace('.', ',')} ${cfg.unit}`;
    }
  });

  const updEl = document.getElementById('measures-updated');
  if (state.measurementsUpdatedAt) {
    const dt = new Date(state.measurementsUpdatedAt);
    updEl.textContent = `Último registro: ${dt.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })} · Toca una zona para actualizar.`;
  }
}

function mountDualWheel({ title, sep, unit, valsA, valsB, initialA, initialB, formatLabelA, formatLabelB, formatReadout, saveBtnText }) {
  wheelValA = initialA;
  wheelValB = initialB;

  document.getElementById('wheelTitle').textContent = title;
  document.querySelector('.wheel-sep').textContent = sep;
  document.getElementById('wheelUnit').textContent = unit;
  document.getElementById('btnSaveWheel').textContent = saveBtnText;

  const colA = document.getElementById('wheelColA');
  const colB = document.getElementById('wheelColB');

  colA.innerHTML = valsA.map((v) => `<div class="wheel-item" data-v="${v}">${formatLabelA ? formatLabelA(v) : v}</div>`).join('');
  colB.innerHTML = valsB.map((v) => `<div class="wheel-item" data-v="${v}">${formatLabelB ? formatLabelB(v) : v}</div>`).join('');

  const itemH = 44;

  function syncReadout() {
    document.getElementById('wheelReadout').textContent = formatReadout(wheelValA, wheelValB);
    colA.querySelectorAll('.wheel-item').forEach((el) => el.classList.toggle('active', Number(el.dataset.v) === wheelValA));
    colB.querySelectorAll('.wheel-item').forEach((el) => el.classList.toggle('active', Number(el.dataset.v) === wheelValB));
  }

  function bindWheel(col, values, setter) {
    col.onscroll = () => {
      const idx = Math.round(col.scrollTop / itemH);
      const clamped = Math.max(0, Math.min(values.length - 1, idx));
      setter(values[clamped]);
      syncReadout();
    };
    col.querySelectorAll('.wheel-item').forEach((el, idx) => {
      el.addEventListener('click', () => {
        col.scrollTo({ top: idx * itemH, behavior: 'smooth' });
      });
    });
  }

  bindWheel(colA, valsA, (v) => { wheelValA = v; });
  bindWheel(colB, valsB, (v) => { wheelValB = v; });

  document.getElementById('wheelModal').classList.add('open');

  requestAnimationFrame(() => {
    const idxA = Math.max(0, valsA.indexOf(wheelValA));
    const idxB = Math.max(0, valsB.indexOf(wheelValB));
    colA.scrollTop = idxA * itemH;
    colB.scrollTop = idxB * itemH;
    syncReadout();
  });
}

function openWheelModal(measureKey) {
  const cfg = BODY_METRICS_CONFIG[measureKey];
  if (!cfg) return;
  activeWheelMode = 'measure';
  activeMeasureKey = measureKey;
  activeTimeDayId = null;

  const existing = state.measurements[measureKey];
  let initA = cfg.defaultA;
  let initB = cfg.defaultB;
  if (existing !== undefined && existing !== null) {
    initA = Math.floor(existing);
    initB = Math.round((existing - initA) * 10);
  }

  const valsA = [];
  for (let i = cfg.minA; i <= cfg.maxA; i++) valsA.push(i);
  const valsB = [];
  for (let j = 0; j <= cfg.maxB; j += cfg.stepB) valsB.push(j);

  mountDualWheel({
    title: cfg.label,
    sep: ',',
    unit: cfg.unit,
    valsA,
    valsB,
    initialA: initA,
    initialB: initB,
    formatReadout: (a, b) => `${a},${b} ${cfg.unit}`,
    saveBtnText: 'Guardar medida'
  });
}

function openTimeWheelModal(dayId) {
  const dObj = DAYS_OF_WEEK.find((x) => x.id === dayId);
  if (!dObj) return;
  activeWheelMode = 'time';
  activeTimeDayId = dayId;
  activeMeasureKey = null;

  const current = state.dayTimes[dayId] || '18:00';
  const [hh, mm] = current.split(':').map(Number);
  const snappedMin = Math.round((isNaN(mm) ? 0 : mm) / 5) * 5 % 60;

  const valsA = [];
  for (let h = 6; h <= 22; h++) valsA.push(h);
  const valsB = [];
  for (let m = 0; m < 60; m += 5) valsB.push(m);

  mountDualWheel({
    title: `Hora del ${dObj.name}`,
    sep: ':',
    unit: 'h',
    valsA,
    valsB,
    initialA: valsA.includes(hh) ? hh : 18,
    initialB: valsB.includes(snappedMin) ? snappedMin : 0,
    formatLabelA: (v) => String(v).padStart(2, '0'),
    formatLabelB: (v) => String(v).padStart(2, '0'),
    formatReadout: (a, b) => `${String(a).padStart(2, '0')}:${String(b).padStart(2, '0')} h`,
    saveBtnText: 'Guardar hora'
  });
}

function closeWheelModal() {
  document.getElementById('wheelModal').classList.remove('open');
  activeWheelMode = null;
  activeMeasureKey = null;
  activeTimeDayId = null;
}

// --- NAVIGATION & GLOBAL LISTENERS ---
function initApp() {
  // Bottom tabs
  const tabBtns = document.querySelectorAll('.tab-btn');
  const tabViews = document.querySelectorAll('.tab-view');
  tabBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.tab;
      tabBtns.forEach((b) => b.classList.toggle('active', b === btn));
      tabViews.forEach((v) => v.classList.toggle('active', v.id === `tab-${target}`));
      if (target === 'today') renderTodayView();
      if (target === 'progress') renderProgressView();
      if (target === 'settings') {
        renderSettingsPlan();
        renderMeasurements();
      }
    });
  });

  // Settings subtabs (Plan y Avisos | Mis Medidas)
  document.querySelectorAll('#settings-subtabs .segmented-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sub = btn.dataset.sub;
      document.querySelectorAll('#settings-subtabs .segmented-btn').forEach((b) => b.classList.toggle('active', b === btn));
      document.querySelectorAll('.sub-panel').forEach((p) => p.classList.toggle('active', p.id === `sub-${sub}`));
      if (sub === 'medidas') renderMeasurements();
    });
  });

  // Dismissible Nudge Modal
  const closeNudge = () => {
    nudgeDismissed = true;
    document.getElementById('nudgeModal').classList.remove('open');
  };
  document.getElementById('btnCloseNudge').addEventListener('click', closeNudge);
  document.getElementById('nudgeModal').addEventListener('click', (e) => {
    if (e.target.id === 'nudgeModal') closeNudge();
  });

  // Spotify playlist URL input in Settings
  const spotifyInput = document.getElementById('input-spotify-url');
  if (spotifyInput) {
    spotifyInput.value = state.spotifyUrl || '';
    spotifyInput.addEventListener('change', (e) => {
      state.spotifyUrl = e.target.value.trim();
      saveState();
      renderTodayView();
      showToast('Playlist de Spotify guardada 🎵');
    });
  }

  // Monthly calendar navigation
  document.getElementById('cal-prev').addEventListener('click', () => {
    calMonth--;
    if (calMonth < 0) { calMonth = 11; calYear--; }
    renderProgressView();
  });
  document.getElementById('cal-next').addEventListener('click', () => {
    calMonth++;
    if (calMonth > 11) { calMonth = 0; calYear++; }
    renderProgressView();
  });

  // Elbow protection toggle
  document.getElementById('toggle-elbow').addEventListener('change', (e) => {
    state.elbowProtection = e.target.checked;
    saveState();
    renderTodayView();
    showToast(state.elbowProtection ? 'Modo Codo protegido activo 🛡️' : 'Filtro de codo desactivado');
  });

  // Export .ics reminders
  document.getElementById('btn-export-ics').addEventListener('click', generateIcsReminders);

  // Body measurement pins & tiles -> Giant Wheel Modal
  document.querySelectorAll('[data-measure]').forEach((el) => {
    el.addEventListener('click', () => openWheelModal(el.dataset.measure));
  });

  document.getElementById('closeWheelModal').addEventListener('click', closeWheelModal);
  document.getElementById('wheelModal').addEventListener('click', (e) => {
    if (e.target.id === 'wheelModal') closeWheelModal();
  });

  document.getElementById('btnSaveWheel').addEventListener('click', () => {
    if (activeWheelMode === 'measure' && activeMeasureKey) {
      const val = Number(`${wheelValA}.${wheelValB}`);
      state.measurements[activeMeasureKey] = val;
      state.measurementsUpdatedAt = new Date().toISOString();
      saveState();
      renderMeasurements();
      closeWheelModal();
      playBeep(820, 0.12);
      showToast('Medida guardada 🌿');
    } else if (activeWheelMode === 'time' && activeTimeDayId !== null) {
      const timeStr = `${String(wheelValA).padStart(2, '0')}:${String(wheelValB).padStart(2, '0')}`;
      state.dayTimes[activeTimeDayId] = timeStr;
      saveState();
      renderSettingsPlan();
      renderTodayView();
      closeWheelModal();
      playBeep(820, 0.12);
      showToast(`Hora guardada: ${timeStr} ⏰`);
    }
  });

  renderTodayView();
  renderProgressView();
  renderSettingsPlan();
  renderMeasurements();
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

initApp();
