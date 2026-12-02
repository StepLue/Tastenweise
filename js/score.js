// Zeichnet eine Zeile eines Stücks (mehrere Takte) mit Notenwerten und Cursor.
import { S, drawFrame, ledgers, wholeNote } from './notation.js';
import { dia } from './music.js';

const INK = '#1D1F24';
const PAST = '#A5A9B0';
const MUTED = '#CBC6BA';
const HAND = { R: '#2F6FDB', L: '#C9650F' };
const MIDDLE = { treble: 34, bass: 22 }; // h′ bzw. d
/** Takte pro Zeile: quer 4, hochkant 2 */
export const barsPerLine = () => (typeof window !== 'undefined' && window.innerWidth < 900 ? 2 : 4);

function filledHead(x, y, fill) {
  return `<ellipse cx="${x}" cy="${y}" rx="${0.74 * S}" ry="${0.52 * S}" fill="${fill}" transform="rotate(-22 ${x} ${y})"/>`;
}
function hollowHead(x, y, fill) {
  return `<g transform="translate(${x} ${y}) rotate(-22)"><ellipse rx="${0.74 * S}" ry="${0.52 * S}" fill="${fill}"/><ellipse rx="${0.52 * S}" ry="${0.24 * S}" fill="#FFFFFF"/></g>`;
}

function rest(ev, x, top, fill) {
  if (ev.base === 'w') return `<rect x="${x - 0.7 * S}" y="${top + S}" width="${1.4 * S}" height="${0.55 * S}" fill="${fill}"/>`;
  if (ev.base === 'h') return `<rect x="${x - 0.7 * S}" y="${top + 2 * S - 0.55 * S}" width="${1.4 * S}" height="${0.55 * S}" fill="${fill}"/>`;
  // Viertelpause (vereinfacht)
  const y = top + 0.9 * S;
  return `<path d="M${x - 0.3 * S} ${y} l${0.7 * S} ${0.9 * S} l${-0.6 * S} ${0.6 * S} l${0.7 * S} ${0.9 * S} q${-1.1 * S} ${-0.3 * S} ${-0.3 * S} ${1.1 * S}" fill="none" stroke="${fill}" stroke-width="${0.32 * S}" stroke-linejoin="round"/>`;
}

/**
 * piece, line (0-basiert), cursor: Schlagposition oder null,
 * modes: { R: 'me'|'app'|'mute', L: ... }, showNames: Notennamen? (nicht genutzt)
 */
