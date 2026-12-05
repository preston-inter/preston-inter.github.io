/* The Village: an island you explore. Pick a building (its name tag, or the building itself) and a little figure
   walks there from wherever it is, the camera comes down to the building, and its story opens. Day and night:
   at night the houses you've lived through light up one by one. Built by Blender: tools/studio/build_village.py.
   Written by Claude (Anthropic) for PHK Studio. */
import { THREE, stage, accent, on, clamp, lerp, smooth, damp, narrow, reduced } from '../spec-3d.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

const root = document.documentElement, stageEl = document.getElementById('top');
const S = stage(document.getElementById('gl'), { fov: 32, alpha: false, clear: '#9cc6dd', maxDpr: 1.75, activeWhen: [stageEl] });
if (S) start(S);

async function start(S) {
  const { scene, camera, renderer } = S;
  camera.far = 1500; camera.updateProjectionMatrix();
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const draco = new DRACOLoader().setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/libs/draco/gltf/');
  const [info, gltf] = await Promise.all([fetch('village.json').then(r => r.json()), new GLTFLoader().setDRACOLoader(draco).loadAsync('village.glb?v=1')]);
  const world = gltf.scene; scene.add(world);
  const NOW = 5, N = 8;

  /* light: a sun that becomes a moon */
  const hemi = new THREE.HemisphereLight(0xdfeeff, 0x5a6b4a, 1.2); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff1dc, 2.2); sun.position.set(-60, 90, 50); sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -75, right: 75, top: 75, bottom: -75, near: 10, far: 260 });
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .04; scene.add(sun);
  scene.fog = new THREE.Fog(0x9cc6dd, 160, 520);

  /* the sea: a wide plane, lighter in the shallows around the island, with a slow glitter */
  const seaU = { uTime: { value: 0 }, uNight: { value: 0 } };
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400, 1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: { ...seaU, ...THREE.UniformsLib.fog }, fog: true,
    vertexShader: '#include <fog_pars_vertex>\nvarying vec3 w; void main(){ w = (modelMatrix * vec4(position, 1.)).xyz; vec4 mvPosition = viewMatrix * vec4(w, 1.); gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}',
    fragmentShader: `#include <fog_pars_fragment>
      uniform float uTime, uNight; varying vec3 w;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main(){
        float r = length(w.xz * vec2(.95, 1.1)); float shallow = smoothstep(80., 52., r);
        vec3 day = mix(vec3(.16,.45,.62), vec3(.33,.72,.76), shallow), night = mix(vec3(.03,.07,.14), vec3(.05,.12,.18), shallow);
        vec3 c = mix(day, night, uNight);
        vec2 g = floor(w.xz * 2.4 + vec2(uTime * .6, uTime * .25)); float s = step(.993, h(g)) * (.5 + .5 * sin(uTime * 3. + h(g + 3.) * 30.));
        c += s * mix(vec3(.9), vec3(.35,.4,.55), uNight) * smoothstep(320., 60., length(w.xz));
        c += vec3(.95,.97,1.) * smoothstep(57., 55., r) * smoothstep(50., 54., r) * .16 * (1. - uNight * .6);   // surf line
        gl_FragColor = vec4(c, 1.);
        #include <fog_fragment>
      }` }));
  sea.position.y = .02; scene.add(sea);

  /* materials the page drives */
  const windowMats = [], lampMats = [];
  world.traverse(o => {
    if (!o.isMesh) return;
    o.castShadow = o.name !== 'Island' && o.name !== 'Paths'; o.receiveShadow = true;
    const m = o.material;
    const k = /^Window_(\d)$/.exec(m.name); if (k) { windowMats[+k[1] - 1] = m; m.emissive.setHex(0xffb35c); }
    if (m.name === 'Lamp') { lampMats.push(m); m.emissive.setHex(0xffd08a); }
    if (m.name === 'Accent') accentMat = m;
  });
  var accentMat;
  const buildings = [...Array(N)].map((_, i) => world.getObjectByName('Building_' + (i + 1)));
  const walker = world.getObjectByName('Walker'), boat = world.getObjectByName('Boat');

  /* the lighthouse beam, for the night */
  const lh = buildings[5]; const lhBox = new THREE.Box3().setFromObject(lh), lhTop = new THREE.Vector3((lhBox.min.x + lhBox.max.x) / 2, lhBox.max.y - 2.2, (lhBox.min.z + lhBox.max.z) / 2);
  const beam = new THREE.Mesh(new THREE.ConeGeometry(5, 60, 24, 1, true).translate(0, -30, 0).rotateZ(Math.PI / 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uA: { value: 0 } },
    vertexShader: 'varying float x; void main(){ x = position.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform float uA; varying float x; void main(){ gl_FragColor = vec4(1., .86, .55, uA * smoothstep(60., 0., x) * .22); }' }));
  beam.position.copy(lhTop); scene.add(beam);

  /* where each building is, and the walking routes from the square */
  const V = a => new THREE.Vector3(...a);
  const stops = info.stops.map(s => ({ door: V(s.door), look: V(s.look) }));
  const routes = info.routes.map(r => r.map(V));
  const square = V(info.square), boatHome = V(info.boat);
  const pathLen = pts => pts.reduce((s, p, i) => i ? s + p.distanceTo(pts[i - 1]) : 0, 0);
  const along = (pts, d) => {       // the point d metres along a polyline, and its direction
    for (let i = 1; i < pts.length; i++) { const L = pts[i].distanceTo(pts[i - 1]); if (d <= L) return [pts[i - 1].clone().lerp(pts[i], d / L), pts[i].clone().sub(pts[i - 1])]; d -= L; }
    return [pts[pts.length - 1].clone(), pts[pts.length - 1].clone().sub(pts[pts.length - 2])];
  };
  walker.position.copy(square);

  /* the labels: real buttons, placed over each building every frame */
  const labels = [...document.querySelectorAll('.label')];
  const tagAt = stops.map((s, i) => { const b = new THREE.Box3().setFromObject(buildings[i]); return new THREE.Vector3((b.min.x + b.max.x) / 2, b.max.y + 1.5, (b.min.z + b.max.z) / 2); });

  /* night and day */
  let night = 1, nightT = 1;
  const dn = document.getElementById('dn');
  const setNight = v => { nightT = v; dn.textContent = v ? '☀ Day' : '☾ Night'; dn.setAttribute('aria-pressed', String(!!v)); root.classList.toggle('night', !!v); S.kick(); };
  dn.onclick = () => setNight(nightT ? 0 : 1); setNight(1);
  const lightOn = new Float32Array(N);             // each house lights up in turn when the page opens
  const t0 = performance.now();
  const sky = new THREE.Color(), dayC = new THREE.Color(0x9cc6dd), nightC = new THREE.Color(0x0d1424);

  /* picking a building: the card, the walk, the camera */
  const card = document.getElementById('card'), $ = id => document.getElementById(id);
  let cur = -1, at = -1, walk = null;
  function fill(i) {
    const e = document.getElementById('e' + (i + 1));
    $('cN').textContent = i + 1; $('cK').textContent = e.querySelector('[data-t$="k"]').textContent;
    const s = e.dataset.s; $('cS').textContent = { done: 'Done', now: 'Now', next: 'Next' }[s]; $('cS').className = 'st ' + s;
    $('cH').innerHTML = e.querySelector('h3').innerHTML; $('cP').innerHTML = e.querySelector('p').innerHTML;
    $('cG').innerHTML = e.querySelector('.tags').innerHTML; $('cD').innerHTML = e.querySelector('.more').innerHTML;
    $('next').textContent = i === N - 1 ? 'Back to the start →' : 'Next house →';
  }
  function go(i) {
    cur = i; fill(i); root.classList.add('focus'); stageEl.classList.add('focus');
    // walk: back to the square from wherever we are, then out to the new door
    const back = at >= 0 ? routes[at].slice().reverse() : [walker.position.clone()];
    const pts = [walker.position.clone(), ...back, ...routes[i]];
    walk = { pts, d: 0, L: pathLen(pts), to: i };
    S.kick();
  }
  function home() { cur = -1; root.classList.remove('focus'); stageEl.classList.remove('focus'); S.kick(); }
  labels.forEach(b => b.addEventListener('click', () => go(+b.dataset.i)));
  $('back').onclick = () => { const i = cur; home(); labels[i]?.focus(); };
  $('next').onclick = () => go((cur + 1) % N);
  addEventListener('keydown', e => { if (e.key === 'Escape' && cur >= 0) home(); });
  on('theme', () => { if (cur >= 0) fill(cur); paint(); });

  // clicking a building itself
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const hitIndex = e => { const r = S.canvas.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    ray.setFromCamera(ndc, camera); const h = ray.intersectObjects(buildings, true)[0]; if (!h) return -1;
    let o = h.object; while (o && !buildings.includes(o)) o = o.parent; return buildings.indexOf(o); };
  S.canvas.addEventListener('click', e => { const i = hitIndex(e); if (i >= 0) go(i); });
  S.canvas.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') S.canvas.style.cursor = hitIndex(e) >= 0 ? 'pointer' : ''; });

  const paint = () => { if (accentMat) { accentMat.color.copy(accent('#ff8a3d')); } S.kick(); };
  paint(); on('accent', paint);

  /* the camera: the whole island from above, or down by the chosen building (set off to the side of the card) */
  const camPos = new THREE.Vector3(), camAim = new THREE.Vector3(), tPos = new THREE.Vector3(), tAim = new THREE.Vector3();
  let first = true;
  const P = new THREE.Vector3(), tmp = new THREE.Vector3();

  S.frame(S => {
    const t = S.t;
    night = damp(night, nightT, 2.2, S.dt);
    seaU.uTime.value = t; seaU.uNight.value = night;
    sky.copy(dayC).lerp(nightC, night); renderer.setClearColor(sky); scene.fog.color.copy(sky);
    hemi.intensity = lerp(1.2, .22, night); hemi.color.setHex(night > .5 ? 0x5a6f9c : 0xdfeeff);
    sun.intensity = lerp(2.2, .35, night); sun.color.setHex(night > .5 ? 0x8fa6e0 : 0xfff1dc);
    const since = (performance.now() - t0) / 1000;
    for (let i = 0; i < N; i++) {
      const target = i <= NOW && since > .6 + i * .35 ? 1 : 0;     // lived-through houses light up in turn; the plan stays dark
      lightOn[i] = damp(lightOn[i], target, 4, S.dt);
      if (windowMats[i]) windowMats[i].emissiveIntensity = lightOn[i] * lerp(.25, 2.4, night);
    }
    lampMats.forEach(m => { m.emissiveIntensity = lerp(0, 3, night); });
    beam.material.uniforms.uA.value = night * lightOn[NOW]; beam.rotation.y = t * .7;

    // the walker
    if (walk) {
      walk.d = Math.min(walk.L, walk.d + S.dt * (reduced ? 30 : 11));
      const [p, d] = along(walk.pts, walk.d);
      walker.position.copy(p); walker.position.y += Math.abs(Math.sin(walk.d * 2.2)) * .12;
      if (d.lengthSq() > 1e-6) walker.rotation.y = Math.atan2(d.x, d.z);
      const onWater = p.y < .6; boat.position.copy(onWater ? p.clone().setY(.05) : boatHome);
      if (onWater) boat.rotation.y = Math.atan2(d.x, d.z) + Math.PI / 2;
      if (walk.d >= walk.L) { at = walk.to; walk = null; }
    }

    // camera target
    const side = narrow() ? 0 : 1;
    if (cur < 0) {
      tAim.set(-17, 0, -10);                                 // aimed left of the island, so it sits right of the intro text
      tPos.set(-92 + S.sm.x * 10, 104 + S.sm.y * 4, 107);
      if (narrow()) { tAim.set(-2, 34, 6); tPos.set(-62 + S.sm.x * 6, 215, 175); }   // a phone sees the whole island, below the intro
    } else {
      const s = stops[cur];
      const out = s.look.clone().sub(square).setY(0); if (out.lengthSq() < 1) out.set(1, 0, 0); out.normalize();
      const right = new THREE.Vector3(-out.z, 0, out.x);
      const off = side * (cur === 7 ? 14 : 9);                                               // the building sits left of the card
      tAim.copy(s.look).addScaledVector(right, off);
      tPos.copy(s.look).addScaledVector(out, -(cur === 7 ? 58 : 40)).addScaledVector(right, off).add(tmp.set(S.sm.x * 2, cur === 7 ? 34 : 26, 0));
      if (narrow()) { tPos.y += 14; tAim.y -= 12; }   // the building sits above the card
    }
    const k = first ? 1 : 1 - Math.exp(-(reduced ? 10 : 2.6) * S.dt); first = false;
    camPos.lerp(tPos, k); camAim.lerp(tAim, k);
    camera.position.copy(camPos); camera.lookAt(camAim);

    // the name tags follow their buildings
    const w = S.w, h = S.h;
    labels.forEach((el, i) => {
      P.copy(tagAt[i]).project(camera);
      const hide = P.z > 1 || (cur >= 0 && cur !== i);
      el.classList.toggle('off', hide);
      el.style.transform = `translate(${(P.x * .5 + .5) * w}px, ${(-P.y * .5 + .5) * h}px) translate(-50%, -100%)`;
    });
  });
  S.kick();
}
