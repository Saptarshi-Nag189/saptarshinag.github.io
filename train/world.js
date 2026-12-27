/* ==========================================================================
   world.js: a railway over the sea.

   Everything beside the line is built in "track space" (x along the line, y up
   from the rail head, z towards the viewer) and bent along the curve, so
   platforms, rails and wires all follow the same track.
   ========================================================================== */
import * as T from '../wander/lib/three.module.js';
import { paint, Kit, mat, U, rng, fbm, vnoise } from './paint.js';

export const RAIL = 3.0;                 // rail head above the water
export const START = -160, END = 2790;   // extent of the line
const zt = (x) => 24 * Math.sin(x * .0031 + .4) + 9 * Math.sin(x * .0072 + 2.0);
export function track(x) {
  const z = zt(x), d = (zt(x + .5) - zt(x - .5));
  return { x, y: RAIL, z, yaw: Math.atan(d) };
}
export function bend(x, y, z) { const p = track(x), s = Math.sin(p.yaw), c = Math.cos(p.yaw); return [x - s * z, RAIL + y, p.z + c * z]; }
/** a point in track space, as a vector */
export const at = (x, y, z) => new T.Vector3(...bend(x, y, z));

export const STOPS = { kolkata: 0, pune: 430, chennai: 900, aro: 1370, omni: 1730, yard: 2080, end: 2600 };

const TEAL = '#2e6f73', TEAL2 = '#25565f', PINK = '#f2b9a8', CORAL = '#ef6f5a', WOOD = '#d9895f', WOOD2 = '#c4724f', DARK = '#5a3a40', PILE = '#7a4c44';

/* ---------- the line itself ---------- */
function trestle(scene) {
  const m = paint({ vertexColors: true, amount: .16, scale: .3 }), L = 40;
  for (let x0 = START; x0 < END; x0 += L) {
    const k = new Kit(), c = x0 + L / 2;
    for (const z of [-.72, .72]) { k.box(L, .07, .08, c, -.035, z, '#c9b8bd', { seg: 5 }); k.box(L, .1, .05, c, -.1, z, '#6b4a4d', { seg: 5 }); }
    for (let i = 0; i < L / .72; i++) { const x = x0 + i * .72, long = i % 6 === 0; k.box(.24, .17, long ? 4.0 : 3.0, x, -.25, 0, i % 3 ? '#8a5a4e' : '#7a4c46'); }
    for (const z of [-.95, .95]) k.box(L, .36, .24, c, -.52, z, DARK, { seg: 5 });
    for (const z of [-1.62, 1.62]) k.box(L, .13, .15, c, -.12, z, '#9a6a58', { seg: 5 });
    for (let x = x0 + 4; x < x0 + L; x += 8) {
      k.box(.36, .34, 3.9, x, -.86, 0, PILE);
      for (const s of [-1, 1]) { k.beam([x, -.9, s * 1.0], [x, -4.4, s * 1.75], .17, PILE); k.beam([x, -1.0, s * 1.35], [x, -2.75, -s * 1.5], .07, DARK, true); k.beam([x - 4, -.7, s * .95], [x, -2.3, s * 1.3], .07, DARK, true); k.beam([x + 4, -.7, s * .95], [x, -2.3, s * 1.3], .07, DARK, true); }
    }
    const q = new T.Mesh(k.geometry(bend), m); q.castShadow = q.receiveShadow = true; scene.add(q);
  }
  // poles and three sagging wires on the far side
  const S = 40, arm = [[5.9, -.75], [5.9, 0], [5.9, .75], [5.25, .45]];
  for (let x0 = START; x0 < END; x0 += S * 2) {
    const k = new Kit();
    for (const x of [x0 + 20, x0 + 20 + S]) {
      k.cyl(.14, .10, 11, x, 1.0, -2.9, '#6b3f3c', { n: 8 }); k.box(.13, .13, 2.1, x, 5.72, -2.9, '#6b3f3c'); k.box(.11, .11, 1.3, x, 5.08, -2.7, '#6b3f3c');
      k.beam([x, 5.0, -2.9], [x, 5.68, -2.05], .035, DARK); k.beam([x, 5.0, -2.9], [x, 5.68, -3.75], .035, DARK);
      for (const [y, z] of arm) k.cyl(.05, .07, .16, x, y - .06, z - 2.9, '#f0dccb', { n: 6 });
      for (const [y, z] of arm) for (let i = 0; i < 10; i++) { const f = (t) => [x + t * S, y - 1.1 * 4 * t * (1 - t), z - 2.9]; k.beam(f(i / 10), f((i + 1) / 10), .022, '#3a2a38'); }
    }
    const q = new T.Mesh(k.geometry(bend), m); q.castShadow = false; scene.add(q);
  }
}

/* ---------- flowers: small meshes, so they hold up when the camera is close ---------- */
function blade(k, h, w, lean, yaw, color, color2) {
  const n = 5, p = []; const X = (t) => lean * t * t, Wd = (t) => w * Math.sin(Math.PI * Math.min(1, .16 + t * .84)) * (1 - t * .25);
  for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n; p.push(-Wd(a), a * h, X(a), Wd(a), a * h, X(a), Wd(b), b * h, X(b), -Wd(a), a * h, X(a), Wd(b), b * h, X(b), -Wd(b), b * h, X(b)); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); k.add(g, color, mat(0, 0, 0, 0, yaw, 0), color2);
}
function flower(petal, petal2, eye, n, r, h) {
  const k = new Kit(), rr = rng(n * 7 + h * 100);
  for (let i = 0; i < 5; i++) blade(k, h * (.5 + rr() * .45), .035 + rr() * .02, .12 + rr() * .22, rr() * 6.3, '#1f7a4a', i % 2 ? '#5fb04a' : '#3d9a55');
  const heads = [[0, h, 0, .5], [.16, h * .78, .08, -.9]];
  for (const [x, y, z, tilt] of heads) {
    k.beam([x * .2, 0, z * .2], [x, y, z], .012, '#3d8a4a');
    const M = mat(x, y, z, tilt, x * 9, 0);
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2, b = Math.PI / n * .82, c = (t, q, l) => [Math.cos(a + t) * q, l, Math.sin(a + t) * q];
      const P = [...c(0, r * .2, 0), ...c(b, r * .72, .02), ...c(b * .55, r, .0), ...c(0, r * .2, 0), ...c(b * .55, r, 0), ...c(-b * .55, r, 0), ...c(0, r * .2, 0), ...c(-b * .55, r, 0), ...c(-b, r * .72, .02)];
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(P.map((_, j) => j % 3 === 1 ? -1 : 0), 3)); k.add(g, i % 2 ? petal : petal2, M);
    }
    k.ball(r * .27, x, y + .015, z, eye, { n: 8, m: 5, sy: .6 });
  }
  const g = k.geometry(), P = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < P.count; i++) uv.setXY(i, 0, Math.max(0, P.getY(i))); 
  const N = g.attributes.normal; for (let i = 0; i < N.count; i++) N.setXYZ(i, N.getX(i) * .3, Math.abs(N.getY(i)) + .8, N.getZ(i) * .3 + .35);
  return g;
}
const KINDS = [
  () => flower('#ffffff', '#fff3ea', '#ffc02e', 11, .125, .74), () => flower('#ff8fa6', '#ffb3bd', '#ffd45c', 8, .125, .62),
  () => flower('#ffa62b', '#ffc04a', '#d9601f', 12, .10, .52), () => flower('#ff5a4d', '#ff7a5e', '#5a2438', 6, .115, .66),
];
class Garden {
  constructor(scene) { this.scene = scene; this.beds = []; }
  bed(x0, x1, z, y, w, seed) { this.beds.push([x0, x1, z, y, w, seed]); }
  build() {
    const m = paint({ vertexColors: true, side: T.DoubleSide, wind: 'grass', card: true, amount: .10, scale: .5 });
    const geos = KINDS.map((f) => f()), mix = [.52, .74, .9, 1];
    const plots = new Map(); // one instanced mesh per flower for every 20 m of platform
    for (const [x0, x1, z, y, w, seed] of this.beds) {
      const key = Math.floor(x0 / 20), r = rng(seed); if (!plots.has(key)) plots.set(key, [[], [], [], []]); const lists = plots.get(key);
      for (let i = 0, n = Math.round((x1 - x0) * 13 * Math.max(1, w / .5)); i < n; i++) { const q = r(), kd = mix.findIndex((v) => q < v); const s = .62 + r() * .5; lists[kd].push(new T.Matrix4().compose(at(x0 + r() * (x1 - x0), y, z + (r() - .5) * w), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), r() * 6.3), new T.Vector3(s, s * (.85 + r() * .4), s))); }
    }
    this.plots = [...plots].map(([key, lists]) => { const g = new T.Group(); g.userData.at = at(key * 20 + 10, 1, 6); lists.forEach((l, i) => { if (!l.length) return; const q = new T.InstancedMesh(geos[i], m, l.length); l.forEach((M, j) => q.setMatrixAt(j, M)); q.castShadow = true; q.receiveShadow = true; q.layers.set(1); q.computeBoundingSphere(); g.add(q); }); this.scene.add(g); return g; });
  }
}

/* ---------- a wooden station on stilts ---------- */
function board(name, local, sub) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 384; const x = c.getContext('2d');
  x.fillStyle = '#ffd21f'; x.fillRect(0, 0, 1024, 384); x.strokeStyle = '#1c1a1e'; x.lineWidth = 14; x.strokeRect(18, 18, 988, 348);
  x.fillStyle = '#1c1a1e'; x.textAlign = 'center'; x.textBaseline = 'middle';
  const fit = (t, f, px, y) => { do { x.font = f.replace('$', px); px -= 4; } while (x.measureText(t).width > 920 && px > 20); x.fillText(t, 512, y); };
  if (local) { fit(local, '600 $px "Noto Sans Bengali","Noto Sans Devanagari","Noto Sans Tamil","Nirmala UI","Kohinoor Bangla","Tamil Sangam MN",sans-serif', 92, 92); fit(name, '700 $px "Barlow Condensed","Arial Narrow",sans-serif', 170, 222); }
  else fit(name, '700 $px "Barlow Condensed","Arial Narrow",sans-serif', 190, 170);
  if (sub) fit(sub, '600 $px "Barlow Condensed","Arial Narrow",sans-serif', 54, 330);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}

function lampPost(k, glow, x, z, dir, lamps) {
  const y = 1.0; k.cyl(.10, .06, 3.7, x, y + 1.85, z, TEAL, { n: 8 }); k.cyl(.17, .14, .4, x, y + .2, z, TEAL2, { n: 8 }); k.ball(.09, x, y + 3.7, z, TEAL, { n: 8, m: 6 });
  const R = .55; for (let i = 0; i < 12; i++) { const f = (t) => { const a = Math.PI * (1 - t * 1.0); return [x + dir * (R + R * Math.cos(a)), y + 3.7 + R * 1.05 * Math.sin(a), z]; }; k.beam(f(i / 12), f((i + 1) / 12), .05, TEAL); }
  const lx = x + dir * 2 * R, ly = y + 3.62; k.cyl(.07, .07, .14, lx, ly, z, TEAL2, { n: 8 }); k.cyl(.33, .10, .2, lx, ly - .15, z, TEAL, { n: 14 }); k.cyl(.35, .35, .035, lx, ly - .26, z, TEAL2, { n: 14 });
  glow.ball(.17, lx, ly - .34, z, '#fff3c4', { n: 10, m: 8 }); lamps.push(at(lx, ly - .36, z));
}

function station(scene, x0, o, garden, lamps, wheels) {
  const { len = 56, name, local, sub, shelters = [-8], flowers = true, seed = 1 } = o;
  const k = new Kit(), g = new Kit(), a = x0 - len / 2, b = x0 + len / 2, z0 = 1.74, z1 = 6.6, Y = 1.0;
  const wood = ['#e39a6b', '#d98a5f', '#e8a676', '#cf7d58'], r = rng(seed * 31 + 5);
  for (let x = a; x < b; x += .34) k.box(.325, .10, z1 - z0, x + .17, Y - .05, (z0 + z1) / 2, wood[Math.floor(r() * 4)]);
  k.box(len, .02, .16, x0, Y + .008, z0 + .42, '#ffc93c', { seg: 4 }); k.box(len + .1, .24, .12, x0, Y - .16, z0 + .02, WOOD2, { seg: 4 }); k.box(len + .1, .30, .14, x0, Y - .2, z1, DARK, { seg: 4 });
  for (const z of [z0 + .5, (z0 + z1) / 2, z1 - .4]) k.box(len, .26, .2, x0, Y - .24, z, DARK, { seg: 4 });
  for (let x = a + 1; x <= b - .5; x += 4.5) { for (const z of [z0 + .55, z1 - .35]) k.cyl(.17, .15, 5.6, x, -1.9, z, PILE, { n: 8 }); k.box(.22, .24, z1 - z0, x, Y - .46, (z0 + z1) / 2, PILE); k.beam([x, .5, z0 + .6], [x, -2.2, z1 - .4], .07, DARK, true); k.beam([x, .2, z1 - .35], [x + 4.5, -2.0, z1 - .35], .07, DARK, true); k.beam([x + 4.5, .2, z1 - .35], [x, -2.0, z1 - .35], .07, DARK, true); }
  // fence: teal rails, pale caps, orange infill
  const post = (x, z) => { k.box(.2, 1.14, .2, x, Y + .57, z, TEAL); k.box(.3, .2, .3, x, Y + 1.2, z, PINK); k.box(.34, .05, .34, x, Y + 1.32, z, '#ffd9c8'); };
  for (let x = a; x < b - 2; x += 3.1) {
    const x2 = Math.min(b, x + 3.1), c = (x + x2) / 2, w = x2 - x; post(x, z1 - .05);
    k.box(w, .13, .12, c, Y + 1.0, z1 - .05, TEAL); k.box(w, .10, .09, c, Y + .18, z1 - .05, TEAL2);
    for (let i = 1; i < 6; i++) k.box(.07, .74, .06, x + w * i / 6, Y + .58, z1 - .05, TEAL2);
    if (flowers) { k.box(w - .5, .42, .62, c, Y + .21, z1 - .55, '#e8804f', { color2: '#f39a63' }); k.box(w - .42, .06, .7, c, Y + .43, z1 - .55, '#c9603f'); k.box(w - .6, .04, .5, c, Y + .44, z1 - .55, '#5a3440'); garden.bed(x + .35, x2 - .35, z1 - .55, Y + .44, .46, seed * 100 + Math.round(x)); }
  }
  post(b, z1 - .05); for (const x of [a, b]) { post(x, z0 + 1.1); k.box(.12, .13, z1 - z0 - 1.2, x, Y + 1.0, (z1 + z0 + 1.1) / 2, TEAL); k.box(.09, .10, z1 - z0 - 1.2, x, Y + .5, (z1 + z0 + 1.1) / 2, TEAL2); }
  // shelters
  for (const s of shelters) {
    const cx = x0 + s, w = o.shelterW || 8.4, zA = 3.0, zB = 5.35, zc = (zA + zB) / 2, top = Y + 2.75;
    for (let i = 0; i <= 3; i++) for (const z of [zA, zB]) {
      const x = cx - w / 2 + .3 + i * (w - .6) / 3; k.box(.2, 2.75, .2, x, Y + 1.375, z, TEAL); k.box(.3, .16, .3, x, Y + .08, z, TEAL2);
      for (const d of [-1, 1]) k.beam([x, top - .75, z], [x + d * .62, top - .05, z], .05, TEAL, true); k.beam([x, top - .75, z], [x, top - .05, z + (z < zc ? 1 : -1) * .62], .05, TEAL, true);
    }
    for (const z of [zA, zB]) k.box(w + 1.0, .2, .16, cx, top + .04, z, TEAL); for (let i = 0; i <= 3; i++) k.box(.14, .18, zB - zA + 1.2, cx - w / 2 + .3 + i * (w - .6) / 3, top + .06, zc, TEAL2);
    const hw = 2.25, hh = 1.12, sl = Math.hypot(hw, hh), an = Math.atan2(hh, hw);
    for (const d of [-1, 1]) {
      const M = (dy) => mat(cx, top + .14 + hh / 2 + dy, zc + d * hw / 2, d * an, 0, 0);
      k.add(new T.BoxGeometry(w + 1.6, .09, sl + .12, 3, 1, 1), CORAL, M(.06)); k.add(new T.BoxGeometry(w + 1.5, .05, sl, 3, 1, 1), '#7b5a86', M(-.02));
      for (let i = 0; i <= 14; i++) k.add(new T.BoxGeometry(.05, .05, sl + .14), '#d9564a', mat(cx - (w + 1.5) / 2 + i * (w + 1.5) / 14, top + .14 + hh / 2 + .125, zc + d * hw / 2, d * an, 0, 0));
      for (const e of [-1, 1]) k.add(new T.BoxGeometry(.09, .20, sl + .16), '#ffd9c8', mat(cx + e * (w / 2 + .82), top + .14 + hh / 2 + .03, zc + d * hw / 2, d * an, 0, 0));
      k.box(w + 1.66, .14, .07, cx, top + .10, zc + d * (hw + .06), '#ffd9c8');
    }
    for (const e of [-1, 1]) { k.ball(.17, cx + e * (w / 2 + .78), top + hh + .42, zc, '#e23b34', { n: 12, m: 10 }); k.beam([cx + e * (w / 2 + .5), top + .1, zc], [cx + e * (w / 2 + .5), top + hh, zc], .07, TEAL, true); k.box(.1, .12, 2.6, cx + e * (w / 2 + .5), top + .42, zc, TEAL); }
    k.box(w + 1.7, .12, .2, cx, top + hh + .24, zc, '#d9564a');
    // bench, and a lantern under the ridge
    for (const q of [-2, 2]) { k.box(2.4, .07, .46, cx + q, Y + .47, zB - .35, WOOD); k.box(2.4, .36, .06, cx + q, Y + .82, zB - .12, WOOD); for (const e of [-1, 1]) k.box(.08, .47, .42, cx + q + e * 1.0, Y + .23, zB - .35, TEAL2); }
    k.beam([cx, top + .1, zc], [cx, top - .3, zc], .015, DARK); k.cyl(.2, .09, .14, cx, top - .3, zc, TEAL2, { n: 10 }); g.ball(.13, cx, top - .42, zc, '#fff0bd', { n: 8, m: 6 }); lamps.push(at(cx, top - .45, zc));
  }
  (o.lamps || [-20, 6, 21]).forEach((q, i) => lampPost(k, g, x0 + q, z1 - .55, o.lampDir || 1, lamps));
  // boards: one facing the sea, one across the end of the platform
  const tx = paint({ map: board(name, local, sub), amount: .05, side: T.DoubleSide, glow: .45 });
  const face = (x, z, ry) => { const q = new T.Mesh(new T.PlaneGeometry(4.6, 1.73), tx); q.position.copy(at(x, Y + 2.05, z)); q.rotation.y = -track(x).yaw + ry; q.castShadow = true; q.receiveShadow = true; scene.add(q); };
  const bx = x0 + (o.board ?? 11); for (const e of [-1.8, 1.8]) k.box(.14, 2.9, .14, bx + e, Y + 1.45, z1 - 1.12, '#f4efe6'); face(bx, z1 - 1.03, 0);
  if (o.endBoard !== false) { const ex = x0 + (o.endBoard ?? len / 2 - 2.2); for (const e of [-1.75, 1.75]) k.box(.14, 2.9, .14, ex, Y + 1.45, 4.35 + e, '#f4efe6'); face(ex + .09, 4.35, Math.PI / 2); }
  // pinwheels
  for (const [px, pz, h, s] of (o.pinwheels || [])) {
    k.cyl(.035, .03, h, x0 + px, Y + h / 2, pz, '#f3d7c6', { n: 6 }); const w = pinwheel(s); w.position.copy(at(x0 + px + .09, Y + h, pz)); w.rotation.y = Math.PI / 2 - track(x0).yaw - .25; scene.add(w); wheels.push(w.children[0]);
  }
  const m = paint({ vertexColors: true, amount: .13, scale: .3 }), q = new T.Mesh(k.geometry(bend), m); q.castShadow = q.receiveShadow = true; scene.add(q);
  scene.add(new T.Mesh(g.geometry(bend), paint({ vertexColors: true, amount: 0, glow: 5 })));
}

