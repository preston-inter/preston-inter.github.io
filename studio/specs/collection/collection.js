/* The Collection: a life as objects on a museum display table. Hover an object and it lifts off its plinth; pick
   it (the object or its label) and it floats up to you, turning slowly, with its story on a card beside it.
   The two objects still to come sit under glass, faded. Which eight objects are on the table depends on the
   version (high school, student, professional); the library of sixteen is built in Blender:
   tools/studio/build_collection.py. Written by Claude (Anthropic) for PHK Studio. */
import { THREE, stage, accent, on, damp, lerp, narrow, reduced } from '../spec-3d.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const root = document.documentElement, stageEl = document.getElementById('top');
const S = stage(document.getElementById('gl'), { fov: 30, alpha: false, clear: '#2a2019', maxDpr: 1.75, activeWhen: [stageEl] });
if (S) start(S);

async function start(S) {
  const { scene, camera, renderer } = S;
  camera.far = 200; camera.updateProjectionMatrix();
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  const draco = new DRACOLoader().setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/libs/draco/gltf/');
  const [info, gltf] = await Promise.all([fetch('collection.json').then(r => r.json()), new GLTFLoader().setDRACOLoader(draco).loadAsync('collection.glb?v=1')]);
  const world = gltf.scene; scene.add(world);
  const N = 8, NOW = 5;
  scene.fog = new THREE.Fog(0x2a2019, 18, 46);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .22;   // so brass and steel have something to reflect

  /* gallery light: a dim room, warm pools of light on the table */
  scene.add(new THREE.HemisphereLight(0xfff0dc, 0x2a1d14, .55));
  const key = new THREE.SpotLight(0xffe2b8, 260, 40, .62, .55, 1.6); key.position.set(-2, 14, 8); key.target.position.set(0, 1.6, 0);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.0004; key.shadow.normalBias = .02; scene.add(key, key.target);
  const fillL = new THREE.DirectionalLight(0xbfd2ff, .35); fillL.position.set(8, 6, 10); scene.add(fillL);
  const view = new THREE.SpotLight(0xfff3e0, 0, 14, .5, .6, 1.2); scene.add(view, view.target);    // the light on the object you picked

  const library = {}, accentMats = [];
  world.traverse(o => {
    if (o.isMesh) { o.castShadow = o.name !== 'Room'; o.receiveShadow = true; if (o.material.name === 'Accent') accentMats.push(o.material); if (o.material.name === 'Wall') o.material.color.setHex(0x3a2a20);   /* a deep gallery wall, so the title reads */ if (o.material.name === 'Bulb') { o.material.emissive.setHex(0xffd9a0); o.material.emissiveIntensity = 2; } }
  });
  for (const name of info.objects) { const o = world.getObjectByName('Obj_' + name); if (o) { library[name] = o; o.visible = false; } }
  const paint = () => { const c = accent('#d6a03a'); accentMats.forEach(m => m.color.copy(c)); };
  paint(); on('accent', paint);

  /* the glass cases for the plan: two bell jars over the last two plinths */
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: .16, roughness: .05, metalness: 0, side: THREE.DoubleSide, depthWrite: false });
  const spots = info.spots.map(p => new THREE.Vector3(...p));
  spots.slice(6).forEach(p => {
    const jar = new THREE.Mesh(new THREE.CylinderGeometry(.7, .7, 1.7, 40, 1, true), glassMat); jar.position.copy(p).add(new THREE.Vector3(0, .85, 0));
    const lid = new THREE.Mesh(new THREE.SphereGeometry(.7, 40, 12, 0, Math.PI * 2, 0, Math.PI / 2), glassMat); lid.position.copy(p).add(new THREE.Vector3(0, 1.7, 0));
    scene.add(jar, lid);
  });

  /* the eight on the table: clones from the library, chosen by the version */
  const slots = spots.map((p, i) => ({ home: p, obj: null, lift: 0, liftT: 0, pos: p.clone(), q: new THREE.Quaternion(), s: 1, mats: [] }));
  const ghost = m => { const c = m.clone(); c.transparent = true; c.opacity = .5; c.color.lerp(new THREE.Color(0xe8e0d0), .5); c.metalness = 0; return c; };   // still to come: pale, half there
  function place(list) {
    slots.forEach((sl, i) => {
      if (sl.obj) scene.remove(sl.obj);
      const src = library[list[i][0]]; if (!src) return;
      const o = src.clone(); o.visible = true;
      if (i > NOW) o.traverse(m => { if (m.isMesh) { m.material = ghost(m.material); m.castShadow = false; } });
      const b = new THREE.Box3().setFromObject(src), sz = b.getSize(new THREE.Vector3());
      sl.base = Math.min(1, 1.25 / Math.max(sz.x, sz.z), 1.25 / sz.y);      // everything fits on its plinth
      sl.center = (b.min.y + b.max.y) / 2 - src.position.y;
      o.position.copy(sl.home); o.scale.setScalar(sl.base); o.rotation.set(0, (i % 2 ? -.25 : .25), 0); sl.rest = o.quaternion.clone(); sl.q.copy(sl.rest);
      sl.pos.copy(sl.home); sl.s = sl.base; sl.obj = o; sl.name = list[i][1]; scene.add(o);
    });
    S.kick();
  }
  const objects = () => (window.PHKSpec?.theme?.objects) || window.PHK_THEMES[Object.keys(window.PHK_THEMES)[0]].objects;
  place(objects());

  /* picking: labels (real buttons) and the objects themselves */
  const labels = [...document.querySelectorAll('.label')], $ = id => document.getElementById(id);
  let cur = -1, hov = -1, spin = 0;
  function fill(i) {
    const e = $('e' + (i + 1));
    $('cN').textContent = ['I','II','III','IV','V','VI','VII','VIII'][i]; $('cK').textContent = e.querySelector('[data-t$="k"]').textContent;
    const s = e.dataset.s; $('cS').textContent = { done: 'Done', now: 'Now', next: 'Next' }[s]; $('cS').className = 'st ' + s;
    $('cO').textContent = slots[i].name + (s === 'next' ? ' (not yet)' : '');
    $('cH').innerHTML = e.querySelector('h3').innerHTML; $('cP').innerHTML = e.querySelector('p').innerHTML;
    $('cG').innerHTML = e.querySelector('.tags').innerHTML; $('cD').innerHTML = e.querySelector('.more').innerHTML;
    $('next').textContent = i === N - 1 ? 'Back to the first →' : 'Next object →';
  }
  function go(i) { cur = i; spin = 0; fill(i); root.classList.add('focus'); stageEl.classList.add('focus'); S.kick(); }
  function home() { const i = cur; cur = -1; root.classList.remove('focus'); stageEl.classList.remove('focus'); S.kick(); return i; }
  labels.forEach(b => {
    b.addEventListener('click', () => go(+b.dataset.i));
    b.addEventListener('pointerenter', () => { hov = +b.dataset.i; S.kick(); }); b.addEventListener('pointerleave', () => { hov = -1; S.kick(); });
  });
  $('back').onclick = () => { const i = home(); labels[i]?.focus(); };
  $('next').onclick = () => go((cur + 1) % N);
  addEventListener('keydown', e => {
    if (e.target.closest?.('input,textarea')) return;
    if (e.key === 'Escape' && cur >= 0) home();
    if (e.key === 'ArrowRight' && stageEl.getBoundingClientRect().bottom > 100) { e.preventDefault(); go((cur + 1) % N); }
    if (e.key === 'ArrowLeft' && stageEl.getBoundingClientRect().bottom > 100) { e.preventDefault(); go((cur + N - 1) % N); }
  });
  on('theme', () => { place(objects()); if (cur >= 0) fill(cur); });

  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const hitIndex = e => { const r = S.canvas.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    ray.setFromCamera(ndc, camera); const h = ray.intersectObjects(slots.map(s => s.obj).filter(Boolean), true)[0]; if (!h) return -1;
    return slots.findIndex(s => { let o = h.object; while (o) { if (o === s.obj) return true; o = o.parent; } return false; }); };
  S.canvas.addEventListener('click', e => { const i = hitIndex(e); if (i >= 0) go(i); else if (cur >= 0) home(); });
  S.canvas.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; const i = hitIndex(e); if (i !== hov) { hov = i; S.kick(); } S.canvas.style.cursor = i >= 0 ? 'pointer' : ''; });

  /* the camera stands in front of the table; picking an object brings it to you, not you to it */
  const camPos = new THREE.Vector3(), camAim = new THREE.Vector3(), tPos = new THREE.Vector3(), tAim = new THREE.Vector3();
  const P = new THREE.Vector3(), fwd = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), want = new THREE.Vector3();
  const qSpin = new THREE.Quaternion(), qTilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(.18, 0, 0));
  let first = true, focusK = 0;

  S.frame(S => {
    const dt = S.dt, nar = narrow();
    focusK = damp(focusK, cur >= 0 ? 1 : 0, 3, dt);
    // a phone looks down the length of the table, so the story runs top to bottom (I at the far end)
    if (nar) { tAim.set(-2.4, 2.4, .05); tPos.set(21 + S.sm.x * .3, 11, .15); }
    else { tAim.set(0, 3.0, -.2); tPos.set(S.sm.x * .9, 8.4 + S.sm.y * .3, 14.4); }
    const k = first ? 1 : 1 - Math.exp(-(reduced ? 10 : 3) * dt); first = false;
    camPos.lerp(tPos, k); camAim.lerp(tAim, k);
    camera.position.copy(camPos); camera.lookAt(camAim);

    // where a picked object floats: in front of the camera, to the left of the card (above it on a phone)
    camera.getWorldDirection(fwd); right.crossVectors(fwd, up).normalize();
    const dist = nar ? 16 : 9.5;
    want.copy(camera.position).addScaledVector(fwd, dist).addScaledVector(right, nar ? 0 : -2.3).addScaledVector(up, nar ? 1.5 : -.1);

    slots.forEach((sl, i) => {
      if (!sl.obj) return;
      const picked = i === cur;
      sl.liftT = picked ? 0 : (i === hov && cur < 0 ? .35 : 0);
      sl.lift = damp(sl.lift, sl.liftT, 8, dt);
      const kk = 1 - Math.exp(-(reduced ? 14 : 5) * dt);
      if (picked) {
        spin += dt * .55;
        P.copy(want).addScaledVector(up, -sl.center * sl.base * 1.35 + Math.sin(S.t * 1.3) * .04);
        sl.pos.lerp(P, kk); sl.s = lerp(sl.s, sl.base * 1.35, kk);
        qSpin.setFromAxisAngle(up, spin + Math.atan2(camera.position.x - sl.pos.x, camera.position.z - sl.pos.z)).multiply(qTilt);
        sl.q.slerp(qSpin, kk);
      } else {
        P.copy(sl.home); P.y += sl.lift + Math.sin(S.t * 2 + i) * .02 * (sl.lift > .05 ? 1 : 0);
        sl.pos.lerp(P, kk); sl.s = lerp(sl.s, sl.base, kk);
        if (i === hov && cur < 0) qSpin.setFromAxisAngle(up, Math.sin(S.t * 1.4) * .25).premultiply(sl.rest); else qSpin.copy(sl.rest);
        sl.q.slerp(qSpin, kk);
      }
      sl.obj.position.copy(sl.pos); sl.obj.quaternion.copy(sl.q); sl.obj.scale.setScalar(sl.s);
    });
    view.intensity = focusK * 40; if (cur >= 0) { view.position.copy(want).add(P.set(1.5, 4, 2)); view.target.position.copy(want); }
    key.intensity = lerp(260, 150, focusK);

    // the museum labels sit under each plinth
    const w = S.w, h = S.h;
    labels.forEach((el, i) => {
      P.copy(spots[i]); if (narrow()) P.x += .9; else P.z += .95; P.y -= .05; P.project(camera);
      el.classList.toggle('off', P.z > 1 || cur >= 0);
      el.classList.toggle('hov', i === hov);
      el.style.transform = `translate(${(P.x * .5 + .5) * w}px, ${(-P.y * .5 + .5) * h}px) translate(-50%, 0)`;
    });
  });
  S.kick();
}
