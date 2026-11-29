// Tastenweise – Klavier lernen am echten Instrument
import { KEYS, keyById, STAGES, stageById, noteName, octaveName, staffPlace, fingerFor, randomNote, midi, sameNote, fromDia } from './music.js';
import { renderStaff } from './notation.js';
import { renderKeyboard, keyboardRange } from './keyboard.js';
import { initAudio, playNote, audioReady } from './audio.js';

export const VERSION = '0.1';
const ROUND = 20;
const app = document.getElementById('app');

// ---------- Speicher ----------
const store = {
  get(k, def) { try { const v = localStorage.getItem('tw.' + k); return v ? JSON.parse(v) : def; } catch { return def; } },
  set(k, v) { try { localStorage.setItem('tw.' + k, JSON.stringify(v)); } catch { /* egal */ } },
};
const DEFAULTS = { system: 'grand', stage: 1, key: 'C', auto: 0, names: false, fingers: true, sound: true, layer: 'low' };
let settings = { ...DEFAULTS, ...store.get('lesen', {}) };
let results = store.get('results', {});

// ---------- Hilfen ----------
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const icon = {
  back: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>',
  eye: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  speaker: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/></svg>',
  x: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  check: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>',
  staff: '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M2 6h20M2 10h20M2 14h20M2 18h20"/><ellipse cx="12" cy="12" rx="3.2" ry="2.3" fill="currentColor"/></svg>',
  chord: '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M2 4h20M2 9h20M2 14h20M2 19h20"/><ellipse cx="12" cy="19" rx="3" ry="2.1" fill="currentColor"/><ellipse cx="12" cy="14" rx="3" ry="2.1" fill="currentColor"/><ellipse cx="12" cy="9" rx="3" ry="2.1" fill="currentColor"/></svg>',
  hand: '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M7 21V11M10 21V5M13 21V4M16 21V6M19 21v-8"/><path d="M5 21h16"/></svg>',
  play: '<svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>',
};

let screen = 'home';
let ex = null;          // laufende Übung
let autoTimer = null;
let wakeLock = null;

function setScreen(name) {
  screen = name;
  clearTimeout(autoTimer);
  render();
  window.scrollTo(0, 0);
}

function seg(name, options, value) {
  return `<div class="seg" role="group">` + options.map(([v, label]) =>
    `<button type="button" data-set="${name}" data-val="${v}" aria-pressed="${String(v) === String(value)}">${label}</button>`).join('') + `</div>`;
}
function toggle(name, label, value) {
  return `<button type="button" class="toggle" data-toggle="${name}" aria-pressed="${value}"><span class="knob"></span>${label}</button>`;
}

// ---------- Startseite ----------
function homeView() {
  const r = results[`lesen-${settings.stage}`];
  const last = r ? `Zuletzt: ${r.pct} % richtig (Stufe ${settings.stage})` : 'Noch nicht geübt';
  const tile = (o) => `
    <${o.href ? 'button type="button" data-go="' + o.href + '"' : 'div aria-disabled="true"'} class="tile ${o.dark ? 'dark' : ''} ${o.href ? '' : 'soon'}">
      <span class="tile-icon">${o.icon}</span>
      <span class="tile-title">${o.title}</span>
      <span class="tile-text">${o.text}</span>
      <span class="tile-foot">${o.foot}</span>
    </${o.href ? 'button' : 'div'}>`;
  return `
  <header class="bar"><div class="brand">Tastenweise<span>Klavier lernen am echten Instrument</span></div><span class="ver">Version ${VERSION}</span></header>
  <main class="home">
    <div class="home-head">
      <div><h1>Was übst du heute?</h1>
      <p class="muted">iPad aufs Notenpult, spielen am Klavier – die App zeigt danach die Lösung und spielt sie vor.</p></div>
      <div class="hands"><span class="chip rh">Rechte Hand</span><span class="chip lh">Linke Hand</span></div>
    </div>
    <div class="tiles">
      ${tile({ href: 'setup', icon: icon.staff, title: 'Noten lesen', text: 'Eine Note erscheint, du spielst sie, dann Auflösung mit Taste, Namen und Klang.', foot: last })}
      ${tile({ icon: icon.chord, title: 'Zusammenklänge', text: 'Intervalle, Dreiklänge und Umkehrungen als Notenbild erkennen und greifen.', foot: 'Kommt als Nächstes' })}
      ${tile({ icon: icon.hand, title: 'Fingersatz', text: 'Fünftonlage, Lagenwechsel, Tonleitern mit Daumenuntersatz.', foot: 'In Vorbereitung' })}
      ${tile({ icon: icon.play, title: 'Mitspielen', text: 'Kurze Stücke mit Cursor. Die App spielt auf Wunsch die andere Hand mit.', foot: 'In Vorbereitung', dark: true })}
    </div>
    <p class="hint">Fußpedal: ein Bluetooth-Blätterpedal in den iPad-Einstellungen koppeln. <b>Rechts</b> = auflösen bzw. „richtig“, <b>links</b> = „daneben“.</p>
  </main>`;
}

