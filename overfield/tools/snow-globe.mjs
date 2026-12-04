// Rebuild from repo root with pinned three@0.183.2 and esbuild@0.27.3 available locally:
// npx --no-install esbuild overfield/tools/snow-globe.mjs --bundle --minify --target=es2020 --legal-comments=eof --outfile=overfield/assets/snow-globe.js
import { PerspectiveCamera } from 'three/src/cameras/PerspectiveCamera.js';
import { Vector3 } from 'three/src/math/Vector3.js';

const root = document.querySelector('[data-desk-globe]');
const button = root.querySelector('button');
const art = root.querySelector('.desk-globe-art');
const canvas = root.querySelector('canvas');
const note = root.querySelector('.desk-globe-note');
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const camera = new PerspectiveCamera(38, 1, 0.1, 20);
camera.position.z = 3.25;
camera.updateMatrixWorld();
const point = new Vector3();
const particles = Array.from({ length: 23 }, (_, i) => ({
  angle: i * 2.39996,
  radius: 0.18 + (i % 9) * 0.067,
  delay: (i % 6) * 0.051,
  size: 0.9 + (i % 4) * 0.31,
  drift: 0.9 + (i % 5) * 0.19,
}));
let start;
let frame = 0;
let aim = 0;
let paint;
let dpr;
const size = 110;
const bounds = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function stop() {
  cancelAnimationFrame(frame);
  frame = 0;
  art.parentNode.classList.remove('is-shaken');
  if (paint) paint.clearRect(0, 0, size, size);
}

function render(now) {
  const elapsed = (now - start) / 1000;
  if (elapsed >= 2.85 || document.hidden || reduce.matches) { stop(); return; }
  paint.clearRect(0, 0, size, size);
  const theta = aim + elapsed * 0.38;
  const drawn = [];
  for (const p of particles) {
    const t = bounds((elapsed - 0.12 - p.delay) / 2.38, 0, 1);
    const y = -0.65 + (1.04 + p.radius * 0.31) * Math.sin(Math.PI * Math.pow(t, 0.7));
    const xz = Math.min(p.radius, Math.sqrt(Math.max(0, 0.9 * 0.9 - y * y)));
    const z = xz * Math.cos(p.angle + theta * p.drift);
    point.set(xz * Math.sin(p.angle + theta * p.drift), y, z).project(camera);
    drawn.push({ x: (1 + point.x) * size / 2, y: (1 - point.y) * size / 2, z, r: p.size * (1 + z * 0.35), alpha: Math.sin(Math.PI * t) * (0.68 + z * 0.32) });
  }
  drawn.sort((a, b) => a.z - b.z);
  for (const p of drawn) {
    paint.globalAlpha = p.alpha;
    paint.fillStyle = p.z > 0.06 ? '#fff' : '#5797b2';
    paint.beginPath();
    paint.arc(p.x, p.y, p.r, 0, 2 * Math.PI);
    paint.fill();
  }
  paint.globalAlpha = 1;
  frame = requestAnimationFrame(render);
}

button.hidden = false;
button.addEventListener('click', () => {
  note.textContent = '……刚才里面是不是动了一下？';
  button.setAttribute('aria-expanded', 'true');
  stop();
  if (reduce.matches) return;
  // Read layout before re-adding the class so a second tap restarts the shake.
  void art.offsetWidth;
  root.classList.add('is-shaken');
  paint ||= canvas.getContext('2d');
  if (!paint) return;
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = canvas.height = size * dpr;
  paint.setTransform(dpr, 0, 0, dpr, 0, 0);
  start = performance.now();
  frame = requestAnimationFrame(render);
});
button.addEventListener('pointermove', event => {
  if (event.pointerType === 'touch') return;
  const box = button.getBoundingClientRect();
  aim = bounds((event.clientX - box.left) / box.width - 0.5, -0.5, 0.5) * 2;
});
button.addEventListener('pointerleave', () => { aim = 0; });
reduce.addEventListener('change', () => { if (reduce.matches) stop(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });