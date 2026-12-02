// Tastenweise – Klavier lernen am echten Instrument
import { KEYS, keyById, STAGES, stageById, noteName, octaveName, staffPlace, fingerFor, randomNote, midi, fromDia } from './music.js';
import { renderStaff, renderSequence } from './notation.js';
import { renderKeyboard, keyboardRange } from './keyboard.js';
import { initAudio, playNote, audioReady } from './audio.js';
import { KLANG_STAGES, klangStageById, klangTask, klangKeyboardSpan } from './klang.js';
import { initPlayer, piecesView, playerView, openPiece, playerClick, playerInput, playerKey, leavePlayer } from './player.js';
import { FINGER_STAGES, fingerStageById, fingerTask, fingerKeyboardSpan, CROSS_COLOR } from './finger.js';

export const VERSION = '0.4';
const ROUND = 20;
const roundFor = (m, st) => (m === 'finger' && st.id >= 3 ? 7 : ROUND);
const MIX = { id: 'mix', acc: 0, label: 'gemischte Tonarten' };
const app = document.getElementById('app');

// ---------- Speicher ----------
const store = {
  get(k, def) { try { const v = localStorage.getItem('tw.' + k); return v ? JSON.parse(v) : def; } catch { return def; } },
  set(k, v) { try { localStorage.setItem('tw.' + k, JSON.stringify(v)); } catch { /* egal */ } },
};
let results = store.get('results', {});

// ---------- Hilfen ----------
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const icon = {
  back: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>',
  eye: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  speaker: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/></svg>',
  x: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  check: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>',
  staff: '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M2 6h20M2 10h20M2 14h20M2 18h20"/><ellipse cx="12" cy="12" rx="3.2" ry="2.3" fill="currentColor"/></svg>',
  chord: '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M2 4h20M2 9h20M2 14h20M2 19h20"/><ellipse cx="12" cy="19" rx="3" ry="2.1" fill="currentColor"/><ellipse cx="12" cy="14" rx="3" ry="2.1" fill="currentColor"/><ellipse cx="12" cy="9" rx="3" ry="2.1" fill="currentColor"/></svg>',
  hand: '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M7 21V11M10 21V5M13 21V4M16 21V6M19 21v-8"/><path d="M5 21h16"/></svg>',
  play: '<svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>',
};
const HAND_NOTE_COLOR = { R: '#2F6FDB', L: '#C9650F' };

// ---------- Lernwege ----------
function lesenTask(s, stage, key, prev) {
  const clef = s.system === 'grand' ? (Math.random() < 0.5 ? 'treble' : 'bass') : s.system;
  const n = randomNote(clef, stage, key, prev && prev.notes[0].clef === clef ? prev.notes[0].n : null);
  const hand = clef === 'treble' ? 'R' : 'L';
  const finger = fingerFor(n, clef, stage);
  const name = noteName(n);
  return {
    id: `${clef}${midi(n)}`, system: s.system, notes: [{ n, clef, hand, finger }],
    name, label: name, sub: octaveName(n),
    detail: `${staffPlace(n, clef)} im ${clef === 'treble' ? 'Violin' : 'Bass'}schlüssel`,
    chips: [{ hand, text: `${hand === 'R' ? 'Rechte' : 'Linke'} Hand${finger ? ' · Finger ' + finger : ''}` }],
    short: name,
  };
}

const MODES = {
  lesen: {
    title: 'Noten lesen', stages: STAGES, stageById,
    defaults: { system: 'grand', stage: 1, key: 'C', auto: 0, names: false, fingers: true, play: 'chord', layer: 'low' },
    makeTask: lesenTask,
    span(s, st) {
      const r = s.system === 'treble' ? st.treble : s.system === 'bass' ? st.bass : [Math.min(st.treble[0], st.bass[0]), Math.max(st.treble[1], st.bass[1])];
      return [midi(fromDia(r[0])), midi(fromDia(r[1]))];
    },
    prompt: 'Spiel diese Note am Klavier.',
    fingerLabel: 'Fingersatz zeigen (nur Stufe 1)',
  },
  klang: {
    title: 'Zusammenklänge', stages: KLANG_STAGES, stageById: klangStageById,
    defaults: { system: 'treble', stage: 1, key: 'C', scope: 'basic', auto: 0, names: false, fingers: true, hints: true, play: 'both', layer: 'low' },
    makeTask: (s, st, key) => klangTask(s, st, key),
    span: klangKeyboardSpan,
    prompt: 'Greif diesen Zusammenklang.',
    fingerLabel: 'Fingersatz zeigen',
  },
  finger: {
    title: 'Fingersatz', stages: FINGER_STAGES, stageById: fingerStageById,
    defaults: { system: 'treble', stage: 1, key: 'C', scope: 'basic', auto: 0, names: false, fingers: true, hints: true, play: 'chord', layer: 'low' },
    makeTask: (s, st, key) => fingerTask(s, st, key),
    span: fingerKeyboardSpan,
    prompt: 'Spiel mit dem richtigen Fingersatz.',
    fingerLabel: 'Alle Finger in der Lösung zeigen',
  },
};

