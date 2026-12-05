/* Whistler Blackcomb concept: the live mountain (hero), the descent (scroll), the trail map (drag + hover)
   and the activity cards (rendered from the same scene).
   Built from public data: the land is real elevation (AWS Terrain Tiles), and every run, lift, tower and building
   is placed from OpenStreetMap (© OpenStreetMap contributors, ODbL). Trees, lift towers, chairs, terminals,
   the skier and the gondola cabins are modelled in Blender (data/assets.glb, cabin.glb).
   Scene units: 1 unit = 50 m across, heights exaggerated by meta.vex. +x is west, +z is north, so the default
   view looks south from the village: Blackcomb on the left, Whistler on the right. */
import { THREE, stage, clamp, lerp, smooth, damp, narrow, reduced, enter, rng, NOISE } from '../../specs/spec-3d.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const $ = s => document.querySelector(s);
const hero = $('#hero'), story = $('#story'), mapSec = $('#mountain'), canvas = $('#gl');
setupCarousel();
const S = stage(canvas, { fov: 40, activeWhen: [hero, story, mapSec], maxDpr: 1.5, logDepth: true });
if (S) { canvas.style.opacity = 0; load().then(build).catch(e => console.error('whistler: data failed to load', e)); }

function setupCarousel() {
  const cards = [...document.querySelectorAll('.act')]; let on = 2;
  const show = i => { on = (i + cards.length) % cards.length; cards.forEach((c, k) => c.classList.toggle('on', k === on)); $('#cnt').textContent = `${on + 1} / ${cards.length}`; };
  $('.arr.l').onclick = () => show(on - 1); $('.arr.r').onclick = () => show(on + 1);
  cards.forEach((c, k) => c.addEventListener('mouseenter', () => innerWidth > 760 && show(k)));
}

async function load() {
  // a dropped request shouldn't blank the scene: try each file up to three times
  const retry = (go, n = 3) => go().catch(e => n > 1 ? new Promise(r => setTimeout(r, 400)).then(() => retry(go, n - 1)) : Promise.reject(e));
  const raw = f => retry(() => fetch('data/' + f).then(r => { if (!r.ok) throw new Error(f); return r.arrayBuffer(); }));
  // .z files are zlib streams (see pack_data.py); a host that already inflated them is handled too
  const inflate = async f => { const b = await raw(f), u = new Uint8Array(b);
    if (u[0] !== 0x78) return b;
    return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer(); };
  const json = async f => JSON.parse(new TextDecoder().decode(await inflate(f)));
  const tex = f => retry(() => new Promise((res, rej) => new THREE.TextureLoader().load('data/' + f, res, undefined, rej)));
  const glb = f => retry(() => new Promise((res, rej) => new GLTFLoader().load(f, res, undefined, rej)));
  const [map, bld, hz, fz, tz, masks, masks2, assets, cabin, horizon, lodges] = await Promise.all([
    json('map.json.z'), json('buildings.json.z'), inflate('height.z'), inflate('far.z'), inflate('trees.z'),
    tex('masks.png'), tex('masks2.png'), glb('data/assets.glb'), glb('cabin.glb'), tex('horizon.png'), glb('data/lodges.glb')]);
  return { map, bld, hb: unGrid(hz, map.meta.main), fb: unGrid(fz, map.meta.far), tb: unTrees(tz), masks, masks2, assets, cabin, horizon, lodges };
}
/* heights: residuals of a plane predictor (left + up - upleft), low bytes then high bytes */
function unGrid(buf, g) {
  const b = new Uint8Array(buf), n = g.w * g.h, out = new Uint16Array(n);
  for (let i = 0; i < n; i++) {
    const r = (b[i] | b[n + i] << 8) << 16 >> 16, x = i % g.w, y = (i / g.w) | 0;
    const p = y && x ? out[i - 1] + out[i - g.w] - out[i - g.w - 1] : x ? out[i - 1] : y ? out[i - g.w] : 0;
    out[i] = p + r;
  }
  return out.buffer;
}
/* trees: sorted by z and delta coded; reshuffled (seeded) so phones can take a prefix */
function unTrees(buf) {
  const dv = new DataView(buf), n = dv.getUint32(0, true), dz = new Int16Array(buf, 4, n), dx = new Int16Array(buf, 4 + n * 2, n), t = new Int16Array(n * 2);
  let x = 0, z = 0;
  for (let i = 0; i < n; i++) { z += dz[i]; x = dz[i] === 0 && i ? x + dx[i] : dx[i]; t[i * 2] = x; t[i * 2 + 1] = z; }
  let s = 7; const rnd = () => { s = s + 0x6D2B79F5 | 0; let q = Math.imul(s ^ s >>> 15, 1 | s); q = q + Math.imul(q ^ q >>> 7, 61 | q) ^ q; return ((q ^ q >>> 14) >>> 0) / 4294967296; };
  for (let i = n - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0, a = t[i * 2], b = t[i * 2 + 1]; t[i * 2] = t[j * 2]; t[i * 2 + 1] = t[j * 2 + 1]; t[j * 2] = a; t[j * 2 + 1] = b; }
  return t.buffer;
}

/* shader chunks for the logarithmic depth buffer */
const LD_VP = `#include <common>\n#include <logdepthbuf_pars_vertex>\n`;
const LD_V = `\n#include <logdepthbuf_vertex>\n`;
const LD_FP = `#include <logdepthbuf_pars_fragment>\n`;
const LD_F = `\n#include <logdepthbuf_fragment>\n`;
/* terrain shadows: a baked horizon angle in 12 directions (data/horizon.png, 4 tiles of 3 channels) against the sun */
const HOR = `uniform sampler2D tHor; uniform vec4 uHBox; uniform vec2 uSunAz; uniform float uSunEl, uShK;
  float horAt(vec2 uv, float i){ float t=floor(i/3.), ch=i-t*3.;
    vec3 c=texture2D(tHor, vec2(uv.x, (3.-t+clamp(uv.y,.003,.997))*.25)).rgb; float v=ch<.5?c.r:ch<1.5?c.g:c.b; return v*v*1.5707963; }
  float terrainShadow(vec2 xz){
    vec2 uv=vec2((xz.x-uHBox.x)/(uHBox.y-uHBox.x),(xz.y-uHBox.z)/(uHBox.w-uHBox.z));
    if(uv.x<0.||uv.y<0.||uv.x>1.||uv.y>1.) return 1.;
    float a=atan(uSunAz.y,uSunAz.x); if(a<0.) a+=6.2831853;
    float f=a/6.2831853*12., i0=floor(f), fr=f-i0, i1=mod(i0+1.,12.);
    float h=mix(horAt(uv,i0),horAt(uv,i1),fr);
    return smoothstep(h-.02,h+.04,uSunEl); }
`;

