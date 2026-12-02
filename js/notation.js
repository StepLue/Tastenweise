// Zeichnet Notensysteme als SVG.
import { GLYPHS } from './glyphs.js';
import { dia, keySignature } from './music.js';

export const S = 16;                 // Linienabstand
const INK = '#1D1F24';
const CARD = '#FFFFFF';
const BOTTOM = { treble: 30, bass: 18 }; // diatonischer Index der untersten Linie (e′ / G)

function glyph(name, x, y, sc, fill = INK) {
  return `<path d="${GLYPHS[name]}" transform="translate(${x} ${y}) scale(${sc} ${-sc})" fill="${fill}"/>`;
}

const GLYPH_FIT = {
  sharp: { sc: (2.7 * S) / 954, mid: 198 },
  flat: { sc: (2.4 * S) / 836, mid: 130 },
  natural: { sc: (2.7 * S) / 965, mid: 192 },
};
function accidental(kind, x, y, fill) {
  const g = GLYPH_FIT[kind];
  return glyph(kind, x, y + g.mid * g.sc, g.sc, fill);
}

function staffLines(top, x0, x1) {
  let s = '';
  for (let i = 0; i < 5; i++) s += `<line x1="${x0}" x2="${x1}" y1="${top + i * S}" y2="${top + i * S}" stroke="${INK}" stroke-width="1.3"/>`;
  return s;
}

export function wholeNote(x, y, fill) {
  return `<g transform="translate(${x} ${y})"><ellipse rx="${0.82 * S}" ry="${0.58 * S}" fill="${fill}"/>` +
    `<ellipse rx="${0.3 * S}" ry="${0.5 * S}" fill="${CARD}" transform="rotate(-38)"/></g>`;
}

export function ledgers(d, clef, x, yOf, w = 1.3 * S) {
  const b = BOTTOM[clef];
  let s = '';
  const line = (dd) => `<line x1="${x - w}" x2="${x + w}" y1="${yOf(dd)}" y2="${yOf(dd)}" stroke="${INK}" stroke-width="1.6"/>`;
  for (let l = b - 2; l >= d; l -= 2) s += line(l);
  for (let l = b + 10; l <= d; l += 2) s += line(l);
  return s;
}

/**
 * opts.system: 'treble' | 'bass' | 'grand'
 * opts.key:    Tonart aus music.KEYS
 * opts.notes:  [{ n, clef, color, finger, label }]
 */
export function drawFrame(system, key, W, extraTop = 0, extraBottom = 0) {
  const left = 2.4 * S, right = W - 1 * S;
  const staffs = [];
  let y = 4.5 * S + extraTop;
  if (system === 'treble' || system === 'grand') { staffs.push({ clef: 'treble', top: y }); y += 4 * S + 7 * S; }
  if (system === 'bass' || system === 'grand') { staffs.push({ clef: 'bass', top: y }); y += 4 * S; }
  const H = y + 4 * S + extraBottom;

  const yFor = (clef) => {
    const st = staffs.find((s) => s.clef === clef);
    const bottomY = st.top + 4 * S;
    return (d) => bottomY - (d - BOTTOM[clef]) * (S / 2);
  };

  let out = '';
  staffs.forEach((st) => {
    out += staffLines(st.top, left, right);
    if (st.clef === 'treble') {
      const sc = (7.1 * S) / 1191;
      out += glyph('treble', left + 0.4 * S, st.top + 3.815 * S, sc);
    } else {
      const sc = (3 * S) / 591;
      out += glyph('bass', left + 0.5 * S, st.top + 3.843 * S, sc);
    }
    const yOf = yFor(st.clef);
    keySignature(key, st.clef).forEach((a, i) => { out += accidental(a.kind, left + 5.6 * S + i * 1.15 * S, yOf(a.dia)); });
  });
  // Klammer und Taktstriche
  const top = staffs[0].top, bottom = staffs[staffs.length - 1].top + 4 * S;
  out += `<line x1="${left}" x2="${left}" y1="${top}" y2="${bottom}" stroke="${INK}" stroke-width="2"/>`;
  out += `<line x1="${right}" x2="${right}" y1="${top}" y2="${bottom}" stroke="${INK}" stroke-width="2"/>`;
  if (system === 'grand') {
    const m = (top + bottom) / 2, bx = left - 0.5 * S;
    out += `<path d="M${bx} ${top} C${bx - 1.4 * S} ${top + 2 * S} ${bx + 0.6 * S} ${m - 3 * S} ${bx - 1.1 * S} ${m} C${bx + 0.6 * S} ${m + 3 * S} ${bx - 1.4 * S} ${bottom - 2 * S} ${bx} ${bottom} C${bx - 0.9 * S} ${bottom - 2.5 * S} ${bx + 1.2 * S} ${m + 2 * S} ${bx - 0.5 * S} ${m} C${bx + 1.2 * S} ${m - 2 * S} ${bx - 0.9 * S} ${top + 2.5 * S} ${bx} ${top}Z" fill="${INK}"/>`;
  }
  return { out, yFor, staffs, left, right, H, sigEnd: left + 5.6 * S + Math.abs(key.acc) * 1.15 * S };
}