const SCOPE_TEXT = {
  klang: { basic: 'Intervalle: Terz, Quinte, Oktave · Dreiklänge: Stufen I, IV und V.', all: 'Alle Intervalle von der Sekunde bis zur Oktave · alle leitereigenen Dreiklänge.' },
  finger: { basic: 'Lagen auf Stufe I und V · Lagenwechsel um eine Quarte oder Quinte · Tonleitern aufwärts.', all: 'Lagen auf allen Stufen · Lagenwechsel in allen Abständen · Tonleitern auf- und abwärts.' },
};

let mode = 'lesen';
const settingsOf = (m) => ({ ...MODES[m].defaults, ...store.get(m, {}) });
let settings = settingsOf(mode);
function useMode(m) { mode = m; settings = settingsOf(m); }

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

function seg(name, options, value, disabled = false) {
  return `<div class="seg ${disabled ? 'disabled' : ''}" role="group">` + options.map(([v, label]) =>
    `<button type="button" data-set="${name}" data-val="${v}" aria-pressed="${String(v) === String(value)}" ${disabled ? 'disabled' : ''}>${label}</button>`).join('') + `</div>`;
}
function toggle(name, label, value) {
  return `<button type="button" class="toggle" data-toggle="${name}" aria-pressed="${value}"><span class="knob"></span>${label}</button>`;
}

// ---------- Startseite ----------
function lastResult(m) {
  const s = settingsOf(m);
  const r = results[`${m}-${s.stage}`];
  return r ? `Zuletzt: ${r.pct} % richtig (Stufe ${s.stage})` : 'Noch nicht geübt';
}
function playedFoot() {
  const n = Object.keys(results).filter((k) => k.startsWith('play-')).length;
  return n ? `${n} Stück${n > 1 ? 'e' : ''} bis zum Ende gespielt` : 'Noch kein Stück gespielt';
}
function homeView() {
  const tile = (o) => `
    <${o.mode || o.go ? 'button type="button" ' + (o.mode ? 'data-mode="' + o.mode + '"' : 'data-go="' + o.go + '"') : 'div aria-disabled="true"'} class="tile ${o.dark ? 'dark' : ''} ${o.mode || o.go ? '' : 'soon'}">
      <span class="tile-icon">${o.icon}</span>
      <span class="tile-title">${o.title}</span>
      <span class="tile-text">${o.text}</span>
      <span class="tile-foot">${o.foot}</span>
    </${o.mode || o.go ? 'button' : 'div'}>`;
  return `
  <header class="bar"><div class="brand">Tastenweise<span>Klavier lernen am echten Instrument</span></div><span class="ver">Version ${VERSION}</span></header>
  <main class="home">
    <div class="home-head">
      <div><h1>Was übst du heute?</h1>
      <p class="muted">iPad aufs Notenpult, spielen am Klavier – die App zeigt danach die Lösung und spielt sie vor.</p></div>
      <div class="hands"><span class="chip rh">Rechte Hand</span><span class="chip lh">Linke Hand</span></div>
    </div>
    <div class="tiles">
      ${tile({ mode: 'lesen', icon: icon.staff, title: 'Noten lesen', text: 'Eine Note erscheint, du spielst sie, dann Auflösung mit Taste, Namen und Klang.', foot: lastResult('lesen') })}
      ${tile({ mode: 'klang', icon: icon.chord, title: 'Zusammenklänge', text: 'Intervalle, Dreiklänge und Umkehrungen als Notenbild erkennen und greifen – erst eine Hand, dann beide.', foot: lastResult('klang') })}
      ${tile({ mode: 'finger', icon: icon.hand, title: 'Fingersatz', text: 'Fünftonlage, Lagenwechsel, Tonleitern mit Daumenuntersatz – erst eine Hand, dann beide.', foot: lastResult('finger') })}
      ${tile({ go: 'pieces', icon: icon.play, title: 'Mitspielen', text: 'Kurze Stücke mit Cursor. Die App spielt auf Wunsch die andere Hand mit.', foot: playedFoot(), dark: true })}
    </div>
    <p class="hint">Fußpedal: ein Bluetooth-Blätterpedal in den iPad-Einstellungen koppeln. <b>Rechts</b> = auflösen bzw. „richtig“, <b>links</b> = „daneben“.</p>
  </main>`;
}