function build(D) {
  const { scene, camera, renderer } = S;
  const NARROW = narrow();
  camera.near = .02; camera.far = 9000; camera.updateProjectionMatrix();
  S.onResize(w => { camera.fov = w < 760 ? 58 : 40; camera.updateProjectionMatrix(); });
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const R = rng(11);
  const span = (x, a, b) => clamp((x - a) / (b - a));
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), SC = V(), P = V(), UP = V(0, 1, 0);
  const aniso = renderer.capabilities.getMaxAnisotropy();
  D.horizon.colorSpace = THREE.NoColorSpace; D.horizon.generateMipmaps = false; D.horizon.minFilter = THREE.LinearFilter;

  const meta = D.map.meta, VEX = meta.vex, OBJ = 1.5 / meta.unit;           // objects drawn 1.5x real size so they read
  const ELEV = m => (m - meta.base) / meta.unit * VEX;
  const toGrid = (buf, g) => { const a = new Uint16Array(buf), f = new Float32Array(a.length); for (let i = 0; i < a.length; i++) f[i] = ELEV(a[i] / meta.scale); return { ...g, f }; };
  const MAIN = toGrid(D.hb, meta.main), FAR = toGrid(D.fb, meta.far);
  // world normals from the main heights (same maths as the old normals.png); row 0 of the grid is north, so flip into the texture
  D.normals = (() => {
    const { w, h, f } = MAIN, cell = (MAIN.x1 - MAIN.x0) / (w - 1), d = new Uint8Array(w * h * 4);
    const at = (x, y) => f[Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const kx = x === 0 || x === w - 1 ? 1 : 2, ky = y === 0 || y === h - 1 ? 1 : 2;
      const gc = (at(x + 1, y) - at(x - 1, y)) / kx / cell, gr = (at(x, y + 1) - at(x, y - 1)) / ky / cell;
      let nx = -gc, ny = 1, nz = gr; const l = Math.hypot(nx, ny, nz); const o = ((h - 1 - y) * w + x) * 4;
      d[o] = Math.round((nx / l * .5 + .5) * 255); d[o + 1] = Math.round((ny / l * .5 + .5) * 255); d[o + 2] = Math.round((nz / l * .5 + .5) * 255); d[o + 3] = 255;
    }
    const t = new THREE.DataTexture(d, w, h); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
  })();
  [D.masks, D.masks2, D.normals].forEach(t => { t.anisotropy = Math.min(8, aniso); t.colorSpace = THREE.NoColorSpace; });
  function sampleG(G, x, z) {
    const u = (x - G.x0) / (G.x1 - G.x0) * (G.w - 1), v = (G.z1 - z) / (G.z1 - G.z0) * (G.h - 1);
    if (u < 0 || v < 0 || u > G.w - 1 || v > G.h - 1) return null;
    const i = Math.min(Math.floor(u), G.w - 2), j = Math.min(Math.floor(v), G.h - 2), fu = u - i, fv = v - j, f = G.f, w = G.w;
    return lerp(lerp(f[j * w + i], f[j * w + i + 1], fu), lerp(f[(j + 1) * w + i], f[(j + 1) * w + i + 1], fu), fv);
  }
  const H = (x, z) => sampleG(MAIN, x, z) ?? sampleG(FAR, x, z) ?? 0;
  const inMain = (x, z, m = 0) => x > MAIN.x0 + m && x < MAIN.x1 - m && z > MAIN.z0 + m && z < MAIN.z1 - m;

  /* ================= named places, all from the data ================= */
  const LIFT = Object.fromEntries(D.map.lifts.map(l => [l.n, l]));
  const first = n => LIFT[n].p[0], last = n => LIFT[n].p[LIFT[n].p.length - 1];
  function highest(cx, cz, r, G = MAIN) {
    let best = -1e9, bx = cx, bz = cz;
    for (let z = cz - r; z <= cz + r; z += .25) for (let x = cx - r; x <= cx + r; x += .25) { const h = sampleG(G, x, z) ?? -1e9; if (h > best) { best = h; bx = x; bz = z; } }
    return V(bx, best, bz);
  }
  const WH_PK = highest(...last('Peak Express'), 4);
  const BC_PK = highest(...last('7th Heaven Express'), 9);
  const ROUND = first('Peak 2 Peak Gondola'), RENDEZ = last('Peak 2 Peak Gondola');
  const VIL = first('Whistler Village Gondola Lower'), CRK = first('Creekside Gondola');
  const VILC = V((VIL[0] + first('Blackcomb Gondola Lower')[0]) / 2, 0, (VIL[1] + first('Blackcomb Gondola Lower')[1]) / 2 + 2); VILC.y = H(VILC.x, VILC.z);
  const TUSK = highest(157, -237, 8, FAR);
  const WH_LIFTS = /Whistler Village|Creekside|Peak Express|Harmony|Symphony|Emerald|Big Red|Garbanzo|Franz|Olympic|Fitzsimmons|T-Bar|Kadenwood/;
  const liftPts = D.map.lifts.filter(l => !/Peak 2 Peak/.test(l.n)).flatMap(l => l.p.map(p => [p[0], p[1], WH_LIFTS.test(l.n)]));
  const mountainAt = (x, z) => { let b = 1e9, w = true; for (const [a, c, wh] of liftPts) { const d = (a - x) ** 2 + (c - z) ** 2; if (d < b) { b = d; w = wh; } } return w ? 'Whistler' : 'Blackcomb'; };

  /* ================= land ================= */
  const SHU = { tHor: { value: D.horizon }, uHBox: { value: new THREE.Vector4(MAIN.x0, MAIN.x1, MAIN.z0, MAIN.z1) }, uSunAz: { value: new THREE.Vector2(1, 0) }, uSunEl: { value: 1 }, uShK: { value: 1 } };
  const U = {
    tMask: { value: D.masks }, tMask2: { value: D.masks2 }, tNorm: { value: D.normals },
    uBox: { value: new THREE.Vector4(MAIN.x0, MAIN.x1, MAIN.z0, MAIN.z1) }, uUseMask: { value: 1 },
    uSun: { value: V(0, 1, 0) }, uSunCol: { value: new THREE.Color() }, uAmb: { value: new THREE.Color() },
    uFog: { value: new THREE.Color() }, uFogD: { value: .002 }, uRock: { value: new THREE.Color('#3b4250') },
    uForest: { value: new THREE.Color('#1d4a2e') }, uTree: { value: ELEV(1700) }, uMap: { value: 0 }, uPiste: { value: 0 },
    ...SHU,
  };
  const landVS = LD_VP + `uniform vec4 uBox; varying vec3 vW, vN; varying vec2 vUv; varying float vD;
    void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=normal;
      vUv=vec2((w.x-uBox.x)/(uBox.y-uBox.x),(w.z-uBox.z)/(uBox.w-uBox.z));
      vec4 mv=viewMatrix*w; vD=-mv.z; gl_Position=projectionMatrix*mv;` + LD_V + `}`;
  const landFS = LD_FP + HOR + `uniform sampler2D tMask,tMask2,tNorm; uniform float uUseMask,uFogD,uTree,uMap,uPiste;
    uniform vec3 uSun,uSunCol,uAmb,uFog,uRock,uForest; varying vec3 vW, vN; varying vec2 vUv; varying float vD;
    float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
    float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y); }
    void main(){` + LD_F + `
      vec4 m=vec4(0.,0.,0.,1.), m2=vec4(0.); vec3 N=normalize(vN);
      if(uUseMask>.5){ m=texture2D(tMask,vUv); m2=texture2D(tMask2,vUv); N=normalize(texture2D(tNorm,vUv).xyz*2.-1.); }
      else { m.g=smoothstep(uTree+1.,uTree-4.,vW.y)*smoothstep(.62,.4,1.-N.y)*.85; }
      // close up: wind-packed snow, ruts and small bumps
      float near=1.-smoothstep(6.,40.,vD);
      if(near>0.){ vec2 q=vW.xz*9.; float e=.06;
        float b0=vn(q)+.5*vn(q*2.7), bx=vn(q+vec2(e,0.))+.5*vn((q+vec2(e,0.))*2.7), bz=vn(q+vec2(0.,e))+.5*vn((q+vec2(0.,e))*2.7);
        N=normalize(N+vec3(b0-bx,0.,b0-bz)*near*1.6); }
      float slope=1.-N.y;
      float n1=vn(vW.xz*.9), n2=vn(vW.xz*5.3), n3=vn(vec2(vW.x*.7+vW.y*2.2, vW.z*.7));
      // rock where it is too steep for snow to stick, broken up by streaks of snow down the gullies
      float rk=smoothstep(.34,.56, slope+(n3-.5)*.2+(n2-.5)*.08);
      rk=max(rk, m2.g*.55*smoothstep(.12,.3,slope));
      rk*=1.-m.r*.9; rk*=smoothstep(ELEV_LOW, ELEV_LOW+6., vW.y+n1*4.);
      vec3 snow=vec3(.95,.97,1.)*(.96+.04*n2);
      vec3 rock=uRock*(.7+.6*n2);
      vec3 base=mix(snow,rock,rk*.94);
      // forest seen from afar: dark green with snow showing through (the instanced trees sit on top up close)
      float fg=smoothstep(.08,.55,m.g)*(.82+.18*n2);
      base=mix(base,uForest*(.7+.6*n1)*(1.+.25*smoothstep(.6,.9,n2)),fg*.93);
      // groomed runs: clean white corridors through the trees
      base=mix(base,vec3(.99,1.,1.),m.r*(1.-rk)*.8);
      base=mix(base,vec3(.85,.92,1.),m.b*.45);
      base=mix(base,vec3(.74,.8,.86),m2.r*.85);
      float d=max(dot(N,uSun),0.)*terrainShadow(vW.xz);
      vec3 skyl=uAmb*(.42+.2*N.y);
      vec3 c=base*(skyl + uSunCol*d*1.12);
      c*=mix(.5,1.,m.a);
      // trail map mode: faint contour lines
      float k=vW.y*.8; float f=fract(k); float iso=1.-clamp(min(f,1.-f)/max(fwidth(k),1e-4),0.,1.);
      c*=1.-iso*.06*uMap*(1.-fg);
      float fog=1.-exp(-uFogD*uFogD*vD*vD);
      gl_FragColor=vec4(mix(c,uFog,fog),1.);
      #include <colorspace_fragment>
    }`;
  const landMat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: landVS, fragmentShader: landFS.replaceAll('ELEV_LOW', ELEV(1350).toFixed(2)) });
  const farMat = landMat.clone(); farMat.uniforms = { ...U, uUseMask: { value: 0 } };

  function gridMesh(G, step, mat, sink) {
    const cols = Math.floor((G.w - 1) / step) + 1, rows = Math.floor((G.h - 1) / step) + 1;
    const geo = new THREE.PlaneGeometry(G.x1 - G.x0, G.z1 - G.z0, cols - 1, rows - 1);
    geo.rotateX(-Math.PI / 2); geo.translate((G.x0 + G.x1) / 2, 0, (G.z0 + G.z1) / 2);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i); let y = sampleG(G, x, z) ?? 0;
      if (sink && inMain(x, z, 3)) y = Math.min(y, sampleG(MAIN, x, z) ?? y) - 2.5;      // hidden under the detailed land
      p.setY(i, y);
    }
    geo.computeVertexNormals();
    if (!sink) {   // skirt down the edges so no gap shows against the far land
      const ix = []; for (let c = 0; c < cols; c++) ix.push(c, (rows - 1) * cols + c); for (let r = 0; r < rows; r++) ix.push(r * cols, r * cols + cols - 1);
      ix.forEach(i => p.setY(i, p.getY(i) - 1.2));
    }
    return new THREE.Mesh(geo, mat);
  }
  const land = gridMesh(MAIN, NARROW ? 3 : 2, landMat, false);
  const far = gridMesh(FAR, 1, farMat, true);
  land.frustumCulled = far.frustumCulled = false;
  scene.add(land, far);

  /* ================= sky, stars, sun ================= */
  const skyU = { uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uSunCol: { value: new THREE.Color() }, uSun: { value: V(0, 1, 0) } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(5000, 32, 16), new THREE.ShaderMaterial({
    uniforms: skyU, side: THREE.BackSide, depthWrite: false, depthTest: false,
    vertexShader: `varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform vec3 uTop,uHor,uSunCol,uSun; varying vec3 vD;
      void main(){ vec3 d=normalize(vD); float h=max(d.y,0.); vec3 c=mix(uHor,uTop,pow(h,.5));
        float s=max(dot(d,uSun),0.); c+=uSunCol*(pow(s,900.)*4.+pow(s,10.)*.3);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  }));
  sky.renderOrder = -2; sky.frustumCulled = false; scene.add(sky);
  const starG = new THREE.BufferGeometry(), sp = [];
  for (let i = 0; i < 1200; i++) { const a = R() * Math.PI * 2, e = .05 + R() * 1.4; sp.push(Math.cos(a) * Math.cos(e) * 4000, Math.sin(e) * 4000, Math.sin(a) * Math.cos(e) * 4000); }
  starG.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  const stars = new THREE.Points(starG, new THREE.PointsMaterial({ color: 0xdfe9ff, size: 1.5, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false }));
  stars.renderOrder = -1; stars.frustumCulled = false; scene.add(stars);
  scene.fog = new THREE.FogExp2(0xffffff, .002);
  const sun = new THREE.DirectionalLight(0xffffff, 2); scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight(0xffffff, 0xdfe6ef, 1); scene.add(hemi);

  /* cloud sitting in the valley (an inversion layer) */
  const cloudU = { uTime: { value: 0 }, uAmt: { value: 0 }, uCol: { value: new THREE.Color() }, uFog: U.uFog, uFogD: U.uFogD };
  const clouds = new THREE.Mesh(new THREE.PlaneGeometry(900, 900, 1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: cloudU, transparent: true, depthWrite: false,
    vertexShader: LD_VP + `varying vec3 vW; varying float vD; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vec4 mv=viewMatrix*w; vD=-mv.z; gl_Position=projectionMatrix*mv;` + LD_V + `}`,
    fragmentShader: LD_FP + NOISE + `uniform float uTime,uAmt,uFogD; uniform vec3 uCol,uFog; varying vec3 vW; varying float vD;
      void main(){` + LD_F + ` vec2 p=vW.xz*.012;
        float n=snoise(vec3(p,uTime*.01))*.6+snoise(vec3(p*2.6,uTime*.02))*.3+snoise(vec3(p*7.,uTime*.035))*.12;
        float a=smoothstep(-.3,.45,n)*uAmt*(1.-smoothstep(260.,420.,length(vW.xz)));
        vec3 c=mix(uCol,uFog,(1.-exp(-uFogD*uFogD*vD*vD))*.5)*(.9+n*.12);
        gl_FragColor=vec4(c,a*.96);
        #include <colorspace_fragment>
      }`,
  }));
  clouds.position.y = ELEV(1080); clouds.frustumCulled = false; scene.add(clouds);

  /* ================= Blender assets → one vertex-coloured geometry each ================= */
  function bake(root, name, recolor = {}, keep = () => true) {
    const node = name ? root.getObjectByName(name) : root, parts = [];
    node.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(node.matrixWorld).invert();
    node.traverse(o => {
      if (!o.isMesh || !keep(o.material.name)) return;
      const g = o.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
      const c = new THREE.Color(recolor[o.material.name] || o.material.color), n = g.attributes.position.count, col = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
      const out = new THREE.BufferGeometry();
      out.setAttribute('position', g.attributes.position); out.setAttribute('normal', g.attributes.normal); out.setAttribute('color', new THREE.BufferAttribute(col, 3));
      if (g.index) out.setIndex(g.index);
      parts.push(out.index ? out.toNonIndexed() : out);
    });
    return mergeGeometries(parts).scale(OBJ, OBJ, OBJ);
  }
  const A = D.assets.scene;
  const TREECOL = { Needle: '#2f5240', NeedleB: '#3a5e48', Snow: '#f4f7fb', Bark: '#5a4232' };
  const G_TREE = bake(A, 'ConiferA', TREECOL), G_TREE2 = bake(A, 'ConiferB', TREECOL), G_TOWER = bake(A, 'Tower'), G_CHAIR = bake(A, 'Chair');
  const G_TERM = bake(A, 'Terminal'), G_SKIER = bake(A, 'Skier');
  D.cabin.scene.traverse(o => { if (o.isMesh && o.material.metalness > .5) o.material.metalness = .35; });
  const G_CAB_RED = bake(D.cabin.scene, null, { CabinBody: '#c4232f', CabinRed: '#dfe3e8' });
  const G_CAB = bake(D.cabin.scene, null, { CabinBody: '#2e3339', CabinRed: '#c4232f' });
  // objects darken where the mountains shade them, and dissolve (dithered) when the camera gets right up to them,
  // so a tree, tower or wall is never sliced open by the lens
  function shaded(m, fade = true) {
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, SHU);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vShW;')
        .replace('#include <project_vertex>', '#include <project_vertex>\n vec4 shw=vec4(transformed,1.);\n#ifdef USE_INSTANCING\n shw=instanceMatrix*shw;\n#endif\n vShW=(modelMatrix*shw).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vShW;\n' + HOR)
        .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + (fade ? `
          { float cd=distance(vShW,cameraPosition); vec2 g=mod(floor(gl_FragCoord.xy),4.);
            float b=(mod(g.x+g.y*2.,4.)*4.+mod(g.x*2.+g.y,4.)+.5)/16.;
            if(smoothstep(.16,.42,cd)<b) discard; }` : ''))
        .replace('#include <opaque_fragment>', 'outgoingLight*=mix(1.,.42,(1.-terrainShadow(vShW.xz))*uShK);\n#include <opaque_fragment>');
    };
    return m;
  }
  const objMat = shaded(new THREE.MeshLambertMaterial({ vertexColors: true })), treeMat = shaded(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));

  /* ================= forest: Blender conifers near the camera, light stand-ins further out ================= */
  const tp = new Int16Array(D.tb), TOTAL = Math.min(tp.length / 2, NARROW ? 26000 : 70000);
  const loTree = (() => {
    const g = mergeGeometries([new THREE.ConeGeometry(.24, .55, 6).translate(0, .42, 0), new THREE.ConeGeometry(.16, .42, 6).translate(0, .78, 0)]).toNonIndexed();
    const p = g.attributes.position, col = new Float32Array(p.count * 3), dk = new THREE.Color('#2f5240'), wt = new THREE.Color('#e7edf3'), c = new THREE.Color();
    for (let i = 0; i < p.count; i++) { c.copy(dk).lerp(wt, p.getY(i) > .7 ? .55 : p.getY(i) > .45 ? .2 : 0); col.set([c.r, c.g, c.b], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g.scale(OBJ * 50 / 22 * 1.05, OBJ * 50 / 22 * 1.05, OBJ * 50 / 22 * 1.05);   // about the size of the Blender trees
  })();
  const CH = 18, CW = (MAIN.x1 - MAIN.x0) / CH, CD = (MAIN.z1 - MAIN.z0) / CH, chunks = [];
  {
    const buckets = Array.from({ length: CH * CH }, () => []);
    for (let i = 0; i < TOTAL; i++) {
      const x = tp[i * 2] / 64, z = tp[i * 2 + 1] / 64;
      const cx = clamp(Math.floor((x - MAIN.x0) / CW), 0, CH - 1), cz = clamp(Math.floor((z - MAIN.z0) / CD), 0, CH - 1);
      buckets[cz * CH + cx].push(x, z);
    }
    const tint = new THREE.Color();
    buckets.forEach((b, k) => {
      const n = b.length / 2; if (!n) return;
      const hi = new THREE.InstancedMesh(R() < .5 ? G_TREE : G_TREE2, treeMat, n), lo = new THREE.InstancedMesh(loTree, objMat, n);
      for (let i = 0; i < n; i++) {
        const x = b[i * 2], z = b[i * 2 + 1], s = .65 + R() * .6;
        Q.setFromAxisAngle(UP, R() * 6.28);
        M4.compose(P.set(x, H(x, z) - .04, z), Q, SC.set(s, s * (1 + R() * .35), s));
        hi.setMatrixAt(i, M4); lo.setMatrixAt(i, M4);
        tint.setScalar(.72 + R() * .4); hi.setColorAt(i, tint); lo.setColorAt(i, tint);
      }
      hi.computeBoundingSphere(); lo.computeBoundingSphere();
      const c = V(MAIN.x0 + (k % CH + .5) * CW, 0, MAIN.z0 + (Math.floor(k / CH) + .5) * CD); c.y = H(c.x, c.z);
      hi.visible = false; scene.add(hi, lo); chunks.push({ hi, lo, c });
    });
  }
  const NEAR_TREES = NARROW ? 13 : 19;
  function lodTrees() { for (const ch of chunks) { const near = ch.c.distanceTo(camera.position) < NEAR_TREES; ch.hi.visible = near; ch.lo.visible = !near; } }

  /* ================= ribbons: runs, lifts and the skier's trail drawn on the land ================= */
  const ribU = () => ({ uAlpha: { value: 0 }, uHover: { value: -1 }, uShow: { value: new THREE.Vector4(1, 1, 1, 1) }, uProg: { value: 1 }, uMinW: { value: .05 }, uK: { value: .0026 }, uLift: { value: 0 }, uGlow: { value: 0 } });
  const ribVS = LD_VP + `attribute vec3 col; attribute vec3 perp; attribute float side, lvl, rid, u;
    uniform float uHover,uAlpha,uMinW,uK,uLift; uniform vec4 uShow; varying vec3 vC; varying float vA,vU,vS,vH;
    void main(){ vec4 w=modelMatrix*vec4(position,1.);
      float wd=max(uMinW, length(cameraPosition-w.xyz)*uK);
      float hov=1.-step(.5,abs(rid-uHover)); wd*=1.+hov*1.2;
      w.xyz+=perp*side*wd; w.y+=wd*(.6+uLift);
      float sh=lvl<.5?uShow.x:lvl<1.5?uShow.y:lvl<2.5?uShow.z:uShow.w;
      vA=uAlpha*sh; vC=col; vU=u; vS=side; vH=hov;
      gl_Position=projectionMatrix*viewMatrix*w;` + LD_V + `}`;
  const ribFS = LD_FP + `uniform float uProg,uGlow; varying vec3 vC; varying float vA,vU,vS,vH;
    void main(){` + LD_F + ` if(vA<.01||vU>uProg) discard;
      float e=abs(vS); vec3 c=mix(vC, vec3(1.), step(.62,e)*(1.-uGlow));
      c=mix(c, vec3(1.,.9,.5), vH*.35);
      c+=uGlow*vec3(.4,.6,.8)*(1.-e);
      gl_FragColor=vec4(c, vA*(uGlow>0.?(1.-e*e)*.95:1.));
      #include <colorspace_fragment>
    }`;
  function ribbons(list, U2, opts = {}) {   // list: [{pts:[V..], col, lvl, rid}]
    const pos = [], perp = [], side = [], col = [], lvl = [], rid = [], uu = [], idx = []; let base = 0;
    const c = new THREE.Color();
    for (const r of list) {
      const n = r.pts.length; if (n < 2) continue;
      let L = 0; const acc = [0]; for (let i = 1; i < n; i++) acc.push(L += r.pts[i].distanceTo(r.pts[i - 1]));
      c.set(r.col);
      for (let i = 0; i < n; i++) {
        const a = r.pts[Math.max(0, i - 1)], b = r.pts[Math.min(n - 1, i + 1)];
        const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1;
        for (const s of [-1, 1]) { pos.push(r.pts[i].x, r.pts[i].y, r.pts[i].z); perp.push(-dz / l, 0, dx / l); side.push(s); col.push(c.r, c.g, c.b); lvl.push(r.lvl); rid.push(r.rid); uu.push(acc[i] / (L || 1)); }
        if (i < n - 1) idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
        base += 2;
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('perp', new THREE.Float32BufferAttribute(perp, 3));
    g.setAttribute('side', new THREE.Float32BufferAttribute(side, 1)); g.setAttribute('col', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('lvl', new THREE.Float32BufferAttribute(lvl, 1)); g.setAttribute('rid', new THREE.Float32BufferAttribute(rid, 1));
    g.setAttribute('u', new THREE.Float32BufferAttribute(uu, 1)); g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: U2, vertexShader: ribVS, fragmentShader: ribFS, transparent: true, depthWrite: false, blending: opts.add ? THREE.AdditiveBlending : THREE.NormalBlending }));
    m.frustumCulled = false; m.renderOrder = opts.order || 2; scene.add(m); return m;
  }
  const onGround = (pts, step = .18, lift = .05) => {   // densify a 2D polyline and drape it on the land
    const out = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / step));
      for (let k = 0; k < n; k++) { const x = lerp(ax, bx, k / n), z = lerp(az, bz, k / n); out.push(V(x, H(x, z) + lift, z)); }
    }
    const [x, z] = pts[pts.length - 1]; out.push(V(x, H(x, z) + lift, z)); return out;
  };

  /* runs */
  const LVL = { g: 0, b: 1, k: 2, kk: 3 }, LVC = ['#1f9d55', '#1f63c9', '#121212', '#121212'];
  const LVN = ['Easiest', 'More difficult', 'Most difficult', 'Experts only'];
  const RUNS = D.map.runs.filter(r => !r.a && r.p.length > 1).map((r, i) => ({ ...r, rid: i, lvl: LVL[r.d] ?? 1, mtn: mountainAt(...r.p[0]) }));
  const runU = ribU(); runU.uMinW.value = .025; runU.uK.value = NARROW ? .0019 : .0013;   // thin, like a printed map
  ribbons(RUNS.map(r => ({ pts: onGround(r.p), col: LVC[r.lvl], lvl: r.lvl, rid: r.rid })), runU, { order: 3 });
  // spatial hash of run segments for hovering
  const HC = 2, hash = new Map();
  RUNS.forEach(r => r.p.forEach((a, i) => { if (i === r.p.length - 1) return; const b = r.p[i + 1];
    for (let x = Math.floor(Math.min(a[0], b[0]) / HC); x <= Math.floor(Math.max(a[0], b[0]) / HC); x++)
      for (let z = Math.floor(Math.min(a[1], b[1]) / HC); z <= Math.floor(Math.max(a[1], b[1]) / HC); z++) { const k = x + ',' + z; (hash.get(k) || hash.set(k, []).get(k)).push([r, a, b]); } }));
  function nearestRun(x, z, maxD) {
    let best = null, bd = maxD * maxD;
    for (let ox = -1; ox <= 1; ox++) for (let oz = -1; oz <= 1; oz++) for (const [r, a, b] of hash.get((Math.floor(x / HC) + ox) + ',' + (Math.floor(z / HC) + oz)) || []) {
      if (!runU.uShow.value.getComponent(Math.min(3, r.lvl))) continue;
      const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)), d = (a[0] + t * dx - x) ** 2 + (a[1] + t * dz - z) ** 2;
      if (d < bd) { bd = d; best = r; }
    }
    return best;
  }

  /* ================= lifts: real tower positions, cables, terminals, moving carriers ================= */
  // how tall the built things are (buildings, lodges, lift terminals), on a coarse grid; the story camera keeps above them
  const TOPC = .25, TOPW = Math.ceil((MAIN.x1 - MAIN.x0) / TOPC), TOPH = Math.ceil((MAIN.z1 - MAIN.z0) / TOPC), TOP = new Float32Array(TOPW * TOPH).fill(-1e9);
  function markTop(x0, z0, x1, z1, y) {
    const i0 = Math.max(0, Math.floor((x0 - MAIN.x0) / TOPC)), i1 = Math.min(TOPW - 1, Math.floor((x1 - MAIN.x0) / TOPC));
    const j0 = Math.max(0, Math.floor((z0 - MAIN.z0) / TOPC)), j1 = Math.min(TOPH - 1, Math.floor((z1 - MAIN.z0) / TOPC));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j * TOPW + i; if (y > TOP[k]) TOP[k] = y; }
  }
  const markPts = (pts, y) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [x, z] of pts) { a = Math.min(a, x); b = Math.min(b, z); c = Math.max(c, x); d = Math.max(d, z); } markTop(a, b, c, d, y); };
  // the height the camera must keep at (x, z): over a roof by a margin, easing off with distance so it glides rather than hops
  function builtClear(x, z) {
    let need = -1e9; const ci = Math.floor((x - MAIN.x0) / TOPC), cj = Math.floor((z - MAIN.z0) / TOPC);
    for (let j = cj - 7; j <= cj + 7; j++) for (let i = ci - 7; i <= ci + 7; i++) {   // wide enough that the falloff reaches zero inside it
      if (i < 0 || j < 0 || i >= TOPW || j >= TOPH) continue; const t = TOP[j * TOPW + i]; if (t < -1e8) continue;
      const d = Math.hypot(MAIN.x0 + (i + .5) * TOPC - x, MAIN.z0 + (j + .5) * TOPC - z);
      need = Math.max(need, t + .4 - Math.max(0, d - .25) * 1.5);
    }
    return need;
  }
  const lifts = [], towerM = [], termM = [];
  G_TOWER.computeBoundingBox(); const TOWER_H = G_TOWER.boundingBox.max.y;
  const SUPPORT = { chair_lift: 14, gondola: 19, 't-bar': 8, cable_car: 30, mixed_lift: 16 };
  for (const l of D.map.lifts) {
    const p2p = /Peak 2 Peak/.test(l.n), pts = l.p.slice();
    // towers: OSM marks pylons as the lift's middle nodes; add evenly spaced ones if it doesn't
    let sup = pts.map(([x, z]) => V(x, H(x, z), z));
    if (sup.length === 2) {
      const a = sup[0], b = sup[1], n = Math.max(1, Math.round(a.distanceTo(b) / 4)); sup = [];
      for (let i = 0; i <= n; i++) { const x = lerp(a.x, b.x, i / n), z = lerp(a.z, b.z, i / n); sup.push(V(x, H(x, z), z)); }
    }
    const th = (p2p ? 62 : SUPPORT[l.t] || 14) * OBJ;
    const tops = sup.map((g, i) => V(g.x, g.y + (i === 0 || i === sup.length - 1 ? 4.6 * OBJ : th), g.z));
    // cable with a little sag between supports
    const cable = [];
    for (let i = 0; i < tops.length - 1; i++) {
      const a = tops[i], b = tops[i + 1], span = a.distanceTo(b), n = Math.max(2, Math.ceil(span / .6)), sag = span * (p2p ? .045 : .02);
      for (let k = 0; k < n; k++) { const s = k / n, q = V().lerpVectors(a, b, s); q.y -= sag * 4 * s * (1 - s); cable.push(q); }
    }
    cable.push(tops[tops.length - 1].clone());
    const curve = new THREE.CatmullRomCurve3(cable, false, 'centripetal', .1);
    const dir = V().subVectors(tops[tops.length - 1], tops[0]).setY(0).normalize(), perpv = V(dir.z, 0, -dir.x);
    const gauge = (p2p ? 14 : l.t === 'gondola' ? 7 : 5) * OBJ * .5;
    const yaw = Math.atan2(-dir.x, -dir.z);
    sup.forEach((g, i) => { if (i === 0 || i === sup.length - 1) return; towerM.push([g, yaw, th / TOWER_H, p2p ? 3.6 : l.t === 'gondola' ? 1.4 : 1]); });   // tower tops meet the cable
    if (l.t !== 't-bar') [0, sup.length - 1].forEach(i => termM.push([sup[i], yaw, p2p ? 2.2 : l.t === 'gondola' ? 1.4 : 1]));
    const len = curve.getLength();
    const lines = [-1, 1].map(s => new THREE.BufferGeometry().setFromPoints(curve.getSpacedPoints(Math.ceil(len * 3)).map(q => q.addScaledVector(perpv, s * gauge))));
    lifts.push({ n: l.n, t: l.t, p2p, curve, len, perpv, gauge, yaw, dir, lines, wh: WH_LIFTS.test(l.n),
      kind: p2p ? 'p2p' : l.t === 'gondola' ? 'gondola' : l.t === 'chair_lift' ? 'chair' : null,
      n2: Math.max(2, Math.round(len / (p2p ? 7 : l.t === 'gondola' ? 1.1 : .75))) });
  }
  const cableMat = new THREE.LineBasicMaterial({ color: 0x20262e, transparent: true, opacity: .75 });
  lifts.forEach(l => l.lines.forEach(g => scene.add(new THREE.Line(g, cableMat))));
  const inst = (geo, list, f) => { const m = new THREE.InstancedMesh(geo, objMat, list.length); list.forEach((e, i) => m.setMatrixAt(i, f(e))); m.computeBoundingSphere(); scene.add(m); return m; };
  inst(G_TOWER, towerM, ([g, yaw, hs, ws]) => M4.compose(P.copy(g), Q.setFromAxisAngle(UP, yaw), SC.set(ws, hs, ws)));
  inst(G_TERM, termM, ([g, yaw, s]) => M4.compose(P.copy(g).setY(g.y - .05), Q.setFromAxisAngle(UP, yaw), SC.set(s, s, s)));
  { G_TERM.computeBoundingBox(); const bb = G_TERM.boundingBox, r = Math.max(-bb.min.x, bb.max.x, -bb.min.z, bb.max.z);
    for (const [g, , sc] of termM) markTop(g.x - r * sc, g.z - r * sc, g.x + r * sc, g.z + r * sc, g.y + bb.max.y * sc); }
  // on the trail map, lifts are drawn as bold red lines along the cable, like the printed map
  const liftRU = ribU(); liftRU.uMinW.value = .022; liftRU.uK.value = NARROW ? .0016 : .0011;
  lifts.forEach((l, i) => { l.rid = 1000 + i; });
  ribbons(lifts.filter(l => l.t !== 't-bar').map(l => ({ pts: l.curve.getSpacedPoints(Math.max(8, Math.ceil(l.len * 2))), col: '#c4232f', lvl: 0, rid: l.rid })), liftRU, { order: 5 });
  const KINDS = { chair: G_CHAIR, gondola: G_CAB, p2p: G_CAB_RED }, carriers = {};
  for (const k in KINDS) { const n = lifts.filter(l => l.kind === k).reduce((a, l) => a + l.n2 * 2, 0); carriers[k] = new THREE.InstancedMesh(KINDS[k], objMat, n); carriers[k].frustumCulled = false; scene.add(carriers[k]); }
  const P2P = lifts.find(l => l.p2p);
  const heroCab = new THREE.Mesh(G_CAB_RED, objMat); scene.add(heroCab);
  const cabPos = (l, s, sgn, out) => { l.curve.getPointAt(clamp(s, 0, 1), out); return out.addScaledVector(l.perpv, sgn * l.gauge); };
  let liftClock = 0, p2pSpeed = 1;
  const tmpE = new THREE.Euler();
  function moveLifts(dt, heroS, sway) {
    liftClock += dt;
    const ci = { chair: 0, gondola: 0, p2p: 0 };
    for (const l of lifts) {
      if (!l.kind) continue;
      const speed = l.p2p ? .5 * p2pSpeed : l.kind === 'gondola' ? .45 : .4, m = carriers[l.kind];
      for (let i = 0; i < l.n2; i++) for (const sgn of [1, -1]) {
        let s = ((liftClock * speed / l.len) + i / l.n2) % 1; if (sgn < 0) s = 1 - s;
        cabPos(l, s, sgn, P);
        m.setMatrixAt(ci[l.kind]++, M4.compose(P, Q.setFromEuler(tmpE.set(0, l.yaw + (sgn < 0 ? Math.PI : 0), 0)), SC.set(1, 1, 1)));
      }
    }
    for (const k in carriers) carriers[k].instanceMatrix.needsUpdate = true;
    cabPos(P2P, heroS, 1, heroCab.position); heroCab.rotation.set(0, P2P.yaw, sway);
  }

  /* ================= buildings: every footprint in the village, Creekside and on the mountain ================= */
  const WALLS = ['#6b5a4a', '#8a7560', '#5d6168', '#9a8a74', '#4f4840', '#7d6e5f', '#a39581'].map(c => new THREE.Color(c));
  const bPos = [], bCol = [], wPos = [], wCol = [];
  const roofC = new THREE.Color('#f2f6fa'), eaveC = new THREE.Color('#3c3f45'), fasciaC = new THREE.Color('#2b2724');
  const pushV = (arr, carr, c, ...vs) => vs.forEach(v => { arr.push(v.x, v.y, v.z); carr.push(c.r, c.g, c.b); });
  const quad = (c, a, b, d, e) => pushV(bPos, bCol, c, a, b, d, a, d, e);
  const HS = OBJ * .85 * meta.unit;                     // metres → scene height (objects are drawn a little larger)
  // smallest rectangle around a footprint, tried along each edge direction
  function obb(pts) {
    let best = null;
    for (let i = 0; i < pts.length; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % pts.length], l = Math.hypot(bx - ax, bz - az); if (l < 1e-4) continue;
      const ux = (bx - ax) / l, uz = (bz - az) / l;
      let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
      for (const [x, z] of pts) { const a = x * ux + z * uz, b = -x * uz + z * ux; a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b); }
      const area = (a1 - a0) * (b1 - b0);
      if (!best || area < best.area) best = { area, ux, uz, a0, a1, b0, b1 };
    }
    let { ux, uz, a0, a1, b0, b1 } = best;
    if (b1 - b0 > a1 - a0) { [ux, uz] = [-uz, ux]; [a0, a1, b0, b1] = [b0, b1, -a1, -a0]; }   // u = the long axis
    const am = (a0 + a1) / 2, bm = (b0 + b1) / 2;
    return { ...best, ux, uz, L: a1 - a0, W: b1 - b0, cx: am * ux - bm * uz, cz: am * uz + bm * ux };
  }
  const local = (o, a, b, y) => V(o.cx + o.ux * a - o.uz * b, y, o.cz + o.uz * a + o.ux * b);
  function pitchedRoof(o, y1, wallC) {
    const ov = 1.1 / meta.unit, L = o.L / 2, W = o.W / 2;
    const top = y1 + W * .7 * HS;                             // about a 35° pitch, in the same height scale as the walls
    const hip = o.L / o.W < 1.5 && o.W * meta.unit > 14;
    const r = Math.min(W, L) * (hip ? 1 : 0);                 // how far the ridge stops short of each end
    const P = (a, b, y) => local(o, a, b, y);
    const eave = y1 - (ov / W) * (top - y1);                  // the eave sits a little lower with the overhang
    for (const s of [-1, 1]) {
      // long slopes
      quad(roofC, P(-L - ov, s * (W + ov), eave), P(L + ov, s * (W + ov), eave), P(L + ov - r, 0, top), P(-L - ov + r, 0, top));
      quad(fasciaC, P(-L - ov, s * (W + ov), eave - .012), P(L + ov, s * (W + ov), eave - .012), P(L + ov, s * (W + ov), eave), P(-L - ov, s * (W + ov), eave));
      if (hip) pushV(bPos, bCol, roofC, P(s * (L + ov), -(W + ov), eave), P(s * (L + ov), W + ov, eave), P(s * (L + ov - r), 0, top));
      else pushV(bPos, bCol, wallC, P(s * L, -W, y1), P(s * L, W, y1), P(s * L, 0, top));
    }
  }
  // the lodges on the mountain get their Blender models, fitted to their real footprints
  const LODGE_OF = { 'Roundhouse Lodge': ['Roundhouse', 64, 30], 'Rendezvous': ['Rendezvous', 56, 22], 'Glacier Creek Lodge': ['Rendezvous', 56, 22],
    'Chic Pea': ['Hut', 16, 10], 'Crystal Hut': ['Hut', 16, 10], 'Horstman Hut': ['Hut', 16, 10] };
  const lodgeGeo = {}, lodgeGlass = {};
  for (const n of ['Roundhouse', 'Rendezvous', 'Hut']) {
    lodgeGeo[n] = bake(D.lodges.scene, n, {}, m => m !== 'LGlass');
    lodgeGlass[n] = bake(D.lodges.scene, n, { LGlass: '#ffffff' }, m => m === 'LGlass');
  }
  const lodgeMat = shaded(new THREE.MeshLambertMaterial({ vertexColors: true }));
  const winMat = new THREE.MeshBasicMaterial({ vertexColors: true, color: 0x2a3440 });
  const lodgeAt = {};
  for (const b of D.bld) {
    const pts = b.p; if (pts.length < 3) continue;
    const o = obb(pts);
    let y0 = 1e9; for (const [x, z] of pts) y0 = Math.min(y0, H(x, z)); y0 -= .05;
    const kind = LODGE_OF[b.n];
    if (kind) {
      const [n, ml, mw] = kind, sx = o.L / (ml * OBJ), sz = o.W / (mw * OBJ);
      M4.compose(V(o.cx, y0, o.cz), Q.setFromAxisAngle(UP, -Math.atan2(o.uz, o.ux)), SC.set(sx, .85, sz));
      for (const [g, m] of [[lodgeGeo[n], lodgeMat], [lodgeGlass[n], winMat]]) { const mesh = new THREE.Mesh(g, m); mesh.matrixAutoUpdate = false; mesh.matrix.copy(M4); scene.add(mesh); }
      lodgeAt[b.n] = V(o.cx, y0, o.cz);
      markPts(pts, y0 + 25 * OBJ * .85);
      continue;
    }
    const area = o.area, fill = Math.abs(pts.reduce((s, [x1, z1], i) => { const [x2, z2] = pts[(i + 1) % pts.length]; return s + x1 * z2 - x2 * z1; }, 0)) / 2 / o.area;
    const metres = b.h ? b.h * meta.unit : area > 1.2 ? 15 : area > .3 ? 11 : 7.5;
    const h = metres * OBJ * .85;
    const y1 = y0 + h + .05, wc = WALLS[Math.floor(R() * WALLS.length)];
    markPts(pts, y1 + o.W * .35 * HS);
    const pitched = fill > .68 && o.W * meta.unit < 48 && o.W * meta.unit > 5;
    for (let i = 0; i < pts.length; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % pts.length];
      const a0 = V(ax, y0, az), b0 = V(bx, y0, bz), a1 = V(ax, y1, az), b1 = V(bx, y1, bz);
      pushV(bPos, bCol, wc, a0, b0, b1, a0, b1, a1);
      if (!pitched) { const eb = V(ax, y1 - .02, az), ebb = V(bx, y1 - .02, bz); pushV(bPos, bCol, eaveC, eb, ebb, b1, eb, b1, a1); }
      // windows: rows by floor, columns every few metres
      const L = Math.hypot(bx - ax, bz - az) * meta.unit, floors = Math.floor(metres / 3.2), cols = Math.floor(L / 3.6);
      if (!floors || !cols || (NARROW && area < .15)) continue;
      const nx = (bz - az), nz = -(bx - ax), nl = Math.hypot(nx, nz), on = V(nx / nl, 0, nz / nl).multiplyScalar(.006);
      const ww = .8 / meta.unit * OBJ, wh = .75 / meta.unit * OBJ;
      for (let f = 0; f < floors; f++) for (let k = 0; k < cols; k++) {
        const s = (k + .5) / cols, cx = lerp(ax, bx, s), cz = lerp(az, bz, s), cy = y0 + .05 + (f + .55) * (h / Math.max(1, floors));
        const ex = (bx - ax) / (L / meta.unit) * ww, ez = (bz - az) / (L / meta.unit) * ww;
        const c0 = V(cx - ex, cy - wh, cz - ez).add(on), c1 = V(cx + ex, cy - wh, cz + ez).add(on), c2 = V(cx + ex, cy + wh, cz + ez).add(on), c3 = V(cx - ex, cy + wh, cz - ez).add(on);
        const lit = R() < .62 ? 1 : .08, wcol = new THREE.Color(lit, lit * (.8 + R() * .15), lit * (.55 + R() * .2));
        pushV(wPos, wCol, wcol, c0, c1, c2, c0, c2, c3, c0, c2, c1, c0, c3, c2);
      }
    }
    if (pitched) pitchedRoof(o, y1, wc);
    else {
      const shape = pts.map(([x, z]) => new THREE.Vector2(x, z));
      for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(shape, [])) pushV(bPos, bCol, roofC, V(pts[i][0], y1, pts[i][1]), V(pts[j][0], y1, pts[j][1]), V(pts[k][0], y1, pts[k][1]));
    }
  }
  const bGeo = new THREE.BufferGeometry(); bGeo.setAttribute('position', new THREE.Float32BufferAttribute(bPos, 3)); bGeo.setAttribute('color', new THREE.Float32BufferAttribute(bCol, 3)); bGeo.computeVertexNormals();
  scene.add(new THREE.Mesh(bGeo, shaded(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }))));
  const wGeo = new THREE.BufferGeometry(); wGeo.setAttribute('position', new THREE.Float32BufferAttribute(wPos, 3)); wGeo.setAttribute('color', new THREE.Float32BufferAttribute(wCol, 3));
  scene.add(new THREE.Mesh(wGeo, winMat));

  /* ================= the skier and their trail ================= */
  const routes = D.map.routes.map(r => {
    const pts = onGround(r, .12, .02), c = new THREE.CatmullRomCurve3(pts, false, 'centripetal', .5);
    const sm = c.getSpacedPoints(Math.ceil(c.getLength() * 6)).map(q => V(q.x, H(q.x, q.z) + .02, q.z));
    return new THREE.CatmullRomCurve3(sm);
  });
  const trailU = routes.map(() => { const u = ribU(); u.uGlow.value = 1; u.uMinW.value = .008; u.uK.value = .0022; u.uLift.value = 0; return u; });
  routes.forEach((c, i) => ribbons([{ pts: c.getSpacedPoints(Math.ceil(c.getLength() * 8)), col: '#9fdcff', lvl: 0, rid: -5 }], trailU[i], { add: true, order: 4 }));
  const skier = new THREE.Mesh(G_SKIER, shaded(new THREE.MeshLambertMaterial({ vertexColors: true }), false)); scene.add(skier);
  function skierAt(route, u, out, look) {
    const a = route.getPointAt(clamp(u, 0, 1)), b = route.getPointAt(clamp(u + .004, 0, 1));
    out.copy(a); look.copy(b); return out;
  }

  /* ================= falling snow and spindrift ================= */
  const SN = NARROW ? 2200 : 3600, snp = new Float32Array(SN * 3);
  for (let i = 0; i < SN; i++) { snp[i * 3] = R() * 40; snp[i * 3 + 1] = R() * 26; snp[i * 3 + 2] = R() * 40; }
  const snowG = new THREE.BufferGeometry(); snowG.setAttribute('position', new THREE.BufferAttribute(snp, 3));
  const snowU = { uTime: { value: 0 }, uCam: { value: V() }, uFall: { value: 1.6 }, uWind: { value: .4 }, uAlpha: { value: .4 }, uSize: { value: 1 }, uBox: { value: 40 } };
  const snow = new THREE.Points(snowG, new THREE.ShaderMaterial({
    uniforms: snowU, transparent: true, depthWrite: false,
    vertexShader: LD_VP + `uniform float uTime,uFall,uWind,uSize,uBox; uniform vec3 uCam;
      void main(){ vec3 b=vec3(uBox,uBox*.65,uBox);
        vec3 p=position*(uBox/40.)+vec3(uTime*uWind+sin(uTime*.7+position.z)*.4, -uTime*uFall, sin(uTime*.5+position.x)*.4);
        vec3 w=uCam-b*.5+mod(p-(uCam-b*.5),b);
        vec4 mv=viewMatrix*vec4(w,1.); gl_PointSize=uSize*60./max(-mv.z,.3); gl_Position=projectionMatrix*mv;` + LD_V + `}`,
    fragmentShader: LD_FP + `uniform float uAlpha; void main(){` + LD_F + ` float d=length(gl_PointCoord-.5); gl_FragColor=vec4(1.,1.,1.,smoothstep(.5,.1,d)*uAlpha); }`,
  }));
  snow.frustumCulled = false; scene.add(snow);
  // spindrift: snow streaming off the high ridges when the wind is up
  const ridge = [];
  for (let k = 0; k < 40000 && ridge.length < 700; k++) {
    const x = MAIN.x0 + R() * (MAIN.x1 - MAIN.x0), z = MAIN.z0 + R() * (MAIN.z1 - MAIN.z0), h = H(x, z);
    if (h < ELEV(1950)) continue;
    const conv = h - (H(x + 1, z) + H(x - 1, z) + H(x, z + 1) + H(x, z - 1)) / 4;
    if (conv > .12) ridge.push(x, h, z, R());
  }
  const DR = ridge.length / 4, drift = new Float32Array(DR * 6 * 4);
  const dG = new THREE.BufferGeometry();
  { const pos = [], seed = []; for (let i = 0; i < DR; i++) for (let k = 0; k < 6; k++) { pos.push(ridge[i * 4], ridge[i * 4 + 1], ridge[i * 4 + 2]); seed.push(ridge[i * 4 + 3] + k / 6); }
    dG.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); dG.setAttribute('seed', new THREE.Float32BufferAttribute(seed, 1)); }
  const driftU = { uTime: { value: 0 }, uAmt: { value: 0 }, uWindDir: { value: V(1, 0, .35).normalize() } };
  const driftPts = new THREE.Points(dG, new THREE.ShaderMaterial({
    uniforms: driftU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: LD_VP + `attribute float seed; uniform float uTime,uAmt; uniform vec3 uWindDir; varying float vA;
      void main(){ float t=fract(uTime*.18+seed); vec3 p=position+uWindDir*t*3.5+vec3(0.,t*.9-t*t*1.1,0.);
        vA=uAmt*sin(t*3.14159)*.55; vec4 mv=viewMatrix*vec4(p,1.); gl_PointSize=(6.+t*26.)*8./max(-mv.z,1.); gl_Position=projectionMatrix*mv;` + LD_V + `}`,
    fragmentShader: LD_FP + `varying float vA; void main(){` + LD_F + ` float d=length(gl_PointCoord-.5); gl_FragColor=vec4(vec3(.9,.94,1.)*smoothstep(.5,0.,d)*vA,1.); }`,
  }));
  driftPts.frustumCulled = false; scene.add(driftPts);

  /* ================= light through the day ================= */
  const KEYS = [
    { t: 0,   el: 3,  az: 70,  sun: '#ffb08a', top: '#2a4c86', hor: '#f2b9a8', fog: '#e7cbc8', amb: '#96a6cf', rock: '#3d4459', night: .15, fogD: .0021 },
    { t: .3,  el: 20, az: 45,  sun: '#fff0da', top: '#1650a8', hor: '#a9cdee', fog: '#c4dbf0', amb: '#9db8e3', rock: '#363f50', night: 0,   fogD: .0016 },
    { t: .55, el: 33, az: 10,  sun: '#fff6ea', top: '#1a5cbc', hor: '#b6d6f2', fog: '#cadff2', amb: '#a6c2e8', rock: '#3a4353', night: 0,   fogD: .0015 },
    { t: .78, el: 9,  az: -50, sun: '#ffac5e', top: '#2f5296', hor: '#ffc694', fog: '#eed0b6', amb: '#a3a7c9', rock: '#4a4352', night: .05, fogD: .002 },
    { t: 1,   el: -3, az: -75, sun: '#ff7055', top: '#0d1730', hor: '#5d4577', fog: '#353456', amb: '#4a5583', rock: '#2c2e44', night: 1,   fogD: .0032 },
  ];
  const COLS = ['sun', 'top', 'hor', 'fog', 'amb', 'rock'];
  KEYS.forEach(k => COLS.forEach(c => k[c] = new THREE.Color(k[c])));
  const T = {}; COLS.forEach(c => T[c] = new THREE.Color());
  const GREY = new THREE.Color('#a9b3bf'), GREYF = new THREE.Color('#c6ced7'), WHITE = new THREE.Color('#ffffff'), GLASS = new THREE.Color('#2a3440'), WARM = new THREE.Color('#ffc26e');
  function tod(x) {
    x = clamp(x); let i = 0; while (i < KEYS.length - 2 && x > KEYS[i + 1].t) i++;
    const a = KEYS[i], b = KEYS[i + 1], f = smooth((x - a.t) / (b.t - a.t));
    COLS.forEach(c => T[c].lerpColors(a[c], b[c], f));
    T.el = lerp(a.el, b.el, f); T.az = lerp(a.az, b.az, f); T.night = lerp(a.night, b.night, f); T.fogD = lerp(a.fogD, b.fogD, f);
  }
  const COND = {
    story:    { alpha: .22, fall: 1.2, wind: .4, size: 1,   fogK: 1,    sunK: 1,   grey: 0,   cloud: .8,  drift: .15 },
    bluebird: { alpha: .06, fall: 1.0, wind: .3, size: .8,  fogK: .9,   sunK: 1,   grey: 0,   cloud: .5,  drift: .1 },
    powder:   { alpha: .9,  fall: 3.2, wind: 1.1, size: 1.4, fogK: 2.6, sunK: .3,  grey: .65, cloud: 0,   drift: 0 },
    wind:     { alpha: .55, fall: 2,   wind: 10, size: 1.1, fogK: 1.4,  sunK: .85, grey: .25, cloud: 0,   drift: 1 },
  };
  const C = { ...COND.story }, sunReal = V();
  function look(timeOfDay, c) {
    tod(timeOfDay);
    T.top.lerp(GREY, c.grey); T.hor.lerp(GREYF, c.grey); T.fog.lerp(GREYF, c.grey * .9);
    const el = T.el * Math.PI / 180, az = T.az * Math.PI / 180;
    sunReal.set(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az));
    const elL = Math.max(el, .07), sunK = THREE.MathUtils.smoothstep(T.el, -4, 6) * c.sunK;
    U.uSun.value.set(Math.cos(elL) * Math.sin(az), Math.sin(elL), Math.cos(elL) * Math.cos(az));
    U.uSunCol.value.copy(T.sun).multiplyScalar(sunK);
    U.uAmb.value.copy(T.amb); U.uFog.value.copy(T.fog); U.uRock.value.copy(T.rock);
    U.uFogD.value = T.fogD * c.fogK;
    scene.fog.color.copy(T.fog); scene.fog.density = U.uFogD.value;
    skyU.uTop.value.copy(T.top); skyU.uHor.value.copy(T.hor); skyU.uSunCol.value.copy(T.sun).multiplyScalar(sunK); skyU.uSun.value.copy(sunReal);
    sun.position.copy(U.uSun.value).multiplyScalar(300); sun.color.copy(T.sun); sun.intensity = 2.4 * sunK;
    SHU.uSunAz.value.set(sunReal.x, sunReal.z); SHU.uSunEl.value = Math.asin(clamp(sunReal.y, -1, 1)); SHU.uShK.value = clamp(sunK * 1.2);
    hemi.color.copy(T.amb); hemi.groundColor.copy(T.fog); hemi.intensity = .85 + .35 * (1 - T.night);
    stars.material.opacity = T.night * (1 - c.grey);
    winMat.color.copy(GLASS).lerp(WARM, T.night).multiplyScalar(1 + T.night * .6);
    cloudU.uAmt.value = c.cloud * (1 - T.night * .7);
    cloudU.uCol.value.copy(WHITE).lerp(T.sun, .25).multiplyScalar(.75 + .25 * sunK).lerp(T.fog, .2);
    snowU.uAlpha.value = c.alpha; snowU.uFall.value = c.fall; snowU.uWind.value = c.wind; snowU.uSize.value = c.size;
    driftU.uAmt.value = c.drift * (1 - T.night * .6);
  }

  /* ================= camera ================= */
  const camPos = V(), camTgt = V(), wantP = V(), wantT = V(), tA = V(), tB = V(), tmp = V(), tmp2 = V();
  const MID = V((WH_PK.x + BC_PK.x) / 2, 0, (WH_PK.z + BC_PK.z) / 2);
  const EST_T = V(MID.x + 4, ELEV(1500), MID.z - 6);
  const EST_P = V(VILC.x - 4, ELEV(2700), VILC.z + 48);
  const ground = (q, min) => { q.y = Math.max(q.y, H(q.x, q.z) + min, builtClear(q.x, q.z)); return q; };
  /* The story is one continuous trip, laid out along the page so each card sits on its part:
     fly in → ski the Peak down to the Roundhouse → rise beside the PEAK 2 PEAK cabin and ride across →
     ski Blackcomb down through the trees → the village at dusk. Every hand-off blends; nothing cuts. */
  const TL = {};
  function layoutStory() {
    // anchored to the story sections (each card stays pinned while its section scrolls by), measured in vh of scroll
    const top = story.getBoundingClientRect().top + scrollY, range = Math.max(1, story.offsetHeight - innerHeight), vh = innerHeight / 100;
    const b = [...story.querySelectorAll('.beat')].map(e => (e.getBoundingClientRect().top + scrollY - top) / range);
    const v = x => x * vh / range, B = (i, d) => b[i] ?? d;
    TL.fly = [-1, v(26)];                                     // also runs while the hero scrolls away (see flyK)
    TL.skiA = [TL.fly[1], B(2, .27) - v(35)];
    TL.handA = [TL.skiA[1], B(2, .27) + v(15)];
    TL.ride = [TL.handA[1], B(3, .47) - v(30)];
    TL.handB = [TL.ride[1], B(3, .47) + v(42)];
    TL.handC = [B(4, .88) - v(55), B(4, .88) + v(5)];
    TL.skiB = [TL.handB[1], TL.handC[0]];
    TL.vil = [TL.handC[1], 1];
    TL.top = top; TL.range = range;
    TL.heroTop = hero.getBoundingClientRect().top + scrollY;
  }
  layoutStory(); addEventListener('resize', layoutStory); addEventListener('load', layoutStory);
  const inSeg = (p, k) => p >= TL[k][0] && p < TL[k][1];
  // a steady glide: speeds up gently over the first 12%, holds, and eases off over the last 12%
  const ease = x => { const r = .12, v = 1 / (1 - r); x = clamp(x); return x < r ? v * x * x / (2 * r) : x > 1 - r ? 1 - v * (1 - x) ** 2 / (2 * r) : v * (x - r / 2); };
  // the skier starts and stops clear of the lift stations, so the camera never ends up on a terminal roof
  const P2P_IN = 2.4 / P2P.curve.getLength();                 // the cabin is filmed from ~120 m outside each station
  const trimRoute = (r, fromStart, fromEnd) => {
    const a = r.getPointAt(0), b = r.getPointAt(1), q = V(); let u0 = 0, u1 = 1;
    for (let u = 0; u < .5; u += .002) { r.getPointAt(u, q); if (Math.hypot(q.x - a.x, q.z - a.z) > fromStart) { u0 = u; break; } }
    for (let u = 1; u > .5; u -= .002) { r.getPointAt(u, q); if (Math.hypot(q.x - b.x, q.z - b.z) > fromEnd) { u1 = u; break; } }
    return [u0, u1];
  };
  const TRIM = [trimRoute(routes[0], .9, 3), trimRoute(routes[1], 3.5, 1.2)];
  const uA = p => lerp(TRIM[0][0], TRIM[0][1], ease(span(p, TL.skiA[0], TL.skiA[1]))), uB = p => lerp(TRIM[1][0], TRIM[1][1], ease(span(p, TL.skiB[0], TL.skiB[1])));
  const rideS = p => lerp(P2P_IN, 1 - P2P_IN, smooth(span(p, TL.ride[0], TL.ride[1])));
  // a point on a route, carried on in a straight line past either end
  function along(route, u, out) {
    if (u < 0) return out.copy(route.getPointAt(0)).addScaledVector(route.getTangentAt(0), u * route.getLength());
    if (u > 1) return out.copy(route.getPointAt(1)).addScaledVector(route.getTangentAt(1), (u - 1) * route.getLength());
    return out.copy(route.getPointAt(u));
  }
  const q1 = V(), q2 = V();
  // follow-cam: steers by the run's general downhill heading (averaged over ~800 m), not each turn, so the skier
  // carves across the frame while the view swings slowly; the heading is tabulated per route by distance
  const HEAD = routes.map(r => {
    const L = r.getLength(), n = Math.ceil(L * 10) + 1, raw = [], out = [];
    for (let i = 0; i < n; i++) { const t = r.getTangentAt(clamp(i / (n - 1))); raw.push([t.x, t.z]); }
    const ang = [];
    for (let i = 0; i < n; i++) { let x = 0, z = 0; for (let j = -80; j <= 80; j++) { const [a, b] = raw[Math.min(n - 1, Math.max(0, i + j))], w = 1 - Math.abs(j) / 81; x += a * w; z += b * w; } ang.push(Math.atan2(x, z)); }
    // then cap how fast it may turn (about 9° per 50 m), run both ways and averaged so it neither lags nor leads
    const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), mx = 9 * Math.PI / 180 * .1, fw = [ang[0]], bw = [];
    for (let i = 1; i < n; i++) fw.push(fw[i - 1] + clamp(wrap(ang[i] - fw[i - 1]), -mx, mx));
    bw[n - 1] = ang[n - 1]; for (let i = n - 2; i >= 0; i--) bw[i] = bw[i + 1] + clamp(wrap(ang[i] - bw[i + 1]), -mx, mx);
    for (let i = 0; i < n; i++) { const a = fw[i] + wrap(bw[i] - fw[i]) / 2; out.push([Math.sin(a), Math.cos(a)]); }
    // camera height and aim height along the run, smoothed: the highest clearance needed close by, then averaged,
    // so the camera glides over bumps and roofs instead of hopping with them
    const need = new Float32Array(n), aim = new Float32Array(n), q = V(), c = V();
    for (let i = 0; i < n; i++) {
      r.getPointAt(clamp(i / (n - 1)), q); c.set(q.x - out[i][0] * .62, 0, q.z - out[i][1] * .62);
      const g = (H(c.x, c.z) * 2 + H(c.x + .35, c.z) + H(c.x - .35, c.z) + H(c.x, c.z + .35) + H(c.x, c.z - .35)) / 6;
      need[i] = Math.max(q.y + .36, g + .32, H(c.x, c.z) + .3, builtClear(c.x, c.z)); aim[i] = q.y;
    }
    // glide-slope envelope: never below what's needed, and never rising or falling faster than ~1 in 4,
    // so it climbs ahead of a roof and settles slowly after it instead of dropping
    // (measured as height above the skier, since the run itself drops faster than that)
    const ex = need.map((v, i) => v - aim[i]), sl = .025;
    for (let i = 1; i < n; i++) ex[i] = Math.max(ex[i], ex[i - 1] - sl);
    for (let i = n - 2; i >= 0; i--) ex[i] = Math.max(ex[i], ex[i + 1] - sl);
    const mx2 = ex.map((v, i) => v + aim[i]);
    const avg = (a, w) => a.map((_, i) => { let t = 0, ws = 0; for (let j = -w; j <= w; j++) { const k = 1 - Math.abs(j) / (w + 1); t += a[Math.min(n - 1, Math.max(0, i + j))] * k; ws += k; } return t / ws; });
    return { L, n, out, camY: avg(mx2, 7), aimY: avg(aim, 6) };
  });
  function headingAt(ri, u, out) {
    const h = HEAD[ri], f = clamp(u) * (h.n - 1), i = Math.floor(f), k = f - i, a = h.out[i], b = h.out[Math.min(h.n - 1, i + 1)];
    return out.set(lerp(a[0], b[0], k), 0, lerp(a[1], b[1], k)).normalize();
  }
  const tableAt = (arr, ri, u) => { const h = HEAD[ri], f = clamp(u) * (h.n - 1), i = Math.floor(f), k = f - i; return lerp(arr[i], arr[Math.min(h.n - 1, i + 1)], k); };
  function chase(route, u, P, T) {
    const ri = routes.indexOf(route), sk = along(route, u, q1), hd = headingAt(ri, u, q2);
    P.copy(sk).addScaledVector(hd, -.62); P.y = tableAt(HEAD[ri].camY, ri, u); ground(P, .22);   // the floor is only a safety net now
    T.copy(sk).addScaledVector(hd, .7); T.y = tableAt(HEAD[ri].aimY, ri, u) - .02;
  }
  // film the cabin from whichever side of the line has fewer buildings near the two stations
  const RIDE_SIDE = (() => {
    const side = V(P2P.dir.z, 0, -P2P.dir.x), q = V(); let best = 1, worst = Infinity;
    for (const sg of [1, -1]) {
      let m = -1e9;
      for (const s0 of [P2P_IN, P2P_IN + .02, 1 - P2P_IN - .02, 1 - P2P_IN]) { cabPos(P2P, s0, 1, q).addScaledVector(side, .95 * sg); m = Math.max(m, builtClear(q.x, q.z) - H(q.x, q.z)); }
      if (m < worst) { worst = m; best = sg; }
    }
    return side.multiplyScalar(best);
  })();
  function rideCam(s, P, T) {
    cabPos(P2P, s, 1, T); T.y -= .15;
    const side = RIDE_SIDE;
    P.copy(T).addScaledVector(side, .95).addScaledVector(P2P.dir, -.55); P.y += .22; ground(P, .4);
  }
  // the village orbit looks the way the skier arrives (down off Blackcomb), then drifts a little way round and in
  const VIL_A0 = (() => { const h = headingAt(1, 1, V()); return Math.atan2(-h.x, -h.z); })();
  function villageCam(k, P, T) {
    const a = VIL_A0 + .55 * k, r = lerp(21, 15, k);
    P.set(VILC.x + Math.sin(a) * r, VILC.y + lerp(8.5, 5, k), VILC.z + Math.cos(a) * r);
    T.set(VILC.x, VILC.y + .6, VILC.z);
  }
  // blend two poses; the camera arcs up and away from the ground on the way so it never ducks through anything
  // the view direction turns smoothly (slerp) rather than dragging the aim point past the lens
  const bP = V(), bT = V(), dA = V(), dB = V();
  function blend(k, lift) {
    const e = smooth(k);
    dA.subVectors(bT, bP); const la = dA.length(); dA.normalize();
    dB.subVectors(tB, tA); const lb = dB.length(); dB.normalize();
    // heading and tilt turn separately: a straight rotation between two far-apart headings would tip the view
    // toward the ground on the way round
    const ya = Math.atan2(dA.x, dA.z), yb = Math.atan2(dB.x, dB.z), y = ya + Math.atan2(Math.sin(yb - ya), Math.cos(yb - ya)) * e;
    const pt = lerp(Math.asin(clamp(dA.y, -1, 1)), Math.asin(clamp(dB.y, -1, 1)), e), c = Math.cos(pt);
    tA.lerpVectors(bP, tA, e); tA.y += Math.sin(e * Math.PI) * lift; ground(tA, .35);
    tB.set(Math.sin(y) * c, Math.sin(pt), Math.cos(y) * c).multiplyScalar(lerp(la, lb, e)).add(tA);
  }
  let heroS = 0;
  function storyPose(p, t, flyK) {
    heroS = P2P_IN;
    if (p < TL.skiA[0] || flyK < 1) {                         // fly in from the establishing view
      // a curved descent: sweep in high behind the skier's line, then settle onto their shoulder (never a top-down plunge)
      const k = smooth(flyK), dx = reduced ? 0 : Math.sin(t * .05) * 12 * (1 - k);
      chase(routes[0], uA(TL.skiA[0]), bP, bT);
      const hd = headingAt(0, uA(TL.skiA[0]), q2), ctl = V().copy(bP).addScaledVector(hd, -9); ctl.y = bP.y + 5;
      const a0 = V(EST_P.x + dx, EST_P.y, EST_P.z), i = 1 - k;
      tA.copy(a0).multiplyScalar(i * i).addScaledVector(ctl, 2 * i * k).addScaledVector(bP, k * k);
      tB.lerpVectors(EST_T, bT, smooth(Math.min(1, flyK * 1.25)));
      ground(tA, lerp(.6, .3, k));
    } else if (p < TL.handA[0]) chase(routes[0], uA(p), tA, tB);
    else if (p < TL.ride[0]) {                                // skier pulls up at the Roundhouse; rise beside the waiting cabin
      chase(routes[0], uA(p), bP, bT); rideCam(heroS, tA, tB); blend(span(p, TL.handA[0], TL.handA[1]), 1.6);
    } else if (p < TL.ride[1]) { heroS = rideS(p); rideCam(heroS, tA, tB); }
    else if (p < TL.handB[1]) {                               // cabin docks at Rendezvous; drop in behind the skier
      heroS = 1 - P2P_IN; rideCam(heroS, bP, bT); chase(routes[1], uB(p), tA, tB); blend(span(p, TL.handB[0], TL.handB[1]), 2.3);
    } else if (p < TL.handC[0]) chase(routes[1], uB(p), tA, tB);
    else if (p < TL.vil[0]) {                                 // last turn into the base; pull up and out over the village
      heroS = 1 - P2P_IN; chase(routes[1], uB(p), bP, bT); villageCam(0, tA, tB); blend(span(p, TL.handC[0], TL.handC[1]), 1.2);
    } else { heroS = 1 - P2P_IN; villageCam(smooth(span(p, TL.vil[0], 1)), tA, tB); }
    wantP.copy(tA); wantT.copy(tB);
  }
  const FOCUS = { both: { c: V(MID.x, ELEV(1400), MID.z + 8), r: 190 }, whistler: { c: V(WH_PK.x - 4, ELEV(1300), WH_PK.z + 28), r: 125 }, blackcomb: { c: V(BC_PK.x + 10, ELEV(1350), BC_PK.z + 22), r: 125 }, village: { c: VILC.clone().add(V(0, 0, -2)), r: 26 } };
  let focus = 'both', zoom = 1, yaw = 0, yawV = 0, drag = null;
  const fc = FOCUS.both.c.clone(); let fr = FOCUS.both.r;
  function mapPose(dt) {
    fc.lerp(FOCUS[focus].c, 1 - Math.exp(-3 * dt)); fr = damp(fr, FOCUS[focus].r * zoom * (NARROW ? 1.45 : 1), 3, dt);
    tA.set(fc.x + Math.sin(yaw) * fr, fc.y + fr * .62, fc.z + Math.cos(yaw) * fr);
    tB.copy(fc);
  }
  // light through the trip: late morning up top, midday on the gondola, gold in the trees, dusk in the village
  const storyTime = p => {
    const ST = [[0, .26], [TL.skiA[0], .28], [TL.ride[0], .42], [TL.skiB[0], .55], [TL.vil[0], .8], [1, 1]];
    for (let i = 0; i < ST.length - 1; i++) { const [a, ta] = ST[i], [b, tb] = ST[i + 1]; if (p <= b) return lerp(ta, tb, span(p, a, b)); } return 1;
  };

  /* ================= trail map panel ================= */
  let mapTime = .45, cond = 'bluebird';
  const clock = $('#clock'), timeIn = $('#time');
  const setClock = () => { const m = Math.round((7.5 + mapTime * 11) * 60); clock.textContent = `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; };
  timeIn.addEventListener('input', () => { mapTime = timeIn.value / 100; setClock(); S.kick(); }); setClock();
  const segBtns = (sel, fn) => document.querySelectorAll(sel + ' button').forEach(b => b.onclick = () => { document.querySelectorAll(sel + ' button').forEach(x => x.classList.toggle('on', x === b)); fn(b); S.kick(); });
  segBtns('#lvl', b => { const l = b.dataset.l; runU.uShow.value.set(+(l === 'all' || l === 'green'), +(l === 'all' || l === 'blue'), +(l === 'all' || l === 'black'), +(l === 'all' || l === 'black')); });
  const STAT = { bluebird: ['18 cm', '24 / 27', 'Open'], powder: ['41 cm', '21 / 27', 'Open'], wind: ['6 cm', '14 / 27', 'Wind hold'] };
  segBtns('#cond', b => { cond = b.dataset.c; const [s, l, pp] = STAT[cond]; $('#sSnow').textContent = s; $('#sLifts').textContent = l; $('#sP2P').textContent = pp; $('#sP2P').classList.toggle('warn', cond === 'wind'); });
  if ($('#focus')) segBtns('#focus', b => { focus = b.dataset.f; });
  $('#zin')?.addEventListener('click', () => { zoom = Math.max(.45, zoom * .8); S.kick(); });
  $('#zout')?.addEventListener('click', () => { zoom = Math.min(1.5, zoom * 1.25); S.kick(); });
  let mb = 0, hover = null;
  const tip = $('#tip'), client = { x: 0, y: 0 }, ray = new THREE.Raycaster();
  addEventListener('pointermove', e => { client.x = e.clientX; client.y = e.clientY; });
  // trail map controls: drag (mouse, trackpad click-drag, one finger) spins; pinch (trackpad or two fingers) and
  // ctrl/⌘ + wheel zoom; a sideways two-finger swipe spins; an up/down swipe still scrolls the page
  const setZoom = z => { zoom = clamp(z, .45, 1.5); S.kick(); };
  const touches = new Map(); let pinch = null;
  const pinchDist = () => { const [a, b] = [...touches.values()]; return Math.hypot(a.x - b.x, a.y - b.y) || 1; };
  canvas.addEventListener('pointerdown', e => {
    if (mb < .7) return;
    if (e.pointerType === 'mouse') { e.preventDefault(); getSelection()?.removeAllRanges(); }   // a drag never highlights text
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY }); canvas.setPointerCapture(e.pointerId);
    if (touches.size === 2) { drag = null; pinch = { d: pinchDist(), z: zoom }; }
    else if (touches.size === 1) { drag = { x: e.clientX }; yawV = 0; }
  });
  canvas.addEventListener('pointermove', e => {
    if (!touches.has(e.pointerId)) return;
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && touches.size === 2) { setZoom(pinch.z * pinch.d / pinchDist()); return; }
    if (!drag) return; const dx = e.clientX - drag.x; drag.x = e.clientX; yawV = -dx * .005; yaw += yawV; S.kick();
  });
  canvas.addEventListener('wheel', e => {
    if (mb < .7) return;
    const k = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1, dx = e.deltaX * k, dy = e.deltaY * k;
    if (e.ctrlKey || e.metaKey) { e.preventDefault(); setZoom(zoom * Math.exp(dy * .01)); }        // trackpad pinch arrives as ctrl + wheel
    else if (Math.abs(dx) > Math.abs(dy) * 1.2) { e.preventDefault(); yawV = 0; yaw += dx * .004; S.kick(); }
  }, { passive: false });
  // Safari's own pinch events
  let gz = 1;
  canvas.addEventListener('gesturestart', e => { if (mb < .7) return; e.preventDefault(); gz = zoom; });
  canvas.addEventListener('gesturechange', e => { if (mb < .7) return; e.preventDefault(); setZoom(gz / e.scale); });
  addEventListener('scroll', () => { if (mapSec.getBoundingClientRect().bottom < innerHeight * .4 || mapSec.getBoundingClientRect().top > innerHeight * .3) { tip.style.opacity = 0; hover = null; runU.uHover.value = liftRU.uHover.value = -1; } }, { passive: true });
  const end = e => { touches.delete(e.pointerId); if (touches.size < 2) pinch = null; if (!touches.size) drag = null; }; canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
  // where the pointer meets the land: march the ray against the height field
  function hitLand(ndc) {
    ray.setFromCamera(ndc, camera); const o = ray.ray.origin, d = ray.ray.direction;
    let t = .1, prev = 0;
    for (let i = 0; i < 400 && t < 1500; i++) {
      const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t, gap = y - H(x, z);
      if (gap < 0) { let a = prev, b = t; for (let k = 0; k < 12; k++) { const m = (a + b) / 2; (o.y + d.y * m - H(o.x + d.x * m, o.z + d.z * m) < 0) ? b = m : a = m; } return V(o.x + d.x * b, 0, o.z + d.z * b); }
      prev = t; t += Math.max(.15, gap * .5);
    }
    return null;
  }
  function nearestLift(x, z, maxD) {
    let best = null, bd = maxD;
    for (const l of lifts) { const a = l.curve.points[0], b = l.curve.points[l.curve.points.length - 1];
      const dx = b.x - a.x, dz = b.z - a.z, t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)), d = Math.hypot(a.x + t * dx - x, a.z + t * dz - z);
      if (d < bd) { bd = d; best = l; } }
    return best;
  }

  /* ================= labels ================= */
  const LBL = {
    blackcomb: BC_PK.clone().add(V(0, .6, 0)), whistler: WH_PK.clone().add(V(0, .6, 0)),
    p2p: cabPos(P2P, .5, 0, V()).add(V(0, .6, 0)), village: V(VILC.x, VILC.y + 1.2, VILC.z), creek: V(CRK[0], H(...CRK) + 1, CRK[1]),
    tusk: TUSK.clone().add(V(0, 1, 0)), roundhouse: V(ROUND[0], H(...ROUND) + .8, ROUND[1]), rendezvous: V(RENDEZ[0], H(...RENDEZ) + .8, RENDEZ[1]),
    glacier: (() => { const g = last('Glacier Express'); return V(g[0], H(...g) + .8, g[1]); })(),
  };
  const labels = [...document.querySelectorAll('.lbl')].map(el => ({ el, k: el.dataset.k, p: LBL[el.dataset.k], o: -1 })).filter(l => l.p);
  const proj = V();

  /* ================= activity cards, rendered from this scene ================= */
  let firstFrame = true, snapped = false, sy = scrollY, rateS = 14;
  function snapshots() {
    const W = 600, Hh = 420, rt = new THREE.WebGLRenderTarget(W, Hh, { samples: 4 });
    rt.texture.colorSpace = THREE.SRGBColorSpace;
    const px = new Uint8Array(W * Hh * 4), cv = document.createElement('canvas'); cv.width = W; cv.height = Hh;
    const ctx = cv.getContext('2d'), img = ctx.createImageData(W, Hh);
    const at = (x, z, up) => V(x, H(x, z) + up, z);
    const shots = {
      p2p: () => { look(.45, COND.bluebird); moveLifts(0, .38, 0); const c = heroCab.position.clone(); const side = V(P2P.dir.z, 0, -P2P.dir.x); if (side.z < 0) side.negate(); camera.position.copy(c).addScaledVector(side, .9).addScaledVector(P2P.dir, -.45); camera.position.y += .12; return c.add(V(0, -.2, 0)).addScaledVector(P2P.dir, .5); },
      bowls: () => { look(.4, { ...COND.bluebird, cloud: .4 }); camera.position.copy(WH_PK).add(V(-14, 5, 26)); return WH_PK.clone().add(V(4, -6, 0)); },
      glacier: () => { look(.5, { ...COND.bluebird, cloud: .4 }); camera.position.copy(LBL.glacier).add(V(18, 9, 26)); return LBL.glacier.clone().add(V(-6, -2, -10)); },
      village: () => { look(.97, { ...COND.story, alpha: .3, cloud: 0 }); camera.position.set(VILC.x + 9, VILC.y + 3.5, VILC.z + 12); return V(VILC.x, VILC.y + .4, VILC.z - 1); },
      dawn: () => { look(.04, { ...COND.bluebird, cloud: .7 }); camera.position.copy(at(WH_PK.x + 3, WH_PK.z + 3, 1.6)); return BC_PK.clone().add(V(0, -6, 0)); },
    };
    const was = { skier: skier.visible, snow: snow.visible };
    skier.visible = false; snow.visible = false; runU.uAlpha.value = 0; trailU.forEach(u => u.uAlpha.value = 0);
    camera.clearViewOffset(); camera.aspect = W / Hh; camera.fov = 44; camera.updateProjectionMatrix();
    document.querySelectorAll('.act').forEach(card => {
      const tgt = shots[card.dataset.shot](); camera.lookAt(tgt); camera.updateMatrixWorld();
      lodTrees(); sky.position.copy(camera.position); stars.position.copy(camera.position);
      renderer.setRenderTarget(rt); renderer.render(scene, camera);
      renderer.readRenderTargetPixels(rt, 0, 0, W, Hh, px);
      for (let y = 0; y < Hh; y++) img.data.set(px.subarray((Hh - 1 - y) * W * 4, (Hh - y) * W * 4), y * W * 4);
      ctx.putImageData(img, 0, 0);
      card.querySelector('.img').style.backgroundImage = `url(${cv.toDataURL('image/jpeg', .88)})`;
    });
    renderer.setRenderTarget(null); rt.dispose();
    skier.visible = was.skier; snow.visible = was.snow;
    camera.aspect = S.w / S.h; camera.fov = S.w < 760 ? 58 : 40; camera.updateProjectionMatrix();
    firstFrame = true;
  }

  /* ================= every frame ================= */
  S.frame(({ t, dt }) => {
    if (!snapped) { snapped = true; snapshots(); canvas.style.transition = 'opacity .9s'; canvas.style.opacity = 1; }
    // the story follows a smoothed scroll position, so a flick of the wheel glides instead of jumping
    sy = Math.abs(scrollY - sy) > innerHeight * 2.5 || reduced ? scrollY : damp(sy, scrollY, 5.5, dt);
    const p = clamp((sy - TL.top) / TL.range), flyK = span(sy, TL.heroTop + innerHeight * .2, TL.top + TL.skiA[0] * TL.range);
    const mbT = smooth(span(enter(mapSec), .3, .9));
    mb = firstFrame || reduced ? mbT : damp(mb, mbT, 5, dt); if (Math.abs(mb - mbT) < 1e-4) mb = mbT;   // eased: the map blend glides between wheel ticks
    const wide = !narrow();

    storyPose(p, t, flyK); const sp0 = wantP.clone(), st0 = wantT.clone();
    if (!drag) { yaw += yawV; yawV *= Math.exp(-3 * dt); if (!reduced && mb > .9) yaw += dt * .008; }
    mapPose(dt);
    wantP.lerpVectors(sp0, tA, mb); wantT.lerpVectors(st0, tB, mb);
    if (firstFrame) { camPos.copy(wantP); camTgt.copy(wantT); firstFrame = false; }
    // slow follow during the fly to the map, quick otherwise; the rate itself eases, or the camera lurches when it switches
    rateS = damp(rateS, mb > .02 && mb < .98 ? 3.2 : 14, mb > .02 && mb < .98 ? 20 : 1.5, dt);
    const close = mb < .5 && flyK > .9 && p < TL.handC[1], k = 1 - Math.exp(-rateS * dt);
    camPos.lerp(wantP, k); camTgt.lerp(wantT, k);
    ground(camPos, .25);
    camera.position.copy(camPos); camera.lookAt(camTgt);
    camera.setViewOffset(S.w, S.h, wide ? -S.w * .14 * mb : 0, wide ? 0 : S.h * .22 * mb, S.w, S.h);
    camera.updateMatrixWorld();
    lodTrees();

    const target = mb > .5 ? COND[cond] : { ...COND.story, cloud: (1 - span(p, .08, .3)) * .8, alpha: p > TL.handC[0] ? .45 : .2 };
    for (const key in C) C[key] = damp(C[key], target[key], 2.5, dt);
    look(lerp(storyTime(p), mapTime, mb), C);
    sky.position.copy(camera.position); stars.position.copy(camera.position);
    snowU.uTime.value = t; snowU.uCam.value.copy(camera.position); snowU.uBox.value = close ? 10 : 40; cloudU.uTime.value = t; driftU.uTime.value = t;
    U.uMap.value = mb;

    p2pSpeed = damp(p2pSpeed, mb > .5 && cond === 'wind' ? 0 : 1, 1.5, dt);
    moveLifts(dt, mb > .5 ? .5 : heroS, Math.sin(t * 1.3) * .03 * (1 + (cond === 'wind' ? 3 * mb : 0)));
    heroCab.visible = mb < .5 && p > TL.skiA[0] + (TL.handA[0] - TL.skiA[0]) * .5 && p < TL.skiB[0] + .06;

    // the skier and the line they leave behind
    const onA = flyK > .5 && p < TL.ride[0] + .01, onB = p >= TL.handB[0] + (TL.handB[1] - TL.handB[0]) * .3 && p < TL.vil[0];
    const u = onA ? uA(p) : onB ? uB(p) : 0;
    skier.visible = mb < .5 && (onA || onB);
    if (skier.visible) {
      const r = routes[onA ? 0 : 1]; skierAt(r, u + .002, skier.position, tmp2);
      const d = tmp2.sub(skier.position); const turn = r.getTangentAt(clamp(u + .01, 0, 1)).cross(r.getTangentAt(clamp(u - .01, 0, 1))).y;
      skier.rotation.set(0, Math.atan2(-d.x, -d.z), clamp(turn * 60, -.45, .45));
    }
    trailU[0].uAlpha.value = damp(trailU[0].uAlpha.value, onA && mb < .5 ? .45 : 0, 4, dt); trailU[0].uProg.value = onA ? u : 1;
    trailU[1].uAlpha.value = damp(trailU[1].uAlpha.value, onB && mb < .5 ? .45 : 0, 4, dt); trailU[1].uProg.value = onB ? u : 1;
    runU.uAlpha.value = liftRU.uAlpha.value = clamp((mb - .3) / .4);

    // hover: runs and lifts on the trail map
    let h = null;
    if (mb > .8 && !drag && S.pointer.inside) {
      const g = hitLand(S.pointer);
      if (g) { const dist = g.distanceTo(V(camera.position.x, 0, camera.position.z)); h = nearestRun(g.x, g.z, Math.max(.35, dist * .006)) || nearestLift(g.x, g.z, Math.max(.3, dist * .004)); }
    }
    if (h !== hover) {
      hover = h; runU.uHover.value = hover && hover.rid < 1000 ? hover.rid : -1; liftRU.uHover.value = hover && hover.rid >= 1000 ? hover.rid : -1;
      if (hover) tip.innerHTML = hover.rid < 1000
        ? `<b>${hover.n || 'Unnamed run'}</b><i style="background:${LVC[hover.lvl]}"></i>${LVN[hover.lvl]} · ${hover.mtn}`
        : `<b>${hover.n}</b><i style="background:#c4232f"></i>${hover.p2p ? 'Gondola · links both mountains' : hover.t === 'gondola' ? 'Gondola' : 'Chairlift'} · ${hover.p2p ? 'Whistler ↔ Blackcomb' : hover.wh ? 'Whistler' : 'Blackcomb'}`;
      tip.style.opacity = hover ? 1 : 0;
    }
    if (hover) tip.style.transform = `translate(${client.x + 16}px, ${client.y + 14}px)`;
    canvas.style.cursor = mb > .7 ? (drag ? 'grabbing' : hover ? 'pointer' : 'grab') : '';

    const inHero = flyK < .15 && mb < .3;
    for (const L of labels) {
      let want = 0;
      if (mb > .7) want = !wide && !['whistler', 'blackcomb', 'village'].includes(L.k) ? 0 : L.k === 'creek' || L.k === 'tusk' || L.k === 'glacier' && focus === 'both' || (focus !== 'both' && L.k === 'p2p') ? 0 : 1;
      else if (inHero) want = wide && (L.k === 'blackcomb' || L.k === 'whistler' || L.k === 'tusk') ? 1 : 0;
      else if (L.k === 'p2p' && p > TL.handA[0] && p < TL.handB[1]) want = 0;
      else if (L.k === 'village' && p > TL.vil[0]) want = 1;
      proj.copy(L.p).project(camera);
      if (proj.z > 1 || Math.abs(proj.x) > .86 || Math.abs(proj.y) > .86) want = 0;
      if (wide && mb > .7 && proj.x < -.25) want = 0;            // keep clear of the panel
      if (want !== L.o) { L.el.style.opacity = want; L.o = want; }
      if (want) L.el.style.transform = `translate(${((proj.x * .5 + .5) * S.w).toFixed(1)}px, ${((-proj.y * .5 + .5) * S.h).toFixed(1)}px) translate(-50%, -100%)`;
    }
  });
  S.kick();
}
