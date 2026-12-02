// Lernweg "Fingersatz": Fünftonlagen, Lagenwechsel, Tonleitern (eine und beide Hände).
import { dia, midi, fromDia, alterInKey, noteName } from './music.js';

const d = (step, oct) => oct * 7 + step;
const TONIC = { C: 0, G: 4, D: 1, A: 5, F: 3, B: 6, Es: 2 };
export const CROSS_COLOR = '#B8326A';

export const FINGER_STAGES = [
  { id: 1, title: 'Fünftonlage', text: 'Eine kurze Melodie, die Hand bleibt liegen: jeder Finger hat seine Taste. Der erste Finger ist angegeben.' },
  { id: 2, title: 'Lagenwechsel', text: 'Die Melodie wechselt einmal die Lage – finde die Stelle und den neuen Finger.' },
  { id: 3, title: 'Tonleiter', text: 'Die Dur-Tonleiter der Tonart über eine Oktave, mit Daumenuntersatz und Übersatz.' },
  { id: 4, title: 'Tonleiter, beide Hände', text: 'Beide Hände spielen die Tonleiter gleichzeitig im Oktavabstand – die Untersätze liegen an verschiedenen Stellen.' },
];
export const fingerStageById = (id) => FINGER_STAGES.find((s) => s.id === id) || FINGER_STAGES[0];

// Standard-Fingersätze aufwärts, eine Oktave (8 Töne)
const SCALE_FINGERS = {
  R: { C: '12312345', G: '12312345', D: '12312345', A: '12312345', F: '12341234', B: '21231234', Es: '31234123' },
  L: { C: '54321321', G: '54321321', D: '54321321', A: '54321321', F: '54321321', B: '32143213', Es: '32143213' },
};
const FINGER_NAMES = { 1: 'Daumen', 2: 'Zeigefinger', 3: 'Mittelfinger', 4: 'Ringfinger', 5: 'kleiner Finger' };

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const handOf = (clef) => (clef === 'treble' ? 'R' : 'L');
function inKey(di, key) { const n = fromDia(di); n.alter = alterInKey(n.step, key); return n; }
const handWord = (h) => (h === 'R' ? 'Rechte' : 'Linke');

// Lage: fünf Töne ab Grundton; rechts Daumen unten, links kleiner Finger unten
function lageRoot(deg, clef, key) {
  const step = (TONIC[key.id] + deg) % 7;
  if (clef === 'treble') return d(step, 4) <= d(1, 5) ? d(step, 4) : d(step, 3);  // c′ … d″
  return d(step, 3) <= d(2, 3) ? d(step, 3) : d(step, 2);                         // kleine Oktave c–e, sonst groß
}
const fingerInLage = (pos, hand) => String(hand === 'R' ? pos + 1 : 5 - pos);

function walk(len, start) {
  const seq = [start];
  while (seq.length < len) {
    const prev = seq[seq.length - 1];
    const moves = [-2, -1, 1, 2, 1, -1, 3, -3].filter((m) => prev + m >= 0 && prev + m <= 4);
    seq.push(prev + pick(moves));
  }
  return seq;
}

function lageName(rootDia, clef, key) {
  const n = inKey(rootDia, key);
  return clef === 'treble' ? `Daumen auf ${noteName(n)}` : `kleiner Finger auf ${noteName(n)}`;
}