// ---------- Einstellungen ----------
function setupView() {
  const M = MODES[mode];
  const st = M.stageById(settings.stage);
  const forcedGrand = (mode === 'klang' || mode === 'finger') && st.id === 4;
  const playOpts = mode === 'klang'
    ? [['off', 'Aus'], ['chord', 'Zusammen'], ['both', 'Zusammen + gebrochen']]
    : [['off', 'Aus'], ['chord', 'An']];
  return `
  <header class="bar"><button type="button" class="icon-btn" data-go="home" aria-label="Zurück">${icon.back}</button><div class="brand small">${M.title}</div><span></span></header>
  <main class="setup">
    <section><h2>Stufe</h2>${seg('stage', M.stages.map((s) => [s.id, `${s.id} · ${s.title}`]), settings.stage)}<p class="muted">${esc(st.text)}</p></section>
    <section><h2>Notensystem</h2>${seg('system', [['treble', 'Violinschlüssel'], ['bass', 'Bassschlüssel'], ['grand', 'Beide (großes System)']], forcedGrand ? 'grand' : settings.system, forcedGrand)}
      ${forcedGrand ? '<p class="muted">Stufe 4 nutzt immer das große System.</p>' : (settings.system === 'grand' && mode !== 'lesen' ? '<p class="muted">Die Aufgaben wechseln zufällig zwischen rechter und linker Hand.</p>' : '')}</section>
    ${mode !== 'lesen' ? `<section><h2>Umfang</h2>${seg('scope', [['basic', 'Grundlagen'], ['all', 'Alles']], settings.scope)}<p class="muted">${SCOPE_TEXT[mode][settings.scope]}</p></section>` : ''}
    <section><h2>Tonart</h2>${seg('key', KEYS.map((k) => [k.id, `${k.label}<small>${k.minor}</small>`]).concat([['mix', 'Gemischt<small>alle sieben</small>']]), settings.key)}</section>
    <section><h2>Automatisch auflösen</h2>${seg('auto', [[0, 'Aus'], [3, 'nach 3 s'], [5, 'nach 5 s'], [8, 'nach 8 s']], settings.auto)}</section>
    <section><h2>Lösung vorspielen</h2>${seg('play', playOpts, settings.play)} ${seg('layer', [['low', 'Anschlag leise'], ['high', 'Anschlag kräftig']], settings.layer)}</section>
    <section><h2>Hilfen</h2><div class="toggles">
      ${toggle('fingers', M.fingerLabel, settings.fingers)}
      ${mode === 'klang' ? toggle('hints', 'Erkennungs-Tipp zeigen', settings.hints) : ''}
      ${toggle('names', 'Namen auf allen weißen Tasten', settings.names)}
    </div></section>
    <div class="start-row"><span class="muted">${roundFor(mode, st)} Aufgaben · Was daneben war, kommt noch einmal.</span><button type="button" class="btn primary big" data-action="start">Los geht's</button></div>
  </main>`;
}

