/* ==========================================================================
   paint.js: the hand-painted look.

   Four things make flat 3D read as an anime background plate:
     1. paint()    toon light with a brushed edge, and brush variation in the colour
     2. sky        a deep brushed gradient with cirrus streaks, plus cumulus
                   baked from self-shadowed volumes (clouds.webp)
     3. water      a real mirrored render of the scene, broken up by painted ripples
     4. post       bloom, a light Kuwahara (paint-smear) filter and a warm grade
   Everything reads its light from one set of shared uniforms (U), so the whole
   world changes time of day together.
   ========================================================================== */
import * as T from '../wander/lib/three.module.js';

export const U = {
  time: { value: 0 }, wind: { value: 1 }, night: { value: 0 }, stars: { value: 0 },
  sunDir: { value: new T.Vector3(-.5, .7, .5).normalize() },
  sunCol: { value: new T.Color() },
  top: { value: new T.Color() }, mid: { value: new T.Color() }, hor: { value: new T.Color() },
  lit: { value: new T.Color() }, shade: { value: new T.Color() },
  deep: { value: new T.Color() }, shallow: { value: new T.Color() },
  cirrus: { value: 1 },
  noise: { value: null },
};

/* ---------- random and noise ---------- */
export function rng(seed) {
  return () => {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
const perm = new Uint8Array(512);
{ const r = rng(7), p = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) perm[i] = p[i & 255]; }
/** value noise, 0..1, optionally tiling every `wrap` cells */
export function vnoise(x, y, wrap = 256) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const m = (n) => ((n % wrap) + wrap) % wrap;
  const h = (a, b) => perm[(perm[m(a) & 255] + m(b)) & 255] / 255;
  return (h(xi, yi) * (1 - u) + h(xi + 1, yi) * u) * (1 - v) + (h(xi, yi + 1) * (1 - u) + h(xi + 1, yi + 1) * u) * v;
}
export function fbm(x, y, oct = 4) {
  let a = .5, s = 0, n = 0;
  for (let i = 0; i < oct; i++) { s += a * vnoise(x, y); n += a; a *= .5; x = x * 2 + 17.3; y = y * 2 + 9.1; }
  return s / n;
}
/** R: soft noise, G: brush strokes (noise stretched and warped), B: fine grain, A: big shapes */
function noiseTexture() {
  const N = 256, d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = (y * N + x) * 4, u = x / N, v = y / N;
    const t = (f, w) => { let a = .5, s = 0, n = 0, k = f; for (let o = 0; o < w; o++) { s += a * vnoise(u * k + o * 3, v * k + o * 7, k); n += a; a *= .5; k *= 2; } return s / n; };
    const warp = vnoise(u * 4, v * 4, 4) * 1.6;
    d[i] = 255 * t(8, 4);
    d[i + 1] = 255 * (vnoise(u * 8 + warp, v * 64, 64) * .6 + vnoise(u * 16 + warp, v * 32 + 5, 32) * .4);
    d[i + 2] = 255 * vnoise(u * 128, v * 128, 128);
    d[i + 3] = 255 * t(4, 3);
  }
  const tx = new T.DataTexture(d, N, N); tx.wrapS = tx.wrapT = T.RepeatWrapping;
  tx.magFilter = T.LinearFilter; tx.minFilter = T.LinearMipmapLinearFilter; tx.generateMipmaps = true; tx.needsUpdate = true;
  return tx;
}
U.noise.value = noiseTexture();

/* ---------- 1. the paint material ---------- */
const WIND = {
  // tufts and flowers: anchored at the base (uv.y = 0)
  grass: `{ float ph = iw.x*.35 + iw.z*.22; float g = sin(uTime*1.7+ph) + .5*sin(uTime*3.9+ph*2.3); float gust = texture2D(uNoise, iw.xz*.006 - uTime*.035).a;
           transformed.x += uv.y*(g*.06 + (gust-.35)*.75)*uWind; transformed.z += uv.y*cos(uTime*1.3+ph)*.05*uWind; }`,
  leaf: `{ float ph = iw.x*.2 + position.y*.9 + position.x*1.7; transformed += normal*sin(uTime*2.1+ph)*.09*uWind; transformed.x += sin(uTime*.8+iw.x*.1)*.03*position.y*uWind; }`,
  // hung from the top edge and streaming: lifts towards the horizontal as uWind rises
  curtain: `{ float k = 1.-uv.y; float lift = clamp(uWind*.75 + .12*sin(uTime*1.3),0.,1.4)*k; float L = k*1.5;
             float w = sin(uTime*5.2 - k*6.5)*.13*k + sin(uTime*8.3 - k*11.+position.x*2.)*.05*k;
             transformed.y = -L*cos(lift) + w*sin(lift); transformed.x = position.x*(1.-k*.25) - L*sin(lift)*.92; transformed.z += L*sin(lift)*.28 + w*cos(lift) + .1*k; }`,
  // hung from the top edge (uv.y = 1)
  cloth: `{ float k = 1.-uv.y; float a = uTime*3.1 + position.x*1.6 + k*3.2; transformed.z += (sin(a)*.34 + sin(a*1.9+1.)*.13 + .38)*k*uWind; transformed.y += k*k*.22*uWind; transformed.x += k*.26*uWind*(1.+.4*sin(uTime*1.1)); }`,
};
export function paint(o = {}) {
  const { wind, amount = .17, scale = .16, flat = false, terrain = false, card = false, glow = 0, ...rest } = o;
  const m = new T.MeshToonMaterial(rest);
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uNoise = U.noise; sh.uniforms.uTime = U.time; sh.uniforms.uWind = U.wind; sh.uniforms.uNight = U.night;
    sh.uniforms.uShallow = U.shallow;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWP; uniform sampler2D uNoise; uniform float uTime, uWind;
        `)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        ${wind ? `vec4 iw4 = vec4(position,1.);
          #ifdef USE_INSTANCING
          iw4 = instanceMatrix * vec4(0.,0.,0.,1.);
          #endif
          vec3 iw = (modelMatrix*iw4).xyz; ${WIND[wind]}` : ''}`)
      .replace('#include <fog_vertex>', `#include <fog_vertex>
        { vec4 w = vec4(transformed,1.);
          #ifdef USE_INSTANCING
          w = instanceMatrix*w;
          #endif
          vWP = (modelMatrix*w).xyz; }`);
    let f = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWP; uniform sampler2D uNoise; uniform float uTime, uNight; uniform vec3 uShallow;
        float gB; `)
      .replace('#include <gradientmap_pars_fragment>', `
        vec3 getGradientIrradiance(vec3 n, vec3 l){
          float d = dot(n,l) + (gB-.5)*${flat ? '.0' : '.42'};
          return vec3(smoothstep(-.03,.07,d)*.64 + smoothstep(.40,.56,d)*.36);
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        { vec2 q = vWP.xz + vWP.y*vec2(.37,.83);
          gB = texture2D(uNoise, q*${scale.toFixed(3)}).g*.62 + texture2D(uNoise, q*${(scale * .27).toFixed(3)}).r*.38;
          float k = (gB-.5)*2.;
          diffuseColor.rgb *= 1. + k*${amount.toFixed(3)};
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(1.08,1.0,.86), clamp(k,0.,1.)*.5); }`);
    if (card) f = f.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
    // lamplit things: their own colour, warmed, as the light goes
    if (glow) f = f.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb,vec3(.3,.5,.2))), ${glow > 1 ? '.8' : '.0'})*vec3(1.25,.92,.58)*(${glow.toFixed(2)}*uNight);`);
    if (terrain) f = f.replace('#include <opaque_fragment>', `
        // wet sand and a lazy line of foam where land meets water
        { float w = sin(uTime*.55 + vWP.x*.05)*.12 + texture2D(uNoise, vWP.xz*.03 + uTime*.004).r*.5;
          float y = vWP.y;
          float foam = smoothstep(.02,.07,y-w*.5) * (1.-smoothstep(.12,.2,y-w*.5));
          foam = max(foam, .5*smoothstep(.0,.03,y-w-.32)*(1.-smoothstep(.05,.1,y-w-.32)));
          outgoingLight = mix(outgoingLight*mix(.62,1.,smoothstep(.0,.9,y)), vec3(1.,.99,.95)*(.35+.65*(1.-uNight*.7)), foam); }
        #include <opaque_fragment>`);
    sh.fragmentShader = f;
  };
  m.customProgramCacheKey = () => [wind, amount, scale, flat, terrain, card, glow].join('|');
  return m;
}

