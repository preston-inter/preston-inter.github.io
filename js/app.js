try{ await Promise.race([Promise.all(['400','600','700','800'].map(w=>document.fonts.load(w+' 40px Manrope'))),new Promise(r=>setTimeout(r,2500))]); }catch(e){}
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
const NS='http://www.w3.org/2000/svg';
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const el=(n,a={},p)=>{const e=document.createElementNS(NS,n);for(const k in a)e.setAttribute(k,a[k]);if(p)p.append(e);return e};
const txt=(p,x,y,s,cls='lab',anchor)=>{const t=el('text',{x,y,class:cls},p); if(anchor)t.setAttribute('text-anchor',anchor); t.textContent=s; return t;};
function rng(seed){return()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const r=rng(21);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), lerp=(a,b,t)=>a+(b-a)*t, ss=t=>t*t*(3-2*t);

/* ---------- essays (reader) ---------- */
const ESSAYS=await (await fetch('content/essays.json')).json();

/* ---------- stops ---------- */
const PHOTOS=['DSC01665','DSC01462','DSC01692','DSC01389','DSC01680','DSC01022','DSC01690','DSC01406','DSC01663'];
const CASES={};
const DRAFT=new URLSearchParams(location.search).has('draft');   // ?draft previews the editor's unsaved draft
const CHECKPOINTS=await (await fetch(DRAFT?'content/draft/checkpoints.json':'content/checkpoints.json',{cache:'no-cache'})).json();
const SID_FOG=(CHECKPOINTS.find(c=>c.scene==='fog'&&c.status!=='goal')||{}).id;
// detail pages: a checkpoint, or a project nested inside one, can each have a page (content/pages/<page>.html)
{ const want=new Set(); for(const c of CHECKPOINTS){ if(c.page) want.add(c.page); for(const pr of c.projects||[]) if(pr.page) want.add(pr.page); }
  await Promise.all([...want].map(async k=>{ let r=DRAFT?await fetch('content/draft/pages/'+k+'.html'):null; if(!r||!r.ok) r=await fetch('content/pages/'+k+'.html'); if(r.ok) CASES[k]=await r.text(); })); }
// the checkpoint list (content/checkpoints.json) in the shape the scene code uses
const essayRow=k=>`<button class="essay" data-essay="${k}"><div class="tag${ESSAYS[k].own?' own':''}">${ESSAYS[k].tag} · ${ESSAYS[k].status}</div><div class="t">${ESSAYS[k].t}<span>READ →</span></div></button>`;
const projRow=pr=>{ const tag=pr.url?'a':pr.page?'button':'div', at=pr.url?` href="${pr.url}"${/^https?:/.test(pr.url)?' target="_blank" rel="noopener"':''}`:pr.page?` data-page="${pr.page}"`:'';
  return `<${tag} class="essay proj${pr.page||pr.url?'':' soon'}"${at}>${pr.img?`<img class="pi" data-src="${pr.img}" alt="">`:''}<div class="tag">${pr.kicker||'Project'}${pr.status?' · '+pr.status:''}</div><div class="t">${pr.title}<span>${pr.url?'VISIT →':pr.page?'OPEN →':''}</span></div>${pr.text?`<div class="pt">${pr.text}</div>`:''}</${tag}>`; };
const STOPS=CHECKPOINTS.map((c,i)=>({id:c.id, n:String(i+1).padStart(2,'0'), side:c.side, k:(c.icon?`<img src="${c.icon}" alt="">`:'')+c.kicker, t:c.title, p:c.text, m:c.tags||[],
  d:(c.essays||[]).map(essayRow).join('')+(c.projects||[]).map(projRow).join('')+(c.details||''), case:CASES[c.page]?c.page:undefined, caseLabel:(c.pageLabel||'Open case study').toUpperCase(), goal:c.status==='goal'||undefined, focus:c.id===SID_FOG||undefined, shots:c.scene==='photos'||undefined, essays:!!(c.essays&&c.essays.length), group:c.group||''}));
const S=id=>STOPS.find(s=>s.id===id);

/* ---------- route ---------- */
/* ---------- route: built from the checkpoint list ----------
   Each stretch of the run is a segment, drawn at the place it was first designed and
   shifted down to wherever its checkpoint falls in the list. Scenery segments (iMac,
   chart ridge, flight, kicker, rail + focus fog) each belong to one checkpoint and move
   with it; checkpoints without scenery get a plain run. Goals are spaced along the climb. */
const START=[1200,260];
const CH0={x0:440,x1:1960,y0:2720,y1:3130}, chartY=t=>CH0.y1-70 - t*230 + 38*Math.sin(t*14) + 18*Math.sin(t*31+1);
const SEGS={
 'run-a':{y0:260, pts:[[1150,560],[900,860],[700,1150]]},
 imac:{y0:1150, pts:[[780,1330],[1150,1380],[1000,1620],[900,1860],[1040,2040],[1150,2080],[1850,2080],[1990,2140],[2060,2260],[1820,2380]]},
 ridge:{y0:2380, pts:[[1200,2440],[760,2480],[360,2620],[330,2860]], chart:true},
 'run-b':{y0:chartY(1), pts:[[2130,2990],[2060,3320],[1620,3560],[1250,3640]]},
 flight:{y0:3640, pts:[[800,3680],[420,3740],[270,3980],[300,4230],[480,4330],[1210,4330],[1940,4330]]},
 kicker:{y0:4330, pts:[[2110,4520],[1990,4690],[1300,4760],[1000,4880],[900,4960]]},
 fog:{y0:4960, pts:[[780,5060],[780,5560],[930,5640]], fogTurns:true},
 'run-c':{y0:6230, pts:[[1390,6360],[1150,6470],[800,6520],[700,6650]]},
 lodge:{y0:6650, pts:[[640,6780],[880,7010],[1200,7180]]},
};
const SCENERY=['imac','ridge','flight','kicker','fog'], RUNS=['run-a','run-b','run-c'];
const DESC=CHECKPOINTS.filter(c=>c.status!=='goal'), GOALS=CHECKPOINTS.filter(c=>c.status==='goal');
{ const ni=DESC.findIndex(c=>c.status==='now'); if(ni>=0&&ni!==DESC.length-1) DESC.push(DESC.splice(ni,1)[0]); }
const SID={};   // scene -> the checkpoint id that carries it
for(const c of DESC){ const k=c.status==='now'?'lodge':c.scene; if(SEGS[k]&&!RUNS.includes(k)&&!SID[k]) SID[k]=c.id; }
for(const k of SCENERY) if(!SID[k]){ const c=DESC.find(c=>c.status!=='now'&&!Object.values(SID).includes(c.id)); if(c) SID[k]=c.id; }   // every piece of scenery needs a home
const W=[], stopAt={}, chartPts=[], OFF={}; let iNow=0;
const P=(x,y,id)=>{W.push([x,y]); if(id) stopAt[id]=[x,y];};
P(...START);
{ let cur=START.slice(), runN=0;
  for(const c of DESC){
    let key=Object.keys(SID).find(k=>SID[k]===c.id) || RUNS[runN++%3];
    const sg=SEGS[key], oy=cur[1]-sg.y0; if(!RUNS.includes(key)) OFF[key]=oy;
    const f=sg.pts[0]; if(Math.abs(f[0]-cur[0])>650) P((f[0]+cur[0])/2, (cur[1]+f[1]+oy)/2);   // ease long traverses between stretches
    const last=sg.chart||sg.fogTurns?-1:sg.pts.length-1;
    sg.pts.forEach((p,i)=>P(p[0],p[1]+oy,i===last?c.id:null));
    if(sg.chart) for(let i=0;i<=26;i++){ const t=i/26, x=CH0.x0+(CH0.x1-CH0.x0)*t, y=chartY(t)+oy; P(x,y,i===26?c.id:null); chartPts.push([x,y]); }
    if(sg.fogTurns){ // uneven turns into the focus stop: never the same twice
      let y=5700+oy; const amps=[150,90,190,110,60,170,80]; const gaps=[70,48,86,56,40,74,62]; amps.forEach((a,i)=>{ P(1240+(i%2?1:-1)*a + (r()-.5)*30, y); y+=gaps[i]; });
      P(1240,6230+oy,c.id); }
    if(c.status==='now') iNow=W.length-1;
    cur=stopAt[c.id].slice(); } }
const DN=OFF.lodge||0, O=k=>OFF[k]||0;   // DN: how much longer the run is than the original
const WW=2400, WH=9300+DN, FALL_END=[1200,7150+DN];
const SCR={x0:900,x1:2100,y0:1500+O('imac'),y1:2240+O('imac')}, NOTCH=[1500,1500+O('imac')];
const CH={x0:CH0.x0,x1:CH0.x1,y0:CH0.y0+O('ridge'),y1:CH0.y1+O('ridge')};
const OTT=[480,4330+O('flight')], RUH=[1940,4330+O('flight')];
const C=[(OTT[0]+RUH[0])/2, 3830+O('flight')];
// the future: the climb, with the goals spaced along it
{ const CL=[[1700,7330],[2300,7420],[2800,7300],[3080,7080,1],[3250,6880],[3450,6680,1],[3600,6480],[3720,6260,1],[3800,6080],[3880,5920,1],[3900,5860]].map(p=>[p[0],p[1]+DN,p[2]]);
  if(GOALS.length===4){ let k=0; CL.forEach(p=>P(p[0],p[1],p[2]?GOALS[k++].id:null)); }
  else { const arc=[0]; for(let i=1;i<CL.length;i++) arc.push(arc[i-1]+Math.hypot(CL[i][0]-CL[i-1][0],CL[i][1]-CL[i-1][1]));
    const at=a=>{ let i=1; while(i<CL.length-1&&arc[i]<a) i++; const t=(a-arc[i-1])/(arc[i]-arc[i-1]); return [lerp(CL[i-1][0],CL[i][0],t),lerp(CL[i-1][1],CL[i][1],t)]; };
    const a0=arc[3], a1=arc[9], n=GOALS.length, items=CL.map((p,i)=>({a:arc[i],p,id:null})).filter(q=>!q.p[2]);
    GOALS.forEach((g,j)=>{ const a=n===1?a1:a0+(a1-a0)*j/(n-1); items.push({a,p:at(a),id:g.id}); });
    items.sort((x,y)=>x.a-y.a).forEach(q=>P(q.p[0],q.p[1],q.id)); } }
/* ---------- case studies ---------- */

const caseEl=document.getElementById('case'), caseBody=document.getElementById('caseBody');
const caseX=document.createElement('button'); caseX.className='cx'; caseX.textContent='BACK TO THE LINE ✕'; caseX.style.display='none'; document.body.append(caseX);
const caseStack=[];
function openCase(k,nested){ if(!CASES[k]) return; if(!nested) caseStack.length=0; caseStack.push(k); caseBody.innerHTML=CASES[k]; caseX.textContent=caseStack.length>1?'← BACK':'BACK TO THE LINE ✕';
  caseBody.querySelectorAll('[data-page]').forEach(b=>b.onclick=e=>{ e.preventDefault(); openCase(b.dataset.page,true); });
  { const secs=[...caseBody.querySelectorAll('[data-nav]')]; caseEl.onscroll=null; if(secs.length>1){ const nav=document.createElement('nav'); nav.className='c-nav';
    nav.innerHTML=secs.map((x,j)=>`<button data-j="${j}">${x.dataset.nav}</button>`).join('');
    nav.querySelectorAll('button').forEach(b=>b.onclick=()=>secs[+b.dataset.j].scrollIntoView({behavior:'smooth',block:'start'}));
    (caseBody.querySelector('.c-stats')||caseBody.querySelector('.c-hero')||caseBody.firstElementChild).after(nav);
    const btns=[...nav.children]; caseEl.onscroll=()=>{ let a=0; secs.forEach((x,j)=>{ if(x.getBoundingClientRect().top<160) a=j; }); if(caseEl.scrollTop+caseEl.clientHeight>=caseEl.scrollHeight-4) a=secs.length-1; btns.forEach((b,j)=>b.classList.toggle('on',j===a)); }; caseEl.onscroll(); } } caseEl.scrollTop=0; caseEl.classList.add('on'); caseX.style.display='block'; document.documentElement.style.overflow='hidden'; }
function closeCase(){ if(caseStack.length>1){ caseStack.pop(); const k=caseStack.pop(); return openCase(k,true); } caseStack.length=0; caseEl.classList.remove('on'); caseX.style.display='none'; document.documentElement.style.overflow=''; }
caseX.onclick=closeCase; addEventListener('keydown',e=>{ if(e.key==='Escape') closeCase(); });

/* ================= live 3D: a trail map you ski down (v8) ================= */
/* reader */
const reader=document.getElementById('reader'), rb=document.getElementById('readerBody');
function openReader(k){const e=ESSAYS[k]; const K=Object.keys(ESSAYS), ix=K.indexOf(k), pv=K[(ix+K.length-1)%K.length], nx=K[(ix+1)%K.length];
  rb.innerHTML=`<div class="rk" style="color:${e.own?'var(--lamp)':'var(--track)'}">${e.tag} · ${e.status}</div><h2>${e.t}</h2>${e.dek?`<p class="dek">${e.dek}</p>`:''}${e.ans?`<div class="ans"><span>Short answer</span>${e.ans}</div>`:''}${e.body}<h4>Economics I used</h4><div class="chips">${e.chips.map(c=>`<span>${c}</span>`).join('')}</div><div class="note">${e.note}</div>
   <nav class="rnav"><button data-e="${pv}">← ${ESSAYS[pv].t}</button><button data-e="${nx}">${ESSAYS[nx].t} →</button></nav>`;
  rb.querySelectorAll('.rnav button').forEach(b=>b.onclick=()=>openReader(b.dataset.e)); rb.closest('.doc').scrollTop=0; reader.classList.add('on');}
