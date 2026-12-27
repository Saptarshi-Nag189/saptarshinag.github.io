/* ==========================================================================
   main.js: scroll drives the train.

   The page is ordinary HTML: one section per stop, in order. This file reads
   where each section sits, and turns scroll position into one number, the
   place on the line. While a section's card is pinned the train stands at the
   platform and the camera drifts; between sections the train runs.
   Without WebGL (or without this file) the same sections are a plain page.
   ========================================================================== */
import * as T from '../wander/lib/three.module.js';
import { U, makeSky, loadClouds, makeClouds, Water, Post } from './paint.js';
import { World, STOPS, at, track } from './world.js';
import { Train } from './coach.js';

const S = STOPS, { clamp, lerp, smoothstep, smootherstep } = T.MathUtils;
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)'), root = document.documentElement;

/* ---------- the shot list ----------
   p: camera, t: what it looks at; [along, up from the rail, towards the viewer].
   Shots are pinned to a place (x) or ride with the front coach (no x). The train
   stops with that coach clear of the platform, out over the water. */
const shot = (x, p, t, fov = 38) => ({ x, p, t, fov });
const ride = (p, t, fov = 38) => ({ p, t, fov });
const K = S.kolkata + 31, P = S.pune + 28, C = S.chennai + 59, A = S.aro + 23, O = S.omni + 23, Y = S.yard + 23, E = S.end + 30; // platform ends
const PLAN = [
  { id: 'start', nose: K + 23, a: shot(S.kolkata, [15.2, 2.95, 7.3], [-5, 3.05, 1.9], 44), b: shot(S.kolkata, [16.2, 3.2, 8.0], [-4, 3.0, 1.9], 44), run: [] },
  { id: 'kolkata', nose: K + 23, a: shot(K, [10, 3.4, 30], [5, 3.4, 0], 40), b: shot(K, [15, 2.6, 31], [8, 3.6, 0], 40), run: [ride([26, 1.4, 21], [2, 2.6, 0], 40), ride([-34, 6.5, 15], [16, 1.5, -5], 42)] },
  { id: 'pune', nose: P + 23, a: shot(P, [-6, 4.4, 40], [0, 6.6, 0], 42), b: shot(P, [8, 3.2, 42], [4, 7.2, 0], 42), run: [ride([32, 2.4, 9], [2, 2.7, 0], 40), ride([4, 1.0, 34], [-2, 4.4, 0], 38)] },
  { id: 'cdac', nose: C + 23, a: shot(C, [16, 2.6, 31], [4, 4.6, 0], 42), b: shot(C, [22, 1.6, 33], [9, 5.0, 0], 42), run: [] },
  { id: 'detection', nose: C + 23, a: shot(C, [-14.4, 2.95, 7.4], [-34, 3.1, 1.9], 44), b: shot(C, [-17, 3.0, 7.5], [-37, 3.1, 1.9], 44), run: [] },
  { id: 'platform', nose: C + 23, a: shot(C, [30, 1.2, 25], [8, 4.4, 0], 42), b: shot(C, [37, 1.0, 27], [13, 4.8, 0], 42), run: [] },
  { id: 'papers', nose: C + 23, a: shot(C, [4, 14, 58], [10, 6.5, 0], 38), b: shot(C, [16, 17, 64], [14, 7.5, 0], 38), run: [ride([10, 1.0, 34], [0, 5.4, 0], 40), ride([-14, 1.4, 40], [2, 6.0, 0], 40)] },
  { id: 'aro', nose: A + 23, a: shot(A, [4, 2.0, 32], [4, 4.8, 0], 40), b: shot(A, [12, 1.4, 32], [8, 5.0, 0], 40), run: [ride([-40, 5.0, 9], [6, 2.2, -5], 42)] },
  { id: 'omni', nose: O + 23, a: shot(O, [20, 1.6, 32], [6, 6.0, 0], 42), b: shot(O, [12, 1.3, 34], [3, 6.4, 0], 42), run: [ride([24, 1.6, 17], [0, 3.6, 0], 40)] },
  { id: 'yard', nose: Y + 23, a: shot(Y, [0, 3.0, 31], [3, 4.0, 0], 40), b: shot(Y, [8, 2.2, 33], [7, 4.4, 0], 40), run: [] },
  { id: 'skills', nose: S.yard + 250, a: ride([-20, 2.4, 32], [0, 4.2, 0], 40), b: ride([16, 1.4, 33], [2, 4.6, 0], 40), creep: 70, run: [ride([34, 9, 46], [6, 4, 0], 40)] },
  { id: 'end', nose: E + 23, a: shot(E, [14, 5, 42], [10, 6, -4], 40), b: shot(E, [-100, 66, 205], [40, 12, -20], 42), run: [], pull: true },
];

