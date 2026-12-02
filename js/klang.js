// Lernweg "Zusammenklänge": Intervalle, Dreiklänge, Umkehrungen, beide Hände.
import { dia, midi, fromDia, alterInKey, noteName } from './music.js';

const d = (step, oct) => oct * 7 + step;
const TONIC = { C: 0, G: 4, D: 1, A: 5, F: 3, B: 6, Es: 2 };

// Bereiche für Akkorde (diatonischer Index, inklusive)
const RANGE = { treble: [d(0, 4), d(5, 5)], bass: [d(2, 2), d(0, 4)] }; // rechts c′–a″, links E–c′

export const KLANG_STAGES = [
  { id: 1, title: 'Intervalle', text: 'Zwei Töne in einer Hand – von der Sekunde bis zur Oktave. Grundlagen: Terz, Quinte, Oktave.' },
  { id: 2, title: 'Dreiklänge', text: 'Dreiklänge in Grundstellung („Schneemann“) in einer Hand. Grundlagen: Stufen I, IV, V der Tonart.' },
  { id: 3, title: 'Umkehrungen', text: 'Dreiklänge in Grundstellung, 1. und 2. Umkehrung in einer Hand.' },
  { id: 4, title: 'Beide Hände', text: 'Links der Grundton, rechts der Dreiklang in einer Umkehrung – im großen System.' },
];
export const klangStageById = (id) => KLANG_STAGES.find((s) => s.id === id) || KLANG_STAGES[0];

const INTERVAL_NAMES = ['Prime', 'Sekunde', 'Terz', 'Quarte', 'Quinte', 'Sexte', 'Septime', 'Oktave'];
const INTERVAL_QUALITY = {
  1: { 1: 'kleine', 2: 'große' }, 2: { 3: 'kleine', 4: 'große' }, 3: { 5: 'reine', 6: 'übermäßige' },
  4: { 6: 'verminderte', 7: 'reine' }, 5: { 8: 'kleine', 9: 'große' }, 6: { 10: 'kleine', 11: 'große' }, 7: { 12: 'reine' },
};
const INTERVAL_HINT = {
  1: 'Linie und Zwischenraum direkt nebeneinander – die Noten stehen versetzt.',
  2: 'Beide auf Linien oder beide in Zwischenräumen, direkt übereinander.',
  3: 'Eine Note auf der Linie, eine im Zwischenraum, mit einer Lücke dazwischen.',
  4: 'Beide auf Linien (oder in Zwischenräumen), genau eine Linie dazwischen.',
  5: 'Linie und Zwischenraum, weit auseinander – eine Stufe mehr als die Quinte.',
  6: 'Beide auf Linien (oder Zwischenräumen) mit zwei Linien dazwischen – fast eine Oktave.',
  7: 'Gleicher Tonname: eine Note auf der Linie, eine im Zwischenraum.',
};
const INV_NAME = ['Grundstellung', '1. Umkehrung', '2. Umkehrung'];
const INV_HINT = [
  'Schneemann: alle drei auf Linien oder alle in Zwischenräumen – der Grundton ist unten.',
  'Unten eine Terz, oben die Lücke (Quarte) – der Grundton liegt oben.',
  'Unten die Lücke (Quarte), oben eine Terz – der Grundton liegt in der Mitte.',
];
// Fingersätze: [Grundstellung, 1. Umk., 2. Umk.] von unten nach oben
const TRIAD_FINGERS = { R: [['1', '3', '5'], ['1', '2', '5'], ['1', '3', '5']], L: [['5', '3', '1'], ['5', '3', '1'], ['5', '2', '1']] };

function inKey(di, key) { const n = fromDia(di); n.alter = alterInKey(n.step, key); return n; }

// Name einer Tonhöhe ohne Oktave, z. B. "fis", "es", "b"
function pcName(n) { return noteName({ ...n, oct: 3 }); }
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

function triadQuality(root, third, fifth) {
  const pc = (x) => (((midi(x) - midi(root)) % 12) + 12) % 12;
  const t = pc(third), f = pc(fifth);
  if (t === 4 && f === 7) return 'Dur';
  if (t === 3 && f === 7) return 'Moll';
  if (t === 3 && f === 6) return 'vermindert';
  return 'übermäßig';
}
function chordName(root, quality) {
  const base = pcName(root);
  return quality === 'Dur' ? `${cap(base)}-Dur` : `${base}-${quality === 'Moll' ? 'Moll' : quality}`;
}

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const hands = (system) => (system === 'grand' ? pick(['treble', 'bass']) : system);
const handOf = (clef) => (clef === 'treble' ? 'R' : 'L');

function noteList(notes) { return notes.map((x) => noteName(x.n)).join(' – '); }
function fingerList(notes) { return notes.map((x) => x.finger).filter(Boolean).join('-'); }

