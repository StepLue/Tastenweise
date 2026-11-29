// Zeichnet eine Klaviatur als SVG mit markierten Tasten.
import { noteName } from './music.js';

const WHITE_STEPS = [0, 2, 4, 5, 7, 9, 11];
const HAS_BLACK_AFTER = [true, true, false, true, true, true, false]; // c d e f g a h
const HAND_COLOR = { R: '#2F6FDB', L: '#F0A04B' };
const HAND_TEXT = { R: '#FFFFFF', L: '#1D1F24' };

function whiteName(m) {
  const oct = Math.floor(m / 12) - 1;
  const step = WHITE_STEPS.indexOf(m % 12);
  return noteName({ step, oct, alter: 0 });
}

/** lo/hi: MIDI-Nummern einer C- bzw. H-Taste. marks: [{ midi, hand, finger, label }] */
export function renderKeyboard({ lo, hi, marks = [], names = false }) {
  const whites = [];
  for (let m = lo; m <= hi; m++) if (WHITE_STEPS.includes(m % 12)) whites.push(m);
  const ww = 40, wh = 190, bw = 24, bh = 118;
  const W = whites.length * ww;
  const mark = (m) => marks.find((k) => k.midi === m);
  let w = '', b = '';
  whites.forEach((m, i) => {
    const x = i * ww, k = mark(m);
    const fill = k ? HAND_COLOR[k.hand] : '#FBFAF6';
    w += `<rect x="${x + 1}" y="0" width="${ww - 2}" height="${wh}" rx="5" fill="${fill}"/>`;
    const isC = m % 12 === 0;
    const label = k ? (k.label || whiteName(m)) : (names || isC ? whiteName(m) : '');
    if (label) {
      w += `<text x="${x + ww / 2}" y="${wh - 12}" text-anchor="middle" font-size="${k ? 15 : 12}" font-weight="${k ? 700 : 600}" fill="${k ? HAND_TEXT[k.hand] : '#6B6F78'}">${label}</text>`;
    }
    if (k && k.finger) {
      w += `<circle cx="${x + ww / 2}" cy="${wh - 46}" r="13" fill="#fff"/><text x="${x + ww / 2}" y="${wh - 40.5}" text-anchor="middle" font-size="16" font-weight="700" fill="#1D1F24">${k.finger}</text>`;
    }
    const step = WHITE_STEPS.indexOf(m % 12);
    if (HAS_BLACK_AFTER[step] && m + 1 <= hi) {
      const bk = mark(m + 1);
      const bx = x + ww - bw / 2;
      b += `<rect x="${bx}" y="0" width="${bw}" height="${bh}" rx="4" fill="${bk ? HAND_COLOR[bk.hand] : '#1D1F24'}"/>`;
      if (bk) {
        if (bk.label) b += `<text x="${bx + bw / 2}" y="${bh - 10}" text-anchor="middle" font-size="11" font-weight="700" fill="${HAND_TEXT[bk.hand]}">${bk.label}</text>`;
        if (bk.finger) b += `<circle cx="${bx + bw / 2}" cy="${bh - 36}" r="10" fill="#fff"/><text x="${bx + bw / 2}" y="${bh - 31.5}" text-anchor="middle" font-size="13" font-weight="700" fill="#1D1F24">${bk.finger}</text>`;
      }
    }
  });
  return `<svg viewBox="-4 -4 ${W + 8} ${wh + 8}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Klaviatur"><rect x="-4" y="-4" width="${W + 8}" height="${wh + 8}" rx="8" fill="#1D1F24"/>${w}${b}</svg>`;
}

/** Bereich von der C-Taste unter lo bis zur H-Taste über hi */
export function keyboardRange(loMidi, hiMidi, minOctaves = 2) {
  let lo = loMidi - (loMidi % 12);
  let hi = hiMidi - (hiMidi % 12) + 11;
  while ((hi - lo + 1) / 12 < minOctaves) { if (lo >= 36) lo -= 12; else hi += 12; }
  return { lo, hi };
}