const closeReader=()=>reader.classList.remove('on');
document.getElementById('readerX').onclick=closeReader; reader.onclick=e=>{if(e.target===reader)closeReader();}; addEventListener('keydown',e=>{if(e.key==='Escape')closeReader();});
{ const art=s=>`<article id="l-${s.id}"><div class="ak">${s.n} · ${s.k.replace(/<img[^>]*>/,'')}</div><h2>${s.t}</h2><p class="lp">${s.p}</p><div class="lm">${s.m.join(' · ')}</div><div class="detail">${s.d}</div>${s.case?`<button class="more case" data-case="${s.case}">${s.caseLabel}</button>`:''}</article>`;
  const G=[]; STOPS.filter(s=>!s.goal).forEach(s=>{ const g=s.group||'More'; let e=G.find(x=>x[0]===g); if(!e) G.push(e=[g,[]]); e[1].push(s.id); });
  const goals=STOPS.filter(s=>s.goal);
  const goalsArt=`<article id="l-goals" class="goals"><div class="ak">${goals.length?goals[0].n+(goals.length>1?"–"+goals[goals.length-1].n:""):""} · The plan</div><h2>Where the line goes.</h2><p class="lp">The dashed part of the route. A plan, not a promise.</p><div class="detail"><ul>${goals.map(g=>`<li class="row"><span>${g.k}</span><span><b>${g.t}</b>${g.p}</span></li>`).join('')}</ul></div></article>`;
  document.getElementById('listIn').innerHTML=`<header class="lhead"><div class="kick">High school student · Builder · Photographer · Future economist</div><h1>Preston Hawkins Kavanagh</h1><p class="lede">I grew up in a small town outside Ottawa and live in Riyadh now. I build software, write about economics and shoot sports, and I’m heading toward international economics and policy. This is the plain reading version of the mountain.</p><nav class="toc">${G.map(([g,ids])=>`<button data-go="l-${ids[0]}">${g}</button>`).join('')}<button data-go="l-contact">Contact</button></nav></header>`+G.map(([g,ids])=>`<div class="grp">${g}</div>`+ids.map(id=>art(S(id))).join('')+(g==='Now and next'?goalsArt:'')).join(''); }
document.querySelectorAll('#list [data-case]').forEach(b=>b.onclick=()=>openCase(b.dataset.case));
document.querySelectorAll('#list .detail [data-page]').forEach(b=>b.onclick=()=>openCase(b.dataset.page));
document.querySelectorAll('#list [data-essay]').forEach(b=>b.onclick=()=>openReader(b.dataset.essay));
const list=document.getElementById('list'), lb=document.getElementById('listBtn');
document.getElementById('listIn').insertAdjacentHTML('beforeend','<div class="grp">Contact</div><article id="l-contact"><h2>Find me here.</h2><p class="lp">No public email yet. Message me on Instagram, or find the projects below.</p><div class="links" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:8px;margin-top:10px">'+[...document.querySelectorAll('#end .links a')].map(a=>a.outerHTML).join('')+'</div></article>');
document.querySelectorAll('#list [data-go]').forEach(b=>b.onclick=()=>document.getElementById(b.dataset.go).scrollIntoView({behavior:'smooth'}));
document.getElementById('endTop').onclick=()=>scrollTo({top:0,behavior:reduce?'auto':'smooth'});
const setList=on=>{ list.classList.toggle('on',on); lb.classList.toggle('on',on); lb.textContent=on?'← BACK TO THE LINE':'LIST VIEW'; };
lb.onclick=()=>setList(!list.classList.contains('on'));
addEventListener('keydown',e=>{ if(e.key==='Escape'&&list.classList.contains('on')&&!document.querySelector('#case.on,#reader.on')) setList(false); },true);

/* no WebGL (or it fails to start): the plain list is the whole site */
const NO3D=(()=>{ if(document.documentElement.classList.contains('no-3d')) return true; try{ const c=document.createElement('canvas'); return !(c.getContext('webgl2')||c.getContext('webgl')); }catch(e){ return true; } })();
const goPlain=()=>{ document.documentElement.classList.add('no-3d'); document.getElementById('loading')?.remove(); setList(true); document.querySelectorAll('img[data-src]').forEach(i=>{i.src=i.dataset.src;}); };
if(NO3D){ goPlain(); await new Promise(()=>{}); }
const tick=()=>new Promise(r=>setTimeout(r,0));   /* yield between build steps so no single task blocks for long */
const canvas=document.getElementById('gl');
let renderer; try{ renderer=new THREE.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance'}); }catch(e){ goPlain(); await new Promise(()=>{}); }
let DPR_MAX=Math.min(devicePixelRatio,1.5), dpr=Math.min(devicePixelRatio,1.25); renderer.setPixelRatio(dpr); renderer.setSize(innerWidth,innerHeight);
renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFShadowMap;
renderer.toneMapping=THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=1.3; renderer.outputColorSpace=THREE.SRGBColorSpace;
const scene=new THREE.Scene(); scene.background=new THREE.Color('#060a12');
const FOG0=0.012; scene.fog=new THREE.FogExp2(0x060a12,FOG0);
const camera=new THREE.PerspectiveCamera(42,innerWidth/innerHeight,0.1,900);
const composer=new EffectComposer(renderer); composer.addPass(new RenderPass(scene,camera)); const bloom=new UnrealBloomPass(new THREE.Vector2(innerWidth/4,innerHeight/4),.38,.55,.93);
{ const _bs=bloom.setSize.bind(bloom); bloom.setSize=(w,h)=>_bs(Math.max(2,w/2),Math.max(2,h/2)); } composer.addPass(bloom); composer.addPass(new OutputPass());
// the headlamp vignette, drawn in the GPU instead of as a full-screen CSS gradient repainted every frame
const veilPass=new ShaderPass({uniforms:{tDiffuse:{value:null},uRes:{value:new THREE.Vector2(innerWidth,innerHeight)},uP:{value:new THREE.Vector2()},uB:{value:new THREE.Vector2()},uR:{value:300},uO:{value:1}},
  vertexShader:'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader:'uniform sampler2D tDiffuse; uniform vec2 uRes,uP,uB; uniform float uR,uO; varying vec2 vUv; void main(){ vec4 c=texture2D(tDiffuse,vUv); vec2 q=vec2(vUv.x,1.-vUv.y)*uRes; float a1=.38*clamp((length(q-uB)/(uR*1.1)-.45)/.55,0.,1.); float a2=.42*clamp((length(q-uP)/uR-.45)/.55,0.,1.); float a=(1.-(1.-a1)*(1.-a2))*uO; gl_FragColor=vec4(mix(c.rgb,vec3(.008,.016,.03),a),c.a); }'});
composer.addPass(veilPass);
const VU=veilPass.uniforms, veilSet=(k,v)=>{ const n=parseFloat(v); VU.uRes.value.set(innerWidth,innerHeight); if(k==='--x') VU.uP.value.x=n; else if(k==='--y') VU.uP.value.y=n; else if(k==='--bx') VU.uB.value.x=n; else if(k==='--by') VU.uB.value.y=n; else if(k==='--r') VU.uR.value=n; else if(k==='--o') VU.uO.value=n; };
const GLOWS=[], localGlow=new THREE.PointLight(0xffffff,0,15,1.5); scene.add(localGlow);

const hemi=new THREE.HemisphereLight(0x6f88b8,0x05070b,0.2); scene.add(hemi);
const moon=new THREE.DirectionalLight(0xbcd0ff,.3); moon.castShadow=true; moon.shadow.mapSize.set(1024,1024);
Object.assign(moon.shadow.camera,{left:-30,right:30,top:30,bottom:-30,near:1,far:220}); moon.shadow.bias=-0.0004; moon.shadow.normalBias=0.04;
scene.add(moon,moon.target);
const LX=px=>(px-1200)/100, LZ=py=>py/100, PX=x=>x*100+1200, PY=z=>z*100;
const sm=(a,b,t)=>{t=clamp((t-a)/(b-a),0,1);return t*t*(3-2*t);};
const easeIO=t=>t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;

await tick();
/* ---------- the land ---------- */
// AutoTrade: the equity curve is a natural ridge you ride along
const CHX0=CH.x0-40, CHX1=CH.x1+40, CHY0=CH.y0-260, CHY1=CH.y1+260;
function chartRidge(px,py){
  if(px<CHX0-300||px>CHX1+300||py<CHY0||py>CHY1) return 0;
  let best=1e9, eq=0;
  for(let i=0;i<chartPts.length-1;i++){ const [ax,ay]=chartPts[i],[bx,by]=chartPts[i+1]; const vx=bx-ax, vy=by-ay; const t=clamp(((px-ax)*vx+(py-ay)*vy)/(vx*vx+vy*vy),0,1);
    const qx=ax+vx*t, qy=ay+vy*t, d=Math.hypot(px-qx,py-qy); if(d<best){best=d; eq=(CH.y1-qy)/100;} }
  const ends=sm(CH.x0-260,CH.x0+60,px)*(1-sm(CH.x1-60,CH.x1+260,px));
  return (.5+Math.max(0,eq)*.85)*Math.exp(-((best/150)**2))*ends;
}
function shape(px,py){
  const dx=(px-1200)/100;
  let t=1-(py+400)/(7900+DN), h;
  if(t>1) h=44-Math.pow((-(py+400))/100,2)*.4; else h=44*Math.pow(clamp(t,0,1),1.1);
  h*=1-.5*Math.pow(Math.min(Math.abs(dx)/27,1.5),2);
  h=Math.max(h,0);
  h=Math.max(h,peakH(px,py));
  h=Math.max(h,32*Math.exp(-(((px+2700)/1300)**2+((py-2200)/2600)**2)));
  { const of=O('flight'); h-=2.6*Math.exp(-(((px-1210)/240)**2))*sm(3700+of,4050+of,py)*(1-sm(4420+of,4620+of,py)); }   // gully under the big jump
  return h;
}
const hash2=(i,j)=>{ const h=Math.sin(i*127.1+j*311.7)*43758.5453; return h-Math.floor(h); };
const vnoise=(x,y)=>{ const i=Math.floor(x), j=Math.floor(y), fx=x-i, fy=y-j, ux=fx*fx*(3-2*fx), uy=fy*fy*(3-2*fy);
  return lerp(lerp(hash2(i,j),hash2(i+1,j),ux),lerp(hash2(i,j+1),hash2(i+1,j+1),ux),uy)*2-1; };
function peakH(px,py){ py-=DN; const dx=(px-3900)/1350, dy=(py-5900)/1700, r2=dx*dx+dy*dy, e=Math.exp(-r2);
  const sh1=Math.exp(-(((px-3250)/700)**2+((py-6250)/800)**2)), sh2=Math.exp(-(((px-4550)/650)**2+((py-6350)/900)**2));
  const base=Math.max(36*Math.pow(e,1.25), 23*sh1, 19*sh2), env=Math.max(e,sh1*.8,sh2*.8); if(env<.01) return 0;
  let pk=base; const rn=1-Math.abs(vnoise(px/260+11,py/260+4)), rn2=1-Math.abs(vnoise(px/110+3,py/110+17)), rn3=1-Math.abs(vnoise(px/48+9,py/48+2));
  pk+=(rn*rn*6+rn2*rn2*2.6+rn3*rn3*1.4+1.4*vnoise(px/70,py/70))*sm(.03,.4,env);
  pk+=3.5*Math.exp(-((((px-3900)-(py-5900)*.55)/110)**2))*sm(.2,.75,e);   // knife ridge off the summit
  const TB=2.2, tt=pk/TB, fl=Math.floor(tt), fr=tt-fl; pk=lerp(pk, TB*(fl+sm(.35,.85,fr)), .65*sm(.06,.4,env));   // rock bands, snowy ledges
  return pk; }
const noise=(px,py)=>1.1*vnoise(px/900,py/900)+.45*vnoise(px/380+7,py/380+3)+.12*vnoise(px/160+2,py/160+9);
function H(px,py){ const s=shape(px,py); return s+noise(px,py)*(s>1?1:.3)+chartRidge(px,py); }
const heightAt=(x,z)=>H(PX(x),PY(z));

{ // terrain: smooth shaded, fine grid
  const X0=-48,X1=52,Z0=-20,Z1=102+Math.ceil(DN/100),S=.5; const nx=Math.round((X1-X0)/S), nz=Math.round((Z1-Z0)/S);
  const pos=new Float32Array((nx+1)*(nz+1)*3), idx=[];
  for(let j=0;j<=nz;j++) for(let i=0;i<=nx;i++){ const x=X0+i*S, z=Z0+j*S, k=(j*(nx+1)+i)*3; pos[k]=x; pos[k+1]=heightAt(x,z); pos[k+2]=z; }
  for(let j=0;j<nz;j++) for(let i=0;i<nx;i++){ const a=j*(nx+1)+i, b=a+1, c=a+nx+2, d=a+nx+1; idx.push(a,d,b, b,d,c); }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.BufferAttribute(pos,3)); g.setIndex(idx); g.computeVertexNormals();
  const nrm=g.attributes.normal, col=new Float32Array(pos.length);
  for(let v=0;v<pos.length/3;v++){ const ny=nrm.getY(v), hy=pos[v*3+1]; const rock=Math.max(sm(.66,.48,ny), sm(.78,.64,ny)*sm(30,40,hy)), valley=sm(5,0,hy);
    const pxv=PX(pos[v*3]), pyv=PY(pos[v*3+2]); const onPk=sm(.05,.4,Math.exp(-(((pxv-3900)/1350)**2+((pyv-DN-5900)/1700)**2))); const patch=sm(.15,.55,vnoise(pxv/90+5,pyv/90+1)); const rock2=rock*(1-.55*patch*onPk*sm(.5,.62,ny)); const sn=[.86,.9,.96], rk=[.22+.06*onPk*vnoise(pxv/40,pyv/40),.23+.04*onPk,.27]; col[v*3]=sn[0]*(1-rock2)+rk[0]*rock2-valley*.05; col[v*3+1]=sn[1]*(1-rock2)+rk[1]*rock2-valley*.02; col[v*3+2]=sn[2]*(1-rock2)+rk[2]*rock2; }
  g.setAttribute('color',new THREE.BufferAttribute(col,3));
  const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.9})); m.receiveShadow=true; scene.add(m);
}
{ const g=new THREE.Group(); const mat=new THREE.MeshStandardMaterial({color:0x1b2638,flatShading:true,roughness:1});
  [[-95,-120,70,60],[-20,-170,90,80],[70,-140,80,66],[140,-60,70,52],[-150,-30,60,50],[120,40,55,40],[-120,60,50,36]].forEach(([x,z,r,h],i)=>{ const c=new THREE.Mesh(new THREE.ConeGeometry(r,h,7,1),mat); c.position.set(x,h/2-6,z); c.rotation.y=i; g.add(c); }); scene.add(g); }
{ const n=1400, p=new Float32Array(n*3); for(let i=0;i<n;i++){ const th=Math.random()*Math.PI*2, ph=Math.random()*Math.PI*.42; const R=600; p[i*3]=R*Math.sin(ph)*Math.cos(th); p[i*3+1]=R*Math.cos(ph)+40; p[i*3+2]=R*Math.sin(ph)*Math.sin(th)-150; }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.BufferAttribute(p,3)); scene.add(new THREE.Points(g,new THREE.PointsMaterial({color:0xcfe0ff,size:1.4,sizeAttenuation:false,fog:false,transparent:true,opacity:.8}))); }