export function renderStaff(opts) {
  const { system, key } = opts;
  const notes = opts.notes || [];
  const W = 32 * S;
  const fr = drawFrame(system, key, W);
  let out = fr.out;
  const { yFor, left, H } = fr;

  const sigWidth = Math.abs(key.acc) * 1.15 * S;
  const noteX = Math.max(left + 14 * S, left + 8 * S + sigWidth + 5 * S);
  // Noten je System gruppieren; bei Sekunden die obere Note nach rechts versetzen
  const groups = {};
  notes.forEach((nt) => { (groups[nt.clef] = groups[nt.clef] || []).push(nt); });
  const fingerSize = notes.length > 1 ? 1.05 * S : 1.3 * S;
  Object.entries(groups).forEach(([clef, list]) => {
    const yOf = yFor(clef);
    const sorted = [...list].sort((a, b) => dia(a.n) - dia(b.n));
    let prevDia = -99, prevShift = false;
    const placed = sorted.map((nt) => {
      const dd = dia(nt.n);
      const shift = dd - prevDia === 1 && !prevShift;
      prevDia = dd; prevShift = shift;
      return { nt, dd, x: noteX + (shift ? 1.7 * S : 0) };
    });
    const minD = placed[0].dd, maxD = placed[placed.length - 1].dd;
    const anyShift = placed.some((p) => p.x !== noteX);
    const lw = anyShift ? 2.15 * S : 1.3 * S, lx = noteX + (anyShift ? 0.85 * S : 0);
    out += ledgers(minD, clef, lx, yOf, lw);
    if (maxD !== minD) out += ledgers(maxD, clef, lx, yOf, lw);
    let lastFy = 1e9;
    placed.slice().reverse().forEach((p) => {
      out += wholeNote(p.x, yOf(p.dd), p.nt.color || INK);
    });
    placed.forEach((p) => {
      if (!p.nt.finger) return;
      let fy = yOf(p.dd) + 0.4 * S;
      if (lastFy - fy < fingerSize * 0.95) fy = lastFy - fingerSize * 0.95;
      lastFy = fy;
      out += `<text x="${noteX - 1.9 * S}" y="${fy}" text-anchor="end" font-size="${fingerSize}" font-weight="700" fill="${INK}">${p.nt.finger}</text>`;
    });
    const lbl = list.find((nt) => nt.label);
    if (lbl) {
      const midY = (yOf(minD) + yOf(maxD)) / 2;
      out += `<text x="${noteX + (anyShift ? 4.2 : 2.4) * S}" y="${midY + 0.5 * S}" font-size="${1.5 * S}" font-weight="700" fill="${lbl.color || INK}">${lbl.label}</text>`;
    }
  });
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${opts.aria || 'Notensystem'}">${out}</svg>`;
}

/**
 * Notenfolge (z. B. Melodie, Tonleiter) nebeneinander.
 * opts.voices: [{ clef, notes: [{ n, finger, color, fingerColor }], fingersBelow }]
 * Alle Stimmen haben gleich viele Noten (Index = Zeitpunkt).
 */
export function renderSequence(opts) {
  const { system, key, voices } = opts;
  const count = Math.max(...voices.map((v) => v.notes.length));
  const stepX = 3.1 * S;
  const sigEnd = 2.4 * S + 5.6 * S + Math.abs(key.acc) * 1.15 * S;
  const startX = sigEnd + 2.6 * S;
  const W = Math.max(32 * S, startX + (count - 1) * stepX + 3 * S);
  const fr = drawFrame(system, key, W, 1 * S, 1 * S);
  let out = fr.out;
  voices.forEach((v) => {
    const yOf = fr.yFor(v.clef);
    const st = fr.staffs.find((x) => x.clef === v.clef);
    const top = st.top, bottom = st.top + 4 * S;
    v.notes.forEach((nt, i) => {
      if (!nt) return;
      const x = startX + i * stepX;
      const dd = dia(nt.n), ny = yOf(dd);
      out += ledgers(dd, v.clef, x, yOf);
      out += wholeNote(x, ny, nt.color || INK);
      if (nt.finger) {
        const fy = v.fingersBelow ? Math.max(bottom + 2.4 * S, ny + 2.6 * S) : Math.min(top - 1.1 * S, ny - 1.7 * S);
        const c = nt.fingerColor || INK;
        if (nt.fingerColor) out += `<circle cx="${x}" cy="${fy - 0.45 * S}" r="${0.95 * S}" fill="none" stroke="${c}" stroke-width="2"/>`;
        out += `<text x="${x}" y="${fy}" text-anchor="middle" font-size="${1.25 * S}" font-weight="700" fill="${c}">${nt.finger}</text>`;
      }
    });
  });
  return `<svg viewBox="0 0 ${W} ${fr.H}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${opts.aria || 'Notenfolge'}">${out}</svg>`;
}
