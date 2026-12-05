/* PHK Studio: the workshop. A desk at night under a lamp; every object on it is a section of the page.
   The page scrolls through "windows" (gaps between the solid sections); in each one the camera sits on that section's
   object. Objects can be hovered and clicked to jump to their section. The monitor shows a live design.
   Everything readable is plain HTML; the scene is decoration and navigation on top. */
import { THREE, stage, clamp, lerp, smooth, damp, narrow, reduced } from './specs/spec-3d.js';
import { GLTFLoader } from 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/loaders/GLTFLoader.js';
import { CSS3DRenderer, CSS3DObject } from 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/renderers/CSS3DRenderer.js';
import { RoomEnvironment } from 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/environments/RoomEnvironment.js';

const canvas = document.getElementById('ws');
const wins = [...document.querySelectorAll('[data-station]')];
const S = stage(canvas, { fov: 34, activeWhen: [...document.querySelectorAll('[data-station], section, .ways')], maxDpr: 1.6 });
const V = (x, y, z) => new THREE.Vector3(x, y, z);

/* the stations: what the camera looks at, from which direction, and how wide a slice of the desk fills the frame (m) */
const STATIONS = {
  desk:    { t: V(.02, 1.08, -.08), d: V(.08, .34, 1),   size: 2.5, label: 'Workshop' },
  shelf:   { t: V(0, 1.6, -.43),    d: V(0, .1, 1),      size: 1.58, label: 'One idea per site', href: '#why' },
  monitor: { t: V(0, 1.0, -.19),    d: V(0, .04, 1),     size: 1.45, label: 'The designs', href: '#specs' },
  tag:     { t: V(-.52, .79, .24),  d: V(.2, 1.1, .55),  size: .42, label: 'Prices', href: '#customize' },
  wall:    { t: V(0, 1.98, -.5),    d: V(0, .02, 1),     size: 2.0, label: 'Custom work', href: '#work' },
  book:    { t: V(.62, .79, .12),   d: V(-.12, 1.15, .6), size: .62, label: 'How it works', href: '#how' },
  lamp:    { t: V(-.42, 1.2, -.12), d: V(.35, .1, 1),    size: 1.4, label: 'Questions', href: '#faq' },
  phone:   { t: V(-.74, .79, .14),  d: V(-.15, 1.2, .55), size: .42, label: 'Say hello', href: '#contact' },
};
// which mesh names belong to which station (for hover and click)
const PICK = { Screen: 'monitor', Monitor: 'monitor', MonNeck: 'monitor', MonBase: 'monitor', Keyboard: 'monitor', Shelf: 'shelf',
  Tag: 'tag', TagFace: 'tag', String: 'tag', ArtA: 'wall', ArtB: 'wall', ArtC: 'wall', ArtAFrame: 'wall', ArtBFrame: 'wall', ArtCFrame: 'wall', ArtAMat: 'wall', ArtBMat: 'wall', ArtCMat: 'wall',
  BookCover: 'book', PageL: 'book', PageR: 'book', Pencil: 'book', Phone: 'phone', PhoneScreen: 'phone',
  LampHead: 'lamp', LampLining: 'lamp', LampNeck: 'lamp', LampBase: 'lamp', Arm1: 'lamp', Arm2: 'lamp', Bulb: 'lamp', Mug: 'lamp', MugHandle: 'lamp' };