function pinwheel(s = 1) {
  const k = new Kit(), cols = [['#e8352f', '#f0685a'], ['#1f8f9c', '#54b9bd'], ['#f6b02c', '#ffd25e'], ['#ff7f5c', '#ffae8a']];
  cols.forEach(([c, c2], i) => {
    const a = i * Math.PI / 2, R = (x, y, z) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a), z];
    const tri = (A, B, C, col) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([...A, ...B, ...C], 3)); g.computeVertexNormals(); k.add(g, col); };
    tri(R(0, 0, .02), R(.92, .10, .0), R(.56, .56, .02), c); tri(R(0, 0, .02), R(.56, .56, .02), R(.17, .30, .20), c2); tri(R(0, 0, .02), R(.92, .10, 0), R(.42, -.10, .07), c2);
  });
  k.cyl(.10, .10, .06, 0, 0, .13, '#f5a623', { rx: Math.PI / 2, n: 14 }); k.cyl(.055, .055, .1, 0, 0, .15, '#5a3440', { rx: Math.PI / 2, n: 12 });
  const g = new T.Group(), q = new T.Mesh(k.geometry(), paint({ vertexColors: true, side: T.DoubleSide, amount: .08, scale: .7 })); q.castShadow = true; q.scale.setScalar(s); g.add(q); return g;
}

