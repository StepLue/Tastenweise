// Klavierklang aus Samples (Upright Piano KW, CC0).
let ctx = null;
let manifest = null;
let master = null;
const buffers = {};
let loading = null;

export function audioReady() { return !!(ctx && manifest); }

/** Muss aus einer Tipp-Geste aufgerufen werden (iPad). */
export function initAudio(onProgress) {
  if (loading) { if (ctx && ctx.state === 'suspended') ctx.resume(); return loading; }
  const AC = window.AudioContext || window.webkitAudioContext;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.9;
  master.connect(ctx.destination);
  loading = (async () => {
    manifest = await (await fetch('piano/manifest.json')).json();
    const files = new Set();
    Object.values(manifest.layers).forEach((l) => l.forEach((r) => files.add(r.file)));
    const list = [...files];
    let done = 0;
    await Promise.all(list.map(async (f) => {
      const data = await (await fetch('piano/' + f)).arrayBuffer();
      buffers[f] = await new Promise((res, rej) => ctx.decodeAudioData(data, res, rej));
      done++;
      if (onProgress) onProgress(done / list.length);
    }));
  })();
  return loading;
}

export function resumeAudio() { if (ctx && ctx.state === 'suspended') ctx.resume(); }

function region(m, layer) { return manifest.layers[layer].find((r) => m >= r.lo && m <= r.hi); }

/** Spielt einen Ton. when/dur in Sekunden. layer: 'low' (leise) | 'high' (kräftig) */
export function playNote(m, { when = 0, dur = 2, layer = 'low', volume = 1 } = {}) {
  if (!audioReady()) return null;
  resumeAudio();
  const r = region(m, layer) || region(m, 'low');
  if (!r || !buffers[r.file]) return null;
  const t = ctx.currentTime + when + 0.01;
  const src = ctx.createBufferSource();
  src.buffer = buffers[r.file];
  src.playbackRate.value = Math.pow(2, (m - r.center) / 12);
  const g = ctx.createGain();
  g.gain.value = (layer === 'high' ? 0.95 : 0.8) * volume;
  src.connect(g).connect(master);
  src.start(t);
  const rel = manifest.release || 0.6;
  const end = t + dur;
  g.gain.setValueAtTime(g.gain.value, end);
  g.gain.setTargetAtTime(0, end, rel / 4);
  src.stop(end + rel * 2);
  return src;
}

/** Mehrere Töne gleichzeitig oder nacheinander: [{ midi, at, dur }] */
export function playMany(list, layer) {
  list.forEach((n) => playNote(n.midi, { when: n.at || 0, dur: n.dur || 2, layer }));
}

/** Aktuelle Zeit der Audio-Uhr (Sekunden) */
export function audioNow() { return ctx ? ctx.currentTime : 0; }

/** Ton zu einer festen Zeit der Audio-Uhr */
export function playNoteAt(m, at, dur, layer = 'low', volume = 1) {
  if (!audioReady()) return;
  playNote(m, { when: Math.max(0, at - ctx.currentTime - 0.01), dur, layer, volume });
}

/** Metronom-Klick (kurzer Holzton) */
export function clickAt(at, accent = false) {
  if (!ctx) return;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = 'triangle';
  o.frequency.value = accent ? 1760 : 1320;
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(accent ? 0.5 : 0.32, at + 0.002);
  g.gain.exponentialRampToValueAtTime(0.0001, at + 0.06);
  o.connect(g).connect(master);
  o.start(at); o.stop(at + 0.08);
}
