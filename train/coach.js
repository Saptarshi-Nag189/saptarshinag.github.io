/* ==========================================================================
   coach.js: the train. Four wooden-bodied coaches in red and cream.

   Built in local space: x forward, y up from the rail head, z across. Side
   walls are made of separate panels and pillars, so the windows are real holes
   and you look through the coach to the sea on the other side.
   ========================================================================== */
import * as T from '../wander/lib/three.module.js';
import { paint, Kit, mat, U } from './paint.js';

export const COACH = 19, PITCH = 20.1, COACHES = 4;
const RED = '#e2362b', RED2 = '#c4231f', CREAM = '#f6dcbd', INK = '#3a2638', ROOF = '#9a879f', ROOF2 = '#7c6b88', IRON = '#4b3a49', TEAL = '#2f8f86';
const W = 1.45;

function side(k, inside, s) {
  const z = s * W;
  // lower panelling, with a darker skirt, seams and a cream belt rail
  k.box(COACH, 1.0, .07, 0, 1.52, z, RED, { color2: '#ee4a38', seg: 2.4 });
  k.box(COACH, .10, .10, 0, 1.02, z, RED2);
  k.box(COACH + .02, .09, .13, 0, 2.06, z, CREAM); k.box(COACH + .02, .025, .14, 0, 2.005, z, INK); k.box(COACH, .02, .09, 0, 1.90, z, '#ff8a6a');
  for (let x = -6.2; x < 6.5; x += 3.1) k.box(.025, .92, .02, x, 1.5, z + s * .04, '#9d1b1d');
  for (const x of [-4.6, 4.6]) { k.box(.46, .15, .02, x, 1.78, z + s * .045, INK); k.box(.40, .10, .02, x, 1.78, z + s * .055, '#8a3038'); }
  // letterboard above the windows
  k.box(COACH + .02, .30, .08, 0, 3.34, z, CREAM); k.box(COACH + .04, .03, .12, 0, 3.19, z, '#d8a892'); k.box(COACH + .06, .05, .16, 0, 3.50, z, '#c9a59a');
  // windows: pillar, dark rebate, sash with a transom
  const n = 9, pitch = 1.52, w = 1.2, x0 = -(n - 1) / 2 * pitch;
  for (let i = 0; i <= n; i++) k.box(pitch - w, 1.12, .08, x0 + (i - .5) * pitch, 2.63, z, CREAM, { color2: '#fff0d6' });
  const frame = (x, ww) => {
    const f = .035, zz = z + s * .02;
    k.box(ww, f, .1, x, 2.12, zz, INK); k.box(ww, f, .1, x, 3.16, zz, INK);
    k.box(f, 1.06, .1, x - ww / 2, 2.64, zz, INK); k.box(f, 1.06, .1, x + ww / 2, 2.64, zz, INK);
    k.box(ww - .06, .05, .05, x, 2.88, z, CREAM); k.box(ww - .06, .018, .06, x, 2.85, zz, INK);
    k.box(.045, 1.0, .04, x - ww / 2 + .045, 2.64, z, CREAM); k.box(.045, 1.0, .04, x + ww / 2 - .045, 2.64, z, CREAM);
  };
  for (let i = 0; i < n; i++) frame(x0 + i * pitch, w);
  // doors near each end
  for (const e of [-1, 1]) {
    const x = e * 8.05;
    k.box(.16, 1.12, .08, e * 7.38, 2.63, z, CREAM); k.box(.62, 1.12, .08, e * 9.18, 2.63, z, CREAM);
    k.box(1.0, .95, .05, x, 1.53, z + s * .025, '#cf2c27'); k.box(.035, 2.12, .1, x - .52, 2.1, z + s * .02, INK); k.box(.035, 2.12, .1, x + .52, 2.1, z + s * .02, INK);
    k.box(1.04, .035, .1, x, 3.16, z + s * .02, INK); k.box(.06, .3, .06, x - e * .36, 1.95, z + s * .08, '#e9c78a');
    for (const dx of [-.42, .42]) k.box(.16, 1.0, .06, x + dx, 2.63, z, RED); k.box(1.0, .14, .06, x, 2.14, z, RED); k.box(1.0, .10, .06, x, 3.10, z, RED);
    k.box(.72, .03, .07, x, 2.21, z, INK); k.box(.72, .03, .07, x, 3.05, z, INK);
    k.box(1.0, .06, .34, x, .82, z + s * .1, IRON);
  }
  // seen through the glass: bench backs and lining
  inside.box(13.4, .62, .10, 0, 1.98, s * (W - .22), TEAL, { color2: '#46b3a3' }); inside.box(13.4, .14, .55, 0, 1.62, s * (W - .45), '#267a74');
  inside.box(13.6, .035, .035, 0, 3.0, s * .72, '#ffe2a8');
  for (let x = -6.4; x <= 6.4; x += .8) inside.box(.03, .17, .10, x, 2.89, s * .72, '#fff1cf');
}