/* ---------- geometry kit: many small coloured solids merged into one mesh ---------- */
const _c = new T.Color(), _v = new T.Vector3(), _n = new T.Vector3(), _nm = new T.Matrix3();
export class Kit {
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; }
  add(geo, color, m, color2) {
    const g = geo.index ? geo.toNonIndexed() : geo, P = g.attributes.position, N = g.attributes.normal, UV = g.attributes.uv;
    if (m) _nm.getNormalMatrix(m);
    const a = _c.set(color).clone(), b = color2 ? _c.set(color2).clone() : a;
    g.computeBoundingBox(); const y0 = g.boundingBox.min.y, h = Math.max(1e-6, g.boundingBox.max.y - y0);
    for (let i = 0; i < P.count; i++) {
      _v.fromBufferAttribute(P, i); const t = (_v.y - y0) / h; _n.fromBufferAttribute(N, i);
      if (m) { _v.applyMatrix4(m); _n.applyMatrix3(_nm).normalize(); }
      this.p.push(_v.x, _v.y, _v.z); this.n.push(_n.x, _n.y, _n.z);
      this.c.push(a.r + (b.r - a.r) * t, a.g + (b.g - a.g) * t, a.b + (b.b - a.b) * t);
      this.u.push(UV ? UV.getX(i) : 0, UV ? UV.getY(i) : 0);
    }
    return this;
  }
  box(w, h, d, x, y, z, color, o = {}) {
    const g = new T.BoxGeometry(w, h, d, Math.max(1, Math.ceil(w / (o.seg || 9))), 1, Math.max(1, Math.ceil(d / 12)));
    return this.add(g, color, mat(x, y, z, o.rx, o.ry, o.rz), o.color2);
  }
  cyl(r0, r1, h, x, y, z, color, o = {}) {
    return this.add(new T.CylinderGeometry(r1, r0, h, o.n || 10, 1, !!o.open), color, mat(x, y, z, o.rx, o.ry, o.rz, o.sx, o.sy, o.sz), o.color2);
  }
  ball(r, x, y, z, color, o = {}) { return this.add(new T.SphereGeometry(r, o.n || 10, o.m || 8), color, mat(x, y, z, 0, 0, 0, o.sx, o.sy, o.sz), o.color2); }
  /** a beam between two points */
  beam(a, b, r, color, square) {
    const A = new T.Vector3(...a), B = new T.Vector3(...b), L = A.distanceTo(B);
    const g = square ? new T.BoxGeometry(r * 2, L, r * 2, 1, Math.max(1, Math.ceil(L / 12)), 1) : new T.CylinderGeometry(r, r, L, 6, Math.max(1, Math.ceil(L / 12)), true);
    const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), B.clone().sub(A).normalize());
    return this.add(g, color, new T.Matrix4().compose(A.add(B).multiplyScalar(.5), q, new T.Vector3(1, 1, 1)));
  }
  geometry(bend) {
    const g = new T.BufferGeometry(), p = this.p;
    if (bend) for (let i = 0; i < p.length; i += 3) { const w = bend(p[i], p[i + 1], p[i + 2]); p[i] = w[0]; p[i + 1] = w[1]; p[i + 2] = w[2]; }
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(this.u, 2));
    return g;
  }
}
const _e = new T.Euler(), _q = new T.Quaternion();
export function mat(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  return new T.Matrix4().compose(new T.Vector3(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)).clone(), new T.Vector3(sx, sy, sz));
}