await tick();
/* ---------- the line ---------- */
const flat=new THREE.CatmullRomCurve3(W.map(([x,y])=>new THREE.Vector3(LX(x),0,LZ(y))),false,'centripetal');
const NSMP=2600, flatPts=flat.getSpacedPoints(NSMP), NP=flatPts.length;
const nearestIdx=(x,z,from=0,to=NP-1)=>{let b=from,bd=1e12; for(let i=from;i<=to;i++){const p=flatPts[i]; const d=(p.x-x)**2+(p.z-z)**2; if(d<bd){bd=d;b=i}} return b;};
const idxPx=(px,py,from,to)=>nearestIdx(LX(px),LZ(py),from,to);
const straighten=(a,b)=>{ const A=flatPts[a].clone(), B=flatPts[b].clone(); for(let i=a;i<=b;i++) flatPts[i]=A.clone().lerp(B,(i-a)/(b-a)); };
const iNowS=idxPx(...W[iNow]);
// features, each straight so the skier rides them cleanly
const F={};
F.deck0=idxPx(1150,2080+O('imac')); F.deck1=idxPx(1850,2080+O('imac')); straighten(F.deck0-24,F.deck1+10);
F.jLip=idxPx(...OTT); F.jLand=idxPx(...RUH); F.j0=F.jLip-34; straighten(F.j0-8,F.jLand+6);
F.k0=idxPx(1920,4702+O('kicker')); F.kLip=F.k0+26; F.kLand=F.kLip+46; straighten(F.k0-6,F.kLand+8);
F.r0=idxPx(780,5270+O('fog')); F.r1=idxPx(780,5510+O('fog')); straighten(F.r0-24,F.r1+10);
const g0=flatPts.map(p=>heightAt(p.x,p.z));
// base line: the snow, smoothed so the skier glides instead of bumping
let y=g0.map(v=>v+.1);
const smooth=(arr,w)=>arr.map((_,i)=>{let s=0,n=0; for(let k=-w;k<=w;k++){const j=clamp(i+k,0,NP-1); const wt=Math.exp(-(k*k)/(w*w*.5)); s+=arr[j]*wt; n+=wt;} return s/n;});
y=smooth(y,9).map((v,i)=>Math.max(v,g0[i]+.08)); y=smooth(y,3).map((v,i)=>Math.max(v,g0[i]+.06));
const mode=new Array(NP).fill('ski');
// laptop deck (Harbor): flat top the skier slides across
const DECKH=.5; const deckTop=i=>Math.max(g0[F.deck0],g0[F.deck1])+DECKH - (Math.max(g0[F.deck0],g0[F.deck1])-Math.min(g0[F.deck0],g0[F.deck1]))*0;
const deckY0=Math.max(...g0.slice(F.deck0-4,F.deck1+5))+DECKH;
const DR0=F.deck0-20, DRL=F.deck0-2; for(let i=DR0;i<=DRL;i++){ const t=(i-DR0)/(DRL-DR0); y[i]=g0[i]+.06+(deckY0+.02-g0[i])*Math.pow(t,1.5); mode[i]='ramp'; }
for(let i=DRL+1;i<F.deck0;i++){ y[i]=deckY0+.06; mode[i]='air'; }
for(let i=F.deck0;i<=F.deck1;i++){ y[i]=deckY0+.06; mode[i]='deck'; }
for(let i=F.deck1+1;i<=F.deck1+12;i++){ const t=(i-F.deck1)/12; y[i]=lerp(deckY0+.06,g0[i]+.1,t)+.3*Math.sin(Math.PI*t); mode[i]='air'; }
// a kicker profile: ramp up, fly, land on the snow
function kicker(i0,iLip,iLand,lipH,apex){
  for(let i=i0;i<=iLip;i++){ const s=(i-i0)/(iLip-i0); y[i]=g0[i]+.06+lipH*Math.pow(s,1.7); mode[i]='ramp'; }
  const yL=y[iLip], yR=g0[iLand]+.08;
  for(let i=iLip+1;i<iLand;i++){ const t=(i-iLip)/(iLand-iLip); y[i]=Math.max(lerp(yL,yR,t)+apex*4*t*(1-t), g0[i]+.25); mode[i]='air'; }
  for(let i=iLand;i<=iLand+10;i++){ y[i]=Math.max(g0[i]+.08, y[i]); }
}
kicker(F.j0,F.jLip,F.jLand,1.7,5.2);
const KNOLL=1.3; const yKn=i=>g0[i]+KNOLL*Math.max(0,Math.min(1,(i-(F.jLand-14))/8))*Math.max(0,Math.min(1,(F.jLand+34-i)/22));
{ const yL=y[F.jLip], yLand=yKn(F.jLand)+.08; let mn=1e9; for(let i=F.jLip;i<F.jLand;i++) mn=Math.min(mn,g0[i]);
  for(let i=F.jLip+1;i<F.jLand;i++){ const t=(i-F.jLip)/(F.jLand-F.jLip); y[i]=Math.max(lerp(yL,yLand,t)+4.4*4*t*(1-t), g0[i]+1.2); mode[i]='air'; }
  for(let i=F.jLand;i<=F.jLand+34;i++){ y[i]=Math.max(yKn(i)+.08, g0[i]+.08); mode[i]='ski'; } }
kicker(F.k0,F.kLip,F.kLand,1.0,1.9);
// the rail: pop on, slide, drop off
const RAILH=.72; const railY=i=>lerp(g0[F.r0]+RAILH,g0[F.r1]+RAILH,(i-F.r0)/(F.r1-F.r0));
const RR0=F.r0-22, RRL=F.r0-6; for(let i=RR0;i<=RRL;i++){ const t=(i-RR0)/(RRL-RR0); y[i]=g0[i]+.06+(railY(F.r0)-.12-g0[i])*Math.pow(t,1.5); mode[i]='ramp'; }
for(let i=RRL+1;i<F.r0;i++){ const t=(i-RRL)/(F.r0-RRL); y[i]=lerp(y[RRL],railY(F.r0)+.06,t)+.22*Math.sin(Math.PI*t); mode[i]='air'; }
for(let i=F.r0;i<=F.r1;i++){ y[i]=railY(i)+.06; mode[i]='rail'; }
for(let i=F.r1+1;i<=F.r1+12;i++){ const t=(i-F.r1)/12; y[i]=lerp(railY(F.r1)+.06,g0[i]+.1,t)+.25*Math.sin(Math.PI*t); mode[i]='air'; }
for(let i=iNowS;i<NP;i++) mode[i]='hike';
const eqAt=k=>(CH.y1-chartPts[k][1])/100;
const pts3=flatPts.map((p,i)=>new THREE.Vector3(p.x,y[i],p.z));
const cum=[0]; for(let i=1;i<NP;i++) cum.push(cum[i-1]+pts3[i].distanceTo(pts3[i-1]));
const total=cum[NP-1], LA=cum[iNowS];
const Lidx=i=>cum[i];
const Lof=(px,py)=>cum[idxPx(px,py)];
function sampleAt(L){ L=clamp(L,0,total); let lo=0,hi=NP-1; while(lo<hi-1){const m=(lo+hi)>>1; if(cum[m]<=L) lo=m; else hi=m;} const t=(L-cum[lo])/((cum[hi]-cum[lo])||1); return {i:lo,t,p:pts3[lo].clone().lerp(pts3[hi],t)}; }
const pointAt=L=>sampleAt(L).p;
const curveA=new THREE.CatmullRomCurve3(pts3.slice(0,iNowS+1)), curveB=new THREE.CatmullRomCurve3(pts3.slice(iNowS));
const RAD=6, SEGA=Math.round(curveA.getLength()*5), SEGB=Math.round(curveB.getLength()*5);
const tubeA=new THREE.Mesh(new THREE.TubeGeometry(curveA,SEGA,.05,RAD,false),new THREE.MeshBasicMaterial({color:0xc4e8ff}));
const glowA=new THREE.Mesh(new THREE.TubeGeometry(curveA,SEGA,.2,RAD,false),new THREE.MeshBasicMaterial({color:0x9ad6ff,transparent:true,opacity:.18,blending:THREE.AdditiveBlending,depthWrite:false}));
const dash=document.createElement('canvas'); dash.width=64; dash.height=4; const dg=dash.getContext('2d'); dg.fillStyle='#fff'; dg.fillRect(0,0,20,4);
const dashTex=new THREE.CanvasTexture(dash); dashTex.wrapS=THREE.RepeatWrapping; dashTex.repeat.set(curveB.getLength()/0.6,1);
const tubeB=new THREE.Mesh(new THREE.TubeGeometry(curveB,SEGB,.06,RAD,false),new THREE.MeshBasicMaterial({color:0x9ad6ff,alphaMap:dashTex,transparent:true,depthWrite:false}));
const ghost=new THREE.MeshBasicMaterial({color:0x9ad6ff,transparent:true,opacity:.08,depthWrite:false});
[tubeA,glowA,tubeB,new THREE.Mesh(tubeA.geometry,ghost),new THREE.Mesh(tubeB.geometry,ghost)].forEach(m=>{m.renderOrder=2; scene.add(m);});
const fracA=L=>clamp(L/LA,0,1), fracB=L=>clamp((L-LA)/(total-LA),0,1);
{ const rp=[]; for(let i=iNowS;i<NP;i+=6){ const p=pts3[i], q=pts3[Math.min(i+6,NP-1)]; const d=q.clone().sub(p); const k=d.y/Math.max(.01,Math.hypot(d.x,d.z)); if(k<.4) continue; rp.push(new THREE.Vector3(p.x,heightAt(p.x,p.z)+.22,p.z)); }
  if(rp.length>4){ const rc=new THREE.CatmullRomCurve3(rp); scene.add(new THREE.Mesh(new THREE.TubeGeometry(rc,rp.length*4,.025,5,false),new THREE.MeshStandardMaterial({color:0xe0702e,roughness:.6})));
    const stakeM=new THREE.MeshStandardMaterial({color:0x9aa4b2,metalness:.7,roughness:.35}); rp.forEach((p,i)=>{ if(i%5) return; const st=new THREE.Mesh(new THREE.CylinderGeometry(.03,.03,1.1,6),stakeM); st.position.set(p.x,p.y-.45,p.z); scene.add(st); }); } }

await tick();
/* ---------- features ---------- */
const white=new THREE.MeshStandardMaterial({color:0x7f93ad,flatShading:true,roughness:.8}), steel=new THREE.MeshStandardMaterial({color:0xb7c0cc,metalness:.85,roughness:.25}), railM=new THREE.MeshStandardMaterial({color:0xf2c14e,metalness:.5,roughness:.35,emissive:0x3a2a00});
const snowFeat=new THREE.MeshStandardMaterial({color:0xeef3fa,roughness:.95,emissive:0x0b1220}); const edgeM=new THREE.LineBasicMaterial({color:0x4d86ff,transparent:true,opacity:.75});
const dyeM=new THREE.MeshStandardMaterial({color:0x2f6bff,emissive:0x0d2a7a,roughness:.5}), flagM=new THREE.MeshStandardMaterial({color:0xff7a2a,emissive:0x401500,side:THREE.DoubleSide}), bambooM=new THREE.MeshStandardMaterial({color:0xd9c58a,roughness:.7});
function buildKicker(i0,iLip,iEnd,w,table,bare=false){
  const iTab=table?iLip+Math.round((iEnd-iLip)*.4):iLip, rows=[];
  for(let i=i0;i<=iEnd;i++){ const g=g0[i]; let top;
    if(i<=iLip) top=pts3[i].y-.06; else if(table&&i<=iTab) top=pts3[iLip].y-.06;
    else if(table){ const t=(i-iTab)/(iEnd-iTab); top=lerp(pts3[iLip].y-.06,g,Math.pow(t,.8)); }
    else { const t=(i-iLip)/(iEnd-iLip); top=lerp(pts3[iLip].y-.06,g-.3,Math.min(1,t)); }
    rows.push([i,Math.max(top,g)]); }
  const prof=[[-1,-.2],[-.62,.55],[-.5,.92],[0,1],[.5,.92],[.62,.55],[1,-.2]], NV=prof.length, pos=[], idx=[];
  rows.forEach(([i,top])=>{ const p=pts3[i], d=pts3[Math.min(i+1,NP-1)].clone().sub(pts3[Math.max(i-1,0)]); d.y=0; d.normalize(); const sx=-d.z, sz=d.x, hgt=Math.max(0,top-g0[i]);
    prof.forEach(([o,f])=>{ const half=Math.abs(o)<=.5? w*2*Math.abs(o) : w+(Math.abs(o)-.5)/.5*(hgt*1.6+.6); const off=Math.sign(o)*half; const x=p.x+sx*off, z=p.z+sz*off, gy=heightAt(x,z);
      pos.push(x, f<0?gy-.2:lerp(gy,top,f), z); }); });
  for(let k=0;k<rows.length-1;k++) for(let j=0;j<NV-1;j++){ const a=k*NV+j,b=a+1,c=a+NV+1,d=a+NV; idx.push(a,b,d, b,c,d); }
  const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); geo.setIndex(idx); geo.computeVertexNormals();
  const m=new THREE.Mesh(geo,snowFeat); m.castShadow=m.receiveShadow=true; scene.add(m);
  [2,4].forEach(j=>{ const ep=[]; for(let k=0;k<=Math.min(rows.length-1,iLip-i0);k++){ const o=(k*NV+j)*3; ep.push(new THREE.Vector3(pos[o],pos[o+1]+.02,pos[o+2])); } if(ep.length>1) scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(ep),edgeM)); });
  const p=pts3[iLip], d=pts3[iLip+1].clone().sub(pts3[iLip-1]); d.y=0; d.normalize(); const ang=Math.atan2(d.x,d.z);
  const dye=new THREE.Mesh(new THREE.BoxGeometry(w*2.1,.02,.16),dyeM); dye.position.set(p.x,p.y-.05,p.z); dye.rotation.y=ang; scene.add(dye);
  const sx=-d.z, sz=d.x;
  for(const k of (bare?[]:[Math.max(0,iLip-i0)])){ const q=pts3[rows[k][0]]; [-1,1].forEach(sd=>{ const off=w+.9; const x=q.x+sx*off*sd, z=q.z+sz*off*sd, gy=heightAt(x,z);
    const pole=new THREE.Mesh(new THREE.CylinderGeometry(.025,.025,1.5,6),bambooM); pole.position.set(x,gy+.75,z); scene.add(pole);
    const fl=new THREE.Mesh(new THREE.PlaneGeometry(.32,.22),flagM); fl.position.set(x+.16,gy+1.35,z); fl.rotation.y=ang; scene.add(fl); }); }
}
buildKicker(F.j0,F.jLip,F.jLip+16,1.7,false);
buildKicker(DR0,DRL,F.deck0+1,.6,false,true);
buildKicker(RR0,RRL,RRL+5,.5,false,true);
{ // landing knoll on the Riyadh side
  const i0=F.jLand-16, i1=F.jLand+36, prof=[[-1,-.2],[-.6,.6],[-.35,.95],[0,1],[.35,.95],[.6,.6],[1,-.2]], NV=prof.length, pos=[], idx=[];
  for(let i=i0;i<=i1;i++){ const p=pts3[i], d=pts3[Math.min(i+1,NP-1)].clone().sub(pts3[Math.max(i-1,0)]); d.y=0; d.normalize(); const sx=-d.z, sz=d.x, top=Math.max(yKn(i),g0[i]), hgt=top-g0[i];
    prof.forEach(([o,f])=>{ const off=Math.sign(o)*(Math.abs(o)<=.35?3.2*Math.abs(o)/.35:3.2+(Math.abs(o)-.35)/.65*(hgt*2+1)); const x=p.x+sx*off, z=p.z+sz*off, gy=heightAt(x,z); pos.push(x, f<0?gy-.2:lerp(gy,Math.max(top,gy),f), z); }); }
  for(let k=0;k<i1-i0;k++) for(let j=0;j<NV-1;j++){ const a=k*NV+j,b=a+1,c=a+NV+1,d=a+NV; idx.push(a,b,d, b,c,d); }
  const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); geo.setIndex(idx); geo.computeVertexNormals();
  const m=new THREE.Mesh(geo,snowFeat); m.castShadow=m.receiveShadow=true; scene.add(m); }