function fiveFingerTask(s, key) {
  const clef = s.system === 'grand' ? pick(['treble', 'bass']) : s.system;
  const hand = handOf(clef);
  const degs = s.scope === 'basic' ? [0, 4] : [0, 1, 3, 4, 5];
  const deg = pick(degs);
  const root = lageRoot(deg, clef, key);
  let pos;
  do { pos = walk(6, Math.floor(Math.random() * 5)); } while (new Set(pos).size < 4);
  const notes = pos.map((p, i) => ({ n: inKey(root + p, key), finger: fingerInLage(p, hand), given: i === 0 }));
  const fingers = notes.map((x) => x.finger).join('-');
  return {
    seq: true, id: `f${clef}${root}-${pos.join('')}`, system: s.system,
    voices: [{ clef, hand, notes }],
    info: `Lage: ${lageName(root, clef, key)}`,
    name: 'Fünftonlage', label: '', sub: `${lageName(root, clef, key)} · Finger ${fingers}`,
    detail: 'Jeder Ton der Lage hat seinen festen Finger – die Hand bewegt sich nicht.',
    chips: [{ hand, text: `${handWord(hand)} Hand · ${fingers}` }],
    hint: '1 Daumen · 2 Zeigefinger · 3 Mittelfinger · 4 Ringfinger · 5 kleiner Finger',
    short: `Lage ${noteName(inKey(root, key))}`,
  };
}

function shiftTask(s, key) {
  const clef = s.system === 'grand' ? pick(['treble', 'bass']) : s.system;
  const hand = handOf(clef);
  for (let tries = 0; tries < 40; tries++) {
    const degA = pick([0, 1, 3, 4, 5]);
    const a = lageRoot(degA, clef, key);
    const dist = pick(s.scope === 'basic' ? [-3, 3, 4, -4] : [-5, -4, -3, -2, 2, 3, 4, 5]);
    const b = a + dist;
    const lim = clef === 'treble' ? [d(5, 3), d(2, 5)] : [d(2, 2), d(0, 4)];
    if (b < lim[0] || b > lim[1]) continue;
    let p1; do { p1 = walk(4, Math.floor(Math.random() * 5)); } while (new Set(p1).size < 3);
    let p2; do { p2 = walk(4, Math.floor(Math.random() * 5)); } while (new Set(p2).size < 3);
    const n1 = p1.map((p) => a + p), n2 = p2.map((p) => b + p);
    if (n1.concat(n2).some((x) => x < lim[0] - 2 || x > lim[1] + 2)) continue;
    // Der Wechsel muss nötig sein: erster Ton der 2. Gruppe liegt außerhalb der 1. Lage
    if (n2[0] >= a && n2[0] <= a + 4) continue;
    const notes = [
      ...p1.map((p, i) => ({ n: inKey(a + p, key), finger: fingerInLage(p, hand), given: i === 0 })),
      ...p2.map((p, i) => ({ n: inKey(b + p, key), finger: fingerInLage(p, hand), shift: i === 0 })),
    ];
    const first = notes[4];
    return {
      seq: true, id: `s${clef}${a}-${b}-${p1.join('')}${p2.join('')}`, system: s.system,
      voices: [{ clef, hand, notes }],
      info: `Beginn: ${lageName(a, clef, key)}`,
      name: 'Lagenwechsel', label: '',
      sub: `Wechsel beim 5. Ton: ${noteName(first.n)} mit Finger ${first.finger} (${FINGER_NAMES[first.finger]})`,
      detail: `Neue Lage: ${lageName(b, clef, key)}. Die Hand springt, ohne die Finger zu kreuzen.`,
      chips: [{ hand, text: `${handWord(hand)} Hand · ${notes.map((x) => x.finger).join('-')}` }],
      hint: 'Vor dem Wechsel schon nach der neuen Lage schauen – beim letzten Ton der alten Lage löst sich die Hand.',
      short: `Wechsel zu ${noteName(inKey(b, key))}`,
    };
  }
  return fiveFingerTask(s, key);
}

