// Service Worker: macht Tastenweise offline nutzbar.
// Bei jeder neuen Version VERSION erhöhen, dann holt sich das iPad alles neu.
const VERSION = 'tastenweise-0.4';
const FILES = [
 "./",
 "index.html",
 "manifest.webmanifest",
 "css/app.css",
 "js/app.js",
 "js/audio.js",
 "js/finger.js",
 "js/glyphs.js",
 "js/keyboard.js",
 "js/klang.js",
 "js/music.js",
 "js/notation.js",
 "js/pieces.js",
 "js/player.js",
 "js/score.js",
 "icons/apple-touch-icon.png",
 "icons/icon-192.png",
 "icons/icon-512.png",
 "piano/A1vH.mp4",
 "piano/A1vL.mp4",
 "piano/A2vL.mp4",
 "piano/A3vH.mp4",
 "piano/A3vL.mp4",
 "piano/A4vH.mp4",
 "piano/A4vL.mp4",
 "piano/A5vH.mp4",
 "piano/A5vL.mp4",
 "piano/A6vH.mp4",
 "piano/A6vL.mp4",
 "piano/B1vH.mp4",
 "piano/B2vH.mp4",
 "piano/B3vH.mp4",
 "piano/B4vH.mp4",
 "piano/B5vH.mp4",
 "piano/B6vH.mp4",
 "piano/C2vH.mp4",
 "piano/C2vL.mp4",
 "piano/C3vH.mp4",
 "piano/C3vL.mp4",
 "piano/C4vL.mp4",
 "piano/C5vH.mp4",
 "piano/C5vL.mp4",
 "piano/C6vH.mp4",
 "piano/C6vL.mp4",
 "piano/C7vH.mp4",
 "piano/C7vL.mp4",
 "piano/Ds2vH.mp4",
 "piano/Ds2vL.mp4",
 "piano/Ds3vH.mp4",
 "piano/Ds3vL.mp4",
 "piano/Ds4vH.mp4",
 "piano/Ds4vL.mp4",
 "piano/Ds5vH.mp4",
 "piano/Ds5vL.mp4",
 "piano/Ds6vH.mp4",
 "piano/Ds6vL.mp4",
 "piano/Fs2vH.mp4",
 "piano/Fs2vL.mp4",
 "piano/Fs3vH.mp4",
 "piano/Fs3vL.mp4",
 "piano/Fs4vH.mp4",
 "piano/Fs4vL.mp4",
 "piano/Fs5vH.mp4",
 "piano/Fs5vL.mp4",
 "piano/Fs6vH.mp4",
 "piano/Fs6vL.mp4",
 "piano/manifest.json"
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  if (req.mode === 'navigate') {
    // Seite: erst Netz (für Updates), sonst aus dem Speicher
    e.respondWith(fetch(req).catch(() => caches.match('index.html')));
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req)));
});