/* ---------- 2. sky ---------- */
const SKY_FN = `
  uniform vec3 uTop,uMid,uHor,uSunDir,uSunCol; uniform float uNight;
  vec3 skyCol(vec3 d){
    float h = max(d.y,0.);
    vec3 c = mix(uHor,uMid,smoothstep(.0,.20,h)); c = mix(c,uTop,smoothstep(.13,.62,h));
    float s = max(dot(d,uSunDir),0.);
    c += uSunCol*(pow(s,6.)*.10 + pow(s,40.)*.22)*(1.-.5*uNight);
    return c;
  }`;
const skyU = { uTop: U.top, uMid: U.mid, uHor: U.hor, uSunDir: U.sunDir, uSunCol: U.sunCol, uNight: U.night, uNoise: U.noise, uTime: U.time };
export function makeSky() {
  const m = new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, depthTest: false, fog: false,
    uniforms: { ...skyU, uCirrus: U.cirrus, uStars: U.stars, uLit: U.lit },
    vertexShader: `varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position = p.xyww; }`,
    fragmentShader: `varying vec3 vD; uniform sampler2D uNoise; uniform float uTime,uCirrus,uStars; uniform vec3 uLit; ${SKY_FN}
      float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      // noise read through a cubic B-spline: these streaks stretch one texel across half the sky
      vec4 sn(vec2 u){ vec2 n = vec2(textureSize(uNoise,0)); u = u*n-.5; vec2 i = floor(u), f = u-i, g = 1.-f;
        vec2 w0 = g*g*g/6., w1 = (4.-3.*f*f*(2.-f))/6., w3 = f*f*f/6., w2 = 1.-w0-w1-w3, a = w0+w1, b = w2+w3;
        vec2 p = (i-.5+w1/a)/n, q = (i+1.5+w3/b)/n;
        return (textureLod(uNoise,p,0.)*a.x+textureLod(uNoise,vec2(q.x,p.y),0.)*b.x)*a.y+(textureLod(uNoise,vec2(p.x,q.y),0.)*a.x+textureLod(uNoise,q,0.)*b.x)*b.y; }
      void main(){
        vec3 d = normalize(vD); vec3 c = skyCol(d);
        // cirrus: long dry-brush streaks on a plane high above, bent by slow noise
        vec2 p = d.xz/(d.y+.55)*2.1; p = mat2(.86,.51,-.51,.86)*p;
        float w = sn(p*.045 + uTime*.0006).a;
        vec2 q = vec2(p.x*.10 + p.y*.04, p.y*.50 - p.x*.10 + w*1.9);
        float s = sn(q*.8 + vec2(uTime*.0011,0.)).g*.6 + sn(q*2.1).g*.4;
        float mask = smoothstep(.36,.72,sn(p*.05+.31).a);
        float ci = smoothstep(.47,.80,s)*mask*smoothstep(.06,.30,d.y);
        c = mix(c, mix(uLit, c, .15), ci*.72*uCirrus);
        // the brush never lays down perfectly flat
        c *= 1. + (s-.5)*.07;
        // sun or moon disc
        float sd = dot(d,uSunDir);
        c += uSunCol*smoothstep(.9993,.9997,sd)*2.2;
        // stars
        if(uStars > .01){
          vec3 a = abs(d); vec2 g = a.y>a.x&&a.y>a.z ? d.xz/a.y : (a.x>a.z ? d.yz/a.x : d.xy/a.z);
          g *= 90.; vec2 id = floor(g); float r = hash(id); vec2 o = vec2(hash(id+3.),hash(id+7.))*.7+.15;
          float st = smoothstep(.13,.0,length(fract(g)-o)*(1.6-r))*step(.80,r);
          c += st*uStars*smoothstep(.02,.35,d.y)*(.55+.6*sin(uTime*1.6+r*90.))*vec3(.9,.95,1.1);
          float mw = smoothstep(.45,.8,texture2D(uNoise, d.xy*.5+.2).r)*exp(-pow((d.x*.6+d.y*.8-.55)*3.2,2.));
          c += mw*uStars*vec3(.16,.2,.36);
        }
        gl_FragColor = vec4(c,1.);
      }`,
  });
  const sky = new T.Mesh(new T.IcosahedronGeometry(1, 5), m); sky.frustumCulled = false; sky.renderOrder = -10;
  return sky;
}