buildKicker(F.k0,F.kLip,F.kLand,1.15,true);
{ // park entrance banner
  const c=document.createElement('canvas'); c.width=1024; c.height=200; const x=c.getContext('2d'); x.fillStyle='#0b1220'; x.fillRect(0,0,1024,200); x.fillStyle='#ff7a2a'; x.fillRect(0,0,1024,14); x.fillRect(0,186,1024,14);
  x.fillStyle='#f1f5fa'; x.font='800 92px "Manrope",Arial'; x.textAlign='center'; x.fillText('TERRAIN PARK',512,132); const tex=new THREE.CanvasTexture(c); tex.colorSpace=THREE.SRGBColorSpace;
  const q=pts3[F.k0-26], d=pts3[F.k0-20].clone().sub(pts3[F.k0-32]); d.y=0; d.normalize(); const sx=-d.z, sz=d.x, ang=Math.atan2(d.x,d.z);
  const gy=Math.max(heightAt(q.x+sx*2.4,q.z+sz*2.4),heightAt(q.x-sx*2.4,q.z-sz*2.4));
  const ban=new THREE.Mesh(new THREE.PlaneGeometry(4.2,.82),new THREE.MeshBasicMaterial({map:tex,side:THREE.DoubleSide,toneMapped:false})); ban.position.set(q.x,gy+3.1,q.z); ban.rotation.y=ang; scene.add(ban);
  [-1,1].forEach(sd=>{ const x=q.x+sx*2.3*sd, z=q.z+sz*2.3*sd, g=heightAt(x,z); const post=new THREE.Mesh(new THREE.CylinderGeometry(.06,.06,gy+3.5-g,8),steel); post.position.set(x,(g+gy+3.5)/2,z); scene.add(post); });
}
{ // rail
  const a=new THREE.Vector3(pts3[F.r0].x,railY(F.r0),pts3[F.r0].z), b=new THREE.Vector3(pts3[F.r1].x,railY(F.r1),pts3[F.r1].z);
  const r=new THREE.Mesh(new THREE.CylinderGeometry(.08,.08,a.distanceTo(b),10),railM); r.position.copy(a).add(b).multiplyScalar(.5); r.lookAt(b); r.rotateX(Math.PI/2); r.castShadow=true; scene.add(r);
  [0,.5,1].forEach(t=>{ const p=a.clone().lerp(b,t); const gy=heightAt(p.x,p.z); const leg=new THREE.Mesh(new THREE.BoxGeometry(.07,p.y-gy,.07),steel); leg.position.set(p.x,(p.y+gy)/2,p.z); scene.add(leg); });
}
/* Harbor: a giant MacBook jib, screen up and facing you */
const HS={c:document.createElement('canvas')}; HS.c.width=960; HS.c.height=600; HS.x=HS.c.getContext('2d');
HS.tex=new THREE.CanvasTexture(HS.c); HS.tex.colorSpace=THREE.SRGBColorSpace; HS.tex.anisotropy=4; HS.tex.generateMipmaps=false; HS.tex.minFilter=THREE.LinearFilter;
const logoImg=new Image(); logoImg.src='assets/harbor-logo.png'; logoImg.onload=()=>drawHarbor(-1,0);
const SLIDES=[['Your notch has been','doing nothing.','Notch Island: music, battery and pop-ups, right by the notch.'],['See every window','before you click.','Dock previews: hover any app in the Dock.'],['Talk.','It types.','Push-to-talk dictation, cleaned up as you speak.'],['Copy once.','Paste any time.','Clipboard history: searchable, with pins and snippets.']];
function drawHarbor(k,t){ HS.x.setTransform(.6,0,0,.6,0,0);
  const x=HS.x, W=1600, Hh=1000, F='"Manrope",-apple-system,Arial';
  const g=x.createLinearGradient(0,0,0,Hh); g.addColorStop(0,'#0e1c33'); g.addColorStop(1,'#060b15'); x.fillStyle=g; x.fillRect(0,0,W,Hh);
  x.fillStyle='#000'; x.beginPath(); x.roundRect(W/2-110,0,220,46,[0,0,22,22]); x.fill();
  if(k<-.02||k>1.06){ // title card
    if(logoImg.complete&&logoImg.naturalWidth) { x.save(); x.beginPath(); x.roundRect(W/2-120,190,240,240,54); x.clip(); x.drawImage(logoImg,W/2-120,190,240,240); x.restore(); }
    x.textAlign='center'; x.fillStyle='#f1f5fa'; x.font=`700 104px ${F}`; x.fillText('Harbor for Mac',W/2,580);
    x.fillStyle='#9fb0c4'; x.font=`400 40px ${F}`; x.fillText('The all-in-one Mac utility that never feels cluttered.',W/2,650);
    x.fillStyle='#9ad6ff'; x.font=`500 30px ${F}`; x.fillText('harborformac.com  ·  @harborformac',W/2,740); x.textAlign='left'; HS.tex.needsUpdate=true; return; }
  const kk=clamp(k,0,.9999)*4, i=Math.floor(kk), l=kk-i, fade=sm(0,.12,l)*(1-sm(.9,1,l)); const [a,b,sub]=SLIDES[i];
  x.globalAlpha=fade; x.textAlign='left'; x.fillStyle='#f1f5fa'; x.font=`700 88px ${F}`; x.fillText(a,110,200); x.fillStyle='#7fc4ff'; x.fillText(b,110,300);
  x.fillStyle='#9fb0c4'; x.font=`400 34px ${F}`; x.fillText(sub,112,368);
  const A=[110,430,1380,500];  // demo area
  x.fillStyle='rgba(255,255,255,.04)'; x.beginPath(); x.roundRect(A[0],A[1],A[2],A[3],28); x.fill();
  const cx=A[0]+A[2]/2;
  if(i===0){ const o=sm(.1,.45,l), iw=300+560*o, ih=70+90*o; x.fillStyle='#000'; x.beginPath(); x.roundRect(cx-iw/2,A[1],iw,ih,[0,0,50,50]); x.fill();
    if(o>.4){ x.globalAlpha=fade*sm(.4,.8,o); x.fillStyle='#ffb44d'; x.beginPath(); x.roundRect(cx-iw/2+34,A[1]+26,ih-52,ih-52,16); x.fill(); x.fillStyle='#f1f5fa'; x.font=`600 40px ${F}`; x.fillText('Now Playing',cx-iw/2+ih+6,A[1]+76); x.fillStyle='#8b95a3'; x.font=`30px ${F}`; x.fillText('Fall Line · Island',cx-iw/2+ih+6,A[1]+118);
      for(let q=0;q<12;q++){ const hh=12+44*Math.abs(Math.sin(t*5+q*.7)); x.fillStyle='#9ad6ff'; x.fillRect(cx+iw/2-260+q*18,A[1]+ih/2-hh/2,9,hh); } x.globalAlpha=fade; } }
  if(i===1){ const icons=['#3b82f6','#f59e0b','#10b981','#ef4444','#8b5cf6','#06b6d4','#e8edf3']; const m=l*(icons.length-1); let px=cx-460; const by=A[1]+A[3]-40;
    x.fillStyle='rgba(255,255,255,.12)'; x.beginPath(); x.roundRect(cx-500,by-110,1000,124,30); x.fill();
    icons.forEach((cc,q)=>{ const z=1+.55*Math.exp(-((q-m)**2)/1.1), sz=96*z; x.fillStyle=cc; x.beginPath(); x.roundRect(px,by-sz,sz,sz,22*z); x.fill();
      if(Math.abs(q-m)<.5){ const wx=px+sz/2-210; x.fillStyle='rgba(16,22,34,.98)'; x.beginPath(); x.roundRect(wx,by-sz-250,420,220,20); x.fill(); x.fillStyle='rgba(154,214,255,.25)'; x.beginPath(); x.roundRect(wx+24,by-sz-226,176,150,12); x.fill(); x.beginPath(); x.roundRect(wx+220,by-sz-226,176,150,12); x.fill(); x.fillStyle='#9fb0c4'; x.font=`28px ${F}`; x.fillText('2 windows',wx+24,by-sz-48); }
      px+=sz+18; }); }
  if(i===2){ x.fillStyle='#000'; x.beginPath(); x.roundRect(cx-260,A[1],520,96,[0,0,40,40]); x.fill(); x.fillStyle='#ff5a5a'; x.beginPath(); x.arc(cx-190,A[1]+48,20+5*Math.sin(t*9),0,7); x.fill();
    for(let q=0;q<10;q++){ const hh=10+34*Math.abs(Math.sin(t*7+q)); x.fillStyle='#f1f5fa'; x.fillRect(cx-140+q*26,A[1]+48-hh/2,12,hh); }
    const txt='Riding the box, typing as I talk.', n=Math.round(txt.length*sm(.1,.85,l)); x.fillStyle='rgba(255,255,255,.07)'; x.beginPath(); x.roundRect(A[0]+120,A[1]+170,A[2]-240,140,22); x.fill();
    x.fillStyle='#f1f5fa'; x.font=`500 54px ${F}`; x.fillText(txt.slice(0,n)+(Math.sin(t*6)>0?'|':''),A[0]+170,A[1]+262); }
  if(i===3){ const items=['harborformac.com','UBC International Economics','Cyclones vs. Kanata · 3–2']; const s2=sm(.15,.4,l);
    x.fillStyle='rgba(16,22,34,.96)'; x.beginPath(); x.roundRect(cx-430,A[1]+20,860,A[3]-40,24); x.fill(); x.save(); x.beginPath(); x.rect(cx-430,A[1]+30,860,A[3]-60); x.clip();
    const y0=A[1]+50+s2*120; items.forEach((it,q)=>{ x.fillStyle='rgba(255,255,255,.05)'; x.beginPath(); x.roundRect(cx-400,y0+q*120,800,100,16); x.fill(); x.fillStyle='#c7d0db'; x.font=`36px ${F}`; x.fillText(it,cx-370,y0+q*120+62); });
    x.globalAlpha=fade*s2; x.fillStyle='rgba(122,196,255,.22)'; x.beginPath(); x.roundRect(cx-400,A[1]+50-(1-s2)*120,800,100,16); x.fill(); x.fillStyle='#f1f5fa'; x.font=`600 36px ${F}`; x.fillText('“Ski the fall line”  ·  just copied',cx-370,A[1]+112-(1-s2)*120); x.restore(); }
  x.globalAlpha=1; for(let q=0;q<4;q++){ x.fillStyle=q===i?'#7fc4ff':'rgba(255,255,255,.2)'; x.beginPath(); x.arc(W-200+q*36,Hh-60,9,0,7); x.fill(); }
  HS.tex.needsUpdate=true;
}
function harborScreen(){ drawHarbor(-1,0); return HS.tex; }
const LAPTOP={x0:LX(1110),x1:LX(1890),z:LZ(2080)};
const BIG={cx:(LAPTOP.x0+LAPTOP.x1)/2, w:8.0, h:5.0, z:LAPTOP.z-3.6}; BIG.base=heightAt(BIG.cx,BIG.z+.6); BIG.cy=BIG.base+2.2+BIG.h/2;
{ // an iMac-style display standing beside the run (no logos)
  const back=new THREE.MeshStandardMaterial({color:0x4c7fd6,metalness:.25,roughness:.38}), chin=new THREE.MeshStandardMaterial({color:0x9cc3f2,metalness:.2,roughness:.4}), bezel=new THREE.MeshStandardMaterial({color:0xf3f5f8,roughness:.35}), alu=new THREE.MeshStandardMaterial({color:0xc9ced6,metalness:.85,roughness:.28});
  const bw=BIG.w+.5, bh=BIG.h+.55, chinH=1.1;
  const body=new THREE.Mesh(new RoundedBoxGeometry(bw,bh+chinH,.22,4,.16),back); body.position.set(BIG.cx,BIG.cy-chinH/2+.1,BIG.z-.12); body.castShadow=true; scene.add(body);
  const front=new THREE.Mesh(new RoundedBoxGeometry(bw,bh,.05,4,.14),bezel); front.position.set(BIG.cx,BIG.cy+.1,BIG.z+.01); scene.add(front);
  const ch=new THREE.Mesh(new RoundedBoxGeometry(bw,chinH,.06,4,.14),chin); ch.position.set(BIG.cx,BIG.cy-bh/2-chinH/2+.1,BIG.z+.01); scene.add(ch);
  const scr=new THREE.Mesh(new THREE.PlaneGeometry(BIG.w,BIG.h),new THREE.MeshBasicMaterial({map:harborScreen(),toneMapped:false})); scr.position.set(BIG.cx,BIG.cy+.1,BIG.z+.045); scene.add(scr);
  const sy0=BIG.cy-bh/2-chinH+.3, gy=heightAt(BIG.cx,BIG.z-.4);
  const neck=new THREE.Mesh(new RoundedBoxGeometry(2.2,sy0-gy+.6,.12,3,.05),alu); neck.position.set(BIG.cx,(sy0+gy)/2+.25,BIG.z-.55); neck.rotation.x=-.12; neck.castShadow=true; scene.add(neck);
  const foot=new THREE.Mesh(new RoundedBoxGeometry(2.4,.1,2.0,3,.04),alu); foot.position.set(BIG.cx,gy+.05,BIG.z-.35); scene.add(foot);
  const glow=new THREE.PointLight(0x7fb0ff,20,15,1.5); glow.position.set(BIG.cx,BIG.cy,BIG.z+3.5); GLOWS.push(glow);
  // the park box, exactly the length of the stretch the rider slides
  const x0=pts3[F.deck0].x, x1=pts3[F.deck1].x, len=Math.abs(x1-x0), mid=(x0+x1)/2, zb=pts3[F.deck0].z, top=deckY0;
  const lid=new THREE.Mesh(new RoundedBoxGeometry(len,.08,.56,2,.03),new THREE.MeshStandardMaterial({color:0xd7dde6,metalness:.35,roughness:.35})); lid.position.set(mid,top-.04,zb); scene.add(lid);
  const gb=Math.min(heightAt(x0,zb),heightAt(x1,zb),heightAt(mid,zb)); const box=new THREE.Mesh(new THREE.BoxGeometry(len,top-gb+.3,.5),new THREE.MeshStandardMaterial({color:0x2b3442,roughness:.6})); box.position.set(mid,(top+gb-.3)/2-.04,zb); box.castShadow=true; scene.add(box);
  [-1,1].forEach(e=>{ const edge=new THREE.Mesh(new THREE.BoxGeometry(len,.05,.04),new THREE.MeshStandardMaterial({color:0xf2c14e,emissive:0x3a2a00})); edge.position.set(mid,top-.03,zb+e*.27); scene.add(edge); });
}
/* AutoTrade: flags where it decided, candles that draw the account above the ridge */
const SIG=[[4,'BUY','NVDA · 1h','trend breakout · confidence 74%','stop −2.1% · target +4.8%',0x5fe0a1],[11,'SELL','NVDA · 1h','stop hit · −2.1%, exit as planned','risk: 1% of equity',0xff7a7a],[17,'BUY','AAPL · 15m','pullback in uptrend · 68%','stop −1.6% · target +3.9%',0x5fe0a1],[23,'SELL','AAPL · 15m','target hit · +4.8%','learning weight ↑ for pullbacks',0x5fe0a1]];
const REVEAL=[]; // [object, L at which it appears, base scale y]
SIG.forEach(([k,,,, ,c])=>{ const [px,py]=chartPts[k]; const x=LX(px), z=LZ(py)-.9, h=heightAt(x,z), Lk=Lof(px,py);
  const g=new THREE.Group(); g.position.set(x,h,z);
  const pole=new THREE.Mesh(new THREE.CylinderGeometry(.035,.035,2.1,6),steel); pole.position.set(0,1.05,0); g.add(pole);
  const flag=new THREE.Mesh(new THREE.PlaneGeometry(.8,.5),new THREE.MeshBasicMaterial({color:c,side:THREE.DoubleSide})); flag.position.set(.41,1.82,0); g.add(flag); scene.add(g); REVEAL.push([g,Lk-.4,.5]); });
{ // candles drawn on the ridge's face: the crest you ride is the line chart
  const mk=c=>new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:.5,blending:THREE.AdditiveBlending,depthWrite:false});
  const upM=mk(0x5fe0a1), dnM=mk(0xff7a7a), eUp=new THREE.LineBasicMaterial({color:0xa6ffd6}), eDn=new THREE.LineBasicMaterial({color:0xffb3b3});
  for(let k=0;k<chartPts.length-1;k++){ const [ax,ay]=chartPts[k],[bx,by]=chartPts[k+1]; const A=new THREE.Vector3(LX(ax),0,LZ(ay)), B=new THREE.Vector3(LX(bx),0,LZ(by));
    const ha=heightAt(A.x,A.z), hb=heightAt(B.x,B.z), up=eqAt(k+1)>=eqAt(k), lo=Math.min(ha,hb)-.6, h=Math.max(.16,Math.abs(hb-ha));
    const mid=A.clone().add(B).multiplyScalar(.5), geo=new THREE.BoxGeometry(A.distanceTo(B)*.62,h,.03), rot=-Math.atan2(B.z-A.z,B.x-A.x);
    const cg=new THREE.Group(); cg.position.set(mid.x,lo,mid.z+.95);
    const body=new THREE.Mesh(geo,up?upM:dnM); body.position.y=h/2; body.rotation.y=rot; cg.add(body);
    const e=new THREE.LineSegments(new THREE.EdgesGeometry(geo),up?eUp:eDn); e.position.copy(body.position); e.rotation.y=rot; cg.add(e);
    const wick=new THREE.Mesh(new THREE.BoxGeometry(.03,h+.5,.03),up?upM:dnM); wick.position.copy(body.position); cg.add(wick); scene.add(cg); REVEAL.push([cg,Lof(bx,by)-.3,.6]); }
}
/* Blender scenery (tools/fallline/build_fallline.py): pine, log lodge, PHK Studio hut. Fronts face -Z in the file, so they turn to face the camera. */
const GLTF=new GLTFLoader(); { const dr=new DRACOLoader(); dr.setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/libs/draco/gltf/'); GLTF.setDRACOLoader(dr); }
const FL=(await GLTF.loadAsync('assets/fallline.glb')).scene; FL.updateMatrixWorld(true);
const model=(n,ry=Math.PI)=>{ const g=FL.getObjectByName(n).clone(true); g.position.set(0,0,0); g.rotation.set(0,ry,0); g.traverse(o=>{ if(o.isMesh){ o.castShadow=true; o.receiveShadow=true; } }); return g; };
const groundUnder=(x,z,pts)=>Math.min(...pts.map(([dx,dz])=>heightAt(x+dx,z+dz)));
/* lodge at "Now": off the line, cleared, lit */
const LODGE={x:LX(stopAt[SID.lodge][0])-4.2, z:LZ(stopAt[SID.lodge][1])+4.5};
{ const parts=[[0,0,4],[-.9,5.3,2.6]]; const clear=()=>{ let mn=1e9; for(let i=Math.max(0,iNowS-260);i<Math.min(NP,iNowS+260);i++){ const q=flatPts[i]; for(const [dx,dz,r] of parts){ mn=Math.min(mn,Math.hypot(q.x-(LODGE.x+dx),q.z-(LODGE.z+dz))-r); } } return mn; };
  for(let k=0;k<40&&clear()<1.6;k++){ LODGE.x-=.35; LODGE.z+=.12; } }
{ const g=model('Lodge',-Math.PI/2); const foot=[[-2.4,-3.4],[2.4,-3.4],[-2.4,3.4],[2.4,3.4],[-2.5,7],[.7,7]];   /* porch faces the rider (+x), the wing runs downhill */
  g.position.set(LODGE.x,groundUnder(LODGE.x,LODGE.z,foot)-.15,LODGE.z); scene.add(g);
  const glow=new THREE.PointLight(0xffb066,30,16,1.5); glow.position.set(LODGE.x+4.2,heightAt(LODGE.x,LODGE.z)+2.6,LODGE.z); GLOWS.push(glow);
}
/* PHK Studio hut: beside the checkpoint with scene "studio", off the line, glass front lit */
const SID_STUDIO=(CHECKPOINTS.find(c=>c.scene==='studio'&&c.status!=='goal')||{}).id; let HUT=null;
if(SID_STUDIO&&stopAt[SID_STUDIO]){ const [sx,sy]=stopAt[SID_STUDIO]; const iS=idxPx(sx,sy);
  const tan=flatPts[Math.min(NP-1,iS+8)].clone().sub(flatPts[Math.max(0,iS-8)]).normalize(), nrm=new THREE.Vector3(-tan.z,0,tan.x);
  const clearAt=(x,z)=>{ let mn=1e9; for(let i=Math.max(0,iS-300);i<Math.min(NP,iS+300);i++){ const q=flatPts[i]; mn=Math.min(mn,Math.hypot(q.x-x,q.z-z)); } return mn; };
  let best=null; const pref=(S(SID_STUDIO).side==='right'?-1:1)*Math.sign(nrm.x||1);   /* the camera looks back uphill, so screen-left is -x: keep the hut out from under the panel */
  for(const sd of [pref,-pref]){ for(let d=5;d<16;d+=.5){ const x=flatPts[iS].x+nrm.x*d*sd, z=flatPts[iS].z+nrm.z*d*sd-1; if(clearAt(x,z)>3.6){ best={x,z,d}; break; } } if(best) break; }
  if(best){ HUT=best; const g=model('StudioHut'); const foot=[[-2.3,-1.9],[2.3,-1.9],[-2.3,2.3],[2.3,2.3]];
    g.position.set(HUT.x,groundUnder(HUT.x,HUT.z,foot)-.1,HUT.z); scene.add(g);
    g.traverse(o=>{ if(!o.isMesh) return; if(o.material.name==='Glass'){ o.material.depthWrite=false; o.renderOrder=2; } if(!/^HutShell/.test(o.name)) o.castShadow=false; });
    const glow=new THREE.PointLight(0xffb066,9,10,1.6); glow.position.set(HUT.x,g.position.y+1.4,HUT.z+2.2); GLOWS.push(glow); } }


await tick();
/* ---------- glades, forest, rocks ---------- */
const block=new Set(); const ck=(x,z)=>Math.round(x/1.2)*10000+Math.round(z/1.2);
flatPts.forEach((p,i)=>{ if(i%2) return; for(let a=-3;a<=3;a++) for(let b=-3;b<=3;b++) block.add(ck(p.x+a*.8,p.z+b*.8)); });
const blockRect=(x0,x1,z0,z1)=>{ for(let x=x0;x<=x1;x+=.6) for(let z=z0;z<=z1;z+=.6) block.add(ck(x,z)); };
blockRect(LAPTOP.x0-5,LAPTOP.x1+5,LAPTOP.z-7,LAPTOP.z+6);
blockRect(LODGE.x-5,LODGE.x+6,LODGE.z-5,LODGE.z+10);
if(HUT) blockRect(HUT.x-4,HUT.x+4,HUT.z-4,HUT.z+5);
blockRect(LX(1250),LX(3200),LZ(7050+DN),LZ(7450+DN)+7);
blockRect(pts3[F.j0].x-6,pts3[F.jLand].x+6,pts3[F.jLip].z-5,pts3[F.jLip].z+6);
blockRect(LX(CH.x0)-2,LX(CH.x1)+2,LZ(CH.y0)-1.5,LZ(CH.y1)+1.5);
{
  const spots=[]; let seed=7; const rnd=()=>{seed=(seed*16807)%2147483647; return seed/2147483647;};
  for(let x=-44;x<48;x+=1.25) for(let z=-10;z<98;z+=1.25){
    const jx=x+(rnd()-.5)*1.1, jz=z+(rnd()-.5)*1.1; const h=heightAt(jx,jz); if(h<.3||h>40.5) continue; if(peakH(PX(jx),PY(jz))>h-.5&&h>10&&rnd()>.12*(1-sm(10,20,h))) continue;
    const glade=.5+.5*Math.sin(jx*.21+jz*.13)*Math.cos(jx*.09-jz*.17);
    const nearRoute=Math.abs(jx)<11 && jz<74;
    const dens = (nearRoute ? .3+.4*glade : .55+.35*glade)*(h>33?.55:1);
    if(rnd()>dens || block.has(ck(jx,jz))) continue;
    spots.push([jx,h,jz,(.6+rnd()*.65)*(h>30?.8:1),rnd()*6]); }
  const n=spots.length, pine=FL.getObjectByName('Pine'), parts=[]; pine.traverse(o=>{ if(o.isMesh) parts.push(o); });
  const m=new THREE.Matrix4(), q=new THREE.Quaternion(), e=new THREE.Euler(), loc=new THREE.Matrix4();
  parts.forEach(pt=>{ loc.copy(pine.matrixWorld).invert().multiply(pt.matrixWorld);
    const im=new THREE.InstancedMesh(pt.geometry,pt.material,n);
    spots.forEach(([x,h,z,s,r],i)=>{ q.setFromEuler(e.set(0,r,0)); im.setMatrixAt(i,m.compose(new THREE.Vector3(x,h-.15,z),q,new THREE.Vector3(s,s*(.92+.16*((r*7)%1)),s)).multiply(loc)); });
    im.castShadow=true; im.receiveShadow=pt.name!=='Bark'; scene.add(im); });
}
{ const mkRock=sd=>{ const g=new THREE.IcosahedronGeometry(1,1), p=g.attributes.position, v=new THREE.Vector3();
    for(let i=0;i<p.count;i++){ v.fromBufferAttribute(p,i); const n=hash2(Math.round(v.x*97)+sd*13,Math.round(v.y*89)+Math.round(v.z*71)); v.multiplyScalar(.72+.5*n); v.y=Math.max(v.y*.75,-.3); p.setXYZ(i,v.x,v.y,v.z); }
    g.computeVertexNormals(); return g; };
  const rockM=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.92,flatShading:true});
  const rockGs=[mkRock(1),mkRock(2),mkRock(3)];
  const rockG=rockGs[0];
  const list=[]; let seed=3; const rnd=()=>{seed=(seed*48271)%2147483647; return seed/2147483647;};
  for(let i=0;i<260;i++){ const x=-40+rnd()*86, z=-12+rnd()*80, h=heightAt(x,z); if(h<4||block.has(ck(x,z))) continue; if(rnd()>.18+h/60) continue; list.push([x,h,z,.35+rnd()*1.1]); }
  const m=new THREE.Matrix4(), q=new THREE.Quaternion(), c=new THREE.Color();
  rockGs.forEach((g,gi)=>{ const sub=list.filter((_,i)=>i%3===gi); const im=new THREE.InstancedMesh(g,rockM,sub.length);
    sub.forEach(([x,h,z,s],i)=>{ q.setFromEuler(new THREE.Euler((rnd()-.5)*.5,rnd()*6.3,(rnd()-.5)*.5)); im.setMatrixAt(i,m.compose(new THREE.Vector3(x,h-.25*s,z),q,new THREE.Vector3(s*(1+rnd()*.5),s*(.55+rnd()*.35),s*(.8+rnd()*.4))));
      const k=.32+rnd()*.14; im.setColorAt(i,c.setRGB(k,k*1.03,k*1.12)); });
    im.castShadow=im.receiveShadow=true; scene.add(im); });
  // a few boulders with snow on top
  }
{ const a=new THREE.Vector3(LX(START[0]),0,LZ(START[1])), b=new THREE.Vector3(LX(FALL_END[0]),0,LZ(FALL_END[1]));
  const n=Math.floor(a.distanceTo(b)/1.0); const im=new THREE.InstancedMesh(new THREE.BoxGeometry(.06,.03,.45),new THREE.MeshBasicMaterial({color:0xe8edf3,transparent:true,opacity:.3}),n);
  const m=new THREE.Matrix4(); for(let i=0;i<n;i++){ const p=a.clone().lerp(b,i/n); m.makeTranslation(p.x,heightAt(p.x,p.z)+.06,p.z); im.setMatrixAt(i,m);} scene.add(im); }