// ---------- Einstellungen für "Noten lesen" ----------
function setupView() {
  const st = stageById(settings.stage);
  return `
  <header class="bar"><button type="button" class="icon-btn" data-go="home" aria-label="Zurück">${icon.back}</button><div class="brand small">Noten lesen</div><span></span></header>
  <main class="setup">
    <section><h2>Notensystem</h2>${seg('system', [['treble', 'Violinschlüssel'], ['bass', 'Bassschlüssel'], ['grand', 'Beide (großes System)']], settings.system)}</section>
    <section><h2>Stufe</h2>${seg('stage', STAGES.map((s) => [s.id, `${s.id} · ${s.title}`]), settings.stage)}<p class="muted">${esc(st.text)}</p></section>
    <section><h2>Tonart</h2>${seg('key', KEYS.map((k) => [k.id, `${k.label}<small>${k.minor}</small>`]), settings.key)}</section>
    <section><h2>Automatisch auflösen</h2>${seg('auto', [[0, 'Aus'], [3, 'nach 3 s'], [5, 'nach 5 s'], [8, 'nach 8 s']], settings.auto)}</section>
    <section><h2>Hilfen</h2><div class="toggles">
      ${toggle('fingers', 'Fingersatz zeigen (Stufe 1)', settings.fingers)}
      ${toggle('names', 'Namen auf allen weißen Tasten', settings.names)}
      ${toggle('sound', 'Lösung vorspielen', settings.sound)}
    </div>
    ${seg('layer', [['low', 'Anschlag leise'], ['high', 'Anschlag kräftig']], settings.layer)}</section>
    <div class="start-row"><span class="muted">${ROUND} Aufgaben · Was daneben war, kommt noch einmal.</span><button type="button" class="btn primary big" data-action="start">Los geht's</button></div>
  </main>`;
}

// ---------- Übung ----------
function newExercise() {
  const stage = stageById(settings.stage), key = keyById(settings.key);
  const tasks = [];
  let prev = null;
  for (let i = 0; i < ROUND; i++) {
    const clef = settings.system === 'grand' ? (Math.random() < 0.5 ? 'treble' : 'bass') : settings.system;
    const n = randomNote(clef, stage, key, prev && prev.clef === clef ? prev.n : null);
    tasks.push({ n, clef, repeat: false });
    prev = { n, clef };
  }
  ex = { stage, key, tasks, i: 0, resolved: false, ok: 0, wrong: 0, firstOk: 0, missed: [] };
}

function currentTask() { return ex.tasks[ex.i]; }