/* ---------- hills: layered paper silhouettes with a wooded crest ---------- */
function hills(scene) {
  const mk = (z, amp, seed, gap, haze, x0, x1, step) => {
    const p = [], q = [];
    const H = (x) => { const e = fbm(x * .0011 + seed, seed * 3.1, 3); const big = Math.max(0, e - gap) / (1 - gap); return big <= 0 ? -6 : amp * Math.pow(big, .8) * (1 + .55 * fbm(x * .006 + 9, seed, 3)) + amp * .055 * vnoise(x * .09, seed) + amp * .03 * vnoise(x * .25, seed + 4) - 2; };
    for (let x = x0; x < x1; x += step) { const a = H(x), b = H(x + step); if (a < -5 && b < -5) continue; p.push(x, -3, 0, x + step, -3, 0, x + step, b, 0, x, -3, 0, x + step, b, 0, x, a, 0); q.push(0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(q, 2));
    const m = new T.ShaderMaterial({
      side: T.DoubleSide, uniforms: { uNoise: U.noise, uHor: U.hor, uMid: U.mid, uShade: U.shade, uSunCol: U.sunCol, uNight: U.night, uHaze: { value: haze }, uAmp: { value: amp } },
      vertexShader: 'varying vec3 vP; varying float vC; void main(){ vC = uv.y; vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec3 vP; varying float vC; uniform sampler2D uNoise; uniform vec3 uHor,uMid,uShade,uSunCol; uniform float uHaze,uAmp,uNight;
        void main(){ float n = texture2D(uNoise, vP.xy*vec2(.006,.016)).r, b = texture2D(uNoise, vP.xy*vec2(.02,.05)).g;
          vec3 c = mix(uShade*vec3(.36,.50,.58), uMid*vec3(.42,.62,.60), .45); c *= .78+.5*smoothstep(.35,.7,n)+.16*(b-.5); c += uSunCol*.05*smoothstep(.55,.8,n)*vC;
          float mist = 1.-smoothstep(-3.,uAmp*.8,vP.y+ (n-.5)*uAmp*.25); c = mix(c, uHor*.96, clamp(uHaze+mist*.42,0.,.96)); gl_FragColor = vec4(c,1.); }`,
    });
    const o = new T.Mesh(g, m); o.position.z = z; o.frustumCulled = false; scene.add(o); return o;
  };
  mk(-1900, 210, 3.7, .40, .74, -3200, 6200, 9); mk(-1250, 150, 8.2, .47, .56, -2400, 5200, 6); mk(-780, 88, 14.9, .54, .36, -1500, 4400, 4);
}

/* ---------- solid islands ---------- */
function leafTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), r = rng(5);
  for (let i = 0; i < 150; i++) { const a = r() * 6.3, d = Math.sqrt(r()) * 96, v = 150 + r() * 105; x.save(); x.translate(128 + Math.cos(a) * d, 128 + Math.sin(a) * d); x.rotate(r() * 6.3); x.fillStyle = `rgb(${v},${v},${v})`; x.beginPath(); x.ellipse(0, 0, 17 + r() * 9, 7 + r() * 4, 0, 0, 7); x.fill(); x.restore(); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}
function treeGeometry(seed, n, w, h) {
  const r = rng(seed), p = [], q = [], u = [], c = []; const V = new T.Vector3(), X = new T.Vector3(), Y = new T.Vector3(), N = new T.Vector3();
  const blobs = [...Array(6)].map(() => { const a = r() * 6.3, d = r() * .55; return [Math.cos(a) * d * w, h * (.55 + r() * .5), Math.sin(a) * d * w, .55 + r() * .4]; });
  for (let i = 0; i < n; i++) {
    const b = blobs[i % 6]; N.set(r() * 2 - 1, r() * 1.7 - .55, r() * 2 - 1).normalize(); const R = w * .62 * b[3]; V.set(b[0] + N.x * R, b[1] + N.y * R * .8, b[2] + N.z * R);
    X.set(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1).cross(N).normalize(); Y.crossVectors(N, X); const s = w * (.30 + r() * .16); N.lerp(new T.Vector3(b[0] / w, .55, b[2] / w), .35).normalize();
    const t = Math.min(1, Math.max(0, V.y / (h * 1.45))), sh = .55 + .5 * t;
    for (const [a, d] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { p.push(V.x + X.x * a * s + Y.x * d * s, V.y + X.y * a * s + Y.y * d * s, V.z + X.z * a * s + Y.z * d * s); q.push(N.x, N.y, N.z); u.push(a * .5 + .5, d * .5 + .5); c.push(sh, sh, sh * .95); }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(q, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); return g;
}
export class Isle {
  constructor(scene, mats, { x, z, rx, rz, h, seed = 1, trees = 90, tree = 5, flat, sand = 1.4, keep }) {
    this.o = { x, z, rx, rz, h, seed, flat }; const nx = Math.min(110, Math.ceil(rx / 1.6)), nz = Math.min(90, Math.ceil(rz / 1.6)), g = new T.PlaneGeometry(rx * 2.4, rz * 2.4, nx, nz).rotateX(-Math.PI / 2), P = g.attributes.position, c = [];
    for (let i = 0; i < P.count; i++) P.setY(i, this.height(P.getX(i) + x, P.getZ(i) + z)); g.computeVertexNormals();
    const N = g.attributes.normal, C = new T.Color(), A = new T.Color('#f3d9a4'), G = new T.Color('#86b84e'), G2 = new T.Color('#5a9a52'), K = new T.Color('#a98a80');
    for (let i = 0; i < P.count; i++) { const y = P.getY(i), n = fbm((P.getX(i) + x) * .05, (P.getZ(i) + z) * .05, 3); C.copy(G).lerp(G2, T.MathUtils.smoothstep(n, .35, .65)); C.lerp(K, T.MathUtils.smoothstep(1 - N.getY(i), .40, .62)); C.lerp(A, 1 - T.MathUtils.smoothstep(y, sand, sand + 1.1)); c.push(C.r, C.g, C.b); }
    g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); const m = new T.Mesh(g, mats.ground); m.position.set(x, 0, z); m.receiveShadow = true; scene.add(m);
    if (trees) {
      const r = rng(seed * 17), l = [[], []]; let guard = 0;
      while (l[0].length + l[1].length < trees && guard++ < trees * 30) { const a = r() * 6.3, d = Math.sqrt(r()), px = x + Math.cos(a) * d * rx, pz = z + Math.sin(a) * d * rz, y = this.height(px, pz); if (y < sand + 1.6 || (keep && keep(px, pz)) || fbm(px * .03 + 7, pz * .03, 2) < .42) continue; const s = tree / 5 * (.7 + r() * .7); l[r() < .5 ? 0 : 1].push(new T.Matrix4().compose(new T.Vector3(px, y - .3, pz), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), r() * 6.3), new T.Vector3(s, s * (.85 + r() * .35), s))); }
      const tint = ['#5fae57', '#7fbf4f', '#4a9b62', '#93c653', '#3f8f63'].map((s) => new T.Color(s));
      l.forEach((L, i) => { if (!L.length) return; for (const [geo, mt, col] of [[mats.tree[i], mats.leaf, 1], [mats.trunk, mats.bark, 0]]) { const q = new T.InstancedMesh(geo, mt, L.length); L.forEach((M, j) => { q.setMatrixAt(j, M); if (col) q.setColorAt(j, tint[Math.floor(r() * 5)]); }); q.castShadow = true; q.receiveShadow = !col; q.computeBoundingSphere(); scene.add(q); } });
    }
  }
  height(px, pz) {
    const { x, z, rx, rz, h, seed, flat } = this.o, u = (px - x) / rx, v = (pz - z) / rz, w = (fbm(px * .02 + seed * 9, pz * .02, 3) - .5) * .5, d = Math.hypot(u, v) + w;
    let y = h * Math.pow(Math.max(0, 1 - d * d), 1.15) * (.72 + .56 * fbm(px * .018 + seed, pz * .018 + 3, 4)) + (1 - T.MathUtils.smoothstep(d, .82, 1.04)) * 2.2 - .1 - Math.max(0, d - .98) * 9; if (flat) y = flat(px, pz, y); return y;
  }
}

/* ---------- landmarks: quiet hints of where each stop is ---------- */
function bridge(scene) { // Kolkata: a cantilever bridge in the haze
  const k = new Kit(), C = '#7b7f95', y0 = 17, L = 330, T1 = 78;
  k.box(L, 2.2, 9, 0, y0, 0, C); const top = (x) => { const a = Math.abs(x); return a < T1 ? y0 + 20 + 42 * Math.pow(a / T1, 1.5) : y0 + 62 * Math.pow(Math.max(0, 1 - (a - T1) / (L / 2 - T1)), 1.1) + 2; };
  for (const z of [-4, 4]) { const n = 34; for (let i = 0; i < n; i++) { const a = -L / 2 + L * i / n, b = a + L / n; k.beam([a, top(a), z], [b, top(b), z], .8, C, true); k.beam([a, y0, z], [a, top(a), z], .42, C, true); if (i % 2) k.beam([a, y0, z], [b, top(b), z], .34, C, true); else k.beam([a, top(a), z], [b, y0, z], .34, C, true); } for (const s of [-1, 1]) k.box(3.2, 66, 1.6, s * T1, y0 + 30, z, C); }
  for (const s of [-1, 1]) k.box(12, 22, 16, s * T1, 7, 0, '#8d8a98');
  const m = new T.Mesh(k.geometry(), paint({ vertexColors: true, amount: .08, scale: .03 })); m.position.set(-5, 0, -470); m.rotation.y = -.35; scene.add(m);
}
function dish(k, x, y, z, s, yaw, tilt) { // Pune: the radio telescopes
  k.cyl(1.7 * s, 1.1 * s, 7 * s, x, y + 3.2 * s, z, '#d9c9c6', { n: 10 }); k.box(2.4 * s, 1.2 * s, 2.4 * s, x, y + 7 * s, z, '#b9a7ab');
  const M = mat(x, y + 8.2 * s, z, 0, yaw, 0).multiply(mat(0, 0, 0, tilt, 0, 0)), pts = [...Array(8)].map((_, i) => new T.Vector2(i / 7 * 7 * s + .01, Math.pow(i / 7, 2) * 2.3 * s));
  const g = new T.LatheGeometry(pts, 26); k.add(g, '#fff4ea', M); const back = g.clone(); { const N = back.toNonIndexed(), P = N.attributes.position; for (let i = 0; i < P.count; i += 3) { const a = [P.getX(i), P.getY(i), P.getZ(i)]; P.setXYZ(i, P.getX(i + 1), P.getY(i + 1) - .04, P.getZ(i + 1)); P.setXYZ(i + 1, a[0], a[1] - .04, a[2]); } N.computeVertexNormals(); k.add(N, '#cbb8bd', M); }
  const kk = new Kit(); for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, f = (t) => [Math.cos(a) * 7 * s * t, (t * t * 2.3 + .07) * s, Math.sin(a) * 7 * s * t]; for (let j = 0; j < 4; j++) kk.beam(f(j / 4), f((j + 1) / 4), .055 * s, '#c9aeb2'); } for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .78; kk.beam([Math.cos(a) * 5.2 * s, 1.3 * s, Math.sin(a) * 5.2 * s], [0, 5.0 * s, 0], .11 * s, '#9a7f86'); } kk.box(.7 * s, .7 * s, .7 * s, 0, 5 * s, 0, '#e2574a'); k.add(kk.geometry(), '#a98d92', M);
}
function lighthouse(k, g, x, y, z) {
  for (let i = 0; i < 6; i++) k.cyl(2.5 - i * .24, 2.5 - (i + 1) * .24, 3.4, x, y + 1.7 + i * 3.4, z, i % 2 ? '#fff4e8' : '#e2453a', { n: 18 });
  k.cyl(1.9, 1.9, .3, x, y + 20.6, z, '#4b3a49', { n: 18 }); g.cyl(.85, .85, 1.7, x, y + 21.6, z, '#fff3c4', { n: 12 }); k.cyl(1.25, .1, 1.3, x, y + 23.1, z, '#e2453a', { n: 14 }); for (let i = 0; i < 8; i++) k.cyl(.05, .05, 1.8, x + 1.05 * Math.cos(i * .785), y + 21.6, z + 1.05 * Math.sin(i * .785), '#4b3a49', { n: 5 });
}
function house(k, g, x, y, z, s, yaw, wall, roof) {
  const M = mat(x, y, z, 0, yaw, 0, s, s, s), B = (w, h, d, a, b, c, col) => k.add(new T.BoxGeometry(w, h, d), col, M.clone().multiply(mat(a, b, c)));
  B(6, 10, 5, 0, -.9, 0, wall); for (const d of [-1, 1]) k.add(new T.BoxGeometry(6.9, .25, 3.5), roof, M.clone().multiply(mat(0, 5.0, d * 1.45, d * .62, 0, 0)));
  const p = [-3, 4.1, -2.5, -3, 4.1, 2.5, -3, 6, 0]; for (const e of [-1, 1]) { const q = new T.BufferGeometry(), v = e < 0 ? p : [3, 4.1, 2.5, 3, 4.1, -2.5, 3, 6, 0]; q.setAttribute('position', new T.Float32BufferAttribute(v, 3)); q.computeVertexNormals(); k.add(q, wall, M); }
  for (const a of [-1.8, 1.8]) { B(1.1, 1.2, .12, a, 2.6, 2.52, '#5a4458'); g.add(new T.BoxGeometry(.85, .95, .12), '#9fc4cf', M.clone().multiply(mat(a, 2.6, 2.56))); } B(1.2, 2.2, .12, 0, 1.4, 2.52, '#8a4a3c');
}
function boat(sail) {
  const k = new Kit(), h = new T.SphereGeometry(1, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2); k.add(h, '#b5563f', mat(0, .75, 0, 0, 0, 0, 3.1, 1.05, .95), '#e27a55'); k.box(5.0, .10, 1.3, 0, .66, 0, '#e3a679'); k.cyl(1, 1, .1, 0, .78, 0, '#f6dcbd', { n: 20, sx: 3.1, sz: .97 });
  k.cyl(.07, .05, 4.8, .2, 3.0, 0, '#8a5a4e', { n: 6 }); const s = new T.BufferGeometry(); s.setAttribute('position', new T.Float32BufferAttribute([.1, 5.2, 0, .1, 1.3, 0, -2.6, 1.5, .5, .35, 5.0, 0, 2.3, 1.4, .35, .35, 1.4, 0], 3)); s.computeVertexNormals(); k.add(s, sail); return k.geometry();
}

/* ---------- time of day, keyed to position along the line ---------- */
const C = (s) => new T.Color(s);
const TOD = [ // x, top, mid, horizon, sun colour & strength, sky fill, ground fill, fill strength, cloud light, cloud shade, deep, shallow, sun direction, night, stars, cirrus
  [-200, '#0f5fc4', '#3fa0ea', '#cdeef2', '#fff0d2', 3.1, '#8fb4f2', '#e9b98f', 1.75, '#fffdf6', '#86a9dc', '#0f6f9f', '#21b7b7', [.50, .56, .66], 0, 0, 1],
  [430, '#0d5cc0', '#48a8ea', '#d8f1ec', '#fff4da', 3.2, '#93b8f2', '#dfc79a', 1.75, '#ffffff', '#8fb0dd', '#0d6b9b', '#22bdb6', [.10, .78, .62], 0, 0, .8],
  [760, '#1a62b8', '#6db3df', '#ffe7bd', '#ffdba6', 3.1, '#9aaee6', '#e8b083', 1.65, '#fff4df', '#8f9fd0', '#13688f', '#27b3ad', [-.62, .44, .60], 0, 0, .9],
  [900, '#2f63ab', '#86a9cf', '#ffc87f', '#ffc07a', 3.0, '#a99be0', '#ef9f76', 1.6, '#ffe9cf', '#8478bd', '#1b5f86', '#1fa7a4', [-.74, .27, .50], .08, 0, 1],
  [1080, '#3a4f97', '#b487b8', '#ff9f63', '#ff9e62', 2.6, '#a486d2', '#e08a7a', 1.6, '#ffcfae', '#75609f', '#2a4f7e', '#2b8c98', [-.80, .15, .36], .3, 0, 1],
  [1330, '#2b3a80', '#8d6bae', '#ff9d86', '#ff8f78', 1.7, '#8d84d6', '#a4749a', 1.75, '#f5a9ab', '#5b4f93', '#27406f', '#2f7089', [-.78, .10, .20], .72, .25, .7],
  [1560, '#0e1a4a', '#2a3a7e', '#7f73ae', '#a9b8ff', 1.25, '#6f86d8', '#4f5590', 1.7, '#7f8cc9', '#2f3a78', '#122a55', '#1d5673', [-.35, .55, .62], 1, 1, .35],
  [1830, '#0b1642', '#23377a', '#5f76b4', '#afc0ff', 1.3, '#6c88dc', '#465390', 1.7, '#7c90cf', '#2a3a78', '#10284f', '#1b526f', [-.20, .60, .62], 1, 1, .3],
  [2080, '#1b2a66', '#4d5fa6', '#e3a5ae', '#c9b9ff', 1.4, '#8390dc', '#7c6a98', 1.75, '#c7a3c6', '#4b5597', '#1d3c6b', '#2a6c86', [-.45, .42, .62], .7, .4, .5],
  [2330, '#2a5bb0', '#7fa7da', '#ffd2ae', '#ffc99a', 2.4, '#9aa9e8', '#e0a58a', 1.75, '#ffe3cc', '#8b93cf', '#1b5f8c', '#29a2a8', [-.66, .30, .60], .12, 0, 1],
  [2600, '#0f61c6', '#46a4ec', '#e6f3ea', '#fff0cf', 3.15, '#93b6f2', '#e8bd92', 1.75, '#fffdf4', '#8cabdf', '#0f6f9f', '#22bab8', [-.30, .62, .72], 0, 0, 1],
].map((r) => ({ x: r[0], top: C(r[1]), mid: C(r[2]), hor: C(r[3]), sunCol: C(r[4]), sun: r[5], sky: C(r[6]), gnd: C(r[7]), fill: r[8], lit: C(r[9]), shade: C(r[10]), deep: C(r[11]), shallow: C(r[12]), dir: new T.Vector3(...r[13]).normalize(), night: r[14], stars: r[15], cirrus: r[16] }));

/* ---------- assemble ---------- */
export class World {
  constructor(scene) {
    this.scene = scene; const lamps = this.lamps = [], garden = this.garden = new Garden(scene); this.wheels = [];
    this.sun = new T.DirectionalLight(0xffffff, 3); this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -.0006; this.sun.shadow.normalBias = .035; const s = this.sun.shadow.camera; s.near = 1; s.far = 260; scene.add(this.sun, this.sun.target);
    this.hemi = new T.HemisphereLight(0xffffff, 0xffffff, 1.7); scene.add(this.hemi); scene.fog = new T.Fog(0xffffff, 120, 2100);
    trestle(scene); hills(scene); bridge(scene);
    station(scene, STOPS.kolkata, { name: 'KOLKATA', local: 'কলকাতা', len: 62, shelters: [-9], seed: 1, lamps: [-23, 2.6, 27.6], board: 20.5, endBoard: -26, pinwheels: [[8.2, 5.75, 1.75, .8], [9.4, 6.2, 1.35, .52]] }, garden, lamps, this.wheels);
    station(scene, STOPS.pune, { name: 'PUNE', local: 'पुणे', len: 56, shelters: [7], seed: 2, board: 17, lamps: [-22, -2, 23.5] }, garden, lamps, this.wheels);
    station(scene, STOPS.chennai, { name: 'CHENNAI', local: 'சென்னை', len: 118, shelters: [-30, 22], seed: 3, board: 40, lamps: [-52, -20, 6, 34, 54] }, garden, lamps, this.wheels);
    station(scene, STOPS.aro, { name: 'ARO', sub: 'Autonomous Research Operator', len: 46, shelters: [6], seed: 4, board: 13.5, lamps: [-20, -3, 19.6] }, garden, lamps, this.wheels);
    station(scene, STOPS.omni, { name: 'OMNISCIENCE PRO', len: 46, shelters: [-8], seed: 5, board: 15, lamps: [-20, 1, 19] }, garden, lamps, this.wheels);
    station(scene, STOPS.yard, { name: 'WORKSHOP', len: 46, shelters: [8], seed: 6, board: 15, lamps: [-20, -1, 19] }, garden, lamps, this.wheels);
    station(scene, STOPS.end, { name: 'JOURNEY’S END', len: 60, shelters: [-10, 12], seed: 7, board: 22, lamps: [-26, -3, 24] }, garden, lamps, this.wheels);
    garden.build();
    // islands
    const lt = leafTexture(), mats = { ground: paint({ vertexColors: true, terrain: true, amount: .22, scale: .05 }), leaf: paint({ map: lt, alphaTest: .45, side: T.DoubleSide, vertexColors: true, wind: 'leaf', card: true, amount: .14, scale: .1 }), bark: paint({ color: '#7a5048', amount: .1 }), tree: [treeGeometry(3, 110, 3.0, 5.2), treeGeometry(8, 110, 2.5, 6.4)], trunk: new T.CylinderGeometry(.18, .34, 4.4, 6).translate(0, 2.0, 0) };
    const pune = new Isle(scene, mats, { x: 470, z: zt(470) - 150, rx: 150, rz: 78, h: 40, seed: 2, trees: 260, tree: 8, keep: (x, z) => z > zt(470) - 118 && Math.abs(x - 470) < 95 });
    const chen = new Isle(scene, mats, { x: 985, z: zt(985) - 74, rx: 58, rz: 30, h: 9, seed: 5, trees: 70, tree: 5, keep: (x, z) => Math.hypot(x - 968, z - (zt(985) - 74)) < 9 });
    const X = STOPS.end, tz = zt(X + 60); const home = this.home = new Isle(scene, mats, { x: X + 150, z: tz - 40, rx: 185, rz: 150, h: 58, seed: 9, trees: 620, tree: 8, flat: (px, pz, y) => { const d = Math.abs(pz - zt(px)), f = 1 - T.MathUtils.smoothstep(d, 26, 74), t = 1 - T.MathUtils.smoothstep(px, X + 95, X + 150); return T.MathUtils.lerp(y, Math.min(y, RAIL - .75), f * t); }, keep: (x, z) => (z < zt(x) + 12 && z > zt(x) - 44 && x < X + 135) || (z > tz - 26 && z < tz + 62 && x < X + 175 && x > X + 18) });
    for (const [x, z, rx, h, t] of [[210, -120, 26, 10, 26], [660, -210, 44, 20, 60], [1210, -170, 30, 12, 30], [1540, -260, 60, 28, 80], [1930, -150, 22, 8, 18], [2260, -230, 52, 24, 70], [-190, -190, 48, 20, 60], [300, 95, 14, 5, 6], [1500, 110, 16, 6, 8]]) new Isle(scene, mats, { x, z: zt(x) + z, rx, rz: rx * .62, h, seed: Math.abs(x) * .01 + 1, trees: t, tree: 5 });
    // things standing on them
    const k = new Kit(), g = new Kit();
    for (const [dx, dz, s, yw] of [[-62, 52, .95, .75], [-20, 58, 1.2, .62], [26, 55, 1.05, .70], [70, 48, .9, .55], [4, 30, .85, .66]]) { const px = 470 + dx, pz = zt(470) - 150 + dz; dish(k, px, pune.height(px, pz) - .3, pz, s, yw, 1.12); }
    { const px = 968, pz = zt(985) - 74; lighthouse(k, g, px, chen.height(px, pz) - .4, pz); lamps.push(new T.Vector3(px, chen.height(px, pz) + 21, pz)); }
    const r = rng(42), walls = ['#fff1df', '#ffe0c2', '#f6d3c4', '#e9e2ee'], roofs = ['#e2604b', '#d9774a', '#4f8f96', '#c94f48'];
    const lots = []; for (let i = 0, n = 0; i < 900 && n < 30; i++) { const px = X + 26 + r() * 142, near = r() < .4, d = near ? 16 + r() * 34 : -(15 + r() * 42), pz = zt(px) + d, y = home.height(px, pz); if (y < 1.9 || y > 20 || (near && px < X + 118) || lots.some(([a, b]) => Math.hypot(a - px, b - pz) < 10.5)) continue; lots.push([px, pz]); n++; house(k, g, px, y, pz, .8 + r() * .4, (r() - .5) * .7, walls[n % 4], roofs[(n * 7) % 4]); if (n % 3 === 0) lamps.push(new T.Vector3(px, y + 3, pz + 3.4)); }
    { const p = track(X + 118); k.box(1.2, 1.3, 3.0, p.x, RAIL + .65, p.z, '#e2362b'); k.box(1.0, .3, 3.1, p.x - .2, RAIL + 1.0, p.z, '#fff1df'); }
    const lm = new T.Mesh(k.geometry(), paint({ vertexColors: true, amount: .10, scale: .12 })); lm.castShadow = lm.receiveShadow = true; scene.add(lm); scene.add(new T.Mesh(g.geometry(), paint({ vertexColors: true, amount: 0, glow: 4 })));
    // fishing boats
    this.boats = []; const bg = [boat('#fff3df'), boat('#ffb08a'), boat('#f7d77e')], bm = paint({ vertexColors: true, side: T.DoubleSide, amount: .1 });
    [[70, -48], [150, -105], [-60, -80], [330, 60], [560, -60], [720, -95], [860, -120], [1060, -60], [1150, 46], [1450, -70], [1640, -46], [1800, -95], [2000, -60], [2200, 70], [2420, -80], [2500, -42], [2530, 48]].forEach(([x, z], i) => { const b = new T.Mesh(bg[i % 3], bm); b.position.set(x, 0, zt(x) + z); b.rotation.y = i * 1.7; b.castShadow = true; scene.add(b); this.boats.push(b); });
    this.glow(); this.gulls(); this.petals(); this.now = { ...TOD[0] };
    // three real lights shared by whichever lamps are closest
    this.pool = [0, 1, 2].map(() => { const p = new T.PointLight('#ffc27a', 0, 26, 1.6); scene.add(p); return p; });
  }
  glow() {
    const g = new T.BufferGeometry().setFromPoints(this.lamps), c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), r = x.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,236,190,1)'); r.addColorStop(.18, 'rgba(255,205,130,.55)'); r.addColorStop(.5, 'rgba(255,170,90,.14)'); r.addColorStop(1, 'rgba(255,150,70,0)'); x.fillStyle = r; x.fillRect(0, 0, 64, 64);
    this.halo = new T.Points(g, new T.PointsMaterial({ map: new T.CanvasTexture(c), size: 6.5, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false })); this.halo.frustumCulled = false; this.scene.add(this.halo);
  }
  gulls() {
    const p = [], u = []; for (const s of [-1, 1]) { const V = [[0, 0, .16], [0, 0, -.14], [s * .55, .10, -.02], [s * .55, .10, -.02], [0, 0, -.14], [s * .50, .1, -.16], [s * .55, .10, -.02], [s * .50, .1, -.16], [s * 1.25, .04, -.34]]; for (const v of V) { p.push(...v); u.push(Math.abs(v[0]), 0); } }
    const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); const r = rng(9), a = []; const n = 15; for (let i = 0; i < n; i++) a.push(r() * 6.3, 16 + r() * 34, 9 + r() * 16, r()); g.setAttribute('a', new T.InstancedBufferAttribute(new Float32Array(a), 4)); g.instanceCount = n;
    this.gull = new T.Mesh(g, new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { uTime: U.time, uC: { value: new T.Vector3() }, uLit: U.lit, uShade: U.shade }, vertexShader: 'attribute vec4 a; uniform float uTime; uniform vec3 uC; varying float vS; void main(){ float t = uTime*.11*(.7+a.w*.6)+a.x; vec3 p = position*1.0; float f = sin(uTime*(5.+a.w*2.)+a.x*9.)*smoothstep(-.2,.7,sin(uTime*.5+a.x*5.)); p.y += uv.x*uv.x*f*.42; float y = t+1.57; vec3 q = vec3(p.x*cos(y)+p.z*sin(y),p.y,-p.x*sin(y)+p.z*cos(y)); vec3 c = uC+vec3(cos(t)*a.y,a.z+sin(uTime*.4+a.x)*1.2,-sin(t)*a.y*.7); vS = p.y; gl_Position = projectionMatrix*viewMatrix*vec4(c+q,1.); }', fragmentShader: 'uniform vec3 uLit,uShade; varying float vS; void main(){ gl_FragColor = vec4(mix(uShade,uLit,.75+vS),1.); }' })); this.gull.frustumCulled = false; this.gull.layers.set(1); this.scene.add(this.gull);
  }
  petals() {
    const n = 44, g = new T.InstancedBufferGeometry(), P = new T.CircleGeometry(.05, 9); g.index = P.index; g.setAttribute('position', P.attributes.position); const r = rng(77), a = [], c = [], cols = ['#ff8fa6', '#ffb347', '#ffd0c8', '#ff6f61', '#fff3df'].map((s) => new T.Color(s));
    for (let i = 0; i < n; i++) { a.push(r(), r(), r(), r()); const q = cols[i % 5]; c.push(q.r, q.g, q.b); } g.setAttribute('a', new T.InstancedBufferAttribute(new Float32Array(a), 4)); g.setAttribute('c', new T.InstancedBufferAttribute(new Float32Array(c), 3)); g.instanceCount = n;
    this.petal = new T.Mesh(g, new T.ShaderMaterial({ side: T.DoubleSide, transparent: true, uniforms: { uTime: U.time, uC: { value: new T.Vector3() }, uAmt: { value: 1 } }, vertexShader: 'attribute vec4 a; attribute vec3 c; uniform float uTime; uniform vec3 uC; varying vec3 vC; void main(){ vC = c; vec3 S = vec3(34.,12.,34.); vec3 o = a.xyz*S + vec3(-uTime*(1.5+a.w*1.4), -uTime*(.22+a.w*.22)+sin(uTime*.9+a.w*40.)*.5, sin(uTime*.7+a.w*30.)*.8); o = mod(o - uC, S) - S*.5 + uC; float t = uTime*(2.+a.w*3.)+a.w*50.; vec3 p = position*smoothstep(1.8,4.5,distance(o,uC)); p = vec3(p.x*cos(t), p.y*(.4+.6*sin(t*.7)), p.x*sin(t)); gl_Position = projectionMatrix*viewMatrix*vec4(o+p,1.); }', fragmentShader: 'varying vec3 vC; uniform float uAmt; void main(){ gl_FragColor = vec4(vC,uAmt); }' })); this.petal.frustumCulled = false; this.petal.layers.set(1); this.scene.add(this.petal);
  }
  /** set the hour for a point on the line, and centre lights and birds on what the camera sees */
  light(x, focus, cam) {
    let i = 0; while (i < TOD.length - 2 && x > TOD[i + 1].x) i++; const a = TOD[i], b = TOD[i + 1], t = T.MathUtils.smootherstep(x, a.x, b.x), n = this.now;
    for (const k of ['top', 'mid', 'hor', 'lit', 'shade', 'deep', 'shallow', 'sunCol']) U[k].value.lerpColors(a[k], b[k], t);
    U.night.value = T.MathUtils.lerp(a.night, b.night, t); U.stars.value = T.MathUtils.lerp(a.stars, b.stars, t); U.cirrus.value = T.MathUtils.lerp(a.cirrus, b.cirrus, t); U.sunDir.value.lerpVectors(a.dir, b.dir, t).normalize();
    this.sun.color.copy(U.sunCol.value); this.sun.intensity = T.MathUtils.lerp(a.sun, b.sun, t); this.hemi.color.lerpColors(a.sky, b.sky, t); this.hemi.groundColor.lerpColors(a.gnd, b.gnd, t); this.hemi.intensity = T.MathUtils.lerp(a.fill, b.fill, t); this.scene.fog.color.copy(U.hor.value).lerp(U.mid.value, .25);
    const d = U.sunDir.value, R = Math.min(75, Math.max(26, focus.distanceTo(cam.position) * 1.15)), s = this.sun.shadow.camera, tx = R / 1024; if (Math.abs(s.right - R) > .5) { s.left = s.bottom = -R; s.right = s.top = R; s.updateProjectionMatrix(); }
    const q = Math.max(1, tx * 6); this.sun.target.position.set(Math.round(focus.x / q) * q, 3, Math.round(focus.z / q) * q); this.sun.position.copy(this.sun.target.position).addScaledVector(d, 120);
    for (const g of this.garden.plots) { const far = g.userData.at.distanceTo(cam.position); g.visible = far < 130; for (const q of g.children) q.castShadow = far < 45; }
    const N = U.night.value; this.halo.material.opacity = Math.min(1, N * 1.1); this.halo.visible = N > .02;
    if (N > .02) { const near = this.lamps.map((p) => [p.distanceToSquared(focus), p]).sort((p, q) => p[0] - q[0]); this.pool.forEach((p, j) => { p.position.copy(near[j][1]); p.intensity = 46 * N; }); } else this.pool.forEach((p) => { p.intensity = 0; });
    this.gull.visible = N < .6; this.gull.material.uniforms.uC.value.set(focus.x + 8, 3, focus.z - 26); this.petal.material.uniforms.uC.value.copy(cam.position); this.petal.material.uniforms.uAmt.value = 1 - T.MathUtils.smoothstep(Math.abs(x), 40, 120); this.petal.visible = Math.abs(x) < 120;
  }
  tick(t) { for (const w of this.wheels) w.rotation.z = -t * 2.6 * U.wind.value - Math.sin(t * .7) * .8; this.boats.forEach((b, i) => { b.position.y = Math.sin(t * .8 + i * 2) * .09; b.rotation.z = Math.sin(t * .6 + i) * .035; b.rotation.x = Math.sin(t * .7 + i * 3) * .05; }); }
}