function roofArc(k, w, y, h, len, color, color2, t = 0) {
  const n = 12, p = [], q = [];
  for (let i = 0; i < n; i++) {
    const a = Math.PI * i / n, b = Math.PI * (i + 1) / n;
    const P = (r) => [-w * Math.cos(r), y + h * Math.pow(Math.sin(r), .72)];
    const [z0, y0] = P(a), [z1, y1] = P(b);
    for (const [x0, x1] of [[-len / 2, 0], [0, len / 2]]) p.push(x0, y0, z0, x0, y1, z1, x1, y0, z0, x1, y0, z0, x0, y1, z1, x1, y1, z1);
    for (const e of [-1, 1]) { const x = e * len / 2, A = [x, y0, z0], B = [x, y1, z1], C = [x, y, 0]; q.push(...A, ...C, ...B, ...A, ...B, ...C); }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([...p, ...q], 3)); g.computeVertexNormals();
  k.add(g, color, mat(t), color2);
}

function body(k, inside) {
  side(k, inside, 1); side(k, inside, -1);
  // floor and ceiling; the ceiling catches lamplight
  inside.box(COACH - .1, .08, 2.8, 0, 1.06, 0, '#7a4a3c'); inside.box(COACH - .4, .05, 2.8, 0, 3.47, 0, '#ffc98c');
  for (let x = -8; x <= 8; x += .62) inside.box(.09, .05, 2.6, x, 3.42, 0, '#ffe6b4');
  for (let x = -6; x <= 6; x += 3) inside.ball(.13, x, 3.3, 0, '#fff6dc', { n: 8, m: 6 });
  // roof, with seams and slatted ventilators
  roofArc(k, W + .2, 3.52, .62, COACH + .3, ROOF, '#b7a3b4');
  k.box(COACH + .3, .05, .06, 0, 3.53, W + .19, ROOF2); k.box(COACH + .3, .05, .06, 0, 3.53, -W - .19, ROOF2);
  for (let x = -7.75; x < 8; x += 3.1) roofArc(k, W + .215, 3.525, .635, .06, ROOF2, ROOF2, x);
  for (let x = -7.4; x < 8; x += 3.7) {
    k.box(1.5, .10, .62, x, 4.17, 0, ROOF2); k.box(1.35, .16, .46, x, 4.27, 0, '#6a586f');
    for (let i = -4; i <= 4; i++) k.box(.05, .17, .56, x + i * .15, 4.27, 0, '#d9c4bd');
    k.box(1.62, .05, .74, x, 4.38, 0, '#c6b0b4');
  }
  // ends and gangways
  for (const e of [-1, 1]) {
    k.box(.07, 1.0, 2 * W, e * COACH / 2, 1.52, 0, RED2); k.box(.07, 1.45, .75, e * COACH / 2, 2.75, 1.08, CREAM); k.box(.07, 1.45, .75, e * COACH / 2, 2.75, -1.08, CREAM);
    k.box(.07, .4, 2 * W, e * COACH / 2, 3.35, 0, CREAM);
  }
  // underframe: solebar, boxes, truss rods
  k.box(COACH, .16, 2.5, 0, .93, 0, IRON); k.box(COACH, .13, .08, 0, .9, 1.36, '#6a4c56'); k.box(COACH, .13, .08, 0, .9, -1.36, '#6a4c56');
  for (const z of [-1, 1]) {
    k.box(1.7, .42, .5, -1.9, .62, z * .95, '#5b4653'); k.box(1.0, .5, .5, .5, .58, z * .95, '#4a3a4a'); k.box(1.3, .3, .4, 2.3, .66, z * .95, '#5b4653');
    for (let i = 0; i < 5; i++) k.box(.03, .4, .02, -2.5 + i * .3, .62, z * 1.21, INK);
    k.beam([-5, .82, z * 1.25], [-3.4, .42, z * 1.25], .03, INK); k.beam([-3.4, .42, z * 1.25], [3.4, .42, z * 1.25], .025, INK); k.beam([3.4, .42, z * 1.25], [5, .82, z * 1.25], .03, INK);
  }
  // bogie frames
  for (const b of [-6.3, 6.3]) for (const z of [-1, 1]) {
    k.box(3.0, .16, .10, b, .62, z * 1.02, '#5c4450'); k.box(.5, .34, .14, b, .52, z * 1.04, '#6e525c');
    for (const a of [-.95, .95]) { k.box(.26, .3, .14, b + a, .46, z * 1.05, '#7a5b62'); k.cyl(.09, .09, .1, b + a, .46, z * 1.13, INK, { rx: Math.PI / 2 }); }
    for (const a of [-.35, .35]) k.cyl(.08, .08, .34, b + a, .5, z * 1.1, '#3b2d3b', { n: 8 });
  }
}

