/* Constellation: you stand on a hilltop at night. Each stop of the story is a star; scrolling turns your view (and
   the telescope) to the next one and draws the line to it. Stars still ahead are faint, joined by a dashed line.
   Hill, pines, telescope, lantern: Blender (tools/studio/build_sky.py). Written by Claude (Anthropic) for PHK Studio. */
import { THREE, stage, accent, on, clamp, lerp, smooth, damp, narrow, reduced, NOISE, dotTexture } from '../spec-3d.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

const S = stage(document.getElementById('gl'), { fov: 52, alpha: false, clear: '#04060d', maxDpr: 1.75 });
if (S) start(S);

async function start(S) {
  const { scene, camera } = S;
  camera.far = 2000; camera.updateProjectionMatrix();
  const draco = new DRACOLoader().setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/libs/draco/gltf/');
  const [info, gltf] = await Promise.all([fetch('sky.json').then(r => r.json()), new GLTFLoader().setDRACOLoader(draco).loadAsync('sky.glb?v=1')]);
  const eye = new THREE.Vector3(...info.eye);
  scene.fog = new THREE.FogExp2(0x0a0e1e, .0016);

  /* the sky: deep blue to black, a band of Milky Way, a faint glow where a town sits behind the ridges */
  const skyU = { uTime: { value: 0 } };
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, fog: false, depthWrite: false, uniforms: skyU,
    vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: NOISE + `varying vec3 d;
      float fbm(vec3 p){ float a = .5, s = 0.; for (int i = 0; i < 5; i++){ s += a * snoise(p); p *= 2.03; a *= .5; } return s; }
      void main(){
        float h = d.y;
        vec3 c = mix(vec3(.05,.07,.14), vec3(.008,.012,.03), smoothstep(-.02, .55, h));
        c += vec3(.16,.09,.08) * exp(-max(h, 0.) * 14.) * smoothstep(-.6, .4, -d.z);          // a town's glow, low on one side
        vec3 axis = normalize(vec3(.35, .55, -.75));                                            // the Milky Way band
        float band = exp(-pow(dot(d, axis) * 4.2, 2.));
        float dust = fbm(d * 3.5) * .5 + .5, lanes = smoothstep(.45, .75, fbm(d * 7. + 3.));
        c += band * (vec3(.10,.10,.16) * dust + vec3(.05,.04,.06) * fbm(d * 16.)) * (1. - lanes * .7) * smoothstep(-.05, .25, h);
        gl_FragColor = vec4(c, 1.);
      }` })));

  /* background stars, each twinkling on its own clock */
  {
    const n = 5200, pos = new Float32Array(n * 3), size = new Float32Array(n), ph = new Float32Array(n), tint = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const y = Math.random() * 1.02 - .02, a = Math.random() * Math.PI * 2, r = Math.sqrt(1 - y * y);
      pos.set([Math.cos(a) * r * 800, y * 800, Math.sin(a) * r * 800], i * 3);
      size[i] = Math.pow(Math.random(), 7) * 5 + .8; ph[i] = Math.random() * 6.28; tint[i] = Math.random();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('size', new THREE.BufferAttribute(size, 1));
    g.setAttribute('ph', new THREE.BufferAttribute(ph, 1)); g.setAttribute('tint', new THREE.BufferAttribute(tint, 1));
    scene.add(new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { ...skyU, uDpr: { value: S.renderer.getPixelRatio() } }, transparent: true, depthWrite: false, fog: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `attribute float size, ph, tint; uniform float uTime, uDpr; varying float a; varying vec3 col;
        void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv;
          float tw = .65 + .35 * sin(uTime * (1.2 + ph * .4) + ph * 9.);
          gl_PointSize = size * uDpr * (.8 + .2 * tw); a = tw * smoothstep(-.03, .08, normalize(position).y);
          col = mix(vec3(.75,.82,1.), vec3(1.,.88,.72), tint); }`,
      fragmentShader: `varying float a; varying vec3 col; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(col, a * smoothstep(.5, .0, d)); }` })));
  }

  /* the Blender hilltop, lit by a lantern and a little moonlight from behind */
  const world = gltf.scene; scene.add(world);
  scene.add(new THREE.HemisphereLight(0x33406a, 0x05060a, .55));
  const moon = new THREE.DirectionalLight(0x9fb2ff, .7); moon.position.set(-60, 50, 40); scene.add(moon);
  const lamp = new THREE.PointLight(0xffa860, 6, 9, 1.6); lamp.position.set(...info.lantern); scene.add(lamp);
  const tube = world.getObjectByName('TelescopeTube');

  /* the person's stars */
  const R = 320, dir = ([az, el]) => { const a = THREE.MathUtils.degToRad(az), e = THREE.MathUtils.degToRad(el);
    return new THREE.Vector3(Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a)); };   // looking along +X, +Z is to the right
  const SKY = window.SKY, NOW = 5;
  const dirs = SKY.map(dir), spots = dirs.map(d => eye.clone().addScaledVector(d, R));
  const glowTex = dotTexture(128);
  const stars = spots.map((p, i) => {
    const g = new THREE.Group(); g.position.copy(p); scene.add(g);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    const core = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, color: 0xffffff }));
    halo.scale.setScalar(26); core.scale.setScalar(7); g.add(halo, core);
    const c = document.createElement('canvas'); c.width = 512; c.height = 96;
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }));
    label.scale.set(76, 14, 1); label.center.set(.5, 1.25); g.add(label);
    return { g, halo, core, label, c, tex, lit: 0, i };
  });

  /* the lines between stars: a thin ribbon that always faces you, drawn as far as you've scrolled; dashed ahead */
  const segs = spots.slice(1).map((b, k) => {
    const a = spots[k], geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3));
    geo.setAttribute('ts', new THREE.BufferAttribute(new Float32Array([0, -1, 1, -1, 0, 1, 1, 1]), 2));
    geo.setIndex([0, 1, 2, 2, 1, 3]);
    const u = { uA: { value: a }, uB: { value: b }, uProg: { value: 0 }, uPlan: { value: k + 1 > NOW ? 1 : 0 }, uColor: { value: new THREE.Color() }, uLen: { value: a.distanceTo(b) }, uW: { value: .55 } };
    const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: `attribute vec2 ts; uniform vec3 uA, uB; uniform float uW; varying float t;
        void main(){ t = ts.x; vec3 p = mix(uA, uB, t); vec3 dir = normalize(uB - uA), toCam = normalize(cameraPosition - p);
          p += normalize(cross(dir, toCam)) * ts.y * uW; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
      fragmentShader: `uniform float uProg, uPlan, uLen; uniform vec3 uColor; varying float t;
        void main(){ if (t > uProg) discard; if (uPlan > .5 && fract(t * uLen / 7.) > .5) discard;
          float edge = smoothstep(0., .08, t) * smoothstep(1., .92, t);
          gl_FragColor = vec4(uColor, (uPlan > .5 ? .5 : .9) * edge); }` }));
    m.frustumCulled = false; scene.add(m);
    return u;
  });

  const drawLabels = () => stars.forEach(({ c, tex, i }) => {
    const x = c.getContext('2d'), name = (document.querySelector(`[data-t="s${i + 1}n"]`)?.textContent || '').toUpperCase();
    x.clearRect(0, 0, 512, 96); x.textAlign = 'center';
    x.font = '500 30px "IBM Plex Mono", monospace'; x.fillStyle = i > NOW ? 'rgba(238,240,246,.55)' : 'rgba(238,240,246,.92)';
    x.fillText(name.split('').join(String.fromCharCode(8202)), 256, 40);
    x.font = '500 22px "IBM Plex Mono", monospace'; x.fillStyle = 'rgba(170,177,195,.6)'; x.fillText(String(i + 1).padStart(2, '0'), 256, 76);
    tex.needsUpdate = true;
  });
  const paint = () => {
    const a = accent('#f5c46b');
    segs.forEach(u => u.uColor.value.copy(a));
    stars.forEach(s => s.halo.material.color.copy(a));
    drawLabels(); S.kick();
  };
  paint(); document.fonts?.ready.then(paint);
  on('accent', paint); on('theme', paint); on('brand', paint);

  /* scroll: same rhythm as the cards; between two stops the view eases out and in */
  const cards = [...document.querySelectorAll('.stop')], end = document.getElementById('contact');
  const chartEl = document.getElementById('chart'), chartLinks = [...document.querySelectorAll('#chartSvg a')];
  const centre = el => el.offsetTop + el.offsetHeight / 2 - innerHeight / 2;
  let marks = [];
  const measure = () => { marks = cards.map(centre); };
  measure(); addEventListener('resize', measure); new ResizeObserver(measure).observe(document.body);
  function where() {
    const y = scrollY, first = marks[0], last = marks[marks.length - 1];
    const intro = smooth(clamp(y / Math.max(1, first)));
    let f;                                             // a float stop index: 2.5 = halfway from star 3 to star 4
    if (y <= first) f = 0;
    else if (y >= last) f = marks.length - 1;
    else { let i = 0; while (i < marks.length - 2 && y > marks[i + 1]) i++; f = i + smooth(clamp(((y - marks[i]) / (marks[i + 1] - marks[i]) - .18) / .64)); }
    const outro = smooth(clamp((y - last) / Math.max(1, end.offsetTop - innerHeight * .25 - last)));
    let here = -1, best = 1e9; marks.forEach((m, i) => { const d = Math.abs(y - m); if (d < best) { best = d; here = i; } });
    if (best > innerHeight * .7) here = -1;
    return { f, intro, outro, here };
  }

  const look = new THREE.Vector3(), aimTube = new THREE.Vector3(), X = new THREE.Vector3(1, 0, 0), q = new THREE.Quaternion();
  const heroDir = dir([2, 9]), endDir = dir([0, 30]);
  let sf = -1, lastHere = -2, sideT = 1, sideS = 1, first = true;
  const lookS = new THREE.Vector3();
  const dirAt = f => { const i = Math.min(Math.floor(f), dirs.length - 2), t = f - i; return dirs[i].clone().lerp(dirs[i + 1], t).normalize(); };

  S.frame(S => {
    const w = where();
    sf = sf < 0 ? w.f : damp(sf, w.f, reduced ? 20 : 4.5, S.dt);
    skyU.uTime.value = S.t;

    // the view: from the hill out over the valley, up to the current star (set off to the side away from its card)
    if (w.here >= 0) sideT = cards[w.here].classList.contains('r') ? -1 : 1;   // eased, so a card on the other side is a glide, not a cut
    sideS = damp(sideS, sideT, 1.6, S.dt);
    const card = sideS;
    const toStar = dirAt(sf);
    const off = narrow() ? 0 : -THREE.MathUtils.degToRad(14) * card;
    const yawed = toStar.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), -off);
    yawed.y -= narrow() ? .24 : .18;                                       // look a little under it: the hill stays in frame
    look.copy(heroDir).lerp(yawed.normalize(), w.intro).lerp(endDir, w.outro).normalize();
    look.x += S.sm.x * .03; look.y += S.sm.y * .02;
    camera.position.copy(eye).add(new THREE.Vector3(0, 0, 0));
    camera.fov = lerp(52, narrow() ? 74 : 62, w.outro) + (narrow() ? 14 : 0); camera.updateProjectionMatrix();
    lookS.copy(first ? look : lookS.lerp(look, 1 - Math.exp(-(reduced ? 12 : 5) * S.dt)).normalize()); first = false;
    camera.lookAt(eye.clone().add(lookS));

    // the telescope follows the star you're on
    aimTube.copy(w.intro < .2 ? heroDir : toStar);
    q.setFromUnitVectors(X, aimTube); tube.quaternion.slerp(q, 1 - Math.exp(-3 * S.dt));

    // stars: lit once you've reached them; now pulses; ahead stays faint
    stars.forEach((s, i) => {
      const reached = i <= sf + .02 || w.outro > .3 ? 1 : 0;
      s.lit = damp(s.lit, i > NOW ? .25 : reached, 3, S.dt);
      const pulse = i === NOW ? 1 + .18 * Math.sin(S.t * 2.4) : 1;
      s.core.material.opacity = .25 + .75 * s.lit; s.core.scale.setScalar((4 + 4 * s.lit) * pulse);
      s.halo.material.opacity = .15 + .7 * s.lit; s.halo.scale.setScalar((14 + 18 * s.lit) * pulse);
      s.label.material.opacity = clamp(.35 + s.lit) * clamp(w.intro * 1.4);
    });
    // the lines draw from star to star as you go; at the end, the whole constellation
    segs.forEach((u, k) => { u.uProg.value = w.outro > .3 ? 1 : clamp(sf - k); });
    lamp.intensity = 6 + Math.sin(S.t * 7) * .4 + Math.sin(S.t * 13) * .25;

    if (w.here !== lastHere) { lastHere = w.here; chartLinks.forEach((a, i) => a.classList.toggle('here', i === w.here)); }
    chartEl.classList.toggle('on', w.intro > .6 && w.outro < .5);
  });
  S.kick();
}