class Ride {
  constructor(canvas, clouds) {
    const r = this.r = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    r.outputColorSpace = T.LinearSRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; r.info.autoReset = true;
    this.scene = new T.Scene(); this.cam = new T.PerspectiveCamera(38, 1, .3, 5200); this.cam.layers.enable(1);
    this.sky = makeSky(); this.clouds = makeClouds(clouds); this.scene.add(this.sky, this.clouds);
    this.world = new World(this.scene); this.train = new Train(track); this.scene.add(this.train.group);
    this.water = new Water(); this.scene.add(this.water.mesh); this.post = new Post(r);
    this.focus = new T.Vector3(); this.pos = new T.Vector3(); this.state = { i: 0, w: 0, t: 0, n: PLAN[0].nose, speed: 0 };
    this.tier = matchMedia('(pointer: coarse)').matches ? 1 : 2; this.frames = 0; this.size(); this.warm();
  }
  /** send every shader and mesh to the GPU while the page is still loading, so nothing hitches mid-journey */
  warm() {
    const off = [], rt = new T.WebGLRenderTarget(16, 16, { type: T.HalfFloatType }); this.scene.traverse((o) => { if (o.isMesh && o.frustumCulled) { o.frustumCulled = false; off.push(o); } });
    this.pose({ i: 0 }); this.cam.updateMatrixWorld(); this.world.light(0, this.focus, this.cam); this.r.setRenderTarget(rt); this.r.render(this.scene, this.cam); this.r.setRenderTarget(null); rt.dispose(); for (const o of off) o.frustumCulled = true;
  }
  size() {
    const w = innerWidth, h = this.r.domElement.clientHeight || innerHeight, cap = [1, 1.35, 1.75][this.tier], d = Math.min(devicePixelRatio || 1, cap); this.w = w; this.h = h;
    this.r.setPixelRatio(1); this.r.setSize(Math.round(w * d), Math.round(h * d), false); this.post.size(Math.round(w * d), Math.round(h * d)); this.post.setKuwahara(this.tier === 2);
    const m = [.35, .5, .6][this.tier]; this.water.size(Math.round(w * d * m), Math.round(h * d * m)); this.cam.aspect = w / h;
    const sm = this.tier ? 2048 : 1024; if (this.world.sun.shadow.mapSize.x !== sm) { this.world.sun.shadow.mapSize.set(sm, sm); this.world.sun.shadow.map?.dispose(); this.world.sun.shadow.map = null; }
  }
  /** a shot, resolved to world space for the current train position */
  resolve(s, n) {
    const x = s.x ?? n - 14, v = (q) => (s.x === undefined ? at(clamp(x + q[0], -400, 3400), q[1], q[2]) : at(x + q[0], q[1], q[2])); return { p: v(s.p), t: v(s.t), fov: s.fov };
  }
  /** place everything for {i, w} (standing at stop i) or {i, t} (running from i to i+1) */
  pose({ i, w = 0, t = 0 }) {
    const A = PLAN[i], B = PLAN[i + 1], moving = t > 0 && B; let n, k, from, to, f;
    if (moving) {
      const n0 = A.nose + (A.creep || 0), run = B.nose - n0; n = run > 1 ? n0 + run * smootherstep(t, 0, 1) : A.nose;
      const seq = [A.b, ...A.run, B.a], u = t * (seq.length - 1); k = Math.min(seq.length - 2, Math.floor(u)); f = u - k; from = seq[k]; to = seq[k + 1]; f = smoothstep(f, 0, 1);
    } else { n = A.nose + (A.creep || 0) * w; from = A.a; to = A.b; f = A.pull ? smootherstep(w, .06, 1) : smoothstep(w, 0, 1); }
    const a = this.resolve(from, n), b = this.resolve(to, n);
    this.pos.lerpVectors(a.p, b.p, f); this.focus.lerpVectors(a.t, b.t, f); const fov = lerp(a.fov, b.fov, f);
    this.state = { ...this.state, i, w, t, n }; this.train.set(n); return fov;
  }
  frame(fov, time, off) {
    const c = this.cam, asp = this.w / this.h; U.time.value = time;
    c.position.copy(this.pos); c.position.y = Math.max(c.position.y, .9);
    const k = asp < 1.25 ? clamp(1.25 / asp, 1, 1.9) : 1; c.fov = 2 * Math.atan(Math.tan(fov * Math.PI / 360) * Math.pow(k, .8)) * 180 / Math.PI;
    c.lookAt(this.focus); if (off.x || off.y) c.setViewOffset(this.w, this.h, off.x * this.w, off.y * this.h, this.w, this.h); else c.clearViewOffset(); c.updateProjectionMatrix(); c.updateMatrixWorld();
    const mid = this.state.n - 40; this.clouds.material.uniforms.uDrift.value = .35 - mid * .0012; this.world.light(mid, this.focus, c); this.world.tick(time);
    this.train.curtain.visible = true; this.water.mesh.position.set(c.position.x, 0, c.position.z);
    this.r.setClearColor(0x000000, 1); this.water.mirror(this.r, this.scene, c); this.post.render(this.scene, c);
  }
}