/** the driving end, facing +x */
function cab(k, inside) {
  const x = COACH / 2 + .02;
  k.box(.1, 1.02, 2 * W + .06, x, 1.52, 0, RED, { color2: '#ee4a38' }); k.box(.14, .09, 2 * W + .1, x, 2.06, 0, CREAM);
  k.box(.1, .34, 2 * W + .06, x, 3.36, 0, CREAM);
  for (const z of [-1.38, -.47, .47, 1.38]) k.box(.1, 1.14, z * z > 1 ? .2 : .14, x, 2.63, z, CREAM);
  for (const z of [-.92, 0, .92]) { for (const y of [2.13, 3.15]) k.box(.13, .035, .8, x, y, z, INK); for (const d of [-.39, .39]) k.box(.13, 1.02, .035, x, 2.64, z + d, INK); }
  k.box(.06, .5, 1.1, x + .04, 1.5, 0, '#cf2c27'); k.box(.05, .03, 2.9, x + .06, 1.18, 0, CREAM);
  k.box(.3, .24, 2.7, x + .12, .86, 0, '#7a1d20'); for (const z of [-.95, .95]) { k.cyl(.07, .07, .4, x + .36, .86, z, INK, { rz: Math.PI / 2 }); k.cyl(.2, .2, .06, x + .56, .86, z, IRON, { rz: Math.PI / 2, n: 14 }); }
  k.box(.5, .16, .22, x + .3, .72, 0, INK);
  for (let i = -4; i <= 4; i++) k.beam([x + .1, .7, i * .28], [x + .5, .22, i * .24], .03, '#5c4450'); k.box(.08, .06, 2.1, x + .5, .2, 0, '#5c4450');
  // lamps
  k.cyl(.22, .22, .24, x + .02, 4.02, 0, IRON, { rz: Math.PI / 2, n: 14 }); inside.cyl(.17, .17, .05, x + .15, 4.02, 0, '#fff4cf', { rz: Math.PI / 2, n: 14 });
  for (const z of [-1.05, 1.05]) { k.cyl(.15, .15, .14, x + .09, 1.55, z, IRON, { rz: Math.PI / 2, n: 12 }); inside.cyl(.11, .11, .04, x + .17, 1.55, z, '#ffe9b0', { rz: Math.PI / 2, n: 12 }); }
}

function wheelset() {
  const k = new Kit();
  for (const z of [-.78, .78]) {
    k.add(new T.TorusGeometry(.40, .055, 6, 20), '#8d6f70', mat(0, 0, z)); k.cyl(.36, .36, .035, 0, 0, z, '#3b2d3b', { rx: Math.PI / 2, n: 20 });
    for (let i = 0; i < 4; i++) k.box(.76, .06, .06, 0, 0, z + Math.sign(z) * .035, '#a88784', { rz: i * Math.PI / 4 });
    k.cyl(.1, .1, .16, 0, 0, z, '#6e525c', { rx: Math.PI / 2 });
  }
  k.cyl(.06, .06, 1.7, 0, 0, 0, INK, { rx: Math.PI / 2 }); return k.geometry();
}