/** Four cumulus clouds, baked offline from lit volumes: R = lit from above, G = lit from low down, A = coverage. */
export function loadClouds(url) {
  return new T.TextureLoader().loadAsync(url).then((t) => { t.colorSpace = T.NoColorSpace; t.premultiplyAlpha = false; t.anisotropy = 4; return t; });
}
export function makeClouds(atlas, n = 23) {
  // [angle around the camera, distance, bottom height, width, cell]; most of them sit across the sea
  const r = rng(11), g = new T.InstancedBufferGeometry(), P = new T.PlaneGeometry(1, 1);
  g.index = P.index; g.setAttribute('position', P.attributes.position); g.setAttribute('uv', P.attributes.uv);
  const a = [], b = [];
  for (let i = 0; i < n; i++) {
    const tier = i < 7 ? 0 : i < 14 ? 1 : 2, m = [7, 7, n - 14][tier], q = [0, 7, 14][tier], ang = ((i - q + .5 + (r() - .5) * .5) / m * 2 - 1) * Math.PI;
    const w = [1500 + r() * 900, 800 + r() * 500, 300 + r() * 260][tier], y = [-70 - r() * 60, 40 + r() * 160, 420 + r() * 420][tier];
    a.push(ang, 2200, y, w); b.push([[0, 1, 0], [1, 2, 2], [3, 2, 3]][tier][Math.floor(r() * 3)], r() < .35 ? 1 : 0, [1, 1, .85][tier]);
  }
  g.setAttribute('a', new T.InstancedBufferAttribute(new Float32Array(a), 4));
  g.setAttribute('b', new T.InstancedBufferAttribute(new Float32Array(b), 3)); g.instanceCount = n;
  const m = new T.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false,
    uniforms: { ...skyU, uAtlas: { value: atlas }, uLit: U.lit, uShade: U.shade, uDrift: { value: 0 } },
    vertexShader: `attribute vec4 a; attribute vec3 b; varying vec2 vUv; varying float vA, vH; uniform float uTime, uDrift;
      void main(){ float an = mod(a.x + uTime*.0009 + uDrift + 3.14159, 6.28318) - 3.14159;
        vec3 dir = vec3(sin(an),0.,-cos(an)); vec3 side = vec3(cos(an),0.,sin(an));
        vec3 p = dir*a.y + side*position.x*a.w + vec3(0.,a.z + (position.y+.5)*a.w*.5,0.);
        vec2 u = uv; if(b.y>.5) u.x = 1.-u.x; vUv = (u + vec2(mod(b.x,2.), 1.-floor(b.x/2.)))*.5; vA = b.z*smoothstep(3.14,2.8,abs(an)); vH = p.y/a.y;
        gl_Position = (projectionMatrix*mat4(mat3(viewMatrix))*vec4(p,1.)).xyww; }`,
    fragmentShader: `varying vec2 vUv; varying float vA, vH; uniform sampler2D uAtlas; uniform vec3 uLit,uShade; ${SKY_FN}
      void main(){ vec4 t = texture2D(uAtlas,vUv); if(t.a<.01) discard;
        float l = mix(t.g, t.r, smoothstep(.12,.45,uSunDir.y)); vec3 c = mix(uShade, uLit, l); c = mix(c, uHor, (1.-smoothstep(.0,.15,vH))*.5); c += uSunCol*l*.05;
        gl_FragColor = vec4(c, t.a*vA); }`,
  });
  const c = new T.Mesh(g, m); c.frustumCulled = false; c.renderOrder = -9; return c;
}