function exerciseView() {
  const t = currentTask();
  const st = ex.stage;
  const hand = t.clef === 'treble' ? 'R' : 'L';
  const showFinger = settings.fingers && st.fingers;
  const finger = showFinger ? fingerFor(t.n, t.clef, st) : '';
  const name = noteName(t.n);
  const note = ex.resolved
    ? { n: t.n, clef: t.clef, color: hand === 'R' ? '#2F6FDB' : '#C9650F', finger, label: name }
    : { n: t.n, clef: t.clef };
  const staff = renderStaff({ system: settings.system, key: ex.key, notes: [note], aria: ex.resolved ? `Lösung: ${name}` : 'Aufgabe: eine Note' });

  const [lo, hi] = [st.treble, st.bass];
  const range = settings.system === 'treble' ? lo : settings.system === 'bass' ? hi : [Math.min(lo[0], hi[0]), Math.max(lo[1], hi[1])];
  const kr = keyboardRange(midi(fromDia(range[0])), midi(fromDia(range[1])), 2);
  const kb = renderKeyboard({ lo: kr.lo, hi: kr.hi, names: settings.names,
    marks: ex.resolved ? [{ midi: midi(t.n), hand, finger, label: name }] : [] });

  const total = ex.tasks.length;
  const action = ex.resolved ? `
    <div class="solution">
      <div class="sol-name">${esc(name)}</div>
      <div class="sol-text"><b>${octaveName(t.n)}</b><span>${staffPlace(t.n, t.clef)} im ${t.clef === 'treble' ? 'Violin' : 'Bass'}schlüssel</span>
        <span class="chip ${hand === 'R' ? 'rh' : 'lh'}">${hand === 'R' ? 'Rechte' : 'Linke'} Hand${finger ? ' · Finger ' + finger : ''}</span></div>
      <div class="sol-buttons">
        <button type="button" class="btn" data-action="listen">${icon.speaker}<span>Anhören</span></button>
        <button type="button" class="btn outline" data-action="wrong">${icon.x}<span>Daneben</span></button>
        <button type="button" class="btn primary" data-action="right"><span class="ok-ico">${icon.check}</span><span>Richtig</span></button>
      </div>
    </div>` : `
    <div class="prompt">
      <div><p class="prompt-title">Spiel diese Note am Klavier.</p>
      <p class="muted">Dann auflösen – per Tipp oder mit dem rechten Pedal.</p></div>
      <button type="button" class="btn primary big resolve" data-action="resolve">${icon.eye}<span>Auflösen</span>${settings.auto ? `<i class="timer" style="animation-duration:${settings.auto}s"></i>` : ''}</button>
    </div>`;

  return `
  <header class="bar">
    <button type="button" class="icon-btn" data-action="quit" aria-label="Übung beenden">${icon.back}</button>
    <div class="brand small">Noten lesen<span>Stufe ${st.id} · ${esc(st.title)} · ${esc(ex.key.label)}</span></div>
    <div class="score"><span>Aufgabe <b>${Math.min(ex.i + 1, total)}</b> / ${total}${t.repeat ? ' <em>Wiederholung</em>' : ''}</span><span class="ok">✓ ${ex.ok}</span><span class="no">↺ ${ex.wrong}</span></div>
  </header>
  <main class="exercise">
    <div class="staff-card">${staff}</div>
    ${action}
    <div class="kb ${ex.resolved ? '' : 'dim'}">${kb}</div>
  </main>`;
}

function resolve() {
  if (!ex || ex.resolved) return;
  ex.resolved = true;
  clearTimeout(autoTimer);
  render();
  if (settings.sound) playNote(midi(currentTask().n), { dur: 2.2, layer: settings.layer });
}

function answer(right) {
  if (!ex || !ex.resolved) return;
  const t = currentTask();
  if (right) { ex.ok++; if (!t.repeat) ex.firstOk++; }
  else {
    ex.wrong++;
    if (!ex.missed.some((m) => sameNote(m.n, t.n))) ex.missed.push({ n: t.n, clef: t.clef });
    const at = Math.min(ex.i + 4, ex.tasks.length);
    ex.tasks.splice(at, 0, { n: t.n, clef: t.clef, repeat: true });
  }
  ex.i++;
  ex.resolved = false;
  if (ex.i >= ex.tasks.length) { finish(); return; }
  render();
  armAuto();
}

function armAuto() {
  clearTimeout(autoTimer);
  if (screen === 'exercise' && settings.auto && ex && !ex.resolved) autoTimer = setTimeout(resolve, settings.auto * 1000);
}

