// Lernweg "Mitspielen": Stückliste, Notenzeile mit Cursor, Schritt- und Tempo-Modus.
import { PIECES, PLAY_LEVELS, pieceById } from './pieces.js';
import { renderLine, lineCount, barsPerLine } from './score.js';
import { keyById, midi } from './music.js';
import { playNoteAt, audioNow, clickAt, audioReady, playNote } from './audio.js';

let P = null;            // aktueller Spielzustand
let hooks = null;        // { render, store, esc, icon, results, saveResults, layer }

export function initPlayer(h) { hooks = h; }

// ---------- Stückliste ----------
export function piecesView() {
  const { esc, icon, results } = hooks;
  const groups = PLAY_LEVELS.map((lv) => {
    const cards = PIECES.filter((p) => p.level === lv.id).map((p) => {
      const done = results[`play-${p.id}`];
      const hands = Object.keys(p.voices).length === 2 ? 'beide Hände' : p.voices.R ? 'rechte Hand' : 'linke Hand';
      return `<button type="button" class="piece" data-piece="${p.id}">
        <span class="piece-title">${esc(p.title)}</span>
        <span class="piece-by">${esc(p.by)}</span>
        <span class="piece-meta">${keyById(p.key).label} · ${p.time[0]}/${p.time[1]} · ${p.bars} Takte · ${hands}</span>
        ${done ? `<span class="piece-done">✓ gespielt ${esc(done.date.split('-').reverse().join('.'))}</span>` : ''}
      </button>`;
    }).join('');
    return `<section class="level"><h2>Stufe ${lv.id} · ${esc(lv.title)}</h2><p class="muted">${esc(lv.text)}</p><div class="pieces">${cards}</div></section>`;
  }).join('');
  return `
  <header class="bar"><button type="button" class="icon-btn" data-go="home" aria-label="Zurück">${icon.back}</button><div class="brand small">Mitspielen<span>${PIECES.length} Stücke</span></div><span></span></header>
  <main class="setup">${groups}<p class="muted">„Tastenweise“ = für diese App geschrieben. Volkslieder und Beethoven sind gemeinfrei.</p></main>`;
}

// ---------- Spieler ----------
export function openPiece(id) {
  const piece = pieceById(id);
  const saved = hooks.store.get('play-' + id, {});
  const both = Object.keys(piece.voices).length === 2;
  P = {
    piece,
    mode: saved.mode || 'step',
    bpm: saved.bpm || piece.tempo,
    metro: saved.metro ?? true,
    loop: false,
    hands: saved.hands || (both ? { R: 'me', L: 'app' } : { R: 'me', L: 'me' }),
    cursor: null, line: 0, playing: false,
    onsets: [...new Set(Object.values(piece.voices).flat().map((e) => e.t))].sort((a, b) => a - b),
  };
}
const savePrefs = () => hooks.store.set('play-' + P.piece.id, { mode: P.mode, bpm: P.bpm, metro: P.metro, hands: P.hands });
export const playerActive = () => !!P;

function scoreSvg() {
  return renderLine(P.piece, P.line, P.cursor, P.hands, keyById(P.piece.key));
}