// ----- Aufgaben -----
function intervalTask(s, key) {
  const clef = hands(s.system);
  const hand = handOf(clef);
  const steps = s.scope === 'basic' ? [2, 4, 7] : [1, 2, 3, 4, 5, 6, 7];
  const k = pick(steps);
  const [lo, hi] = RANGE[clef];
  const low = inKey(lo + Math.floor(Math.random() * (hi - k - lo + 1)), key);
  const high = inKey(dia(low) + k, key);
  const semis = midi(high) - midi(low);
  const quality = (INTERVAL_QUALITY[k] || {})[semis] || '';
  const fUp = { 1: '2', 2: '3', 3: '4', 4: '5', 5: '5', 6: '5', 7: '5' }[k];
  const notes = hand === 'R'
    ? [{ n: low, clef, hand, finger: '1' }, { n: high, clef, hand, finger: fUp }]
    : [{ n: low, clef, hand, finger: fUp }, { n: high, clef, hand, finger: '1' }];
  return {
    id: `i${dia(low)}-${k}`, system: s.system, notes,
    name: INTERVAL_NAMES[k], label: INTERVAL_NAMES[k],
    sub: `${quality ? cap(quality) + ' ' : ''}${INTERVAL_NAMES[k]} · ${noteList(notes)}`,
    hint: INTERVAL_HINT[k],
    chips: [{ hand, text: `${hand === 'R' ? 'Rechte' : 'Linke'} Hand · Finger ${fingerList(notes)}` }],
    short: `${INTERVAL_NAMES[k]} ${noteName(low)}`,
  };
}

// Dreiklang auf Stufe deg in Umkehrung inv, Tonhöhen im Bereich
function placeTriad(deg, inv, clef, key) {
  const [lo, hi] = RANGE[clef];
  const rootStep = (TONIC[key.id] + deg) % 7;
  const options = [];
  for (let oct = 1; oct <= 6; oct++) {
    const r = d(rootStep, oct);
    const chord = [r, r + 2, r + 4];
    for (let i = 0; i < inv; i++) chord.push(chord.shift() + 7);
    if (chord[0] >= lo && chord[2] <= hi) options.push(chord);
  }
  if (!options.length) return null;
  const ch = pick(options);
  const notes = ch.map((x) => inKey(x, key));
  const rootIdx = (3 - inv) % 3; // Position des Grundtons von unten
  return { notes, root: notes[rootIdx], third: notes[(rootIdx + 1) % 3], fifth: notes[(rootIdx + 2) % 3] };
}

function triadTask(s, key, withInversions) {
  const clef = hands(s.system);
  const hand = handOf(clef);
  const degrees = s.scope === 'basic' ? [0, 3, 4] : [0, 1, 2, 3, 4, 5, 6];
  for (let tries = 0; tries < 30; tries++) {
    const deg = pick(degrees);
    const inv = withInversions ? pick([0, 1, 2]) : 0;
    const t = placeTriad(deg, inv, clef, key);
    if (!t) continue;
    const q = triadQuality(t.root, t.third, t.fifth);
    const name = chordName(t.root, q);
    const fingers = TRIAD_FINGERS[hand][inv];
    const notes = t.notes.map((n, i) => ({ n, clef, hand, finger: fingers[i] }));
    return {
      id: `t${dia(t.notes[0])}-${inv}`, system: s.system, notes, name, label: name,
      sub: `${INV_NAME[inv]} · ${noteList(notes)}`,
      hint: INV_HINT[inv],
      chips: [{ hand, text: `${hand === 'R' ? 'Rechte' : 'Linke'} Hand · Finger ${fingerList(notes)}` }],
      short: `${name}${inv ? ' ' + inv + '. Umk.' : ''}`,
    };
  }
  return intervalTask(s, key);
}

function twoHandTask(s, key) {
  const degrees = s.scope === 'basic' ? [0, 3, 4] : [0, 1, 2, 3, 4, 5];
  for (let tries = 0; tries < 30; tries++) {
    const deg = pick(degrees);
    const inv = pick([0, 1, 2]);
    const t = placeTriad(deg, inv, 'treble', key);
    if (!t) continue;
    const rootStep = (TONIC[key.id] + deg) % 7;
    const bassDia = d(rootStep, 3) <= d(4, 3) ? d(rootStep, 3) : d(rootStep, 2); // c–g klein, sonst groß
    const bass = inKey(bassDia, key);
    const q = triadQuality(t.root, t.third, t.fifth);
    const name = chordName(t.root, q);
    const rf = TRIAD_FINGERS.R[inv];
    const rh = t.notes.map((n, i) => ({ n, clef: 'treble', hand: 'R', finger: rf[i] }));
    const lh = [{ n: bass, clef: 'bass', hand: 'L', finger: '5' }];
    return {
      id: `b${dia(t.notes[0])}-${inv}-${bassDia}`, system: 'grand', notes: [...lh, ...rh], name, label: name,
      sub: `Rechts ${INV_NAME[inv]} · links Grundton ${noteName(bass)}`,
      hint: INV_HINT[inv],
      chips: [
        { hand: 'R', text: `Rechts: ${noteList(rh)} · ${fingerList(rh)}` },
        { hand: 'L', text: `Links: ${noteName(bass)} · 5` },
      ],
      short: `${name}${inv ? ' ' + inv + '. Umk.' : ''}`,
      split: true,
    };
  }
  return triadTask(s, key, true);
}

export function klangTask(s, stage, key) {
  if (stage.id === 1) return intervalTask(s, key);
  if (stage.id === 2) return triadTask(s, key, false);
  if (stage.id === 3) return triadTask(s, key, true);
  return twoHandTask(s, key);
}

/** Klaviatur-Bereich (MIDI) für die Einstellungen */
export function klangKeyboardSpan(s, stage) {
  if (stage.id === 4) return [midi(fromDia(d(0, 2))), midi(fromDia(d(6, 5)))];
  const r = s.system === 'treble' ? RANGE.treble : s.system === 'bass' ? RANGE.bass : [RANGE.bass[0], RANGE.treble[1]];
  return [midi(fromDia(r[0])), midi(fromDia(r[1]))];
}