function scaleNotes(hand, key, down) {
  const step = TONIC[key.id];
  const start = hand === 'R' ? d(step, 4) : (step >= 4 ? d(step, 2) : d(step, 3));
  const f = SCALE_FINGERS[hand][key.id].split('');
  let notes = f.map((finger, i) => ({ n: inKey(start + i, key), finger }));
  if (down) notes = notes.concat(notes.slice(0, 7).reverse().map((x) => ({ ...x })));
  // Kreuzstellen markieren (Untersatz / Übersatz)
  const crossings = [];
  for (let i = 1; i < notes.length; i++) {
    const a = +notes[i - 1].finger, b = +notes[i].finger;
    const up = dia(notes[i].n) > dia(notes[i - 1].n);
    const natural = (hand === 'R') === up ? b > a : b < a;
    if (!natural) {
      notes[i].cross = true;
      const under = b === 1;
      crossings.push(`${under ? 'Daumen unter' : `${b} über den Daumen`} auf ${noteName(notes[i].n)}`);
    }
  }
  return { notes, crossings };
}

function scaleTask(s, key, both) {
  const down = s.scope === 'all';
  if (!both) {
    const clef = s.system === 'grand' ? pick(['treble', 'bass']) : s.system;
    const hand = handOf(clef);
    const sc = scaleNotes(hand, key, down);
    sc.notes[0].given = true;
    return {
      seq: true, id: `t${clef}${key.id}`, system: s.system,
      voices: [{ clef, hand, notes: sc.notes }],
      info: `${key.label} · ${handWord(hand)} Hand · ${down ? 'auf- und abwärts' : 'aufwärts'}`,
      name: key.label, label: '', sub: `Tonleiter ${hand === 'R' ? 'rechts' : 'links'} · Finger ${sc.notes.map((x) => x.finger).join(' ')}`,
      detail: sc.crossings.join(' · '),
      chips: [{ hand, text: `${handWord(hand)} Hand` }],
      hint: hand === 'R'
        ? 'Aufwärts geht der Daumen unter der Hand durch, abwärts greift der 3. oder 4. Finger über den Daumen.'
        : 'Aufwärts greift der 3. oder 4. Finger über den Daumen, abwärts geht der Daumen unter der Hand durch.',
      short: `${key.label} ${hand === 'R' ? 'rechts' : 'links'}`,
    };
  }
  const r = scaleNotes('R', key, down), l = scaleNotes('L', key, down);
  r.notes[0].given = true; l.notes[0].given = true;
  return {
    seq: true, id: `b${key.id}`, system: 'grand', split: true,
    voices: [{ clef: 'treble', hand: 'R', notes: r.notes }, { clef: 'bass', hand: 'L', notes: l.notes, fingersBelow: true }],
    info: `${key.label} · beide Hände · ${down ? 'auf- und abwärts' : 'aufwärts'}`,
    name: key.label, label: '', sub: 'Tonleiter mit beiden Händen',
    detail: `Rechts: ${r.crossings.join(', ')} · Links: ${l.crossings.join(', ')}`,
    chips: [{ hand: 'R', text: `Rechts ${r.notes.map((x) => x.finger).join(' ')}` }, { hand: 'L', text: `Links ${l.notes.map((x) => x.finger).join(' ')}` }],
    hint: 'Erst jede Hand einzeln langsam, dann zusammen. Die Daumen treffen sich auf dem Grundton.',
    short: `${key.label} beidhändig`,
  };
}

export function fingerTask(s, stage, key) {
  if (stage.id === 1) return fiveFingerTask(s, key);
  if (stage.id === 2) return shiftTask(s, key);
  if (stage.id === 3) return scaleTask(s, key, false);
  return scaleTask(s, key, true);
}

export function fingerKeyboardSpan(s, stage) {
  if (stage.id >= 3) {
    const lo = s.system === 'treble' && stage.id === 3 ? d(0, 4) : d(4, 2);
    const hi = s.system === 'bass' && stage.id === 3 ? d(4, 4) : d(2, 6);
    return [midi(fromDia(lo)), midi(fromDia(hi))];
  }
  const r = s.system === 'treble' ? [d(5, 3), d(2, 6)] : s.system === 'bass' ? [d(0, 2), d(2, 4)] : [d(0, 2), d(2, 6)];
  return [midi(fromDia(r[0])), midi(fromDia(r[1]))];
}