export function playerView() {
  const { esc, icon } = hooks;
  const p = P.piece;
  const lines = lineCount(p);
  const bar = P.cursor == null ? 1 : Math.floor(P.cursor / p.barLen) + 1;
  const handSeg = (h) => `<div class="hand-row"><span class="hand-label"><i class="dot ${h === 'R' ? 'rh' : 'lh'}"></i>${h === 'R' ? 'Rechte' : 'Linke'} Hand</span>
    <div class="seg" role="group">${[['me', 'Ich spiele'], ['app', 'App spielt'], ['mute', 'Stumm']].map(([v, l]) =>
      `<button type="button" data-hand="${h}" data-val="${v}" aria-pressed="${P.hands[h] === v}">${l}</button>`).join('')}</div></div>`;
  const main = P.mode === 'step'
    ? `<button type="button" class="btn primary big" data-p="step">${icon.play}<span>${P.cursor == null ? 'Start' : 'Weiter'}</span></button>`
    : `<button type="button" class="btn primary big" data-p="toggle">${P.playing ? '<span class="pause-ico"></span><span>Pause</span>' : icon.play + '<span>Abspielen</span>'}</button>`;
  return `
  <header class="bar">
    <button type="button" class="icon-btn" data-p="back" aria-label="Zur Stückliste">${icon.back}</button>
    <div class="brand small">${esc(p.title)}<span>${esc(p.by)} · ${keyById(p.key).label} · ${p.time[0]}/${p.time[1]}</span></div>
    <div class="score"><span>Takt <b id="bar-no">${bar}</b> / ${p.bars}</span><span>Zeile <b id="line-no">${P.line + 1}</b> / ${lines}</span></div>
  </header>
  <main class="exercise player">
    <div class="staff-card"><div class="staff-svg" id="score">${scoreSvg()}</div></div>
    <div class="controls">
      ${main}
      <div class="seg" role="group">
        <button type="button" data-p="mode" data-val="step" aria-pressed="${P.mode === 'step'}">Schritt für Schritt</button>
        <button type="button" data-p="mode" data-val="tempo" aria-pressed="${P.mode === 'tempo'}">Im Tempo</button>
      </div>
      ${P.mode === 'tempo' ? `<label class="tempo">Tempo <input type="range" min="40" max="140" step="2" value="${P.bpm}" data-range="bpm"><b id="bpm">${P.bpm}</b></label>
      <button type="button" class="toggle" data-p="metro" aria-pressed="${P.metro}"><span class="knob"></span>Metronom</button>
      <button type="button" class="toggle" data-p="loop" aria-pressed="${P.loop}"><span class="knob"></span>Zeile wiederholen</button>` : ''}
      <button type="button" class="btn" data-p="restart">Von vorn</button>
    </div>
    <div class="hands-grid">${Object.keys(p.voices).map(handSeg).join('')}</div>
    <p class="hint">${P.mode === 'step'
      ? 'Rechtes Pedal (oder „Weiter“): nächster Schritt – die App spielt dabei die Hände mit „App spielt“. Linkes Pedal: zurück zum Taktanfang.'
      : 'Rechtes Pedal: Abspielen / Pause. Linkes Pedal: zurück zum Anfang der Zeile. Vor dem Start zählt die App einen Takt vor.'}</p>
  </main>`;
}

function updateScore() {
  const el = document.getElementById('score');
  if (!el) return;
  el.innerHTML = scoreSvg();
  const b = document.getElementById('bar-no'), l = document.getElementById('line-no');
  if (b) b.textContent = P.cursor == null ? 1 : Math.floor(P.cursor / P.piece.barLen) + 1;
  if (l) l.textContent = P.line + 1;
}

function setCursor(beat) {
  P.cursor = beat;
  if (beat != null) P.line = Math.floor(Math.floor(beat / P.piece.barLen + 1e-9) / barsPerLine());
  updateScore();
}

function soundAt(onset) {
  Object.entries(P.piece.voices).forEach(([h, evs]) => {
    if (P.hands[h] !== 'app') return;
    evs.filter((e) => Math.abs(e.t - onset) < 1e-6 && !e.rest).forEach((e) => {
      const dur = Math.max(0.6, e.d * 0.55);
      e.notes.forEach((n) => playNote(midi(n), { dur, layer: hooks.layer() }));
    });
  });
}

// ---- Schritt-Modus ----
function step(dir) {
  const o = P.onsets;
  if (dir > 0) {
    if (P.cursor == null) { setCursor(o[0]); soundAt(o[0]); hooks.render(); return; }
    const i = o.findIndex((t) => t > P.cursor + 1e-6);
    if (i < 0) { finished(); return; }
    setCursor(o[i]); soundAt(o[i]);
  } else {
    if (P.cursor == null) return;
    const barStart = Math.floor(P.cursor / P.piece.barLen + 1e-9) * P.piece.barLen;
    const target = P.cursor - barStart < 1e-6 ? Math.max(0, barStart - P.piece.barLen) : barStart;
    const t = o.find((x) => x >= target - 1e-6);
    setCursor(t); soundAt(t);
  }
}

// ---- Tempo-Modus ----
const spb = () => 60 / P.bpm;
function lineBounds() {
  const s = P.line * barsPerLine() * P.piece.barLen;
  return [s, Math.min(P.piece.bars, (P.line + 1) * barsPerLine()) * P.piece.barLen];
}

function start(tries = 0) {
  if (!audioReady()) { if (tries < 30) setTimeout(() => start(tries + 1), 300); return; }
  const lb = lineBounds();
  let from = P.cursor == null ? 0 : Math.floor(P.cursor / P.piece.barLen + 1e-9) * P.piece.barLen;
  if (P.loop) from = lb[0];
  const countIn = P.piece.barLen;
  const now = audioNow() + 0.12;
  for (let i = 0; i < countIn; i++) clickAt(now + i * spb(), i === 0);
  P.startCtx = now + countIn * spb();
  P.startBeat = from;
  P.schedPos = from;
  P.playing = true;
  setCursor(from);
  P.timer = setInterval(schedule, 40);
  P.raf = requestAnimationFrame(frame);
  hooks.render();
}

function stop(render = true) {
  if (!P) return;
  P.playing = false;
  clearInterval(P.timer); cancelAnimationFrame(P.raf);
  P.timer = null;
  if (render) hooks.render();
}