/* ---------- the rider: jointed, so it can actually ski ---------- */
const riderG=(await GLTF.loadAsync('assets/rider.glb')).scene;
const SK_S=1.62; riderG.scale.setScalar(SK_S);
const skier=new THREE.Group(); const pose=new THREE.Group(); skier.add(pose); pose.add(riderG); scene.add(skier);
riderG.traverse(o=>{ if(o.isMesh){ o.castShadow=true; o.layers.set(1); } }); camera.layers.enable(1); moon.shadow.camera.layers.enable(1);
const J=n=>riderG.getObjectByName(n); const RJ={pelvis:J('Pelvis'),spine:J('Spine'),neck:J('Neck')};
for(const s of ['L','R']) for(const n of ['Hip','Knee','Ankle','Shoulder','Elbow','Wrist','Ski']) RJ[n+s]=J(n+s);
if(J('Hem')) J('Hem').visible=false;
const poleObjs=['PoleL','PoleR','GripL','GripR','BasketL','BasketR'].map(J).filter(Boolean);
const pelvisRest=RJ.pelvis.position.clone();
riderG.updateMatrixWorld(true);
const ankleLocal=(s,out)=>{ RJ['Ankle'+s].getWorldPosition(out); return riderG.worldToLocal(out); };
const ankleRestMid=ankleLocal('L',new THREE.Vector3()).add(ankleLocal('R',new THREE.Vector3())).multiplyScalar(.5);
const skiHome={}; ['L','R'].forEach(s=>{ const k=RJ['Ski'+s]; skiHome[s]={parent:k.parent,pos:k.position.clone(),q:k.quaternion.clone()}; });
let skisOnBack=false;
function skisToBack(on){ if(on===skisOnBack) return; skisOnBack=on; ['L','R'].forEach(s=>{ const k=RJ['Ski'+s];
  if(on){ RJ.spine.add(k); k.rotation.set(-Math.PI/2+.12,0,s==='L'?-.1:.1); k.position.set(s==='L'?.05:-.05,.38,-.16); }
  else { skiHome[s].parent.add(k); k.position.copy(skiHome[s].pos); k.quaternion.copy(skiHome[s].q); } }); }