/* ---------- 3. water ---------- */
/** The sea at y = 0. mirror() renders the scene from below into a texture; the shader smears it. */
export class Water {
  constructor() {
    this.rt = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType });
    this.cam = new T.PerspectiveCamera(); this.tm = new T.Matrix4();
    this.mat = new T.ShaderMaterial({
      fog: false,
      uniforms: { ...skyU, uDeep: U.deep, uShallow: U.shallow, uLit: U.lit, uMirror: { value: this.rt.texture }, uTM: { value: this.tm } },
      vertexShader: 'uniform mat4 uTM; varying vec3 vP; varying vec4 vM; void main(){ vec4 w = modelMatrix*vec4(position,1.); vP = w.xyz; vM = uTM*w; gl_Position = projectionMatrix*viewMatrix*w; }',
      fragmentShader: `varying vec3 vP; varying vec4 vM; uniform sampler2D uNoise, uMirror; uniform vec3 uDeep,uShallow,uLit; uniform float uTime; ${SKY_FN}
        void main(){
          vec3 V = vP-cameraPosition; float dist = length(V); V /= dist; vec2 p = vP.xz;
          float far = smoothstep(40.,700.,dist);
          vec2 n1 = texture2D(uNoise, p*vec2(.014,.030)+vec2(uTime*.009,uTime*.006)).ra-.5;
          vec2 n2 = texture2D(uNoise, p*vec2(.050,.120)-vec2(uTime*.012,-uTime*.016)).ra-.5;
          vec2 n3 = texture2D(uNoise, p*vec2(.19,.42)+vec2(uTime*.02,-uTime*.03)).rb-.5;
          vec2 rip = n1*.9+n2*.75+n3*.28*(1.-far);
          vec3 N = normalize(vec3(rip.x*.22,1.,rip.y*.34)*vec3(mix(1.,.25,far),1.,mix(1.,.25,far)));
          float fr = pow(1.-max(dot(-V,N),0.),4.2); fr = clamp(mix(.13,1.,fr),0.,.88);
          // turquoise underfoot, deepening with distance, with slow pale shoals drifting through it
          float sh = texture2D(uNoise, p*.0075+vec2(uTime*.0016,0.)).a;
          vec3 body = mix(uShallow,uDeep,smoothstep(6.,150.,dist)*.85+.0);
          body *= .86+.42*smoothstep(.35,.75,sh)*(1.-far*.6);
          body = mix(body, uLit*uShallow*1.7, smoothstep(.60,.78,texture2D(uNoise,p*vec2(.035,.075)+n1*.35-uTime*.004).g)*.30*(1.-far));
          // the mirror, dragged about by the ripples; more vertically than sideways, as on real water
          vec2 uv = vM.xy/vM.w; vec2 off = vec2(rip.x*.030, rip.y*.085)*mix(1.,.16,far)*clamp(26./dist,.25,1.4);
          vec3 m = texture2D(uMirror, clamp(uv+off,.002,.998)).rgb*.62 + texture2D(uMirror, clamp(uv+off*1.9+vec2(0.,.004),.002,.998)).rgb*.38;
          vec3 c = mix(body, m*vec3(.92,.96,1.), fr) + body*.10*fr;
          // drawn ripple lines close by, glitter under the sun
          float ln = texture2D(uNoise, p*vec2(.028,.15)+vec2(uTime*.010,n1.x*.7)).g;
          c = mix(c, mix(uLit,uHor,.35), smoothstep(.735,.80,ln)*(1.-smoothstep(20.,240.,dist))*.34*(1.-uNight*.7));
          vec3 Hh = normalize(uSunDir - V); float sp = pow(max(dot(normalize(vec3(rip.x*.5,1.,rip.y*.7)),Hh),0.),180.);
          float tw = texture2D(uNoise, p*vec2(.10,.31)+uTime*.03).b;
          c += uSunCol*(smoothstep(.22,.55,sp*(.3+tw*1.3))*.8 + sp*.16);
          c = mix(c, uHor, smoothstep(700.,3000.,dist)*.85);
          gl_FragColor = vec4(c,1.);
        }`,
    });
    this.mesh = new T.Mesh(new T.PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2), this.mat); this.mesh.frustumCulled = false;
  }
  size(w, h) { this.rt.setSize(w, h); }
  mirror(renderer, scene, cam) {
    const v = this.cam, up = new T.Vector3(0, 1, 0), R = new T.Matrix4().extractRotation(cam.matrixWorld);
    const pos = new T.Vector3().setFromMatrixPosition(cam.matrixWorld);
    const look = new T.Vector3(0, 0, -1).applyMatrix4(R).add(pos);
    v.position.set(pos.x, -pos.y, pos.z); v.up.set(0, 1, 0).applyMatrix4(R).reflect(up); v.lookAt(look.x, -look.y, look.z);
    v.far = cam.far; v.updateMatrixWorld(); v.projectionMatrix.copy(cam.projectionMatrix);
    this.tm.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse);
    // tilt the near plane onto the water, so nothing below it leaks into the mirror
    const pl = new T.Plane().setFromNormalAndCoplanarPoint(up, new T.Vector3(0, .02, 0)).applyMatrix4(v.matrixWorldInverse);
    const c = new T.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), P = v.projectionMatrix.elements, q = new T.Vector4();
    q.x = (Math.sign(c.x) + P[8]) / P[0]; q.y = (Math.sign(c.y) + P[9]) / P[5]; q.z = -1; q.w = (1 + P[10]) / P[14];
    c.multiplyScalar(2 / c.dot(q)); P[2] = c.x; P[6] = c.y; P[10] = c.z + 1; P[14] = c.w;
    this.mesh.visible = false; const au = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(this.rt); renderer.clear(); renderer.render(scene, v); renderer.setRenderTarget(null);
    renderer.shadowMap.autoUpdate = au; this.mesh.visible = true;
  }
}

