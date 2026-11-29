// Grundlagen: Noten, Tonarten, Stufen.
// Eine Note: { step: 0..6 (C D E F G A H), oct: Oktave (C4 = eingestrichenes c), alter: -1|0|1 }

const STEP_SEMIS = [0, 2, 4, 5, 7, 9, 11];
const STEP_NAMES = ['c', 'd', 'e', 'f', 'g', 'a', 'h'];

export const dia = (n) => n.oct * 7 + n.step;                       // diatonischer Index
export const midi = (n) => 12 * (n.oct + 1) + STEP_SEMIS[n.step] + n.alter;
export const fromDia = (d, alter = 0) => ({ step: ((d % 7) + 7) % 7, oct: Math.floor(d / 7), alter });
export const sameNote = (a, b) => a.step === b.step && a.oct === b.oct && a.alter === b.alter;

// Tonarten über die Anzahl Vorzeichen (+ Kreuze, − Bs)
export const KEYS = [
  { id: 'C', acc: 0, label: 'C-Dur', minor: 'a-Moll' },
  { id: 'G', acc: 1, label: 'G-Dur', minor: 'e-Moll' },
  { id: 'D', acc: 2, label: 'D-Dur', minor: 'h-Moll' },
  { id: 'A', acc: 3, label: 'A-Dur', minor: 'fis-Moll' },
  { id: 'F', acc: -1, label: 'F-Dur', minor: 'd-Moll' },
  { id: 'B', acc: -2, label: 'B-Dur', minor: 'g-Moll' },
  { id: 'Es', acc: -3, label: 'Es-Dur', minor: 'c-Moll' },
];
export const keyById = (id) => KEYS.find((k) => k.id === id) || KEYS[0];

const SHARP_ORDER = [3, 0, 4, 1, 5, 2, 6]; // F C G D A E H
const FLAT_ORDER = [6, 2, 5, 1, 4, 0, 3];  // H(B) E A D G C F

export function alterInKey(step, key) {
  if (key.acc > 0) return SHARP_ORDER.slice(0, key.acc).includes(step) ? 1 : 0;
  if (key.acc < 0) return FLAT_ORDER.slice(0, -key.acc).includes(step) ? -1 : 0;
  return 0;
}

// Positionen der Vorzeichen (als diatonischer Index) für die Vorzeichnung
const SIG_TREBLE = { sharp: [38, 35, 39, 36, 33, 37, 34], flat: [34, 37, 33, 36, 32, 35, 31] };
export function keySignature(key, clef) {
  const kind = key.acc > 0 ? 'sharp' : 'flat';
  const n = Math.abs(key.acc);
  const shift = clef === 'bass' ? -14 : 0;
  return SIG_TREBLE[kind].slice(0, n).map((d) => ({ kind, dia: d + shift }));
}

// Deutscher Name mit Oktavstrichen
export function noteName(n) {
  let base = STEP_NAMES[n.step];
  if (n.alter === 1) base += 'is';
  if (n.alter === -1) base = { h: 'b', e: 'es', a: 'as' }[base] || base + 'es';
  if (n.oct <= 2) {
    const big = base.charAt(0).toUpperCase() + base.slice(1);
    return n.oct === 2 ? big : big + '₁';
  }
  return base + ['', '′', '″', '‴', '⁗'][n.oct - 3];
}
export function octaveName(n) {
  return { 1: 'Kontra-Oktave', 2: 'große Oktave', 3: 'kleine Oktave', 4: 'eingestrichene Oktave', 5: 'zweigestrichene Oktave', 6: 'dreigestrichene Oktave' }[n.oct] || '';
}

// Linien/Zwischenräume beschreiben ("2. Linie", "3. Zwischenraum", "1. Hilfslinie unten")
export function staffPlace(n, clef) {
  const bottom = clef === 'treble' ? 30 : 18; // e′ bzw. G
  const pos = dia(n) - bottom;                  // 0 = unterste Linie
  if (pos >= 0 && pos <= 8) {
    return pos % 2 === 0 ? `${pos / 2 + 1}. Linie` : `${(pos + 1) / 2}. Zwischenraum`;
  }
  if (pos < 0) {
    const k = -pos;
    return k % 2 === 0 ? `${k / 2}. Hilfslinie unten` : (k === 1 ? 'unter der 1. Linie' : `unter der ${(k - 1) / 2}. Hilfslinie`);
  }
  const k = pos - 8;
  return k % 2 === 0 ? `${k / 2}. Hilfslinie oben` : (k === 1 ? 'über der 5. Linie' : `über der ${(k - 1) / 2}. Hilfslinie`);
}

// Stufen für "Noten lesen": Tonumfang als diatonischer Index (inklusive)
const d = (step, oct) => oct * 7 + step;
export const STAGES = [
  { id: 1, title: 'C-Lage', text: 'Rechts c′–g′, links c–g. Hände liegen still, Fingersatz fest.',
    treble: [d(0, 4), d(4, 4)], bass: [d(0, 3), d(4, 3)], fingers: true },
  { id: 2, title: 'Im System', text: 'Rechts c′–a″, links E–c′. Alle Linien und Zwischenräume.',
    treble: [d(0, 4), d(5, 5)], bass: [d(2, 2), d(0, 4)], fingers: false },
  { id: 3, title: 'Mit Hilfslinien', text: 'Rechts a–e‴, links C–e′. Bis zu drei Hilfslinien.',
    treble: [d(5, 3), d(2, 6)], bass: [d(0, 2), d(2, 4)], fingers: false },
];
export const stageById = (id) => STAGES.find((s) => s.id === id) || STAGES[0];

// Fingersatz in der C-Lage (Daumen rechts auf c′, links kleiner Finger auf c)
export function fingerFor(n, clef, stage) {
  if (!stage.fingers) return '';
  if (clef === 'treble') return String(dia(n) - d(0, 4) + 1);
  return String(5 - (dia(n) - d(0, 3)));
}

export function randomNote(clef, stage, key, avoid) {
  const [lo, hi] = stage[clef];
  for (let i = 0; i < 20; i++) {
    const di = lo + Math.floor(Math.random() * (hi - lo + 1));
    const n = fromDia(di);
    n.alter = alterInKey(n.step, key);
    if (!avoid || !sameNote(n, avoid)) return n;
  }
  const n = fromDia(lo);
  n.alter = alterInKey(n.step, key);
  return n;
}
