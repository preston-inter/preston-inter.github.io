/* Shared 3D kit for the spec designs (ES module, needs the "three" import map).
   stage(canvas) gives a renderer, scene, camera, smoothed mouse and a render loop that
   only runs while it's worth it: the tab is visible, the canvas is on screen, any
   `activeWhen` section is in view, and (inside the studio gallery) the thumbnail is hovered. */
import * as THREE from 'three';
export { THREE };

const root = document.documentElement;
const q = new URLSearchParams(location.search);
export const thumb = q.has('thumb');
export const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const narrow = () => innerWidth < 760;

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));

export function cssColor(name, fallback) {
  const v = getComputedStyle(root).getPropertyValue(name).trim();
  const c = new THREE.Color();
  try { c.setStyle(v || fallback); } catch (_) { c.setStyle(fallback); }
  return c;
}
export const accent = fallback => cssColor('--accent', fallback);
export const brand = () => (document.querySelector('[data-brand]')?.textContent || '').trim();
export const on = (name, fn) => addEventListener('spec:' + name, fn);

/* 0 → element top at viewport bottom; 1 → element top at viewport top */
export function enter(el) { if (!innerHeight) return 0; const r = el.getBoundingClientRect(); return clamp((innerHeight - r.top) / innerHeight); }
/* 0 → element top at viewport top; 1 → element bottom at viewport bottom (for tall sticky sections) */
export function through(el) { if (!innerHeight) return 0; const r = el.getBoundingClientRect(); const d = r.height - innerHeight; return d <= 0 ? clamp(-r.top / innerHeight) : clamp(-r.top / d); }

export function stage(canvas, opts = {}) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: !thumb, alpha: opts.alpha ?? true, powerPreference: 'high-performance', logarithmicDepthBuffer: !!opts.logDepth });
  } catch (_) { root.classList.add('no-3d'); return null; }
  renderer.setPixelRatio(thumb ? 0.5 : Math.min(devicePixelRatio || 1, opts.maxDpr || 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  if (opts.clear) renderer.setClearColor(opts.clear, 1);
  root.classList.add('has-3d');

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(opts.fov || 40, 1, 0.1, 400);
  const S = {
    THREE, renderer, scene, camera, canvas, t: 0, dt: 0.016, w: 1, h: 1,
    mouse: new THREE.Vector2(), sm: new THREE.Vector2(), pointer: { x: 0, y: 0, inside: false },
    frames: [], resizers: [],
  };

  const resize = () => {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    S.w = w; S.h = h;
    S.resizers.forEach(f => f(w, h));
    kick();
  };
  new ResizeObserver(resize).observe(canvas);

  addEventListener('pointermove', e => {
    S.mouse.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    const r = canvas.getBoundingClientRect();
    S.pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    S.pointer.y = -((e.clientY - r.top) / r.height) * 2 + 1;
    S.pointer.inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    kick();
  }, { passive: true });
  addEventListener('scroll', () => kick(), { passive: true });

  // when to run
  let parentOn = true, onScreen = true, gateOn = true;
  addEventListener('spec:run', e => { parentOn = !!e.detail; kick(); });
  document.addEventListener('visibilitychange', () => kick());
  new IntersectionObserver(es => { onScreen = es[es.length - 1].isIntersecting; kick(); }).observe(canvas);
  if (opts.activeWhen && opts.activeWhen.length) {
    const vis = new Set();
    const io = new IntersectionObserver(es => {
      es.forEach(e => e.isIntersecting ? vis.add(e.target) : vis.delete(e.target));
      gateOn = vis.size > 0; kick();
    });
    opts.activeWhen.forEach(el => io.observe(el));
  }
  const live = () => parentOn && onScreen && gateOn && !document.hidden;

  let raf = 0, last = 0;
  function loop(now) {
    raf = 0;
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    last = now;
    S.dt = reduced ? dt * 0.35 : dt;
    S.t += S.dt;
    S.sm.lerp(S.mouse, 1 - Math.exp(-4 * dt));
    for (const f of S.frames) f(S);
    renderer.render(scene, camera);
    if (live()) raf = requestAnimationFrame(loop); else last = 0;
  }
  function kick() { if (!raf && live()) raf = requestAnimationFrame(loop); }

  S.frame = f => { S.frames.push(f); };
  S.onResize = f => { S.resizers.push(f); };
  S.kick = kick;
  S.once = () => { for (const f of S.frames) f(S); renderer.render(scene, camera); };
  queueMicrotask(resize);
  if (q.has('qa')) (window.__phkStages ||= []).push(window.__phkStage = S);   // the QA scroll-through watches every camera (tools/studio/qa/scroll_through.py)
  return S;
}

/* A client's own 3D model (a .glb from a 3D scan, an architect's file or a Blender export), sized and placed into
   the space the design's own model filled: it stands on the same ground, centred in the same footprint, scaled to
   fit it (and kept from towering more than `tall` times the original's height). Resolves to the model's group,
   or null if it can't be loaded. Needs "three/addons/" in the page's import map. */
export async function ownModel(url, fit, { tall = 1.6, shadows = true } = {}) {
  if (!url) return null;
  try {
    const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
    const gltf = await new GLTFLoader().loadAsync(url);
    const m = gltf.scene, holder = new THREE.Group(); holder.add(m); holder.name = 'OwnModel';
    const b = new THREE.Box3().setFromObject(m), sz = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
    const fs = fit.getSize(new THREE.Vector3()), fc = fit.getCenter(new THREE.Vector3());
    const k = Math.min(fs.x / Math.max(sz.x, 1e-6), fs.z / Math.max(sz.z, 1e-6), fs.y * tall / Math.max(sz.y, 1e-6));
    m.position.set(-c.x, -b.min.y, -c.z); holder.scale.setScalar(k); holder.position.set(fc.x, fit.min.y, fc.z);
    m.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = shadows; } });
    return holder;
  } catch (err) { console.warn('Could not load that 3D model:', err); return null; }
}

/* a soft round sprite, for particles */
export function dotTexture(size = 64) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'), r = size / 2;
  const grad = g.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0, 'rgba(255,255,255,1)'); grad.addColorStop(.4, 'rgba(255,255,255,.5)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad; g.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c); return t;
}

/* 3D simplex noise for shaders (Ashima Arts / Stefan Gustavson, MIT) */
export const NOISE = `
vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 permute(vec4 x){return mod289(((x*34.0)+1.0)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1.0/6.0,1.0/3.0); const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy)); vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz); vec3 l=1.0-g; vec3 i1=min(g.xyz,l.zxy); vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx; vec3 x2=x0-i2+C.yyy; vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
  float n_=0.142857142857; vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.0*floor(p*ns.z*ns.z);
  vec4 x_=floor(j*ns.z); vec4 y_=floor(j-7.0*x_);
  vec4 x=x_*ns.x+ns.yyyy; vec4 y=y_*ns.x+ns.yyyy; vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy); vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.0+1.0; vec4 s1=floor(b1)*2.0+1.0; vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy; vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x); vec3 p1=vec3(a0.zw,h.y); vec3 p2=vec3(a1.xy,h.z); vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x; p1*=norm.y; p2*=norm.z; p3*=norm.w;
  vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0); m=m*m;
  return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}`;

/* cheap deterministic random */
export function rng(a = 1) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