export function renderLine(piece, line, cursor, modes, keyObj) {
  const hands = Object.keys(piece.voices);
  const system = hands.length === 2 ? 'grand' : hands[0] === 'R' ? 'treble' : 'bass';
  const BPL = barsPerLine();
  const firstBar = line * BPL;
  const nBars = Math.min(BPL, piece.bars - firstBar);
  const W = BPL === 4 ? 60 * S : 36 * S;
  const fr = drawFrame(system, keyObj, W, 1.5 * S, 1.5 * S);
  let out = '';

  // Taktart
  const tsX = fr.sigEnd + 1.2 * S;
  fr.staffs.forEach((st) => {
    out += `<text x="${tsX}" y="${st.top + 1.95 * S}" text-anchor="middle" font-family="Georgia, serif" font-size="${2.6 * S}" font-weight="700" fill="${INK}">${piece.time[0]}</text>`;
    out += `<text x="${tsX}" y="${st.top + 3.95 * S}" text-anchor="middle" font-family="Georgia, serif" font-size="${2.6 * S}" font-weight="700" fill="${INK}">${piece.time[1]}</text>`;
  });
  const startX = tsX + 1.8 * S;
  const barW = (fr.right - startX) / BPL;
  const top = fr.staffs[0].top, bottom = fr.staffs[fr.staffs.length - 1].top + 4 * S;
  // Abstände nach Notenwerten: kurze Werte bekommen etwas mehr Platz als ihr Anteil
  const pos = new Map();
  for (let b = firstBar; b < firstBar + nBars; b++) {
    const bs = b * piece.barLen;
    const ons = [...new Set(Object.values(piece.voices).flat().filter((e) => e.bar === b).map((e) => e.t))].sort((a, c) => a - c);
    const w = ons.map((t, i) => Math.max(0.6, Math.sqrt((i + 1 < ons.length ? ons[i + 1] : bs + piece.barLen) - t)));
    const total = w.reduce((a, c) => a + c, 0);
    const x0 = startX + (b - firstBar) * barW + 1.5 * S, span = barW - 2.2 * S;
    let acc = 0;
    ons.forEach((t, i) => { pos.set(t, x0 + (acc / total) * span); acc += w[i]; });
  }
  const xOf = (t) => {
    if (pos.has(t)) return pos.get(t);
    const b = Math.floor(t / piece.barLen + 1e-9) - firstBar;
    return startX + b * barW + 1.5 * S + ((t / piece.barLen - b - firstBar) * (barW - 2.6 * S));
  };

  // Cursor
  if (cursor != null) {
    const cb = Math.floor(cursor / piece.barLen + 1e-9);
    if (cb >= firstBar && cb < firstBar + nBars) {
      const cx = xOf(cursor);
      out = `<rect x="${cx - 1.15 * S}" y="${top - 1.4 * S}" width="${2.3 * S}" height="${bottom - top + 2.8 * S}" rx="${0.5 * S}" fill="#2F6FDB" fill-opacity="0.13"/>` + out;
    }
  }

  // Taktstriche und Taktnummer
  for (let b = 1; b <= nBars; b++) {
    const x = startX + b * barW;
    if (b < BPL) out += `<line x1="${x}" x2="${x}" y1="${top}" y2="${bottom}" stroke="${INK}" stroke-width="1.4"/>`;
  }
  out += `<text x="${startX + 0.2 * S}" y="${top - 1.6 * S}" font-size="${0.95 * S}" fill="#6B6F78">${firstBar + 1}</text>`;
  if (firstBar + nBars >= piece.bars) { // Schlussstrich
    const x = startX + nBars * barW;
    out += `<line x1="${x - 0.5 * S}" x2="${x - 0.5 * S}" y1="${top}" y2="${bottom}" stroke="${INK}" stroke-width="1.4"/><rect x="${x - 0.25 * S}" y="${top}" width="${0.35 * S}" height="${bottom - top}" fill="${INK}"/>`;
  }

  hands.forEach((h) => {
    const clef = h === 'R' ? 'treble' : 'bass';
    const yOf = fr.yFor(clef);
    const st = fr.staffs.find((s) => s.clef === clef);
    piece.voices[h].forEach((ev) => {
      if (ev.bar < firstBar || ev.bar >= firstBar + nBars) return;
      const x = xOf(ev.t);
      const isCur = cursor != null && cursor >= ev.t - 1e-6 && cursor < ev.t + ev.d - 1e-6;
      const isPast = cursor != null && ev.t + ev.d <= cursor + 1e-6;
      const color = modes[h] === 'mute' ? MUTED : isCur ? HAND[h] : isPast ? PAST : INK;
      if (ev.rest) { out += rest(ev, x, st.top, color); return; }
      const ds = ev.notes.map(dia).sort((a, b) => a - b);
      const lo = ds[0], hi = ds[ds.length - 1];
      out += ledgers(lo, clef, x, yOf);
      if (hi !== lo) out += ledgers(hi, clef, x, yOf);
      const up = (lo + hi) / 2 < MIDDLE[clef];
      ds.forEach((dd) => {
        const y = yOf(dd);
        if (ev.base === 'w') out += wholeNote(x, y, color);
        else if (ev.base === 'h') out += hollowHead(x, y, color);
        else out += filledHead(x, y, color);
        if (ev.dotted) {
          const dy = (dd - (clef === 'treble' ? 30 : 18)) % 2 === 0 ? y - 0.5 * S : y;
          out += `<circle cx="${x + 1.35 * S}" cy="${dy}" r="${0.2 * S}" fill="${color}"/>`;
        }
      });
      if (ev.base !== 'w') {
        const sx = up ? x + 0.68 * S : x - 0.68 * S;
        const y1 = up ? yOf(lo) : yOf(hi);
        const y2 = up ? yOf(hi) - 3.4 * S : yOf(lo) + 3.4 * S;
        out += `<line x1="${sx}" x2="${sx}" y1="${y1}" y2="${y2}" stroke="${color}" stroke-width="${0.13 * S}"/>`;
        if (ev.base === 'e') {
          out += up
            ? `<path d="M${sx} ${y2} c${0.2 * S} ${1.2 * S} ${1.5 * S} ${1.4 * S} ${1.1 * S} ${2.9 * S}" fill="none" stroke="${color}" stroke-width="${0.22 * S}"/>`
            : `<path d="M${sx} ${y2} c${0.2 * S} ${-1.2 * S} ${1.5 * S} ${-1.4 * S} ${1.1 * S} ${-2.9 * S}" fill="none" stroke="${color}" stroke-width="${0.22 * S}"/>`;
        }
      }
    });
  });
  return `<svg viewBox="0 0 ${W} ${fr.H}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${piece.title}, Takt ${firstBar + 1} bis ${firstBar + nBars}">${fr.out}${out}</svg>`;
}

export const lineCount = (piece) => Math.ceil(piece.bars / barsPerLine());