/* ---------- the page ---------- */
const sections = PLAN.map((p) => document.getElementById(p.id)), cards = sections.map((s) => s.querySelector('.card, .title'));
const line = document.getElementById('line'), marker = document.getElementById('marker'), links = [...line.querySelectorAll('a')];
let ride3d, spans = [], cur = 0, goal = 0, shown = -1, last = 0, clock = 0, dirty = true, slow = 0;

function measure() {
  const vh = innerHeight; root.style.setProperty('--vh', vh + 'px');
  const narrow = innerWidth < 760, pad = narrow ? 10 : 24, foot = narrow ? 0 : 66, head = 64;
  const tops = cards.map((c) => { const h = c.offsetHeight, room = vh - h - foot; if (c.classList.contains('title')) return narrow ? 104 : Math.max(78, vh * .13); return narrow ? room - pad : Math.min(Math.max(head, (vh - foot - h) / 2 + 10), room - pad); });
  cards.forEach((c, i) => { c.style.top = tops[i] + 'px'; });
  // for each stop: the scroll range while its card is pinned
  spans = sections.map((s, i) => { const y = s.offsetTop - tops[i]; return [Math.max(0, y), y + s.offsetHeight - cards[i].offsetHeight]; });
  const end = root.scrollHeight - vh; spans[spans.length - 1][1] = Math.min(spans[spans.length - 1][1], end);
  const n0 = PLAN[0].nose, all = PLAN[PLAN.length - 1].nose - n0; links.forEach((l) => l.parentElement.style.setProperty('--at', ((PLAN[+l.dataset.to === 1 ? 1 : +l.dataset.from].nose - n0) / all).toFixed(4)));
  dirty = true;
}
/** scroll position -> place on the line: i + .5*w while standing (0..5), then .5..1 while running */
function place(y) {
  for (let i = 0; i < spans.length; i++) { const [a, b] = spans[i], n = spans[i + 1]; if (y <= b || !n) return i + .5 * clamp((y - a) / Math.max(1, b - a), 0, 1); if (y < n[0]) return i + .5 + .5 * clamp((y - b) / Math.max(1, n[0] - b), 0, .99999); }
  return 0;
}
const decode = (u) => { const i = Math.min(PLAN.length - 1, Math.floor(u)), f = u - i; return f <= .5 ? { i, w: f * 2 } : { i, t: (f - .5) * 2 }; };
/** push the subject away from the card */
function offset(u) {
  const o = (i) => { const c = cards[i]; if (!c) return { x: 0, y: 0 }; if (innerWidth < 760) return { x: 0, y: c.classList.contains('title') ? -.05 : Math.min(.24, c.offsetHeight / innerHeight * .42) }; return { x: (c.classList.contains('title') || c.parentElement.dataset.side === 'left') ? (c.classList.contains('title') ? -.10 : -.17) : .17, y: 0 }; };
  const i = Math.floor(u), f = u - i, a = o(i), b = o(Math.min(PLAN.length - 1, i + 1)); if (f <= .5) return a;
  const t = (f - .5) * 2, out = 1 - smoothstep(t, 0, .35), inn = smoothstep(t, .65, 1); return { x: a.x * out + b.x * inn, y: a.y * out + b.y * inn };
}
function mark(i) { if (i === shown) return; shown = i; links.forEach((l) => { const on = +l.dataset.from <= i && i <= +l.dataset.to; if (on) l.setAttribute('aria-current', 'step'); else l.removeAttribute('aria-current'); }); }
function tick(now) {
  requestAnimationFrame(tick); if (document.hidden) { last = 0; return; }
  const dt = last ? Math.min(.1, (now - last) / 1000) : .016; last = now; goal = place(scrollY);
  const calm = REDUCED.matches; let u;
  if (calm) { u = Math.min(PLAN.length - 1, Math.round(goal)) + .25; if (u === cur && !dirty) return; cur = u; } else { const k = 1 - Math.exp(-dt * 4.2); cur += (goal - cur) * k; if (Math.abs(goal - cur) < 1e-5) cur = goal; u = cur; clock += dt; }
  draw(u, calm ? 12 : clock, calm); dirty = false;
  if (!calm) adapt(dt);
}
function draw(u, time, calm) {
  const R = ride3d, s = decode(u), n0 = R.state.n, fov = R.pose(s), v = Math.abs(R.state.n - n0); R.state.speed = lerp(R.state.speed, v, .1); U.wind.value = calm ? .55 : 1 + Math.min(.7, R.state.speed * .5);
  R.frame(fov, time, offset(u)); cards.forEach((c, i) => { const [a, b] = spans[i], y = scrollY, d = Math.max(a - y, y - b, 0), o = calm ? 1 : 1 - smoothstep(d, innerHeight * .03, innerHeight * .24); c.style.opacity = o.toFixed(3); }); const p = clamp((R.state.n - PLAN[0].nose) / (PLAN[PLAN.length - 1].nose - PLAN[0].nose), 0, 1); marker.style.setProperty('--p', p); mark(Math.min(PLAN.length - 1, Math.round(u - .25 + 1e-6))); clack(R.state.speed);
}
/** if frames run long, step the quality down; it never steps back up mid-visit */
function adapt(dt) { const R = ride3d; R.frames++; if (R.frames < 40) return; slow = slow * .96 + (dt > .030 ? 1 : 0) * .04; if (slow > .75 && R.tier > 0) { R.tier--; R.size(); R.frames = 0; slow = 0; } }

