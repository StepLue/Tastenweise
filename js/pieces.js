// Stücke für "Mitspielen".
// Schreibweise je Stimme: Takte mit "|" getrennt, Töne wie C4 (= c′), F#4, Bb3, Akkorde mit "+".
// Notenwerte: w = Ganze, h = Halbe, q = Viertel, e = Achtel, Punkt dahinter = punktiert. r = Pause.

const STEP = { C: 0, D: 1, E: 2, F: 3, G: 4, A: 5, B: 6 };
const DUR = { w: 4, h: 2, q: 1, e: 0.5 };

export const PLAY_LEVELS = [
  { id: 1, title: 'Eine Hand', text: 'Erst rechts, dann links – jeweils in der C-Lage.' },
  { id: 2, title: 'Links lange Töne', text: 'Rechts die Melodie, links ganze Noten.' },
  { id: 3, title: 'Begleitung', text: 'Links Halbe oder Zweiklänge zur Melodie.' },
  { id: 4, title: 'Begleitmuster', text: 'Links ein Walzer-Muster: Bass – Akkord – Akkord.' },
];

const RAW = [
  {
    id: 'erste-schritte', title: 'Erste Schritte', by: 'Tastenweise', level: 1, key: 'C', time: [4, 4], tempo: 72,
    R: 'C4q D4q E4q F4q | G4h G4h | F4q E4q D4q E4q | C4w | E4q F4q G4q E4q | D4h F4h | E4q D4q C4q D4q | C4w',
  },
  {
    id: 'linke-hand', title: 'Die linke Hand geht spazieren', by: 'Tastenweise', level: 1, key: 'C', time: [4, 4], tempo: 72,
    L: 'C3q D3q E3q C3q | G3h E3h | F3q E3q D3q F3q | E3w | G3q F3q E3q D3q | C3h E3h | D3q E3q F3q D3q | C3w',
  },
  {
    id: 'ode', title: 'Ode an die Freude', by: 'Ludwig van Beethoven', level: 2, key: 'C', time: [4, 4], tempo: 80,
    R: 'E4q E4q F4q G4q | G4q F4q E4q D4q | C4q C4q D4q E4q | E4q. D4e D4h | E4q E4q F4q G4q | G4q F4q E4q D4q | C4q C4q D4q E4q | D4q. C4e C4h',
    L: 'C3w | B2w | C3w | B2w | C3w | B2w | C3w | B2h C3h',
  },
  {
    id: 'weihnachtsmann', title: 'Morgen kommt der Weihnachtsmann', by: 'Volkslied', level: 3, key: 'C', time: [4, 4], tempo: 84,
    R: 'C4q C4q G4q G4q | A4q A4q G4h | F4q F4q E4q E4q | D4q D4q C4h | G4q G4q F4q F4q | E4q E4q D4h | G4q G4q F4q F4q | E4q E4q D4h | C4q C4q G4q G4q | A4q A4q G4h | F4q F4q E4q E4q | D4q D4q C4h',
    L: 'C3h E3h | F3h E3h | D3h C3h | G2h C3h | E3h D3h | C3h G2h | E3h D3h | C3h G2h | C3h E3h | F3h E3h | D3h C3h | G2h C3h',
  },
  {
    id: 'haenschen', title: 'Hänschen klein', by: 'Volkslied', level: 3, key: 'C', time: [4, 4], tempo: 88,
    R: 'G4q E4q E4h | F4q D4q D4h | C4q D4q E4q F4q | G4q G4q G4h | G4q E4q E4h | F4q D4q D4h | C4q E4q G4q G4q | C4w | D4q D4q D4q D4q | D4q E4q F4h | E4q E4q E4q E4q | E4q F4q G4h | G4q E4q E4h | F4q D4q D4h | C4q E4q G4q G4q | C4w',
    L: 'C3h G3h | G2h D3h | C3h G3h | C3h G3h | C3h G3h | G2h D3h | C3h G3h | C3w | G2h D3h | G2h D3h | C3h G3h | C3h G3h | C3h G3h | G2h D3h | C3h G3h | C3w',
  },
  {
    id: 'abendlied', title: 'Abendlied', by: 'Tastenweise', level: 3, key: 'G', time: [4, 4], tempo: 66,
    R: 'G4h A4h | B4h A4h | G4q A4q B4q C5q | D5w | C5h B4h | A4h G4h | B4q A4q G4q A4q | G4w',
    L: 'G2+D3w | G2+D3h D3+A3h | C3+G3w | G2+D3w | C3+G3h G2+D3h | D3+A3h G2+D3h | G2+D3h D3+A3h | G2+D3w',
  },
  {
    id: 'walzer', title: 'Kleiner Walzer', by: 'Tastenweise', level: 4, key: 'C', time: [3, 4], tempo: 100,
    R: 'E4h G4q | C5h G4q | F4h D4q | E4h. | E4h G4q | C5h A4q | G4q F4q D4q | C4h.',
    L: 'C3q E3+G3q E3+G3q | C3q E3+G3q E3+G3q | G2q D3+F3q D3+F3q | C3q E3+G3q E3+G3q | C3q E3+G3q E3+G3q | F2q A2+C3q A2+C3q | G2q D3+F3q D3+F3q | C3h.',
  },
];

function parsePitch(p) {
  const m = /^([A-G])(#|b)?(\d)$/.exec(p);
  if (!m) throw new Error('Ton nicht lesbar: ' + p);
  return { step: STEP[m[1]], oct: +m[3], alter: m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0 };
}

function parseVoice(str, barLen, hand) {
  const events = [];
  let t = 0;
  const bars = str.split('|').map((b) => b.trim());
  bars.forEach((bar, bi) => {
    const start = bi * barLen;
    t = start;
    bar.split(/\s+/).filter(Boolean).forEach((tok) => {
      const m = /^(.+?)([whqe])(\.?)$/.exec(tok);
      if (!m) throw new Error('Token nicht lesbar: ' + tok);
      const d = DUR[m[2]] * (m[3] ? 1.5 : 1);
      const rest = m[1] === 'r';
      events.push({ t, d, hand, rest, dotted: !!m[3], base: m[2], notes: rest ? [] : m[1].split('+').map(parsePitch), bar: bi });
      t += d;
    });
    if (Math.abs(t - start - barLen) > 1e-6) console.warn(`Takt ${bi + 1} (${hand}) hat ${t - start} statt ${barLen} Schläge`);
  });
  return { events, bars: bars.length };
}

export const PIECES = RAW.map((p) => {
  const barLen = p.time[0] * (4 / p.time[1]);
  const voices = {};
  let bars = 0;
  ['R', 'L'].forEach((h) => { if (p[h]) { const v = parseVoice(p[h], barLen, h); voices[h] = v.events; bars = Math.max(bars, v.bars); } });
  return { ...p, barLen, bars, voices };
});
export const pieceById = (id) => PIECES.find((p) => p.id === id);