if (S) {
  const { scene, camera, renderer } = S;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
  scene.fog = new THREE.Fog(0x05070b, 4, 9);

  /* ---------- light: one warm lamp, the monitor's cool glow, a little moonlight ---------- */
  scene.add(new THREE.HemisphereLight(0x5c7290, 0x0b0806, .35));
  const lamp = new THREE.SpotLight(0xffb066, 9, 4, .92, .6, 1.6);   // its cone is the shade's mouth: nothing leaks out of the back
  lamp.position.set(-.5, 1.25, -.02); lamp.target.position.set(-.1, .77, .15); lamp.castShadow = true;
  lamp.shadow.mapSize.set(1024, 1024); lamp.shadow.bias = -.0004; lamp.shadow.radius = 4; scene.add(lamp, lamp.target);
  const bulbGlow = new THREE.PointLight(0xffb066, .35, .5, 2); bulbGlow.position.set(-.5, 1.28, 0); scene.add(bulbGlow);
  const glow = new THREE.PointLight(0x8fb8ff, 1.1, 1.8, 2); glow.position.set(0, 1.16, .15); scene.add(glow);
  const moon = new THREE.DirectionalLight(0x9fb6d6, .45); moon.position.set(2, 3, 2.5); scene.add(moon);
  // soft reflections, so metal, ceramic and varnished wood pick up highlights instead of reading as flat colour
  { const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .22; pm.dispose(); }
  // a warm strip under the shelf, grazing down the wooden slats
  for (const x of [-.55, 0, .55]) { const l = new THREE.PointLight(0xffb36b, .35, .9, 2); l.position.set(x, 1.48, -.47); scene.add(l); }

  /* ---------- drawn textures for the paper and screens ---------- */
  const C = typeof CONFIG !== 'undefined' ? CONFIG : { specPrice: 450, customFrom: 1500, currency: 'CAD', instagram: 'preston.inter' };
  const money = n => '$' + n.toLocaleString('en-CA');
  function paint(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 8; return t;
  }
  const hand = (g, size, weight = 600) => { g.font = `${weight} ${size}px Manrope, system-ui, sans-serif`; };
  const TEX = {
    PageL: paint(512, 666, (g, w, h) => {
      g.fillStyle = '#efe9dc'; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(80,110,150,.18)'; for (let y = 70; y < h; y += 34) { g.beginPath(); g.moveTo(30, y); g.lineTo(w - 20, y); g.stroke(); }
      g.fillStyle = '#25303d'; hand(g, 40, 800); g.fillText('How it works', 40, 80);
      ['You reach out', 'We agree the plan', 'I design + build', 'Launch'].forEach((s, i) => {
        const y = 170 + i * 118; g.strokeStyle = '#25303d'; g.lineWidth = 3; g.beginPath(); g.arc(70, y - 12, 26, 0, 7); g.stroke();
        hand(g, 26, 800); g.fillText('0' + (i + 1), 54, y - 2); hand(g, 30, 600); g.fillText(s, 118, y);
        if (i < 3) { g.beginPath(); g.moveTo(70, y + 20); g.lineTo(70, y + 78); g.setLineDash([6, 8]); g.stroke(); g.setLineDash([]); }
      });
    }),
    PageR: paint(512, 666, (g, w, h) => {
      g.fillStyle = '#efe9dc'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#25303d'; g.lineWidth = 3; g.strokeRect(40, 60, w - 80, h - 140);           // a sketched site
      g.beginPath(); g.moveTo(40, 110); g.lineTo(w - 40, 110); g.stroke();
      g.fillStyle = '#25303d'; hand(g, 22, 800); g.fillText('yoursite.com', 60, 94);
      g.lineWidth = 2.5; g.beginPath(); g.moveTo(70, 380); g.bezierCurveTo(150, 250, 210, 330, 260, 210); g.bezierCurveTo(300, 140, 370, 260, 430, 200); g.stroke();
      g.strokeStyle = '#ff9a2e'; g.lineWidth = 4; g.beginPath(); g.moveTo(258, 214); g.bezierCurveTo(240, 290, 300, 330, 270, 420); g.stroke();
      g.strokeStyle = '#25303d'; g.lineWidth = 2.5; [460, 500].forEach(y => { g.beginPath(); g.moveTo(70, y); g.lineTo(w - 120, y); g.stroke(); });
      g.strokeRect(70, 530, 140, 40); hand(g, 20, 700); g.fillText('one idea →', 300, 556);
    }),
    TagFace: paint(256, 456, (g, w, h) => {
      g.fillStyle = '#efe6d2'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#8a7a5c'; g.lineWidth = 3; g.beginPath(); g.arc(w / 2, 42, 14, 0, 7); g.stroke();
      g.fillStyle = '#25303d'; hand(g, 22, 700); g.fillText('SPEC DESIGN', 30, 120); hand(g, 54, 800); g.fillText(money(C.specPrice), 30, 180);
      g.fillStyle = 'rgba(37,48,61,.35)'; g.fillRect(30, 214, w - 60, 2);
      g.fillStyle = '#25303d'; hand(g, 22, 700); g.fillText('CUSTOM FROM', 30, 268); hand(g, 54, 800); g.fillText(money(C.customFrom), 30, 328);
      g.fillStyle = '#7a6a4c'; hand(g, 20, 600); g.fillText(C.currency, 30, 400);
    }),
    PhoneScreen: paint(256, 540, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#101826'); gr.addColorStop(1, '#05070b'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.fillStyle = '#e8edf3'; hand(g, 16, 600); g.fillText('9:41', 22, 34);
      g.fillStyle = '#1d2a3b'; roundRect(g, 18, 160, 200, 74, 18); g.fill();
      g.fillStyle = '#e8edf3'; hand(g, 19, 600); g.fillText('Hi! I want a site', 34, 194); g.fillText('people remember.', 34, 220);
      g.fillStyle = '#ffb44d'; roundRect(g, 60, 260, 178, 50, 18); g.fill();
      g.fillStyle = '#05070b'; hand(g, 19, 700); g.fillText("Let's talk →", 82, 292);
      g.fillStyle = '#7d8796'; hand(g, 15, 600); g.fillText('@' + C.instagram, 22, h - 30);
    }),
  };
  /* the prints on the wall are the custom work itself: screenshots of each site */
  const tl = new THREE.TextureLoader();
  for (const [k, f] of [['ArtA', 'fall'], ['ArtB', 'wb'], ['ArtC', 'harbor']]) { const t = tl.load(`thumbs/${f}-800.jpg?v=2`, () => S.kick()); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 8; TEX[k] = t; }

  function roundRect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

  /* ---------- the monitor: a live design (CSS3D iframe) on bigger screens, a drawn title card on phones ---------- */
  const SP = typeof SPECS !== 'undefined' ? SPECS : [];
  const screenCard = spec => paint(1280, 722, (g, w, h) => {
    g.fillStyle = '#0a0f17'; g.fillRect(0, 0, w, h);
    if (!spec) return;
    g.globalAlpha = live ? .3 : 1;   // on bigger screens this is only the standby card under the live design, so keep it quiet
    g.fillStyle = spec.accent; g.fillRect(0, 0, 14, h);
    g.fillStyle = '#7d8796'; hand(g, 34, 600); g.fillText(spec.type.toUpperCase(), 90, 250);
    g.fillStyle = '#e8edf3'; hand(g, 120, 800); g.fillText(spec.name, 86, 390);
    g.fillStyle = spec.accent; hand(g, 40, 700); g.fillText('See it live →', 90, 500);
  });
  const css = new CSS3DRenderer(); css.domElement.className = 'ws-css';
  canvas.after(css.domElement);
  const veil = document.createElement('div'); veil.className = 'ws-veil'; css.domElement.after(veil);
  let veilK = 1;
  function veilTarget() {   // how open the view is: 1 while a window fills the middle of the screen, 0 over a section
    const ih = innerHeight, lo = ih * .2, hi = ih * .8; let open = 0;
    for (const w of wins) { const r = w.getBoundingClientRect(); const ov = Math.max(0, Math.min(hi, r.bottom) - Math.max(lo, r.top)) / (hi - lo); open = Math.max(open, ov); }
    return smooth(open);
  }
  const cssScene = new THREE.Scene();
  const live = !narrow();
  let iframe = null, cssObj = null, screenMesh = null, current = -1;
  if (live) {
    const div = document.createElement('div'); div.className = 'ws-screen';
    iframe = document.createElement('iframe'); iframe.title = 'Live design on the monitor'; iframe.tabIndex = -1; iframe.setAttribute('aria-hidden', 'true');
    div.appendChild(iframe); cssObj = new CSS3DObject(div); cssScene.add(cssObj); cssObj.visible = false; div.style.display = 'none';
  }
  const runFrame = on => { try { iframe?.contentWindow?.postMessage({ type: 'spec-run', on }, '*'); } catch (_) {} };
  function showSpec(i) {
    if (!SP.length) return; i = ((i % SP.length) + SP.length) % SP.length; if (i === current) return; current = i;
    if (iframe) iframe.src = `specs/${SP[i].id}/?embed&thumb`;
    if (screenMesh) { screenMesh.material.map?.dispose(); screenMesh.material.map = screenCard(SP[i]); screenMesh.material.needsUpdate = true; }
    document.dispatchEvent(new CustomEvent('ws:spec', { detail: SP[i].id }));
  }
  // hovering a design card or picking one in the customizer puts it on the monitor
  document.addEventListener('mouseover', e => { const a = e.target.closest?.('.spec [data-use]') || e.target.closest?.('.spec'); if (!a) return;
    const id = a.dataset.use || a.querySelector('[data-use]')?.dataset.use; const i = SP.findIndex(s => s.id === id); if (i >= 0) { showSpec(i); hold = 12; } });

  /* ---------- load the workshop ---------- */
  const root = new THREE.Group(); root.rotation.y = Math.PI; scene.add(root);
  const pickables = [], byName = {}, shelfItems = [];
  new GLTFLoader().load('workshop.glb?v=5', gltf => {
    root.add(gltf.scene);
    gltf.scene.traverse(o => {
      if (!o.isMesh) return;
      byName[o.name] = o; o.castShadow = !/^(Floor|Rug|Wall|Screen|PhoneScreen|Page|TagFace|Art|ShelfLED|Lamp(Head|Lining|Neck)|Bulb)/.test(o.name); o.receiveShadow = true;
      if (TEX[o.name]) { o.material = new THREE.MeshStandardMaterial({ map: TEX[o.name], roughness: /^Art/.test(o.name) ? .55 : .85 }); }
      if (o.name === 'ShelfLED') o.material = new THREE.MeshBasicMaterial({ color: 0xffc78a });
      if (o.name === 'Bulb') o.material = new THREE.MeshBasicMaterial({ color: 0xffd39a });
      if (o.name === 'PhoneScreen') o.material = new THREE.MeshBasicMaterial({ map: TEX.PhoneScreen });
      if (o.name === 'Screen') { screenMesh = o; o.material = new THREE.MeshBasicMaterial({ map: screenCard(null) }); }
      let p = o, st = null; while (p && !st) { st = PICK[p.name] || (p.name?.startsWith('Shelf_') ? 'shelf:' + p.name.slice(6) : null); p = p.parent; }
      if (st) { o.userData.station = st; pickables.push(o); }
    });
    gltf.scene.traverse(o => { if (o.name?.startsWith('Shelf_')) shelfItems.push(o); });
    { root.updateMatrixWorld(true); const b = gltf.scene.getObjectByName('LampBulb'), a = gltf.scene.getObjectByName('LampAim');
      if (b && a) { b.getWorldPosition(lamp.position); a.getWorldPosition(lamp.target.position); bulbGlow.position.copy(lamp.position); lamp.target.updateMatrixWorld(); } }
    // each model turns around its own middle: wrap it in a pivot at the centre of its bounds
    // (the exported origin can sit off to one side, e.g. the TV's antennas pull it over, and then it swings into its neighbour)
    root.updateMatrixWorld(true);
    shelfItems.forEach((o, i) => {
      const c = new THREE.Box3().setFromObject(o).getCenter(V()), piv = new THREE.Group(); piv.name = o.name;
      o.parent.add(piv); piv.position.copy(o.parent.worldToLocal(c)); piv.updateMatrixWorld(true); piv.attach(o); shelfItems[i] = piv;
    });
    // the shelf models are small, so each gets a generous invisible hit box filling its slot (and staying put while it lifts)
    root.updateMatrixWorld(true);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    for (const o of shelfItems) {
      const bb = new THREE.Box3().setFromObject(o), c = bb.getCenter(V()), h = Math.max(bb.max.y - bb.min.y + .06, .16);
      const hb = new THREE.Mesh(new THREE.BoxGeometry(.165, h, .22), hitMat);
      hb.position.set(c.x, bb.min.y - .012 + h / 2, c.z); hb.userData.station = 'shelf:' + o.name.slice(6);
      scene.add(hb); pickables.push(hb);
    }
    // put the live screen exactly over the monitor's face
    if (cssObj && screenMesh) {
      screenMesh.geometry.computeBoundingBox(); const bb = screenMesh.geometry.boundingBox, c = bb.getCenter(V()); screenMesh.localToWorld(c);
      const w = bb.max.x - bb.min.x;
      cssObj.position.copy(c).add(V(0, 0, .002)); cssObj.scale.setScalar(w / 1280);
    }
    const first = Math.max(0, current); current = -1; showSpec(first); S.kick();
  });

  /* ---------- where the camera should be ---------- */
  const pose = (st, P, T) => {
    const s = STATIONS[st], hf = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * camera.aspect);
    // on a tall phone screen the width decides, so wide views are cropped in closer rather than pushed back into the fog
    const size = narrow() ? Math.min(s.size, 1.4) : s.size;
    const fit = Math.max(size / 2 / Math.tan(hf / 2), size * .62 / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
    T.copy(s.t); P.copy(s.d).normalize().multiplyScalar(fit).add(s.t);
  };
  const anchors = () => wins.map(w => { const r = w.getBoundingClientRect(); return { st: w.dataset.station, top: r.top + scrollY, bot: r.bottom + scrollY }; });
  let A = anchors(); addEventListener('resize', () => { A = anchors(); }); addEventListener('load', () => { A = anchors(); });
  new ResizeObserver(() => { A = anchors(); }).observe(document.body);
  const pA = V(), tA = V(), pB = V(), tB = V(), wantP = V(), wantT = V(), camP = V(), camT = V();
  function target() {
    const v = scrollY + innerHeight / 2, ih = innerHeight;
    let i = 0; while (i < A.length - 1 && v > A[i].bot + ih * .5) i++;
    // hand over from window i to i+1 while the solid section between them scrolls past
    let k = 0;
    if (i < A.length - 1) {
      let s0 = A[i].bot + ih * .5 - ih * .55, s1 = A[i + 1].top - ih * .15;   // finish before the next window is half in
      if (s1 - s0 < ih * .3) s0 = s1 - ih * .3;
      k = smooth((v - s0) / (s1 - s0));
    }
    // inside a window, ease a little closer the further you scroll into it
    const w = A[i], inW = clamp((v - w.top) / Math.max(1, w.bot - w.top));
    pose(w.st, pA, tA);
    // as the words scroll up through the window, the camera sinks, so the object rises with them instead of sitting behind them
    // (phones see a much taller slice of the desk, so there it's a smaller share, and never more than 30 cm)
    const sink = smooth(inW) * Math.min(.3, pA.distanceTo(tA) * 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * (narrow() ? .1 : .32));
    pA.y -= sink; tA.y -= sink;
    if (k > 0) { pose(A[i + 1].st, pB, tB); pA.lerp(pB, k); tA.lerp(tB, k); }
    // an arc instead of a straight line between far-apart objects, so the move reads as a look, not a jump
    pA.y += Math.sin(k * Math.PI) * .25; pA.z += Math.sin(k * Math.PI) * .35;
    wantP.copy(pA); wantT.copy(tA);
    return w.st;
  }

  /* ---------- hover + click: objects are the navigation ---------- */
  const tip = document.createElement('div'); tip.className = 'ws-tip'; document.body.appendChild(tip);
  const ray = new THREE.Raycaster(); let hover = null;
  const stationOf = o => o?.userData.station || null;
  const linkFor = st => st.startsWith('shelf:') ? '#specs' : STATIONS[st]?.href;
  const labelFor = st => { if (st.startsWith('shelf:')) { const s = SP.find(x => x.id === st.slice(6)); return s ? `${s.name} · ${s.type.split(' · ')[0]} · click to preview` : 'Coming soon'; } return STATIONS[st]?.label; };
  const overScene = e => { const el = document.elementFromPoint(e.clientX, e.clientY); return el === canvas || el?.closest?.('[data-station], .hero') && !el.closest('a, button, input, select, textarea, .path, .whys>div'); };
  addEventListener('pointermove', e => {
    if (!overScene(e)) { hover = null; tip.style.opacity = 0; document.body.style.cursor = ''; return; }
    ray.setFromCamera(S.pointer, camera); const hit = ray.intersectObjects(pickables, false)[0];
    hover = stationOf(hit?.object);
    if (hover) { tip.textContent = labelFor(hover) + (linkFor(hover) && !hover.startsWith('shelf:') ? '  ↓' : ''); // (flips to the left of the pointer near the right edge, so it never runs off screen)
      const tx = e.clientX + 14 + tip.offsetWidth > innerWidth - 8 ? e.clientX - 14 - tip.offsetWidth : e.clientX + 14;
      tip.style.transform = `translate(${tx}px, ${e.clientY + 14}px)`; tip.style.opacity = 1; }
    else tip.style.opacity = 0;
    document.body.style.cursor = hover ? 'pointer' : '';
  }, { passive: true });
  addEventListener('scroll', () => { if (hover) { hover = null; tip.style.opacity = 0; document.body.style.cursor = ''; } }, { passive: true });
  addEventListener('click', e => {
    if (!overScene(e)) return;
    // pick again at the click point: a tap (or a jump of the pointer) may not have sent a move first
    const r = canvas.getBoundingClientRect(), p = new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    ray.setFromCamera(p, camera); hover = stationOf(ray.intersectObjects(pickables, false)[0]?.object);
    if (!hover) return;
    if (hover.startsWith('shelf:')) { const i = SP.findIndex(s => s.id === hover.slice(6)); if (i >= 0) { showSpec(i); hold = 20; } }
    // go to that object's window (the scene, then its section), not straight past it
    const st = hover.startsWith('shelf:') ? 'monitor' : hover;
    const win = document.querySelector(`.win[data-station="${st}"]`) || document.querySelector(linkFor(hover) || '#none');
    win?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  });

  /* ---------- every frame ---------- */
  let first = true, hold = 0, cycleT = 0;
  const hero = document.querySelector('.hero');
  const heroT = () => smooth(1 - (scrollY / Math.max(1, hero.offsetHeight)) * 1.4); let heroS = 1, first2 = true;
  S.frame(({ t, dt, sm }) => {
    const st = target();
    veilK = damp(veilK, veilTarget(), 6, dt); veil.style.opacity = (1 - veilK).toFixed(3);
    if (first) { camP.copy(wantP); camT.copy(wantT); first = false; }
    const k = 1 - Math.exp(-4.5 * dt);
    camP.lerp(wantP, k); camT.lerp(wantT, k);
    // a breath of parallax from the pointer
    const par = st === 'monitor' ? .012 : .05;
    // in the hero the text sits left (or on top, on phones), so the camera pans to frame the desk beside it
    heroS = first2 ? heroT() : damp(heroS, heroT(), 6, dt); first2 = false;   // eased, so the pan glides between wheel ticks
    const heroK = heroS;
    const pan = narrow() ? V(0, 0, 0) : V(-.62 * heroK, 0, 0);   // phones use a view offset instead (see onResize)
    camera.position.copy(camP).add(pan).add(V(sm.x * par, sm.y * par * .5, 0)); camera.lookAt(camT.clone().add(pan));
    // the monitor cycles through the designs while you're in the hero, unless someone just picked one
    hold = Math.max(0, hold - dt);
    if (st === 'desk' && !hold && !reduced && (cycleT += dt) > 9) { cycleT = 0; showSpec(current + 1); }
    // shelf items: the hovered one lifts and turns
    // (slots are 17 cm apart and the turn is small, so a lifted model never touches its neighbours, the wall or the frames above)
    for (const o of shelfItems) { const on = hover === 'shelf:' + o.name.slice(6); const k = o.userData.k = damp(o.userData.k || 0, on ? 1 : 0, 9, dt);
      o.position.y = (o.userData.y0 ??= o.position.y) + k * .03; o.position.z = (o.userData.z0 ??= o.position.z) - k * .045;   // up and toward you
      o.rotation.y = k * Math.sin(t * 1.6) * .28; }
    // the screen dims when the monitor isn't what you're looking at, so its title never fights the words over it
    // (the colour is linear, so .012 is what reads as a dark, sleeping screen)
    if (screenMesh) { const on = st === 'desk' || st === 'monitor' ? 1 : .012; screenMesh.material.color.setScalar(damp(screenMesh.material.color.r, on, 5, dt)); }
    // the lamp flickers just barely
    lamp.intensity = 9 * (1 + Math.sin(t * 13.1) * .006 + Math.sin(t * 3.7) * .008);
    // live screen: only drawn when the monitor is in view and large enough to matter
    if (cssObj) {
      const v = cssObj.position.clone().project(camera), dist = camera.position.distanceTo(cssObj.position);
      const show = !!screenMesh && Math.abs(v.x) < 1.2 && Math.abs(v.y) < 1.2 && dist < 3.2 && (st === 'desk' || st === 'monitor' || st === 'tag');
      if (show !== cssObj.visible) { cssObj.visible = show; cssObj.element.style.display = show ? '' : 'none'; runFrame(show); }
      css.render(cssScene, camera);
    }
  });
  S.onResize((w, h) => { css.setSize(w, h); A = anchors(); scene.fog.near = narrow() ? 5.5 : 4; scene.fog.far = narrow() ? 12 : 9;
    // phones: the words sit in the bottom half of every window, so lift the picture into the top half.
    // (only on phones: the live CSS3D monitor, used on wider screens, can't follow an off-centre view)
    if (narrow()) camera.setViewOffset(w, h, 0, h * .22, w, h); else camera.clearViewOffset(); });
}