// ---------- Übung ----------
function newExercise() {
  const M = MODES[mode];
  const stage = M.stageById(settings.stage);
  const mix = settings.key === 'mix';
  const key = mix ? MIX : keyById(settings.key);
  const s = { ...settings };
  if ((mode === 'klang' || mode === 'finger') && stage.id === 4) s.system = 'grand';
  const round = roundFor(mode, stage);
  const shuffled = [...KEYS].sort(() => Math.random() - 0.5);
  const tasks = [];
  let prev = null;
  for (let i = 0; i < round; i++) {
    const k = mix ? (round <= KEYS.length ? shuffled[i % KEYS.length] : KEYS[Math.floor(Math.random() * KEYS.length)]) : key;
    let t = M.makeTask(s, stage, k, prev);
    for (let tries = 0; tries < 4 && prev && t.id === prev.id && !(mode === 'finger' && stage.id >= 3); tries++) t = M.makeTask(s, stage, k, prev);
    t.key = k;
    t.repeat = false;
    if (t.seq) t.notes = t.voices.flatMap((v) => v.notes.map((x) => ({ ...x, hand: v.hand, clef: v.clef })));
    tasks.push(t);
    prev = t;
  }
  const [lo, hi] = M.span(s, stage);
  ex = { mode, stage, key, round, system: s.system, tasks, i: 0, resolved: false, ok: 0, wrong: 0, firstOk: 0, missed: [], kb: keyboardRange(lo, hi, 2) };
}

const currentTask = () => ex.tasks[ex.i];
const fingersOn = (t) => settings.fingers && t.notes.some((x) => x.finger);

function playSeq(t, kind) {
  const dt = kind === 'slow' ? 0.85 : 0.45;
  t.voices.filter((v) => kind !== 'R' && kind !== 'L' ? true : v.hand === kind)
    .forEach((v) => v.notes.forEach((x, i) => playNote(midi(x.n), { when: i * dt, dur: dt * 1.6, layer: settings.layer, volume: 0.85 })));
}

function seqStaff(t) {
  const showAll = ex.resolved && settings.fingers;
  return renderSequence({
    system: t.system, key: t.key, aria: ex.resolved ? `Lösung: ${t.name}` : 'Aufgabe',
    voices: t.voices.map((v) => ({
      clef: v.clef, fingersBelow: v.hand === 'L',
      notes: v.notes.map((x) => ({
        n: x.n,
        color: ex.resolved ? HAND_NOTE_COLOR[v.hand] : null,
        finger: x.given || showAll || (ex.resolved && (x.cross || x.shift)) ? x.finger : '',
        fingerColor: ex.resolved && (x.cross || x.shift) ? CROSS_COLOR : null,
      })),
    })),
  });
}

function play(kind) {
  const t = currentTask();
  if (t.seq) { playSeq(t, kind === 'arp' ? 'slow' : kind); return; }
  const notes = kind === 'R' || kind === 'L' ? t.notes.filter((x) => x.hand === kind) : t.notes;
  const sorted = [...notes].sort((a, b) => midi(a.n) - midi(b.n));
  const layer = settings.layer;
  if (kind === 'arp') sorted.forEach((x, i) => playNote(midi(x.n), { when: i * 0.38, dur: 2.2 - i * 0.2, layer }));
  else sorted.forEach((x) => playNote(midi(x.n), { dur: 2.2, layer, volume: sorted.length > 2 ? 0.75 : 0.9 }));
}