function endBeat() { return P.loop ? lineBounds()[1] : P.piece.bars * P.piece.barLen; }

function schedule() {
  const horizon = (audioNow() - P.startCtx) / spb() + P.startBeat + 0.3 / spb();
  let guard = 0;
  while (P.schedPos < horizon && guard++ < 64) {
    const end = endBeat();
    if (P.schedPos >= end - 1e-6) {
      if (P.loop) { // Zeile wiederholen: Zeitachse verschieben
        const [s] = lineBounds();
        P.startCtx += (end - P.startBeat) * spb();
        P.startBeat = s;
        P.schedPos = s;
        continue;
      }
      return;
    }
    const b = P.schedPos;
    const at = P.startCtx + (b - P.startBeat) * spb();
    if (P.metro && Math.abs(b - Math.round(b)) < 1e-6) clickAt(at, Math.abs((b % P.piece.barLen)) < 1e-6);
    Object.entries(P.piece.voices).forEach(([h, evs]) => {
      if (P.hands[h] !== 'app') return;
      evs.filter((e) => Math.abs(e.t - b) < 1e-6 && !e.rest).forEach((e) => {
        e.notes.forEach((n) => playNoteAt(midi(n), at, e.d * spb() * 0.92, hooks.layer(), 0.9));
      });
    });
    // nächster Zeitpunkt: nächster Schlag oder nächster Einsatz
    const nextOnset = P.onsets.find((t) => t > b + 1e-6);
    const nextBeat = Math.floor(b + 1e-6) + 1;
    P.schedPos = Math.min(nextBeat, nextOnset ?? Infinity, end);
  }
}

function frame() {
  if (!P || !P.playing) return;
  const beat = (audioNow() - P.startCtx) / spb() + P.startBeat;
  if (!P.loop && beat >= endBeat()) { stop(false); finished(); return; }
  if (beat >= P.startBeat - 1e-6) {
    const cur = [...P.onsets].reverse().find((t) => t <= beat + 1e-6) ?? 0;
    if (cur !== P.cursor) setCursor(cur);
  }
  P.raf = requestAnimationFrame(frame);
}

function finished() {
  hooks.results[`play-${P.piece.id}`] = { date: new Date().toISOString().slice(0, 10) };
  hooks.saveResults();
  P.cursor = null; P.line = 0;
  hooks.render();
  const t = document.getElementById('loading');
  if (t) { t.hidden = false; t.textContent = 'Geschafft – Stück bis zum Ende gespielt!'; setTimeout(() => { t.hidden = true; }, 2500); }
}

// ---------- Ereignisse ----------
export function playerClick(b) {
  if (b.dataset.hand) { P.hands[b.dataset.hand] = b.dataset.val; savePrefs(); hooks.render(); return true; }
  const a = b.dataset.p;
  if (!a) return false;
  switch (a) {
    case 'back': stop(false); P = null; hooks.go('pieces'); break;
    case 'step': step(1); break;
    case 'toggle': P.playing ? stop() : start(); break;
    case 'mode': stop(false); P.mode = b.dataset.val; savePrefs(); hooks.render(); break;
    case 'metro': P.metro = !P.metro; savePrefs(); hooks.render(); break;
    case 'loop': P.loop = !P.loop; hooks.render(); break;
    case 'restart': stop(false); P.cursor = null; P.line = 0; hooks.render(); break;
    default: return false;
  }
  return true;
}

export function playerInput(el) {
  if (el.dataset.range !== 'bpm') return;
  const nb = +el.value;
  if (P.playing) { // Zeitachse an der aktuellen Stelle neu verankern
    const now = audioNow();
    const beat = (now - P.startCtx) / spb() + P.startBeat;
    if (beat > P.startBeat) { P.startBeat = beat; P.startCtx = now; }
  }
  P.bpm = nb;
  const t = document.getElementById('bpm'); if (t) t.textContent = nb;
  savePrefs();
}

export function playerKey(dirRight) {
  if (!P) return;
  if (P.mode === 'step') step(dirRight ? 1 : -1);
  else if (dirRight) { P.playing ? stop() : start(); }
  else { stop(false); setCursor(lineBounds()[0]); hooks.render(); }
}

export function leavePlayer() { if (P) stop(false); P = null; }

// Drehen des iPads: Zeilenlänge ändert sich
if (typeof window !== 'undefined') {
  let lastBpl = barsPerLine();
  window.addEventListener('resize', () => {
    if (!P || barsPerLine() === lastBpl) return;
    lastBpl = barsPerLine();
    if (P.cursor != null) P.line = Math.floor(Math.floor(P.cursor / P.piece.barLen + 1e-9) / lastBpl);
    else P.line = 0;
    hooks.render();
  });
}