let pelvX=0, skiX=0;
function legs(s,hip,knee,ab=0){ RJ['Hip'+s].rotation.set(hip,0,ab); RJ['Knee'+s].rotation.set(knee,0,0); RJ['Ankle'+s].rotation.set(-(hip+knee+pelvX),(s==='L'?1:-1)*skiX,-ab); }
function arm(s,sh,shZ,el,wr){ RJ['Shoulder'+s].rotation.set(sh,0,shZ); RJ['Elbow'+s].rotation.set(el,0,0); RJ['Wrist'+s].rotation.set(wr,0,0); }
const _a=new THREE.Vector3(), _b=new THREE.Vector3();
function plant(){ RJ.pelvis.position.copy(pelvisRest); riderG.updateMatrixWorld(true); const mid=ankleLocal('L',_a).add(ankleLocal('R',_b)).multiplyScalar(.5); RJ.pelvis.position.add(ankleRestMid.clone().sub(mid)); }
const lamp=new THREE.PointLight(0xffb44d,2.2,5,1.6); scene.add(lamp);
const SUM=pts3[NP-1].clone();
const peakMoon=new THREE.SpotLight(0xa9c2ff,0,140,.55,.9,0); peakMoon.position.set(SUM.x-14,SUM.y+38,SUM.z+46); peakMoon.target.position.set(SUM.x,SUM.y-14,SUM.z+8); 
const beacon=new THREE.PointLight(0xffc477,0,30,1.2); beacon.position.set(SUM.x,SUM.y+2.2,SUM.z); GLOWS.push(beacon);
const sumFlag=new THREE.Group(); { const pole=new THREE.Mesh(new THREE.CylinderGeometry(.04,.04,2.6,6),steel); pole.position.y=1.3; sumFlag.add(pole);
  const cl=new THREE.Mesh(new THREE.PlaneGeometry(1,.62),new THREE.MeshBasicMaterial({color:0xffb44d,side:THREE.DoubleSide,toneMapped:false})); cl.position.set(.52,2.25,0); sumFlag.add(cl); }
sumFlag.position.set(SUM.x+.9,heightAt(SUM.x+.9,SUM.z),SUM.z); scene.add(sumFlag);
let endE=0;
// headlamp: the only real light on the hill
const head=new THREE.SpotLight(0xfff0d8,200,42,.5,.7,2); head.castShadow=false; head.shadow.bias=-0.0006; head.shadow.camera.near=.3; head.shadow.camera.far=36; scene.add(head,head.target);
const BEAMH=16; const beamG=new THREE.ConeGeometry(Math.tan(.46)*BEAMH,BEAMH,32,1,true); beamG.translate(0,-BEAMH/2,0);
const beamM=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,uniforms:{c:{value:new THREE.Color(0xfff0d8)},k:{value:1}},
  vertexShader:`varying float v; varying vec3 n,vw; void main(){ v=-position.y/${BEAMH.toFixed(1)}; vec4 w=modelViewMatrix*vec4(position,1.); vw=normalize(-w.xyz); n=normalize(normalMatrix*normal); gl_Position=projectionMatrix*w; }`,
  fragmentShader:`uniform vec3 c; uniform float k; varying float v; varying vec3 n,vw; void main(){ float e=abs(dot(n,vw)); float a=.05*k*pow(1.-v,1.8)*e*smoothstep(0.,.12,v); gl_FragColor=vec4(c*a,a); }`});
const beam=new THREE.Mesh(beamG,beamM); beam.renderOrder=3; scene.add(beam);
const lens=new THREE.Mesh(new THREE.SphereGeometry(.05,10,8),new THREE.MeshBasicMaterial({color:0xfff6e8})); scene.add(lens);
let climbW=0, airK=1; const WALL_OFF=.05, CLIMB_F=1.15; const shOff={L:new THREE.Vector3(.2,1.3,.1),R:new THREE.Vector3(-.2,1.3,.1)};
// ---- climbing: hands find real holds on the face and stay there until the next move
const _v1=new THREE.Vector3(), _v2=new THREE.Vector3(), _v3=new THREE.Vector3(), _q1=new THREE.Quaternion(), _q2=new THREE.Quaternion(), _qd=new THREE.Quaternion();
function holdAt(Lq,sd,up){ const p=pointAt(Lq), w=wallDir, left=new THREE.Vector3(w.z,0,-w.x), o=shOff[sd>0?'L':'R'];
  const S=new THREE.Vector3(p.x-w.x*WALL_OFF+left.x*o.x+w.x*o.z, p.y+o.y+up, p.z-w.z*WALL_OFF+left.z*o.x+w.z*o.z);
  for(let t=0;t<1.4;t+=.03){ const x=S.x+w.x*t, z=S.z+w.z*t; if(heightAt(x,z)>=S.y) return new THREE.Vector3(x-w.x*.03,S.y,z-w.z*.03); }
  const x=S.x+w.x*.45, z=S.z+w.z*.45, g=heightAt(x,z); return new THREE.Vector3(x, S.y-g<.9?g+.04:S.y, z); }
function ropeHold(Lh){ const p0=pointAt(Lh), want=p0.y+shOff.L.y+.2; let d=0; for(;d<3.2;d+=.05){ const q=pointAt(Lh+d); if(q.y+.22>=want||Math.hypot(q.x-p0.x,q.z-p0.z)>.85) break; } const q=pointAt(Lh+d); return new THREE.Vector3(q.x,heightAt(q.x,q.z)+.22,q.z); }
function handTarget(L,sd,shift){ const u=L*CLIMB_F-shift, n=Math.floor(u+.12), t=ss(clamp((u-(n-.12))/.24,0,1));
  const a=ropeHold((n-1+.25+shift)/CLIMB_F), b=ropeHold((n+.25+shift)/CLIMB_F); return a.lerp(b,t).addScaledVector(wallDir,-.14*Math.sin(Math.PI*t)); }
function reach(s,target){ const sh=RJ['Shoulder'+s], el=RJ['Elbow'+s], wr=RJ['Wrist'+s];
  for(let it=0;it<8;it++) for(const jn of [el,sh]){
    wr.getWorldPosition(_v2); el.getWorldPosition(_v3); _v2.addScaledVector(_v2.clone().sub(_v3).normalize(),.08);
    jn.getWorldPosition(_v1); const a=_v2.sub(_v1).normalize(), b=_v3.copy(target).sub(_v1).normalize();
    _qd.setFromUnitVectors(a,b); jn.getWorldQuaternion(_q1); jn.parent.getWorldQuaternion(_q2);
    jn.quaternion.copy(_q2.invert().multiply(_qd.multiply(_q1))); jn.updateMatrixWorld(true); } } const wallDir=new THREE.Vector3(0,0,-1), CLIMB_PITCH=.2; const _hp=new THREE.Vector3(), _hd=new THREE.Vector3(), _up=new THREE.Vector3(0,-1,0), _sq=new THREE.Quaternion(), _sqi=new THREE.Quaternion(), _bt=new THREE.Vector3(); const veil={style:{setProperty:veilSet}}, endEl=document.getElementById('end');
const rim=new THREE.Object3D();

await tick();
/* ---------- labels ---------- */
const labelsEl=document.getElementById('labels'); const LABELS=[];
function label(x,z,html,cls='',yAbs,range=null){ const el=document.createElement('div'); el.className='lbl '+cls; el.innerHTML=html; labelsEl.append(el);
  const L={el,pos:new THREE.Vector3(x,yAbs,z),range}; LABELS.push(L); return L; }
const tmpV=new THREE.Vector3();
function project(v){ tmpV.copy(v).project(camera); return {x:(tmpV.x+1)/2*innerWidth, y:(1-tmpV.y)/2*innerHeight, ok:tmpV.z<1}; }
{ const x=LX(START[0])+.5, z=LZ(START[1])+7; label(x,z,'the direct route','dim',heightAt(x,z)+.4,[0,9]); }
const LDeck0=Lidx(F.deck0), LDeck1=Lidx(F.deck1);

const LC0=Lof(CH.x0,chartPts[0][1]), LC1=Lof(...stopAt[SID.ridge]);
{ const x=LX((CH.x0+CH.x1)/2), z=LZ(CH.y0)-1.2; label(x,z,'<b>AutoTrade · ride the account</b><span>the ridge is the equity curve · illustrative</span>','big',heightAt(x,z)+4.6,[LC0-10,LC1-4]); }
SIG.forEach(([k,a,t,b,d,c])=>{ const [px,py]=chartPts[k]; const x=LX(px), z=LZ(py)-.9; const Lk=cum[idxPx(px,py)]; label(x+.45,z,`<b class="${c===0xff7a7a?'down':'up'}">${a} · ${t}</b><span>${b}</span><span>${d}</span>`,'sig',heightAt(x,z)+2.6,[Lk-2.6,Math.min(Lk+1.4,LC1-3)]); });
const LJ0=Lidx(F.j0), LJL=Lidx(F.jLip), LJE=Lidx(F.jLand);
label(pts3[F.jLip].x,pts3[F.jLip].z,'<b>Ottawa</b><span>takeoff</span>','city',pts3[F.jLip].y+2.4,[LJ0-14,LJE+10]);
label(pts3[F.jLand].x-1.4,pts3[F.jLand].z,'<b>Riyadh</b><span>landing</span>','city',pts3[F.jLand].y+3.6,[LJ0-14,LJE+10]);
{ const m=pts3[Math.round((F.jLip+F.jLand)/2)]; label(m.x,m.z,'2025 · moved 9,800 km','acc',m.y+3.4,[LJ0-8,LJE+6]); }
const LK0=Lidx(F.k0), LKL=Lidx(F.kLip), LKE=Lidx(F.kLand), LR0=Lidx(F.r0), LR1=Lidx(F.r1), LRp=Lidx(F.r0-6), LRo=Lidx(F.r1+12);
const trick=document.createElement('div'); trick.className='lbl trick'; labelsEl.append(trick);

const FOC=S(SID.fog); FOC.L=Lof(...stopAt[SID.fog]);
const fogStart=FOC.L-17, fogPeak=FOC.L-4, fogClear=FOC.L+.6;
label(LODGE.x+1,LODGE.z-1,'<b>Base lodge</b>','dim',heightAt(LODGE.x,LODGE.z)+5.4,[LA-5,LA+7]);
{ const x=LX(stopAt[SID.lodge][0])+8, z=LZ(stopAt[SID.lodge][1]); label(x,z,'skis off · the climb is the plan','acc',heightAt(x,z)+1.8,[LA-3,LA+16]); }