// tabbing into a card brings its stop with it
document.querySelector('main').addEventListener('focusin', (e) => {
  if (!ride3d || !e.target.matches(':focus-visible')) return; const i = sections.findIndex((s) => s.contains(e.target)); if (i < 0) return; const [a, b] = spans[i];
  if (scrollY < a || scrollY > b) scrollTo({ top: a + (b - a) * .35, behavior: 'instant' });
});

/* ---------- links to a stop land where its card is pinned ---------- */
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]'); if (!a || !root.classList.contains('ride')) return; const i = PLAN.findIndex((p) => '#' + p.id === a.getAttribute('href')); if (i < 0) return;
  e.preventDefault(); const [s, t] = spans[i]; scrollTo({ top: s + (t - s) * .35, behavior: 'instant' }); history.replaceState(null, '', '#' + PLAN[i].id); sections[i].tabIndex = -1; sections[i].focus({ preventScroll: true });
});

/* ---------- sound: off until asked for ---------- */
let sound = false, clacking = false, sfx; const btn = document.getElementById('sound');
function clack(v) { if (!sfx || !sound) return; const on = v > .12; if (on !== clacking) { clacking = on; if (on) sfx.startClack?.(); else sfx.stopClack?.(); } }
btn.addEventListener('click', () => { sfx = window.SFX; if (!sfx) return; sound = !sound; btn.setAttribute('aria-pressed', String(sound)); btn.querySelector('span').textContent = sound ? 'Sound on' : 'Sound off'; if (sound) { sfx.setMuted(false); sfx.startWind({}); } else { sfx.stopWind?.(); sfx.stopClack?.(); clacking = false; } });

/* ---------- start ---------- */
function fail(e) { console.warn('3D scene unavailable, showing the plain page.', e); root.classList.remove('ride'); root.classList.add('plain'); }
async function start() {
  const canvas = document.getElementById('scene');
  try {
    const probe = document.createElement('canvas'); if (!probe.getContext('webgl2')) throw new Error('no WebGL2');
    await Promise.race([Promise.all([document.fonts.load('700 40px "Barlow Condensed"'), document.fonts.load('600 40px "Barlow Condensed"'), document.fonts.load('400 16px "Barlow"')]), new Promise((r) => setTimeout(r, 2500))]);
    const clouds = await loadClouds('clouds.webp'); root.classList.add('ride'); ride3d = new Ride(canvas, clouds);
  } catch (e) { return fail(e); }
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); fail('context lost'); });
  measure(); { const i = PLAN.findIndex((p) => '#' + p.id === location.hash); if (i > 0) scrollTo({ top: spans[i][0] + (spans[i][1] - spans[i][0]) * .35, behavior: 'instant' }); } cur = goal = place(scrollY); draw(cur, 0, REDUCED.matches); root.classList.add('ready');
  // a phone's address bar sliding away is not a new layout
  const touch = matchMedia('(pointer: coarse)').matches; let W = innerWidth, H = innerHeight;
  addEventListener('resize', () => { if (touch && innerWidth === W && Math.abs(innerHeight - H) < 140) return; W = innerWidth; H = innerHeight; measure(); ride3d.size(); dirty = true; }); new ResizeObserver(measure).observe(document.querySelector('main')); REDUCED.addEventListener?.('change', () => { dirty = true; });
  window.__ride = { ride: ride3d, PLAN, place, spans: () => spans, draw: (u, t = 12) => { cur = u; draw(u, t, false); }, get u() { return cur; }, U, T };
  if (!/[?&]still/.test(location.search)) requestAnimationFrame(tick);
}
start();