/* ---------- 4. post ---------- */
export class Post {
  constructor(renderer) {
    this.r = renderer; this.kuwahara = true;
    const o = { type: T.HalfFloatType, depthBuffer: false };
    this.scene = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 });
    this.a = new T.WebGLRenderTarget(4, 4, o); this.b = new T.WebGLRenderTarget(4, 4, o);
    this.quad = new T.Mesh(new T.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.sc = new T.Scene(); this.sc.add(this.quad); this.cam = new T.Camera();
    const vs = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy,0.,1.); }';
    const mk = (fs, u, defines) => new T.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, ...(defines ? { defines } : {}) });
    this.bright = mk(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float th;
      void main(){ vec3 c = vec3(0.); for(int i=-1;i<=1;i+=2) for(int j=-1;j<=1;j+=2) c += min(texture2D(t,vUv+vec2(i,j)*px).rgb,vec3(6.)); c*=.25;
        float l = max(c.r,max(c.g,c.b)); gl_FragColor = vec4(c*smoothstep(th,th+.7,l),1.); }`, { t: { value: null }, px: { value: new T.Vector2() }, th: { value: .95 } });
    this.blur = mk(`varying vec2 vUv; uniform sampler2D t; uniform vec2 d;
      void main(){ vec3 c = texture2D(t,vUv).rgb*.227; c += (texture2D(t,vUv+d*1.385).rgb+texture2D(t,vUv-d*1.385).rgb)*.316; c += (texture2D(t,vUv+d*3.231).rgb+texture2D(t,vUv-d*3.231).rgb)*.0703; gl_FragColor = vec4(c,1.); }`,
      { t: { value: null }, d: { value: new T.Vector2() } });
    this.comp = mk(`varying vec2 vUv; uniform sampler2D t, bl, uNoise; uniform vec2 px; uniform float bloom, fade, aspect, uNight;
      #ifdef KUWAHARA
      vec3 kuw(vec2 uv){ vec3 best = vec3(0.); float mv = 1e9;
        for(int q=0;q<4;q++){ vec2 s = vec2(q==0||q==2?-1.:1., q<2?-1.:1.); vec3 m = vec3(0.), v = vec3(0.);
          for(int i=0;i<=2;i++) for(int j=0;j<=2;j++){ vec3 c = min(texture2D(t,uv+vec2(i,j)*s*px).rgb,vec3(4.)); m += c; v += c*c; }
          m /= 9.; v = abs(v/9.-m*m); float e = v.r+v.g+v.b; if(e<mv){ mv = e; best = m; } }
        return best; }
      #endif
      void main(){
        vec3 c = texture2D(t,vUv).rgb;
        #ifdef KUWAHARA
        c = mix(c, kuw(vUv), .8);
        #endif
        c += texture2D(bl,vUv).rgb*bloom;
        // soft shoulder, so highlights stay coloured instead of clipping to white
        c = mix(c, 1.-exp(-c*1.55), smoothstep(.55,1.6,max(c.r,max(c.g,c.b))));
        float l = dot(c,vec3(.299,.587,.114)); c = mix(vec3(l),c,1.13);
        c = mix(c, c*vec3(1.03,1.0,.955)+vec3(.004,.004,.014), .8);
        vec2 q = (vUv-.5)*vec2(aspect,1.); c *= 1.-.26*smoothstep(.45,1.15,length(q));
        c *= 1.+(texture2D(uNoise,vUv*vec2(aspect,1.)*3.).b-.5)*.035;
        c = mix(vec3(.012,.011,.02), c, fade);
        c = pow(max(c,0.), vec3(1./2.2)); gl_FragColor = vec4(c,1.);
      }`, { t: { value: null }, bl: { value: null }, uNoise: U.noise, uNight: U.night, px: { value: new T.Vector2() }, bloom: { value: .5 }, fade: { value: 1 }, aspect: { value: 1.6 } }, { KUWAHARA: '' });
  }
  size(w, h) {
    this.scene.setSize(w, h); const a = Math.max(2, w >> 2), b = Math.max(2, h >> 2); this.a.setSize(a, b); this.b.setSize(a, b);
    this.comp.uniforms.px.value.set(1 / w, 1 / h); this.bright.uniforms.px.value.set(1 / w, 1 / h); this.comp.uniforms.aspect.value = w / h;
  }
  setKuwahara(on) { if (on === this.kuwahara) return; this.kuwahara = on; this.comp.defines = on ? { KUWAHARA: '' } : {}; this.comp.needsUpdate = true; }
  pass(m, target) { this.quad.material = m; this.r.setRenderTarget(target); this.r.render(this.sc, this.cam); }
  render(scene, camera) {
    this.r.setRenderTarget(this.scene); this.r.render(scene, camera);
    this.bright.uniforms.t.value = this.scene.texture; this.pass(this.bright, this.a);
    for (let i = 0; i < 3; i++) {
      const k = 1 + i * 1.4;
      this.blur.uniforms.t.value = this.a.texture; this.blur.uniforms.d.value.set(k / this.a.width, 0); this.pass(this.blur, this.b);
      this.blur.uniforms.t.value = this.b.texture; this.blur.uniforms.d.value.set(0, k / this.a.height); this.pass(this.blur, this.a);
    }
    this.comp.uniforms.t.value = this.scene.texture; this.comp.uniforms.bl.value = this.a.texture; this.pass(this.comp, null);
  }
}