function glassMaterial() {
  return new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide,
    uniforms: { uMid: U.mid, uHor: U.hor, uNight: U.night, uNoise: U.noise },
    vertexShader: 'varying vec3 vL, vW; void main(){ vL = position; vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: `varying vec3 vL, vW; uniform vec3 uMid,uHor; uniform float uNight; uniform sampler2D uNoise;
      void main(){ // painted diagonal gleams, and a little sky
        float d = fract((vL.x*.9 + vL.y*1.5)*.34 + floor((vL.x+7.6)/1.52)*.21);
        float g = smoothstep(.0,.04,d)*(1.-smoothstep(.16,.19,d)) + .6*smoothstep(.24,.26,d)*(1.-smoothstep(.29,.31,d));
        vec3 c = mix(mix(uMid,uHor,.55), vec3(1.4,1.,.55), uNight*.8);
        gl_FragColor = vec4(c, mix(.10+g*.30, .13+g*.05, uNight)); }`,
  });
}

function emblemTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  x.fillStyle = '#f6dcbd'; x.beginPath(); x.arc(64, 64, 62, 0, 7); x.fill(); x.fillStyle = '#1f3b52'; x.beginPath(); x.arc(64, 64, 54, 0, 7); x.fill();
  x.fillStyle = '#f6dcbd'; x.font = '700 58px "Barlow Condensed",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('SN', 64, 68);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}

export class Train {
  /** @param track (x) => {x,y,z,yaw,pitch} at the rail head */
  constructor(track) {
    this.track = track; this.group = new T.Group(); this.coaches = []; this.wheels = [];
    const paintMat = paint({ vertexColors: true, amount: .10, scale: .35 }), inMat = paint({ vertexColors: true, amount: .08, glow: 2.1 });
    const k = new Kit(), i = new Kit(); body(k, i); const G = k.geometry(), I = i.geometry();
    const kc = new Kit(), ic = new Kit(); cab(kc, ic); const CG = kc.geometry(), CI = ic.geometry();
    const wg = wheelset(), wm = paint({ vertexColors: true, amount: .08 });
    const glass = new T.PlaneGeometry(15.2, 1.06).translate(0, 2.64, 0), gm = glassMaterial();
    const em = new T.CircleGeometry(.33, 28), emM = paint({ map: emblemTexture(), amount: .05 });
    for (let n = 0; n < COACHES; n++) {
      const c = new T.Group(); const add = (g, m, sh = true) => { const q = new T.Mesh(g, m); q.castShadow = sh; q.receiveShadow = true; c.add(q); return q; };
      add(G, paintMat); add(I, inMat);
      for (const s of [-1, 1]) { const q = add(glass, gm, false); q.position.z = s * (W - .01); q.receiveShadow = false; q.renderOrder = 2; const e = add(em, emM, false); e.position.set(0, 1.5, s * (W + .055)); if (s < 0) e.rotation.y = Math.PI; }
      if (n === 0 || n === COACHES - 1) { const a = add(CG, paintMat), b = add(CI, inMat); if (n) a.rotation.y = b.rotation.y = Math.PI; }
      if (n < COACHES - 1) { const g = new Kit(); g.box(PITCH - COACH, 2.1, 1.2, -PITCH / 2, 2.2, 0, '#5a4658'); g.box(PITCH - COACH, .12, .3, -PITCH / 2, .8, 0, INK); for (let j = 0; j < 4; j++) g.box(.06, 2.2, 1.32, -PITCH / 2 - .42 + j * .28, 2.2, 0, '#3f3043'); add(g.geometry(), paintMat); }
      for (const b of [-6.3, 6.3]) for (const a of [-.95, .95]) { const w = add(wg, wm, false); w.position.set(b + a, .46, 0); this.wheels.push(w); }
      this.coaches.push(c); this.group.add(c);
    }
    // a curtain blown out of an open window of the first coach
    const cg = new T.PlaneGeometry(.5, 1.5, 8, 18).translate(0, -.75, 0);
    this.curtain = new T.Mesh(cg, paint({ color: '#fff3dc', side: T.DoubleSide, wind: 'curtain', amount: .06 }));
    this.curtain.position.set(1.0, 3.02, W + .06); this.curtain.castShadow = true; this.coaches[0].add(this.curtain);
  }
  /** put the nose of the train at track position x */
  set(x) {
    this.x = x; const { track } = this; let c = x - COACH / 2;
    this.coaches.forEach((g) => {
      const a = track(c - 6.3), b = track(c + 6.3);
      g.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
      g.rotation.set(0, -Math.atan2(b.z - a.z, b.x - a.x), Math.atan2(b.y - a.y, 12.6), 'YXZ');
      c -= PITCH * Math.cos(Math.atan2(b.z - a.z, b.x - a.x));
    });
    for (const w of this.wheels) w.rotation.z = -x / .46;
  }
}