function exerciseView() {
  const t = currentTask();
  const st = ex.stage;
  const showF = fingersOn(t);
  const multi = t.notes.length > 1;
  const staffNotes = t.notes.map((x) => ex.resolved
    ? { n: x.n, clef: x.clef, color: HAND_NOTE_COLOR[x.hand], finger: showF ? x.finger : '', label: t.split && x.hand === 'L' ? noteName(x.n) : t.label }
    : { n: x.n, clef: x.clef });
  const staff = t.seq ? seqStaff(t) : renderStaff({ system: ex.system, key: t.key, notes: staffNotes, aria: ex.resolved ? `Lösung: ${t.name}` : 'Aufgabe' });
  const seen = new Set();
  const marks = ex.resolved ? t.notes.filter((x) => { const m = midi(x.n); if (seen.has(m)) return false; seen.add(m); return true; })
    .map((x) => ({ midi: midi(x.n), hand: x.hand, finger: showF ? x.finger : '', label: noteName(x.n) })) : [];
  const kb = renderKeyboard({ lo: ex.kb.lo, hi: ex.kb.hi, names: settings.names, marks });

  const total = ex.tasks.length;
  const showTip = ex.resolved && t.hint && settings.hints;
  const chips = (t.chips || []).map((c) => `<span class="chip ${c.hand === 'R' ? 'rh' : 'lh'}">${esc(showF ? c.text : c.text.replace(/ · (Finger )?[\d-]+$/, ''))}</span>`).join('');
  const listen = multi
    ? `<div class="listen"><button type="button" class="pill" data-action="play-all">${icon.speaker}${t.seq ? 'Vorspielen' : 'Zusammen'}</button><button type="button" class="pill" data-action="play-arp">${t.seq ? 'Langsam' : 'Gebrochen'}</button>${t.split ? '<button type="button" class="pill" data-action="play-R">Nur rechts</button><button type="button" class="pill" data-action="play-L">Nur links</button>' : ''}</div>`
    : '';
  const action = ex.resolved ? `
    <div class="solution">
      <div class="sol-name ${t.name.length > 7 ? 'long' : ''}">${esc(t.name)}</div>
      <div class="sol-text"><b>${esc(t.sub)}</b>${t.detail ? `<span>${esc(t.detail)}</span>` : ''}
        <div class="chips">${chips}</div>
        ${multi ? listen : ''}
      </div>
      <div class="sol-buttons">
        ${multi ? '' : `<button type="button" class="btn" data-action="play-all">${icon.speaker}<span>Anhören</span></button>`}
        <button type="button" class="btn outline" data-action="wrong">${icon.x}<span>Daneben</span></button>
        <button type="button" class="btn primary" data-action="right"><span class="ok-ico">${icon.check}</span><span>Richtig</span></button>
      </div>
    </div>` : `
    <div class="prompt">
      <div><p class="prompt-title">${MODES[ex.mode].prompt}</p>
      <p class="muted">${t.info ? esc(t.info) + ' – dann auflösen.' : 'Dann auflösen – per Tipp oder mit dem rechten Pedal.'}</p></div>
      <button type="button" class="btn primary big resolve" data-action="resolve">${icon.eye}<span>Auflösen</span>${settings.auto ? `<i class="timer" style="animation-duration:${settings.auto}s"></i>` : ''}</button>
    </div>`;

  return `
  <header class="bar">
    <button type="button" class="icon-btn" data-action="quit" aria-label="Übung beenden">${icon.back}</button>
    <div class="brand small">${MODES[ex.mode].title}<span>Stufe ${st.id} · ${esc(st.title)} · ${esc(ex.key.label)}</span></div>
    <div class="score"><span>Aufgabe <b>${Math.min(ex.i + 1, total)}</b> / ${total}${t.repeat ? ' <em>Wiederholung</em>' : ''}</span><span class="ok">✓ ${ex.ok}</span><span class="no">↺ ${ex.wrong}</span></div>
  </header>
  <main class="exercise">
    <div class="staff-card ${showTip ? 'with-tip' : ''}"><div class="staff-svg">${staff}</div>${showTip ? `<div class="tip"><b>${ex.mode === 'finger' ? 'Tipp' : 'Erkennen'}</b>${esc(t.hint)}</div>` : ''}</div>
    ${action}
    <div class="kb ${ex.resolved ? '' : 'dim'}">${kb}</div>
  </main>`;
}

function resolve() {
  if (!ex || ex.resolved) return;
  ex.resolved = true;
  clearTimeout(autoTimer);
  render();
  if (settings.play === 'off') return;
  play('all');
  if (settings.play === 'both' && !currentTask().seq && currentTask().notes.length > 1) setTimeout(() => { if (ex && ex.resolved) play('arp'); }, 1700);
}