/* ---------- stops ---------- */
const panels=document.getElementById('panels'), spacer=document.getElementById('spacer');
const postGeo=new THREE.CylinderGeometry(.05,.05,2.2,8), signGeo=new THREE.BoxGeometry(.9,.42,.06);
STOPS.forEach(s=>{
  [s.x,s.y]=stopAt[s.id]; s.L=Lof(s.x,s.y);
  const p=pointAt(s.L); const x=p.x+(s.side==='right'?2.1:-2.1), z=p.z, h=heightAt(x,z);
  s.baseMat=new THREE.MeshStandardMaterial({color:0x40372e,roughness:1}); s.post=new THREE.Mesh(postGeo,s.baseMat); s.post.position.set(x,h+1.1,z); scene.add(s.post);
  s.signMat=new THREE.MeshBasicMaterial({color:s.goal?0x1e2a38:0x223042}); s.sign=new THREE.Mesh(signGeo,s.signMat); s.sign.position.set(x,h+2.05,z+.05); scene.add(s.sign);
  s.top=new THREE.Vector3(x,h+2.05,z);
  const ring=document.createElement('div'); ring.className='ring'+(s.goal?' goal':''); ring.textContent=s.n;
  ring.onclick=()=>{ scrollTo({top:pxOfL(s.L),behavior:'smooth'}); s.open=true; };
  labelsEl.append(ring); s.ring=ring;
  const pn=document.createElement('div'); pn.className='panel'+(s.goal?' goalp':'');
  const frames=s.shots?'<div class="frames">'+PHOTOS.map(f=>`<img data-src="assets/${f}.jpg" alt="Hockey photo by Shots by PHK" decoding="async">`).join('')+'</div>':'';
  pn.innerHTML=`<div class="k">${s.n} · ${s.k}</div><h3>${s.t}</h3><p>${s.p}</p>${frames}<div class="meta">${s.m.map(x=>`<span>${x}</span>`).join('')}</div>
    <div class="detail"><div>${s.d}</div></div><button class="more${s.case?' case':''}">${s.case?s.caseLabel:(s.essays?'ESSAYS':'MORE')}</button>`;
  const btn=pn.querySelector('.more'); btn.onclick= s.case ? ()=>openCase(s.case) : ()=>{ s.open=!s.open; };
  pn.querySelectorAll('[data-essay]').forEach(b=>b.onclick=()=>openReader(b.dataset.essay));
  pn.querySelectorAll('.detail [data-page]').forEach(b=>b.onclick=()=>openCase(b.dataset.page));
  panels.append(pn); s.pn=pn; s.btn=btn; s.open=false;
});

await tick();
/* ---------- pacing: slow at stops and features, quicker between ---------- */
const KPX=62, PACE=[]; let acc=0;
const slowAt=[...STOPS.map(s=>s.L)], featR=[[LDeck0-3,LDeck1+3],[LJ0-2,LJE+3],[LK0-2,LR1+3],[LC0,LC1]];
for(let L=0;L<=total+.05;L+=.05){ let m=1+3.2*Math.exp(-(((L)/2.5)**2));
  for(const s of slowAt) m+=5.5*Math.exp(-(((L-s)/1.6)**2));
  for(const [a,b] of featR) if(L>a&&L<b) m+=1.3;
  if(L>fogStart&&L<FOC.L) m+=.8;
  PACE.push(acc); acc+=KPX*.05*m; }
const totalPx=acc;
const LofPx=px=>{ let lo=0,hi=PACE.length-1; if(px>=PACE[hi]) return total; while(lo<hi-1){const m=(lo+hi)>>1; if(PACE[m]<=px) lo=m; else hi=m;} return (lo+(px-PACE[lo])/((PACE[hi]-PACE[lo])||1))*.05; };
const pxOfL=L=>PACE[clamp(Math.round(L/.05),0,PACE.length-1)];

/* ---------- motion ---------- */
const END=Math.round(innerHeight*1.1); const sizeSpacer=()=>spacer.style.height=(totalPx+END+innerHeight)+'px'; sizeSpacer();
let Lc=0, camPos=null, camTgt=null, side=0, lift=0, zoom=1;
const hero=document.getElementById('hero');
const meter=document.getElementById('meter'), meterFill=document.getElementById('meterFill'), meterCap=document.getElementById('meterCap');
const gog=document.getElementById('goggles'), gogFog=document.getElementById('gogFog');
const reachedSign=new THREE.MeshBasicMaterial({color:0x9ad6ff}), goalSign=new THREE.MeshBasicMaterial({color:0x6b8aa3});
const qCur=new THREE.Quaternion(), qT=new THREE.Quaternion(), mtx=new THREE.Matrix4(), UP=new THREE.Vector3(0,1,0);
let snowBoost=0, leanS=0, pitchHike=0, trickTxt='', hsFrame=0, pitchS=0, turnS=0, lastSg=0, plantSide='L', plantAt=-99; const A={};

let _ft=performance.now(), _fn=0, _fs=performance.now(), quiet=0, wake=true, _lastR=0, _pL=0; const _pc=new THREE.Vector3();
['scroll','wheel','touchstart','touchmove','pointerdown','keydown','resize','click'].forEach(e=>addEventListener(e,()=>{wake=true;},{passive:true}));
function adapt(){ const now=performance.now(); _fn++; if(now-_fs>1000){ const fps=_fn*1000/(now-_fs); _fn=0; _fs=now;
    let nd=dpr; if(fps<50&&dpr>.75){ nd=Math.max(.75,dpr-.25); DPR_MAX=nd; } else if(fps>58&&dpr<DPR_MAX) nd=Math.min(DPR_MAX,dpr+.25);
    if(nd!==dpr){ dpr=nd; renderer.setPixelRatio(dpr); composer.setPixelRatio(dpr); renderer.setSize(innerWidth,innerHeight); composer.setSize(innerWidth,innerHeight); } } }
