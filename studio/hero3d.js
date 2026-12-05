/* Studio hero: a night mountain drawn in contour lines, with a glowing run and a lamp riding down it. */
import { THREE, stage, clamp, damp, narrow, reduced, dotTexture } from './specs/spec-3d.js';

const hero = document.getElementById('top');
const S = stage(document.getElementById('heroGl'), { fov: 38, activeWhen: [hero], maxDpr: 1.5 });

if (S) {
  const { scene, camera } = S;

  // height of the land at (x, z): a ridge at the back falling toward the viewer
  const H = (x, z) => {
    let h = 7.5 * Math.exp(-((x - 5) ** 2) / 90 - ((z + 16) ** 2) / 120);           // main peak, back right
    h += 3.2 * Math.exp(-((x + 14) ** 2) / 60 - ((z + 12) ** 2) / 80);               // shoulder, back left
    h += 0.9 * Math.sin(x * 0.31 + 1.2) * Math.cos(z * 0.27) + 0.45 * Math.sin(x * 0.7 - z * 0.52);
    h += -z * 0.06;
    return h;
  };

  // terrain
  const W = 80, D = 56, geo = new THREE.PlaneGeometry(W, D, 220, 160);
  geo.rotateX(-Math.PI / 2); geo.translate(0, 0, -10);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, H(pos.getX(i), pos.getZ(i)));
  geo.computeVertexNormals();

  const U = { uTime: { value: 0 }, uLine: { value: new THREE.Color('#8fa6c0') }, uTrack: { value: new THREE.Color('#9ad6ff') }, uLamp: { value: new THREE.Vector3() } };
  const land = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false,
    vertexShader: `varying float vH; varying vec3 vW; varying float vD;
      void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vH=position.y;
        vec4 mv=viewMatrix*w; vD=-mv.z; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `uniform vec3 uLine,uTrack,uLamp; uniform float uTime; varying float vH; varying vec3 vW; varying float vD;
      float iso(float v){ float f=fract(v); float d=min(f,1.-f)/max(fwidth(v),1e-4); return 1.-clamp(d,0.,1.); }
      void main(){
        float k=vH*2.2;
        float minor=iso(k), major=iso(k/5.);
        float fade=smoothstep(70.,18.,vD)*smoothstep(2.,8.,vD);
        float lampGlow=exp(-distance(vW,uLamp)*.32);
        vec3 c=mix(uLine,uTrack,lampGlow*.8);
        float a=(minor*.3+major*.55)*fade + lampGlow*minor*.5;
        gl_FragColor=vec4(c,a);
        #include <colorspace_fragment>
      }`,
  }));
  scene.add(land);

  // the run: from the peak down toward the viewer, winding
  const pts = [[5, -17], [3.2, -13], [6.5, -9], [4, -5], [7.5, -1.5], [5.5, 2], [8.5, 5.5], [7, 9]]
    .map(([x, z]) => new THREE.Vector3(x, H(x, z) + 0.12, z));
  const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.5);
  // keep the tube on the ground between control points
  const N = 400, dense = curve.getSpacedPoints(N).map(p => new THREE.Vector3(p.x, H(p.x, p.z) + 0.12, p.z));
  const path = new THREE.CatmullRomCurve3(dense);
  const tubeGeo = new THREE.TubeGeometry(path, 600, 0.045, 8);
  const glowGeo = new THREE.TubeGeometry(path, 600, 0.28, 8);
  const tube = new THREE.Mesh(tubeGeo, new THREE.MeshBasicMaterial({ color: 0x9ad6ff }));
  const glow = new THREE.Mesh(glowGeo, new THREE.MeshBasicMaterial({ color: 0x9ad6ff, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false }));
  scene.add(tube, glow);
  const fullT = tubeGeo.index.count, fullG = glowGeo.index.count;

  // the lamp
  const lamp = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTexture(), color: 0xffb44d, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  lamp.scale.setScalar(2.4);
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffd9a0 }));
  scene.add(lamp, core);

  // faint stars
  const sg = new THREE.BufferGeometry(), sp = [];
  for (let i = 0; i < 500; i++) sp.push((Math.random() - 0.5) * 160, 12 + Math.random() * 40, -40 - Math.random() * 40);
  sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xbcd3ec, size: 0.22, transparent: true, opacity: 0.55, depthWrite: false })));

  const look = new THREE.Vector3();
  let u = 0;
  S.frame(({ t, dt, sm }) => {
    U.uTime.value = t;
    const wide = !narrow();
    // draw the run in over the first seconds
    const draw = reduced ? 1 : clamp((t - 0.3) / 2.6);
    const e = 1 - Math.pow(1 - draw, 3);
    tubeGeo.setDrawRange(0, Math.floor(fullT * e / 3) * 3);
    glowGeo.setDrawRange(0, Math.floor(fullG * e / 3) * 3);
    // lamp rides the run once it's drawn, then loops
    if (draw >= 1) u = (u + dt * (reduced ? 0 : 0.055)) % 1; else u = e;
    const p = path.getPointAt(Math.min(u, 0.999));
    core.position.copy(p).y += 0.18; lamp.position.copy(core.position);
    lamp.material.opacity = 0.75 + 0.25 * Math.sin(t * 6);
    U.uLamp.value.copy(p);

    const sy = clamp(scrollY / Math.max(1, hero.offsetHeight));
    const cx = wide ? -2 : 4, cz = wide ? 22 : 26;
    camera.position.x = damp(camera.position.x, cx + sm.x * 2.2, 2.5, dt);
    camera.position.y = damp(camera.position.y, 10 - sm.y * 1.2 + sy * 4, 2.5, dt);
    camera.position.z = cz;
    look.set(wide ? 2 : 5, 1.5, -6);
    camera.lookAt(look);
  });
  S.onResize((w, h) => camera.setViewOffset(w, h, narrow() ? 0 : -w * 0.12, narrow() ? -h * 0.12 : 0, w, h));
}