function answer(right) {
  if (!ex || !ex.resolved) return;
  const t = currentTask();
  if (right) { ex.ok++; if (!t.repeat) ex.firstOk++; }
  else {
    ex.wrong++;
    if (!ex.missed.some((m) => m.id === t.id)) ex.missed.push(t);
    const at = Math.min(ex.i + 4, ex.tasks.length);
    ex.tasks.splice(at, 0, { ...t, repeat: true });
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
  const pct = Math.round((ex.firstOk / ex.round) * 100);
  results[`${ex.mode}-${ex.stage.id}`] = { pct, date: new Date().toISOString().slice(0, 10) };
  store.set('results', results);
  ex.pct = pct;
  releaseWake();
  setScreen('result');
}

function resultView() {
  const msg = ex.pct >= 90 ? 'Sehr sicher!' : ex.pct >= 70 ? 'Gut – noch ein bisschen Übung.' : 'Dranbleiben – es wird jedes Mal leichter.';
  const missed = ex.missed.map((t) => `<span class="chip ${t.notes[t.notes.length - 1].hand === 'R' ? 'rh' : 'lh'}">${esc(t.short)}</span>`).join('');
  const what = ex.mode === 'lesen' ? 'Noten' : 'Aufgaben';
  return `
  <header class="bar"><button type="button" class="icon-btn" data-go="home" aria-label="Zur Startseite">${icon.back}</button><div class="brand small">${MODES[ex.mode].title} · Ergebnis</div><span></span></header>
  <main class="result">
    <div class="result-card">
      <div class="pct">${ex.pct} %</div>
      <p class="result-msg">${msg}</p>
      <p class="muted">${ex.firstOk} von ${ex.round} ${what} beim ersten Mal richtig · Stufe ${ex.stage.id} · ${esc(ex.key.label)}</p>
      ${missed ? `<div class="missed"><span class="muted">Daneben waren:</span>${missed}</div>` : ''}
      <div class="result-buttons"><button type="button" class="btn outline" data-go="setup">Einstellungen</button><button type="button" class="btn primary big" data-action="start">Nochmal üben</button></div>
    </div>
  </main>`;
}

// ---------- Rendering & Ereignisse ----------
function render() {
  app.innerHTML = screen === 'home' ? homeView() : screen === 'setup' ? setupView() : screen === 'exercise' ? exerciseView()
    : screen === 'pieces' ? piecesView() : screen === 'player' ? playerView() : resultView();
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
  if (!b || b.disabled) return;
  if (screen === 'player' && playerClick(b)) return;
  if (b.dataset.piece) { openPiece(b.dataset.piece); setScreen('player'); requestWake(); return; }
  if (b.dataset.mode) { useMode(b.dataset.mode); setScreen('setup'); return; }
  if (b.dataset.go) { if (b.dataset.go === 'home') { releaseWake(); leavePlayer(); } setScreen(b.dataset.go); return; }
  if (b.dataset.set) {
    const k = b.dataset.set, v = b.dataset.val;
    settings[k] = ['stage', 'auto'].includes(k) ? Number(v) : v;
    store.set(mode, settings); render(); return;
  }
  if (b.dataset.toggle) { const k = b.dataset.toggle; settings[k] = !settings[k]; store.set(mode, settings); render(); return; }
  switch (b.dataset.action) {
    case 'start': newExercise(); setScreen('exercise'); requestWake(); armAuto(); break;
    case 'resolve': resolve(); break;
    case 'play-all': play('all'); break;
    case 'play-arp': play('arp'); break;
    case 'play-R': play('R'); break;
    case 'play-L': play('L'); break;
    case 'right': answer(true); break;
    case 'wrong': answer(false); break;
    case 'quit': releaseWake(); setScreen('setup'); break;
    default: break;
  }
});

// Fußpedal / Tastatur: rechts = auflösen bzw. richtig, links = daneben
const RIGHT_KEYS = ['ArrowRight', 'PageDown', 'ArrowDown', ' ', 'Enter'];
const LEFT_KEYS = ['ArrowLeft', 'PageUp', 'ArrowUp'];
app.addEventListener('input', (e) => { if (screen === 'player') playerInput(e.target); });

document.addEventListener('keydown', (e) => {
  if (screen === 'player') {
    if (RIGHT_KEYS.includes(e.key)) { e.preventDefault(); ensureAudio(); playerKey(true); }
    else if (LEFT_KEYS.includes(e.key)) { e.preventDefault(); playerKey(false); }
    return;
  }
  if (screen !== 'exercise' || !ex) return;
  if (RIGHT_KEYS.includes(e.key)) { e.preventDefault(); ex.resolved ? answer(true) : resolve(); }
  else if (LEFT_KEYS.includes(e.key)) { e.preventDefault(); if (ex.resolved) answer(false); }
});

// Einstellungen aus Version 0.1 übernehmen
(() => {
  const old = store.get('lesen', null);
  if (old && 'sound' in old) { old.play = old.sound ? 'chord' : 'off'; delete old.sound; store.set('lesen', old); if (mode === 'lesen') settings = settingsOf('lesen'); }
})();

initPlayer({
  render, esc, icon, results, store,
  saveResults: () => store.set('results', results),
  go: (name) => setScreen(name),
  layer: () => store.get('playLayer', 'low'),
});

render();

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').catch(() => { /* offline-Modus nicht verfügbar */ });
}