function finish() {
  const pct = Math.round((ex.firstOk / ROUND) * 100);
  results[`lesen-${ex.stage.id}`] = { pct, date: new Date().toISOString().slice(0, 10) };
  store.set('results', results);
  ex.pct = pct;
  releaseWake();
  setScreen('result');
}

function resultView() {
  const msg = ex.pct >= 90 ? 'Sehr sicher!' : ex.pct >= 70 ? 'Gut – noch ein bisschen Übung.' : 'Dranbleiben – es wird jedes Mal leichter.';
  const missed = ex.missed.map((m) => `<span class="chip ${m.clef === 'treble' ? 'rh' : 'lh'}">${esc(noteName(m.n))}</span>`).join('');
  return `
  <header class="bar"><button type="button" class="icon-btn" data-go="home" aria-label="Zur Startseite">${icon.back}</button><div class="brand small">Noten lesen · Ergebnis</div><span></span></header>
  <main class="result">
    <div class="result-card">
      <div class="pct">${ex.pct} %</div>
      <p class="result-msg">${msg}</p>
      <p class="muted">${ex.firstOk} von ${ROUND} Noten beim ersten Mal richtig · Stufe ${ex.stage.id} · ${esc(ex.key.label)}</p>
      ${missed ? `<div class="missed"><span class="muted">Daneben waren:</span>${missed}</div>` : ''}
      <div class="result-buttons"><button type="button" class="btn outline" data-go="setup">Einstellungen</button><button type="button" class="btn primary big" data-action="start">Nochmal üben</button></div>
    </div>
  </main>`;
}

// ---------- Rendering & Ereignisse ----------
function render() {
  app.innerHTML = screen === 'home' ? homeView() : screen === 'setup' ? setupView() : screen === 'exercise' ? exerciseView() : resultView();
}

async function requestWake() {
  try { if ('wakeLock' in navigator && !wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); } } catch { /* nicht unterstützt */ }
}
function releaseWake() { try { wakeLock && wakeLock.release(); } catch { /* egal */ } wakeLock = null; }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && screen === 'exercise') requestWake(); });

function ensureAudio() {
  if (audioReady()) return;
  const el = document.getElementById('loading');
  initAudio((p) => { if (el) { el.hidden = p >= 1; el.textContent = `Klavierklang wird geladen … ${Math.round(p * 100)} %`; } })
    .catch(() => { if (el) { el.hidden = false; el.textContent = 'Klavierklang konnte nicht geladen werden.'; } });
}

app.addEventListener('click', (e) => {
  ensureAudio();
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.go) { if (b.dataset.go === 'home') releaseWake(); setScreen(b.dataset.go); return; }
  if (b.dataset.set) {
    const k = b.dataset.set, v = b.dataset.val;
    settings[k] = ['stage', 'auto'].includes(k) ? Number(v) : v;
    store.set('lesen', settings); render(); return;
  }
  if (b.dataset.toggle) { const k = b.dataset.toggle; settings[k] = !settings[k]; store.set('lesen', settings); render(); return; }
  switch (b.dataset.action) {
    case 'start': newExercise(); setScreen('exercise'); requestWake(); armAuto(); break;
    case 'resolve': resolve(); break;
    case 'listen': playNote(midi(currentTask().n), { dur: 2.2, layer: settings.layer }); break;
    case 'right': answer(true); break;
    case 'wrong': answer(false); break;
    case 'quit': releaseWake(); setScreen('setup'); break;
    default: break;
  }
});

// Fußpedal / Tastatur: rechts = auflösen bzw. richtig, links = daneben
const RIGHT_KEYS = ['ArrowRight', 'PageDown', 'ArrowDown', ' ', 'Enter'];
const LEFT_KEYS = ['ArrowLeft', 'PageUp', 'ArrowUp'];
document.addEventListener('keydown', (e) => {
  if (screen !== 'exercise' || !ex) return;
  if (RIGHT_KEYS.includes(e.key)) { e.preventDefault(); ex.resolved ? answer(true) : resolve(); }
  else if (LEFT_KEYS.includes(e.key)) { e.preventDefault(); if (ex.resolved) answer(false); }
});

render();

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').catch(() => { /* offline-Modus nicht verfügbar */ });
}
