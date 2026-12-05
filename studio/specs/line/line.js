/* The Line: scroll rides a metro train through a city at night, one station per stop of someone's story.
   The train waits at "now"; past it the camera keeps going along the dashed line, over half-built pillars to the
   crane at the goal. City, stations, crane and train: Blender (tools/studio/build_line.py), route: route.json.
   Written by Claude (Anthropic) for PHK Studio. */
import { THREE, stage, accent, on, clamp, lerp, smooth, damp, narrow, reduced } from '../spec-3d.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

const canvas = document.getElementById('gl');
const S = stage(canvas, { fov: 48, alpha: false, clear: '#05070d', maxDpr: 1.5 });
if (S) start(S);

async function start(S) {
  const { scene, camera } = S;
  const [route, gltf] = await Promise.all([fetch('route.json').then(r => r.json()), new GLTFLoader().setDRACOLoader(new DRACOLoader().setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/libs/draco/gltf/')).loadAsync('line.glb?v=4')]);
  scene.fog = new THREE.FogExp2(0x0b0d18, .0072);
  camera.far = 2000; camera.updateProjectionMatrix();   // the sky dome sits at 900

  /* sky: a dark dome with a warm city haze at the horizon, and stars */
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, fog: false, depthWrite: false,
    vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 p; void main(){ float h = clamp(p.y, -.1, 1.);
      vec3 c = mix(vec3(.13,.08,.12), vec3(.035,.045,.09), smoothstep(0., .22, h)); c = mix(c, vec3(.012,.016,.035), smoothstep(.2, .8, h));
      gl_FragColor = vec4(c, 1.); }` }));
  scene.add(sky);
  {
    const n = 1400, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, y = .12 + Math.random() * .88, r = Math.sqrt(1 - y * y);
      pos.set([Math.cos(a) * r * 850, y * 850, Math.sin(a) * r * 850], i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xcfd8ff, size: 1.6, sizeAttenuation: false, fog: false, transparent: true, opacity: .7 })));
  }
  scene.add(new THREE.HemisphereLight(0x3a4870, 0x07080c, 1.1));
  const moon = new THREE.DirectionalLight(0xa8b8ff, .9); moon.position.set(-80, 120, 60); scene.add(moon);

  /* the Blender scene; anything named Accent wears the site's colour */
  const world = gltf.scene; scene.add(world);
  const accentMats = [], beacons = [];
  world.traverse(o => { if (!o.isMesh) return; const m = o.material;
    if (m.name === 'Accent') accentMats.push(m);
    if (m.name === 'Beacon') beacons.push(m);
    if (m.name === 'TrainWindow') { m.color.set(0x2a2218); m.emissiveIntensity = .5; }   // warm, not blown out
    if (m.map) m.map.anisotropy = 4; });
  const cars = [world.getObjectByName('TrainCar1'), world.getObjectByName('TrainCar2')];

  /* the route */
  const pts = route.points.map(p => new THREE.Vector3(...p));
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  const M = pts.length - 1, L = route.length;
  const U = route.stops.map(k => k / M), uNow = U[route.now];

  /* the glowing line between the rails: solid where it's built, dashed and drifting where it's still a plan */
  const lineU = { uColor: { value: new THREE.Color() }, uNow: { value: uNow }, uRide: { value: 0 }, uTime: { value: 0 }, uLen: { value: L }, uGlow: { value: 0 } };
  const lineMat = glow => new THREE.ShaderMaterial({ uniforms: { ...lineU, uGlow: { value: glow } }, transparent: true, depthWrite: false,
    blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending,
    vertexShader: 'varying float u; void main(){ u = uv.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform vec3 uColor; uniform float uNow, uRide, uTime, uLen, uGlow; varying float u;
      void main(){
        float plan = step(uNow + .004, u);
        float dash = step(.5, fract(u * uLen / 3. - uTime * .35));
        if (plan > .5 && dash > .5) discard;
        float rode = step(u, uRide);
        vec3 c = uColor * mix(mix(.75, 1.6, rode), 1.15, plan);
        float a = mix(1., .8, plan);
        if (uGlow > 0.) { a = mix(.22, .1, plan) * mix(.6, 1., rode); }
        gl_FragColor = vec4(c, a);
      }` });
  const lift = new THREE.Vector3(0, .08, 0);
  const lineCurve = new THREE.CatmullRomCurve3(pts.map(p => p.clone().add(lift)), false, 'centripetal');
  scene.add(new THREE.Mesh(new THREE.TubeGeometry(lineCurve, 900, .13, 6), lineMat(0)));
  scene.add(new THREE.Mesh(new THREE.TubeGeometry(lineCurve, 900, .6, 8), lineMat(1)));

  /* a sign over each station with its name: white for built stations, dashed outline for the plan */
  const signs = route.stations.map((st, i) => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 128;
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, fog: true, depthWrite: false }));
    sp.position.set(st.pos[0], st.pos[1] + 2.2, st.pos[2]); sp.scale.set(8, 2, 1); sp.center.set(.5, 0);
    scene.add(sp);
    return { c, tex, sp, i, built: st.built };
  });
  const drawSigns = () => {
    const col = '#' + accent('#ffb000').getHexString();
    signs.forEach(({ c, tex, i, built }) => {
      const x = c.getContext('2d'), name = (document.querySelector(`[data-t="s${i + 1}n"]`)?.textContent || '').toUpperCase();
      x.clearRect(0, 0, 512, 128);
      x.font = '800 44px Overpass, system-ui, sans-serif';
      const w = Math.min(500, x.measureText(name).width + 130), x0 = (512 - w) / 2;
      x.fillStyle = built ? 'rgba(6,8,14,.92)' : 'rgba(6,8,14,.55)';
      x.beginPath(); x.roundRect(x0, 14, w, 100, 50); x.fill();
      x.lineWidth = 5; x.strokeStyle = built ? 'rgba(255,255,255,.18)' : col; x.setLineDash(built ? [] : [12, 9]); x.stroke(); x.setLineDash([]);
      x.beginPath(); x.arc(x0 + 52, 64, 26, 0, Math.PI * 2); x.fillStyle = built ? '#fff' : 'rgba(0,0,0,0)'; x.fill();
      x.lineWidth = 9; x.strokeStyle = col; if (!built) x.setLineDash([8, 6]); x.stroke(); x.setLineDash([]);
      x.fillStyle = built ? '#05070d' : '#fff'; x.font = '900 28px Overpass, system-ui'; x.textAlign = 'center'; x.fillText(String(i + 1), x0 + 52, 74);
      x.textAlign = 'left'; x.fillStyle = '#f3f1ea'; x.font = '800 44px Overpass, system-ui, sans-serif'; x.fillText(name, x0 + 96, 80);
      tex.needsUpdate = true;
    });
  };

  const paint = () => {
    const a = accent('#ffb000');
    lineU.uColor.value.copy(a);
    accentMats.forEach(m => { m.color.copy(a); m.emissive.copy(a); });
    drawSigns(); S.kick();
  };
  paint();
  document.fonts?.ready.then(paint);
  on('accent', paint); on('theme', paint); on('brand', paint);

  /* scroll → where along the line we are. Between two stations the ride eases out and in, so each card has the
     train standing at its station while you read it. */
  const stops = [...document.querySelectorAll('.stop')], hero = document.getElementById('top'), end = document.getElementById('contact');
  const mapLinks = [...document.querySelectorAll('#map a')], mapEl = document.getElementById('map');
  const centre = el => el.offsetTop + el.offsetHeight / 2 - innerHeight / 2;
  let marks = [];
  const measure = () => { marks = stops.map(centre); };
  measure(); addEventListener('resize', measure); new ResizeObserver(measure).observe(document.body);

  function where() {
    const y = scrollY;
    const first = marks[0], last = marks[marks.length - 1];
    const intro = smooth(clamp(y / Math.max(1, first)));                         // hero → first station
    let u;
    if (y <= first) u = lerp(0, U[0], smooth(clamp((y - first * .35) / (first * .65))));
    else if (y >= last) u = U[U.length - 1];
    else {
      let i = 0; while (i < marks.length - 2 && y > marks[i + 1]) i++;
      const f = (y - marks[i]) / (marks[i + 1] - marks[i]);
      u = lerp(U[i], U[i + 1], smooth(clamp((f - .18) / .64)));
    }
    const outro = smooth(clamp((y - last) / Math.max(1, end.offsetTop - innerHeight * .2 - last)));
    let here = -1, best = 1e9;
    marks.forEach((m, i) => { const d = Math.abs(y - m); if (d < best) { best = d; here = i; } });
    if (best > innerHeight * .7) here = -1;
    return { u, intro, outro, here };
  }

  /* the camera rides behind and above the train (or the dashed line, past now), looking ahead */
  const P = new THREE.Vector3(), A = new THREE.Vector3(), T = new THREE.Vector3(), side = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const camPos = new THREE.Vector3(), camAim = new THREE.Vector3();
  const heroPos = new THREE.Vector3(), heroAim = new THREE.Vector3(), outPos = new THREE.Vector3(), outAim = new THREE.Vector3();
  const box = new THREE.Box3().setFromPoints(pts), mid = box.getCenter(new THREE.Vector3());
  let su = -1, lastHere = -2, sideT = 1, sideS = 1, first = true;
  const curPos = new THREE.Vector3(), curAim = new THREE.Vector3();
  const ahead = u => clamp(u, 0, 1);

  function placeCar(car, u) {
    curve.getPointAt(ahead(u), P); curve.getTangentAt(ahead(u), T);
    car.position.copy(P);
    const flat = T.clone(); flat.y = 0; flat.normalize();
    car.rotation.set(0, Math.atan2(-flat.z, flat.x), 0);
  }

  S.frame(S => {
    const w = where();
    su = su < 0 ? w.u : damp(su, w.u, reduced ? 20 : 5, S.dt);
    lineU.uTime.value = S.t; lineU.uRide.value = Math.min(su, uNow);

    // the train stops at "now": past it, it waits while the camera goes on along the plan
    const tu = Math.min(su, uNow);
    placeCar(cars[0], tu); placeCar(cars[1], tu - 12.4 / L);

    const back = (narrow() ? 38 : 34) / L, fwd = 14 / L;
    curve.getPointAt(ahead(su - back), P); curve.getPointAt(ahead(su + fwd), A); curve.getTangentAt(ahead(su), T);
    side.crossVectors(T, up).normalize();
    // the camera sits on the card's side, so the train shows opposite it; eased, so a card on the other side is a glide, not a cut
    if (w.here >= 0) sideT = stops[w.here].classList.contains('r') ? 1 : -1;
    sideS = damp(sideS, sideT, 1.6, S.dt);
    const card = sideS;
    const chase = P.clone().addScaledVector(side, (narrow() ? 4 : 12) * card + S.sm.x * 2).add(new THREE.Vector3(0, (narrow() ? 11 : 7.5) + S.sm.y * 1.5, 0));
    const aim = A.clone().add(new THREE.Vector3(0, narrow() ? -2 : 0, 0));

    // the opening shot: high over the city, looking down the line; the last: up over the crane at the goal
    heroPos.set(mid.x - 150 + S.sm.x * 8, 95 + S.sm.y * 5, mid.z + 160); heroAim.copy(mid).add(new THREE.Vector3(-20, 0, 0));
    curve.getPointAt(1, outAim);
    outPos.copy(outAim).add(new THREE.Vector3(-60 + S.sm.x * 6, 45, 70));
    camPos.copy(heroPos).lerp(chase, w.intro).lerp(outPos, w.outro);
    camAim.copy(heroAim).lerp(aim, w.intro).lerp(outAim, w.outro);
    // one last smoothing on what the camera does, so no input (a fast wheel flick, a resize) can make it snap
    const k = first ? 1 : 1 - Math.exp(-(reduced ? 12 : 5) * S.dt); first = false;
    curPos.lerp(camPos, k); curAim.lerp(camAim, k);
    camera.position.copy(curPos); camera.lookAt(curAim);

    beacons.forEach(m => { m.emissiveIntensity = .4 + 5.6 * (Math.sin(S.t * 3.2) > .55 ? 1 : 0); });
    signs.forEach(({ sp }, i) => { sp.material.opacity = U[i] <= su + .01 || i === w.here ? 1 : .55; });

    if (w.here !== lastHere) { lastHere = w.here; mapLinks.forEach((a, i) => a.classList.toggle('here', i === w.here)); }
    mapEl.classList.toggle('on', w.intro > .6 && w.outro < .5);
  });
  S.kick();
}