function frame(){ const _now=performance.now();
  if(caseEl.classList.contains('on')||reader.classList.contains('on')){ _fs=_now; _fn=0; requestAnimationFrame(frame); return; }
  if(!wake && quiet>45 && _now-_lastR<1000 && Math.abs(LofPx(scrollY)-Lc)<1e-3 && !(Lc>LDeck0-14&&Lc<LDeck1+8)){ _fs=_now; _fn=0; requestAnimationFrame(frame); return; }
  wake=false; _lastR=_now; adapt();
  const Lt=LofPx(scrollY);
  const endT=clamp((scrollY-totalPx)/(END*.85),0,1); endE+=((reduce?endT:endT)-endE)*(reduce?1:.06); const eE=ss(endE);
  hemi.intensity=.2+.35*eE; moon.intensity=.3+.75*eE+(Lc>LA-6?.35:0); beacon.intensity=60*Math.max(eE,.25*fracB(Lc)); peakMoon.intensity=Lc>LA-6?(2.2+2*eE):0;
  glowA.material.opacity=.18+.3*eE; endEl.style.opacity=eE.toFixed(3); endEl.style.pointerEvents=eE>.6?'auto':'none';
  Lc = reduce ? Lt : Lc+(Lt-Lc)*.085;
  const L=Lc, S0=sampleAt(L), p=S0.p, i=S0.i, md=mode[i];
  tubeA.geometry.setDrawRange(0, Math.floor(fracA(L)*SEGA)*RAD*6);
  glowA.geometry.setDrawRange(0, Math.floor(fracA(L)*SEGA)*RAD*6);
  tubeB.geometry.setDrawRange(0, Math.floor(fracB(L)*SEGB)*RAD*6);

  // ---- rider: heading; skis seated on the snow at tip and tail; smooth lean
  const a0=pointAt(L-1.1), b0=pointAt(L+1.6); const dir=b0.clone().sub(a0);
  const flatDir=new THREE.Vector3(dir.x,0,dir.z).normalize();
  const climbK0=dir.y/Math.max(.01,Math.hypot(dir.x,dir.z)); climbW+=((L>LA+.3&&climbK0>.45?1:0)-climbW)*(reduce?1:.06);
  if(climbW>.001){ const e=1.4, gx=heightAt(p.x+e,p.z)-heightAt(p.x-e,p.z), gz=heightAt(p.x,p.z+e)-heightAt(p.x,p.z-e); const up=new THREE.Vector3(gx,0,gz); if(up.lengthSq()>1e-6){ up.normalize(); wallDir.lerp(up,.08).normalize(); } }
  const faceDir=flatDir.clone().lerp(wallDir,climbW).normalize();
  let pitchT=Math.atan2(-dir.y,Math.hypot(dir.x,dir.z)), rootY=p.y-.04;
  if(md==='ski'){ const hl=1.42, hT=heightAt(p.x+flatDir.x*hl,p.z+flatDir.z*hl), hB=heightAt(p.x-flatDir.x*hl,p.z-flatDir.z*hl), hM=heightAt(p.x,p.z);
    pitchT=Math.atan2(hB-hT,2*hl); rootY=Math.max(p.y-.04,(hT+hB)/2+.06,hM+.06); }
  if(md==='air') pitchT*=.3;
  if(L>LA+.3) pitchT=lerp(-.08,CLIMB_PITCH,climbW);
  pitchS+=(pitchT-pitchS)*(md==='ski'?.2:(climbW>.01?.08:.35)); const pitch=pitchS;
  mtx.lookAt(new THREE.Vector3(),faceDir.clone().negate(),UP); qT.setFromRotationMatrix(mtx);
  qT.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),pitch));
  const c1=pointAt(L+.3).sub(pointAt(L-.3)), c2=pointAt(L+2.4).sub(pointAt(L+1.8)); c1.y=0; c2.y=0; const turn=c1.normalize().cross(c2.normalize()).y;
  turnS+=(turn-turnS)*.12; const turnStr=clamp(Math.abs(turnS)*2.2,0,1);
  const leanT=(md==='ski')?clamp(-turnS*1.4,-.4,.4):0; leanS+=(leanT-leanS)*.09;
  qT.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),leanS));
  qCur.slerp(qT, reduce?1:.14); skier.quaternion.copy(qCur);
  skier.position.set(p.x-wallDir.x*WALL_OFF*climbW,rootY+.05*climbW,p.z-wallDir.z*WALL_OFF*climbW);
  // a pole plant at every turn change, alternating sides
  if(md==='ski'&&Math.abs(turnS)>.035){ const sg=Math.sign(turnS); if(sg!==lastSg){ lastSg=sg; plantSide=sg>0?'R':'L'; plantAt=L; } }
  const pe=(L-plantAt)/1.5, plantAmt=(pe>0&&pe<1&&md==='ski')?Math.sin(Math.PI*pe):0;
  // ---- body targets
  const T={hipL:-.6,hipR:-.6,kneeL:1.05,kneeR:1.05,spX:.42,spY:0,spZ:0,shXL:-.5,shXR:-.5,shZ:.28,elL:-.85,elR:-.85,wrL:.55,wrR:.55,skiX:0};
  let yaw=0, hop=0, cork=0, butter=0, snap=false;
  const seg=(x0,x1)=>clamp((L-x0)/((x1-x0)||1),0,1);
  if(md==='ski'){ const fl=.38+.42*turnStr; T.hipL=T.hipR=-(.35+.6*fl); T.kneeL=T.kneeR=.72+.95*fl; const inn=.3*turnStr;
    if(turnS>0){ T.kneeR+=inn; T.hipR-=inn*.5; } else { T.kneeL+=inn; T.hipL-=inn*.5; }
    T.spX=.3+.3*fl; T.spZ=-leanS*.7; T.spY=clamp(-turnS*1.1,-.35,.35);
    const S=plantSide, O=S==='L'?'R':'L'; T['shX'+S]-=.65*plantAmt; T['wr'+S]-=1.0*plantAmt; T['el'+S]-=.15*plantAmt; T['shX'+O]+=.12*plantAmt; }
  if(L>LJ0&&L<=LJL){ const r=seg(LJ0,LJL); T.hipL=T.hipR=-(.6+.55*r); T.kneeL=T.kneeR=1.1+.9*r; T.spX=.6; T.shXL=T.shXR=-.9; T.elL=T.elR=-.5; yaw=-.75*easeIO(r); }
  if(L>LJL&&L<LJE){ const t=seg(LJL,LJE), sp=easeIO(clamp((t-.03)/.84,0,1)); snap=true; T.hipL=T.hipR=-1.3; T.kneeL=T.kneeR=2.05; T.spX=.8; T.shXL=T.shXR=-1.15; T.shZ=.45; T.elL=T.elR=-.4; T.wrL=T.wrR=.2;
    if(t>.3&&t<.75){ T.shXR=-.25; T.elR=-1.7; T.wrR=0; }
    if(t>.86){ const e=seg(LJL+(LJE-LJL)*.86,LJE); T.hipL=T.hipR=lerp(-1.3,-.8,e); T.kneeL=T.kneeR=lerp(2.05,1.3,e); }
    cork=-.75+sp*(Math.PI*4+.75); }
  if(L>LK0&&L<=LKL){ const r=seg(LK0,LKL); T.hipL=T.hipR=-(.55+.5*r); T.kneeL=T.kneeR=1.05+.8*r; T.spX=.55; T.shXL=T.shXR=-.8; yaw=-.4*easeIO(r); }
  if(L>LKL&&L<LKE){ const t=seg(LKL,LKE), sp=easeIO(clamp((t-.04)/.86,0,1)); snap=true; T.hipL=T.hipR=-1.25; T.kneeL=T.kneeR=1.95; T.spX=.75; T.shXL=T.shXR=-1; yaw=-.4+sp*(Math.PI*2+.4);
    const gr=sm(.18,.32,t)*(1-sm(.68,.82,t)); T.skiX=.55*gr; T.kneeL=T.kneeR=1.95+.3*gr; if(gr>.2){ T.shXL=-.55; T.elL=-1.25; T.wrL=.3; } }
  if(L>LRp&&L<=LR0){ const r=seg(LRp,LR0); yaw=easeIO(r)*Math.PI/2; hop=.12*Math.sin(Math.PI*r); }
  if(L>LR0&&L<=LR1){ const r=seg(LR0,LR1); T.hipL=T.hipR=-.55; T.kneeL=T.kneeR=.95; T.spX=.25; T.shXL=T.shXR=-.25; T.shZ=1.05; T.elL=T.elR=-.3; T.wrL=T.wrR=.2;
    if(r<.38) yaw=Math.PI/2; else if(r<.62){ const q=(r-.38)/.24; yaw=Math.PI/2+Math.PI*easeIO(q); hop=.32*Math.sin(Math.PI*q); } else yaw=Math.PI*1.5; }
  if(L>LR1&&L<=LRo){ const r=seg(LR1,LRo); yaw=Math.PI*1.5+Math.PI*1.5*easeIO(r); T.hipL=T.hipR=-1.1; T.kneeL=T.kneeR=1.8; T.shXL=T.shXR=-.9; }
  if(L>LRo&&L<LRo+3.2){ const r=seg(LRo,LRo+3.2); yaw=Math.PI*3+Math.PI*easeIO(r); }
  if(md==='deck'){ const r=seg(LDeck0,LDeck1); butter=.3*sm(.05,.25,r)*(1-sm(.75,.95,r)); T.hipL=T.hipR=-.85; T.kneeL=T.kneeR=1.25; T.spX=.65; T.shZ=.65; T.shXL=T.shXR=-.6; }
  for(const x of [LJE,LKE]) if(L>x&&L<x+1.5){ const r=seg(x,x+1.5); T.hipL=T.hipR=lerp(-1.25,-.7,r); T.kneeL=T.kneeR=lerp(2,1.2,r); }
  const climbK=dir.y/Math.max(.01,Math.hypot(dir.x,dir.z)); const hiking=L>LA+.3, steep=hiking&&climbK>.45;
  if(hiking&&steep){ const u=L*CLIMB_F, sn=Math.sin(u*Math.PI*2), e=Math.tanh(2.6*sn)/Math.tanh(2.6); snap=true;
    // e=+1: left hand high on the rope, right foot stepped up; e=-1: the mirror
    T.shXL=-2.45-.5*e; T.shXR=-2.45+.5*e; T.elL=-.2-.95*(1-e)/2; T.elR=-.2-.95*(1+e)/2; T.shZ=.22; T.wrL=T.wrR=.25;
    T.hipR=-.95-.65*e; T.kneeR=1.35+.7*e; T.hipL=-.95+.65*e; T.kneeL=1.35-.7*e;
    T.spX=.18; T.spZ=.1*e; T.spY=.08*e; hop=.06*Math.abs(Math.sin(u*Math.PI*2)); }
  else if(hiking){ const w=L*2.6; snap=true; T.hipL=-.55*Math.sin(w)-.1; T.hipR=.55*Math.sin(w)-.1; T.kneeL=.25+.5*Math.max(0,Math.sin(w+1.2)); T.kneeR=.25+.5*Math.max(0,-Math.sin(w+1.2));
    T.spX=.28; T.spY=0; T.spZ=0; T.shXL=.35*Math.sin(w); T.shXR=-.35*Math.sin(w); T.shZ=.2; T.elL=T.elR=-.5; T.wrL=T.wrR=.6; }
  // ---- ease toward the targets: smooth on snow, quicker in the air
  const kb=reduce?1:(snap?.4:.13); for(const k in T){ const c=A[k]??T[k]; A[k]=c+(T[k]-c)*kb; }
  skiX=A.skiX;
  pelvX=(md==='air')?0:-pitch*(steep?0:.8); RJ.pelvis.rotation.set(pelvX,0,0);
  skisToBack(hiking); if(poleObjs.length&&poleObjs[0].visible===hiking) poleObjs.forEach(o=>o.visible=!hiking);
  legs('L',A.hipL,A.kneeL,-.04-A.spZ*.15); legs('R',A.hipR,A.kneeR,.04-A.spZ*.15); RJ.spine.rotation.set(A.spX,A.spY,A.spZ);
  arm('L',A.shXL,A.shZ,A.elL,A.wrL); arm('R',A.shXR,-A.shZ,A.elR,A.wrR);
  RJ.neck.rotation.set(-A.spX*.6,-A.spY*.5,0);
  plant();
  pose.quaternion.identity(); pose.position.set(0,hop,0);
  if(cork) pose.quaternion.setFromAxisAngle(new THREE.Vector3(.95,1,.3).normalize(),cork);
  else if(yaw) pose.rotation.set(0,yaw,0);
  if(butter){ pose.rotation.x+=butter; pose.position.y+=1.47*Math.sin(butter); }
  if(climbW>.5&&hiking&&steep){ skier.updateMatrixWorld(true);
    for(const sd of ['L','R']){ const w=wallDir, left=_v3.set(w.z,0,-w.x); RJ['Shoulder'+sd].getWorldPosition(_v1).sub(skier.position); shOff[sd].lerp(_v2.set(_v1.dot(left),_v1.y,_v1.x*w.x+_v1.z*w.z),.2); }
    const tL=handTarget(L,1,0), tR=handTarget(L,-1,.5); reach('L',tL); reach('R',tR); }
  trickTxt='';
  for(const [o,Lk,dur] of REVEAL){ const t=reduce?(L>=Lk?1:0):ss(clamp((L-Lk)/dur,0,1)); o.visible=t>.001; o.scale.set(1,Math.max(.001,t),1); }
  lamp.position.set(p.x,p.y+2.2,p.z+1.2); rim.position.set(p.x-1.5,p.y+1.8,p.z-1.5);
  { RJ.neck.updateWorldMatrix(true,false); _hp.set(0,.24,0); RJ.neck.localToWorld(_hp); const fw=new THREE.Vector3(0,0,1).applyQuaternion(qCur); fw.y=0; fw.normalize(); const climbing=L>LA+.3;
    _hd.copy(fw).multiplyScalar(climbing?.9:1).add(new THREE.Vector3(0,climbing?.55:-.42,0)).normalize();
    skier.getWorldQuaternion(_sq); _hd.applyQuaternion(_sqi.copy(_sq).invert()).applyQuaternion(pose.quaternion).applyQuaternion(_sq);
    { const hA=_hp.y-heightAt(_hp.x,_hp.z), hit=hA/Math.max(.15,-_hd.y); airK+=((md==="air"?.3:1)-airK)*.08; head.intensity=(climbing?30:200)*(.6+.4*sm(1.5,7,hit))*airK; } const toCam=camera.position.clone().sub(_hp).normalize(), face=Math.max(0,_hd.dot(toCam)); beamM.uniforms.k.value=(climbing?.45:1)*(1-.85*sm(.2,.75,face)); lens.visible=face<.5; _hp.addScaledVector(_hd,.22); head.position.copy(_hp); head.target.position.copy(_hp).addScaledVector(_hd,12);
    beam.position.copy(_hp); beam.quaternion.setFromUnitVectors(_up,_hd); lens.position.copy(_hp).addScaledVector(_hd,.16);
    const sp=project(_hp), bp=project(_bt.copy(_hp).addScaledVector(_hd,7)); const R0=Math.min(innerWidth,innerHeight)*.55;
    veil.style.setProperty('--x',sp.x+'px'); veil.style.setProperty('--y',sp.y+'px'); veil.style.setProperty('--bx',(bp.ok?bp.x:sp.x)+'px'); veil.style.setProperty('--by',(bp.ok?bp.y:sp.y)+'px'); veil.style.setProperty('--r',R0+'px');
    veil.style.setProperty('--o', ((1-sm(0,.04,-(L-0.6)))*(1-.35*fracB(L))*(1-ss(endE))).toFixed(3)); }

  // ---- stops
  let best=null,bw=0;
  STOPS.forEach(s=>{ const reached=L>=s.L-.06; s.ring.classList.toggle('reached',reached); s.sign.material= reached?(s.goal?goalSign:reachedSign):s.signMat;
    const dd=L-s.L; const w= dd<0 ? ss(clamp(1+dd/4,0,1)) : ss(clamp(1-(dd-2.2)/3,0,1)); s.w=w; if(w>bw){bw=w;best=s;} if(w<.25) s.open=false; });

  // ---- camera: in front of the mountain, panning down with you; pulls back for the big features
  const wide=innerWidth>760;
  const near=(a,b,pad=5)=>ss(clamp(1-Math.max(a-L,L-b,0)/pad,0,1));
  const nDeck=near(LDeck0-5,LDeck1+2);
  const zT=1 - .3*nDeck - .2*near(LK0-3,LRo+3) + .08*near(LJ0,LJE) - .08*near(LC0,LC1);
  zoom+=(zT*1*(wide?1:1.3)*(1+1.5*ss(endE))-zoom)*.04;
  const tSide = best&&wide ? (best.side==='right'?1:-1)*5.2*bw : 0;
  const tLift = best ? (best.open?4.5:1.8)*bw : 0;
  side+=(tSide-side)*.05; lift+=(tLift-lift)*.05;
  const scrC=new THREE.Vector3(BIG.cx,BIG.cy-.6,BIG.z);
  const wantT=new THREE.Vector3(p.x+side*Math.min(1,zoom), p.y+.9-(2.3+lift)*Math.min(1,zoom), p.z).lerp(scrC,.55*nDeck);
  const wantP=new THREE.Vector3(p.x+side*.3, p.y+10.5*zoom, p.z+27*zoom);
  if(!camPos||reduce){camPos=wantP.clone(); camTgt=wantT.clone();} else { camPos.lerp(wantP,.07); camTgt.lerp(wantT,.09); }
  camera.position.copy(camPos); camera.lookAt(camTgt);
  { const mv=_pc.distanceToSquared(camPos)+Math.abs(Lc-_pL)+Math.abs(endT-endE); quiet=mv<1e-6?quiet+1:0; _pc.copy(camPos); _pL=Lc; }
  { let gb=null,gd=1e9; for(const g of GLOWS){ const d=g.position.distanceToSquared(p); if(d<gd){gd=d;gb=g;} } if(gb){ localGlow.position.copy(gb.position); localGlow.color.copy(gb.color); localGlow.intensity=gb.intensity; localGlow.distance=gb.distance; localGlow.decay=gb.decay; } }
  moon.position.set(p.x-26,p.y+40,p.z+18); moon.target.position.copy(p);

  // ---- focus: the snow piles in and the view softens, then it fades as you find something to build
  let f=0;
  if(!reduce){ if(L<FOC.L-.5) f=ss(clamp((L-fogStart)/(FOC.L-.5-fogStart),0,1)); else f=1-ss(clamp((L-(FOC.L-.5))/4.5,0,1)); }
  gog.style.display='none';
  haze.style.opacity=(f*.4).toFixed(3);
  snowBoost=clamp((L-(fogStart-8))/(FOC.L-fogStart+8),0,1)*(L<FOC.L-.5?1:1-ss(clamp((L-(FOC.L-.5))/5,0,1)));
  scene.fog.density=FOG0+f*.03+fracB(L)*.004;
  const found=L>=FOC.L-.5;
  meter.style.opacity=(L>fogStart && L<FOC.L+5)?(found?(1-ss(clamp((L-FOC.L)/5,0,1))):1):0;
  meterFill.style.width=Math.round((found?lerp(.35,1,ss(clamp((L-(FOC.L-.5))/3,0,1))):1-f*.65)*100)+'%';
  meterFill.style.background=found?'var(--up)':'var(--track)';
  found?'Focus · found something worth building':(f>.05?'Focus · slipping':'Focus');

  if(L>LDeck0-14&&L<LDeck1+8&&(hsFrame++%3===0)) drawHarbor((L-LDeck0)/(LDeck1-LDeck0), performance.now()/1000);
  { const q=project(new THREE.Vector3(p.x,p.y+3.4,p.z)); trick.style.opacity=trickTxt&&q.ok?1:0; if(trickTxt){ trick.textContent=trickTxt; trick.style.transform=`translate(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px) translate(-50%,-50%)`; } }
  composer.render();

  LABELS.forEach(lb=>{ const vis=!lb.range||(L>lb.range[0]&&L<lb.range[1]); const q=project(lb.pos);
    lb.el.style.opacity=vis&&q.ok?1:0; if(q.ok&&vis){ const hw=(lb.w||(lb.w=lb.el.offsetWidth))/2+10; const lx=clamp(q.x,hw,innerWidth-hw), ly=clamp(q.y,20,innerHeight-20); lb.el.style.transform=`translate(${lx.toFixed(1)}px,${ly.toFixed(1)}px) translate(-50%,-50%)`; } });
  STOPS.forEach(s=>{ const q=project(s.top); s.ring.style.opacity=q.ok&&Math.abs(L-s.L)<40?1:0;
    if(q.ok) s.ring.style.transform=`translate(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px) translate(-50%,-50%)`;
    const pn=s.pn, o=clamp((s.w-.25)/.5,0,1);
    pn.style.opacity=(o*(1-ss(endE))).toFixed(3); pn.classList.toggle('live',o>.5); const op=s.open&&o>.5; pn.classList.toggle('open',op);
    if(!s.case) s.btn.textContent=op?'LESS':(s.essays?'ESSAYS':'MORE');
    if(o<=0||!q.ok) return;
    const w=pn.offsetWidth;
    let x=wide?(s.side==='right'?q.x+34:q.x-34-w):12;
    let y=wide?q.y-30:innerHeight-pn.offsetHeight-16;
    x=clamp(x,12,innerWidth-w-12); y=clamp(y,16,Math.max(16,innerHeight-pn.offsetHeight-16));
    pn.style.transform=`translate(${x.toFixed(1)}px,${(y+(1-o)*14).toFixed(1)}px)`; });

  hero.style.opacity=Math.max(0,1-L/2.4); hero.style.pointerEvents='none';
  requestAnimationFrame(frame);
}

/* snow: steady flurries, a squall around the focus section */
const cv=document.getElementById('snow'), sx=cv.getContext('2d'); let flakes=[];
function rs(){const sd=Math.min(devicePixelRatio,1.5); cv.width=innerWidth*sd;cv.height=innerHeight*sd;sx.setTransform(sd,0,0,sd,0,0);
  flakes=Array.from({length:Math.round(innerWidth/1.2)},()=>({x:Math.random()*innerWidth,y:Math.random()*innerHeight,r:Math.random()*1.6+.4,v:Math.random()*.6+.35,d:Math.random()*7}));}
function snow(){sx.clearRect(0,0,innerWidth,innerHeight); const h=snowBoost; const n=Math.round(flakes.length*(.12+.88*h));
  for(let i=0;i<n;i++){const f=flakes[i]; f.y+=f.v*(1+.8*h); f.d+=.01; f.x+=Math.sin(f.d)*.3 - h*.9*f.v; if(f.y>innerHeight){f.y=-4;f.x=Math.random()*innerWidth*1.3} if(f.x<-10) f.x=innerWidth+5;
    sx.globalAlpha=.4+.2*h; sx.beginPath(); sx.arc(f.x,f.y,f.r,0,7); sx.fillStyle='#e8edf3'; sx.fill();}
  if(!reduce) requestAnimationFrame(snow);}

if('scrollRestoration' in history) history.scrollRestoration='manual';
addEventListener('resize',()=>{ renderer.setSize(innerWidth,innerHeight); composer.setSize(innerWidth,innerHeight); camera.aspect=innerWidth/innerHeight; camera.updateProjectionMatrix(); sizeSpacer(); rs(); });
{ const hid=[]; scene.traverse(o=>{ if(!o.visible){ hid.push(o); o.visible=true; } }); try{ await renderer.compileAsync(scene,camera); renderer.initTexture(HS.tex); }catch(e){} hid.forEach(o=>o.visible=false); }
document.getElementById('loading').remove();
rs(); snow(); requestAnimationFrame(frame);
setTimeout(()=>document.querySelectorAll('img[data-src]').forEach(i=>{i.src=i.dataset.src;}),2500);

