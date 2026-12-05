/* PHK Studio site builder: the simple editor every spec site comes with.
   Opens from "Edit this site" in the spec bar (or ?edit). The owner can:
   - change any words on the page (click them), and swap photos (click them)
   - change the name and the main colour
   - hide, show and reorder sections (3D scene sections stay put: changing those is a job for me)
   - add new blocks: text, a quote, a banner, three points, a button, a photo
   - switch the design's base theme (where the design has them, e.g. the trades design: electrician, plumber…)
   - show their own 3D model in place of the sample one (where the design can, e.g. their real house or building)
   Saving works in two steps, like a normal site editor:
   - a DRAFT: every change is kept in this browser (localStorage) as you make it. Only you see it.
   - PUBLISH: sends the draft to the publish service, which writes site.json (and any new photos into uploads/)
     next to the page. Every visitor's page loads site.json, so that's what's live.
   The publish service is POST /api/site-publish on tools/server.py when working locally; a hosted site sets
   <meta name="phk-publish" content="https://…"> to point at its own. If it can't be reached, the owner can
   download the changes as site.json and send them to me instead.
   Loaded by spec-kit.js. Written by Claude (Anthropic) for PHK Studio. */
(() => {
  if (window.PHKBuilder) return;
  const root = document.documentElement, KIT = window.PHKSpec || {};
  const id = root.dataset.spec || 'site', KEY = 'phk-builder:' + id;
  const studio = new URL('../', document.currentScript?.src || location.href).href;   // spec-builder.js lives in specs/
  const narrow = () => innerWidth < 760;
  const blank = () => ({ text: {}, img: {}, hidden: [], order: null, blocks: [], brand: '', accent: '', theme: '', model: '' });
  const norm = x => Object.assign(blank(), JSON.parse(JSON.stringify(x || {})));   // always a fresh copy, never shared
  const same = (a, b) => JSON.stringify(norm(a)) === JSON.stringify(norm(b));
  const PUB_URL = new URL('site.json', location.href).href;
  const META = document.querySelector('meta[name="phk-publish"]')?.content;
  const ENDPOINT = META || '/api/site-publish';
  // the showcase designs on the studio site have no publish service: there, Publish explains instead of failing
  const DEMO = !META && !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  let PUB = blank(), hasPub = false;   // what's live (site.json), filled in by start()
  let S = blank();                     // what you see: your draft if you have one, else what's live
  let saveNote = '', mark = null, pubState = '';   // pubState: '', 'busy', 'done', 'fail'
  const dirty = () => !same(S, PUB);
  // the draft only exists while it differs from what's live
  // a big 3D model doesn't fit in the browser's storage: it stays on the page until a reload, and publishing keeps it
  const MODEL_KEEP = 2_500_000;
  let modelNote = '';
  const save = () => {
    const big = S.model.startsWith('data:') && S.model.length > MODEL_KEEP;
    modelNote = big ? 'This model is too big to keep in the draft. Publish to keep it: until then it goes if you reload.' : '';
    try { if (dirty()) localStorage.setItem(KEY, JSON.stringify(big ? { ...S, model: '' } : S)); else localStorage.removeItem(KEY); saveNote = ''; }
    catch (_) { saveNote = 'This browser is out of room, so the last change won\'t survive a reload. Try a smaller photo, or publish now.'; }
    if (pubState === 'done' || pubState === 'fail' || pubState === 'demo') pubState = '';
    render?.(); mark?.();
  };

  /* ---------- page styles for edit mode and for added blocks ---------- */
  const css = document.createElement('style');
  css.textContent = `
  html.phkb-on [data-bid],html.phkb-on .phkb-block [data-edit]{outline:1px dashed rgba(127,127,127,.0);outline-offset:3px;cursor:text;transition:outline-color .15s}
  html.phkb-on [data-bid]:hover,html.phkb-on .phkb-block [data-edit]:hover{outline-color:rgba(127,127,127,.7)}
  html.phkb-on [data-bid]:focus,html.phkb-on .phkb-block [data-edit]:focus{outline:2px solid var(--accent,#4c8dff);outline-offset:3px}
  html.phkb-on img[data-iid],html.phkb-on .phkb-photo{cursor:copy}
  html.phkb-on img[data-iid]:hover,html.phkb-on .phkb-photo:hover{outline:2px dashed var(--accent,#4c8dff);outline-offset:-2px}
  html.phkb-on [data-sid].phkb-flash{outline:2px solid var(--accent,#4c8dff);outline-offset:-2px}
  [data-sid].phkb-hid{display:none!important}
  html.phkb-open .spec-bar{right:350px}
  @media (max-width:760px){html.phkb-open .spec-bar{display:none}}
  .phkb-block{position:relative;z-index:2;padding:72px 24px}
  .phkb-block .phkb-in{max-width:1080px;margin:0 auto}
  .phkb-block h2{font-size:clamp(28px,4vw,44px);line-height:1.08;margin:0 0 14px;letter-spacing:-.01em}
  .phkb-block p{font-size:17px;line-height:1.6;margin:0;max-width:62ch;opacity:.85}
  .phkb-block blockquote{margin:0;font-size:clamp(22px,3vw,32px);line-height:1.3;max-width:30ch}
  .phkb-block cite{display:block;margin-top:14px;font-style:normal;opacity:.7;font-size:15px}
  .phkb-block.banner{padding:22px 24px;background:var(--accent,#4c8dff)!important;color:#fff}
  .phkb-block.banner p{opacity:1;font-weight:700;max-width:none;text-align:center}
  .phkb-block .phkb-three{display:grid;grid-template-columns:repeat(3,1fr);gap:28px;margin-top:8px}
  .phkb-block .phkb-three h3{margin:0 0 8px;font-size:20px}
  .phkb-block .phkb-three p{font-size:15.5px}
  .phkb-block .phkb-btn{display:inline-block;margin-top:22px;padding:14px 22px;border-radius:999px;background:var(--accent,#4c8dff);color:#fff;font-weight:700;text-decoration:none}
  .phkb-block .phkb-photo{display:block;width:100%;aspect-ratio:16/8;object-fit:cover;border-radius:10px;background:rgba(127,127,127,.18)}
  .phkb-block .phkb-photo.empty{display:grid;place-items:center;font-size:15px;opacity:.75}
  @media (max-width:760px){.phkb-block{padding:52px 20px}.phkb-block .phkb-three{grid-template-columns:1fr;gap:18px}}`;
  document.head.appendChild(css);

  /* ---------- find what's editable: words, photos, sections ---------- */
  const NOT = 'script,style,noscript,svg,canvas,iframe,input,select,textarea,option,.spec-bar,#phkb-host,[data-brand],[data-initial],[aria-hidden="true"]';
  const isFixed = el => { const p = getComputedStyle(el).position; return p === 'fixed'; };
  const words = [], photos = [], sections = [];
  function index() {
    const all = [...document.body.querySelectorAll('*')].filter(el => !el.closest(NOT) && !el.closest('.phkb-block') && !el.closest('[data-sid].phkb-hid'));
    // an element is a "word" if it holds its own text, holds no controls or brand names, and isn't inside another word
    const has = el => [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
    const cand = new Set(all.filter(el => has(el) && !el.querySelector('input,select,textarea,canvas,img,svg,[data-brand],[data-initial]') && el.closest('body') && !isFixed(el)));
    let n = 0;
    for (const el of cand) { let p = el.parentElement, inside = false; while (p && p !== document.body) { if (cand.has(p)) { inside = true; break; } p = p.parentElement; }
      if (!inside) { el.dataset.bid = n++; words.push(el); } }
    let m = 0; for (const el of all) if (el.tagName === 'IMG' && !el.closest('.lb')) { el.dataset.iid = m++; photos.push(el); }
    // sections: the page's top-level blocks (inside <main> when there is one)
    const holder = document.querySelector('body > main') || document.body;
    // a plain wrapper around several sections counts as those sections
    const tops = [];
    const walk = parent => { for (const el of parent.children) {
      const inner = [...el.children].filter(c => c.matches('section,header,footer,article'));
      if (el.tagName === 'DIV' && inner.length >= 2 && !el.querySelector(':scope > canvas')) walk(el); else tops.push(el); } };
    walk(holder);
    let k = 0;
    for (const el of tops) {
      if (el.matches('script,style,nav,canvas,.spec-bar,#phkb-host,.lb,.label,link') || isFixed(el) || el.getBoundingClientRect().height < 30) continue;
      const scene = !!el.querySelector('canvas') || el.matches('.reel,.tune,.wall,.story,.bal,.svc') && [...el.querySelectorAll('*')].some(x => getComputedStyle(x).position === 'sticky');
      el.dataset.sid = k++;
      // its heading, else its id ("work" → "Work"), else its first line
      const h = el.querySelector('h1,h2,h3,h4'), idName = el.id && el.id[0].toUpperCase() + el.id.slice(1);
      const nm = h ? (h.innerText || h.textContent).split('\n').map(x => x.trim()).filter(Boolean).join(' ')
        : idName || (el.innerText || '').split('\n').map(x => x.trim()).find(Boolean) || '';
      sections.push({ el, sid: el.dataset.sid, scene, name: (nm || (el.tagName === 'FOOTER' ? 'Footer' : el.id) || 'Section').replace(/\s+/g, ' ').trim().slice(0, 38) });
    }
  }

  /* ---------- added blocks ---------- */
  const BLOCKS = {
    text:   { name: 'Text',        html: '<div class="phkb-in"><h2 data-edit>A new heading</h2><p data-edit>Write a few lines here. Click any words to change them.</p></div>' },
    quote:  { name: 'Quote',       html: '<div class="phkb-in"><blockquote data-edit>"Something kind a customer said about you."</blockquote><cite data-edit>Their name, where they\'re from</cite></div>' },
    banner: { name: 'Banner',      html: '<div class="phkb-in"><p data-edit>Open late this Friday · Something new to announce</p></div>' },
    three:  { name: 'Three points', html: '<div class="phkb-in"><h2 data-edit>Why people choose us</h2><div class="phkb-three">' +
      [1, 2, 3].map(i => `<div><h3 data-edit>Point ${i}</h3><p data-edit>One or two lines about it.</p></div>`).join('') + '</div></div>' },
    button: { name: 'Button',      html: '<div class="phkb-in"><h2 data-edit>Ready when you are.</h2><p data-edit>One line on what happens next.</p><a class="phkb-btn" data-edit href="#">Get in touch →</a></div>' },
    photo:  { name: 'Photo',       html: '<div class="phkb-in"><div class="phkb-photo empty" role="button" tabindex="0">Click to choose a photo</div><p data-edit style="margin-top:12px">A caption, if you like.</p></div>' },
  };
  const pageBg = () => {
    for (const el of [document.body, root, document.querySelector('footer'), ...sections.map(s => s.el).reverse()]) {
      if (!el) continue; const c = getComputedStyle(el).backgroundColor; if (c && c !== 'transparent' && !/rgba\(.*,\s*0\)$/.test(c)) return c; }
    return '#111';
  };
  function mountBlock(b) {
    const el = document.createElement('section'); el.className = 'phkb-block ' + b.type; el.dataset.blk = b.id; el.innerHTML = b.html;
    if (b.type !== 'banner') { el.style.background = pageBg(); el.style.color = getComputedStyle(document.body).color; }
    // after its section, and after any blocks already added there
    let ref = sections.find(s => s.sid == b.after)?.el;
    if (ref) { while (ref.nextElementSibling?.dataset.blk) ref = ref.nextElementSibling; ref.after(el); }
    else if (sections[0]) sections[0].el.before(el); else document.body.appendChild(el);
    if (editing) el.querySelectorAll('[data-edit]').forEach(x => x.contentEditable = 'true');
    return el;
  }

  /* ---------- apply the saved state ---------- */
  function applyAll() {
    for (const [k, v] of Object.entries(S.text)) { const el = words[k]; if (el) el.innerHTML = v; }
    for (const [k, v] of Object.entries(S.img)) { const el = photos[k]; if (el) { el.src = v; el.srcset = ''; } }
    if (S.order) { const holder = sections[0]?.el.parentElement; const movable = S.order.map(i => sections[i]).filter(Boolean);
      // reorder only the sections that may move, keeping 3D scene sections where they were
      const slots = sections.filter(s => !s.scene).map(s => ({ s, marker: document.createComment('slot') }));
      slots.forEach(o => o.s.el.before(o.marker));
      const queue = movable.filter(s => !s.scene); slots.forEach(o => { if (!queue.includes(o.s)) queue.push(o.s); });
      slots.forEach((o, i) => { const s = queue[i] || o.s; o.marker.replaceWith(s.el); });
      }
    sections.forEach(s => s.el.classList.toggle('phkb-hid', S.hidden.includes(+s.sid)));
    S.blocks.forEach(mountBlock);
    if (S.brand || S.accent) KIT.apply?.(S.brand || undefined, S.accent || undefined);
    if (S.model) KIT.setModel?.(S.model);
  }

  /* ---------- edit mode: click words to type, click photos to swap ---------- */
  let editing = false, render = null;
  const pickFile = () => new Promise(res => { const f = document.createElement('input'); f.type = 'file'; f.accept = 'image/*';
    f.onchange = () => { const file = f.files[0]; if (!file) return res(null);
      // shrink the photo so it fits in the browser's storage
      const img = new Image(); img.onload = () => { const s = Math.min(1, 1600 / Math.max(img.width, img.height)), c = document.createElement('canvas');
        c.width = Math.round(img.width * s); c.height = Math.round(img.height * s); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(img.src); res(c.toDataURL('image/jpeg', .82)); }; img.src = URL.createObjectURL(file); };
    f.click(); });
  const MODEL_MAX = 20 * 1024 * 1024;
  const pickModel = () => new Promise(res => { const f = document.createElement('input'); f.type = 'file'; f.accept = '.glb,model/gltf-binary';
    f.onchange = () => { const file = f.files[0]; if (!file) return res(null);
      if (!/\.glb$/i.test(file.name)) return res({ err: 'That isn\'t a .glb file. Most 3D scan apps and Blender can export one.' });
      if (file.size > MODEL_MAX) return res({ err: `That model is ${(file.size / 1048576).toFixed(0)} MB. Keep it under 20 MB: export with compressed textures, or send it to me and I'll slim it down.` });
      const r = new FileReader(); r.onload = () => res({ url: String(r.result).replace(/^data:[^;,]*/, 'data:model/gltf-binary'), name: file.name }); r.readAsDataURL(file); };
    f.click(); });
  function setEditing(on) {
    editing = on; root.classList.toggle('phkb-on', on);
    words.forEach(el => { if (on) { el.contentEditable = 'true'; el.spellcheck = true; } else el.removeAttribute('contenteditable'); });
    document.querySelectorAll('.phkb-block [data-edit]').forEach(el => on ? el.contentEditable = 'true' : el.removeAttribute('contenteditable'));
    render?.();
  }
  const blockOf = el => el.closest?.('.phkb-block');
  const saveBlock = blk => { const b = S.blocks.find(x => x.id === blk.dataset.blk); if (!b) return;
    const c = blk.cloneNode(true); c.querySelectorAll('[contenteditable]').forEach(x => x.removeAttribute('contenteditable')); b.html = c.innerHTML; save(); };
  document.addEventListener('input', e => {
    if (!editing) return; const el = e.target.closest?.('[data-bid],[data-edit]'); if (!el) return;
    const blk = blockOf(el); if (blk) return saveBlock(blk);
    S.text[el.dataset.bid] = el.innerHTML; save();
  }, true);
  // while editing, links and buttons on the page don't go anywhere, Enter finishes a one-line field, and pastes come in as plain text
  document.addEventListener('click', async e => {
    if (!editing || e.composedPath().includes(host)) return;
    const img = e.target.closest?.('img[data-iid], .phkb-photo');
    if (img) { e.preventDefault(); e.stopPropagation(); const url = await pickFile(); if (!url) return;
      if (img.classList.contains('phkb-photo')) { const n = document.createElement('img'); n.className = 'phkb-photo'; n.alt = ''; n.src = url; img.replaceWith(n); saveBlock(blockOf(n)); }
      else { img.src = url; img.srcset = ''; S.img[img.dataset.iid] = url; save(); }
      return; }
    if (e.target.closest?.('a,button,summary,label')) e.preventDefault();
  }, true);
  document.addEventListener('keydown', e => {
    if (!editing || e.key !== 'Enter') return; const el = e.target.closest?.('[data-bid],[data-edit]');
    if (el && !/^(P|LI|BLOCKQUOTE|DD|TD)$/.test(el.tagName)) { e.preventDefault(); el.blur(); }
  }, true);
  document.addEventListener('paste', e => {
    if (!editing || !e.target.closest?.('[data-bid],[data-edit]')) return;
    e.preventDefault(); document.execCommand('insertText', false, e.clipboardData.getData('text/plain'));
  }, true);

  /* ---------- the panel ---------- */
  const host = document.createElement('div'); host.id = 'phkb-host';
  const sh = host.attachShadow({ mode: 'open' });
  sh.innerHTML = `<style>
  :host{all:initial}
  *{box-sizing:border-box;font-family:Manrope,system-ui,-apple-system,sans-serif}
  .p{position:fixed;top:12px;right:12px;bottom:12px;width:330px;z-index:2147483000;display:flex;flex-direction:column;background:#0b0f16;color:#e8edf3;
    border:1px solid rgba(154,214,255,.22);border-radius:16px;box-shadow:0 20px 60px rgba(0,0,0,.45);font-size:13.5px;line-height:1.45;overflow:hidden}
  .hd{display:flex;align-items:flex-start;gap:10px;padding:16px 16px 12px;border-bottom:1px solid rgba(255,255,255,.08)}
  .hd b{font-size:16px;font-weight:800;display:block}.hd small{color:#8b96a5;font-size:12px}
  .hd .x{margin-left:auto}
  button{all:unset;cursor:pointer;box-sizing:border-box}
  .x{width:30px;height:30px;display:grid;place-items:center;border-radius:8px;color:#9aa4b2;font-size:16px;flex:none}.x:hover{background:rgba(255,255,255,.08);color:#fff}
  .bd{overflow:auto;padding:6px 16px 16px;flex:1;overscroll-behavior:contain}
  h4{margin:18px 0 8px;font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:#8b96a5;font-weight:700}
  .tog{display:flex;align-items:center;gap:12px;padding:12px;border-radius:12px;background:rgba(154,214,255,.07);border:1px solid rgba(154,214,255,.16)}
  .tog p{margin:0;color:#b8c2cf;font-size:12.5px}.tog b{display:block;color:#fff;font-size:13.5px}
  .sw{width:42px;height:24px;border-radius:99px;background:#2a3240;position:relative;flex:none;transition:background .2s}
  .sw::after{content:'';position:absolute;left:3px;top:3px;width:18px;height:18px;border-radius:50%;background:#fff;transition:transform .2s}
  .sw.on{background:#4c8dff}.sw.on::after{transform:translateX(18px)}
  .row{display:flex;gap:8px;align-items:center}
  input[type=text]{all:unset;box-sizing:border-box;flex:1;min-width:0;height:38px;padding:0 12px;border-radius:10px;background:#141a24;border:1px solid rgba(255,255,255,.1);color:#fff;font-size:13.5px}
  input[type=text]:focus{border-color:#4c8dff}
  input[type=color]{width:38px;height:38px;padding:0;border:1px solid rgba(255,255,255,.1);border-radius:10px;background:#141a24;cursor:pointer;flex:none}
  .secs{display:flex;flex-direction:column;gap:4px}
  .sec{display:flex;align-items:center;gap:4px;min-height:40px;padding:4px 4px 4px 10px;border-radius:10px;background:#121822}
  .sec span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .sec.off span{color:#6b7584;text-decoration:line-through}
  .sec.new span::before{content:'New · ';color:#4c8dff;font-weight:700}
  .sec .ib{width:32px;height:32px;display:grid;place-items:center;border-radius:8px;color:#9aa4b2;font-size:14px}
  .sec .ib:hover{background:rgba(255,255,255,.08);color:#fff}.sec .ib[disabled]{opacity:.25;pointer-events:none}
  .sec .lock{font-size:11px;color:#8b96a5;padding:0 8px;white-space:nowrap}
  .adds{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}
  .adds button{min-height:44px;display:grid;place-items:center;text-align:center;padding:6px;border-radius:10px;background:#121822;border:1px solid rgba(255,255,255,.08);font-size:12.5px;font-weight:600}
  .adds button:hover{border-color:#4c8dff;color:#fff}
  select{all:unset;box-sizing:border-box;width:100%;height:38px;padding:0 12px;border-radius:10px;background:#141a24;border:1px solid rgba(255,255,255,.1);color:#fff;font-size:13px;margin-top:6px;cursor:pointer}
  .pro{margin-top:18px;padding:14px;border-radius:12px;background:linear-gradient(140deg,rgba(255,180,77,.14),rgba(255,180,77,.04));border:1px solid rgba(255,180,77,.3)}
  .pro b{display:block;font-size:14px;color:#fff}.pro p{margin:6px 0 10px;color:#c9c2b4;font-size:12.5px}
  .pro ul{margin:0 0 12px;padding-left:18px;color:#c9c2b4;font-size:12.5px}
  .btn{display:inline-flex;align-items:center;justify-content:center;min-height:40px;padding:0 16px;border-radius:99px;background:#ffb44d;color:#05070b;font-weight:800;font-size:13px;text-decoration:none}
  .btn.g{background:transparent;color:#e8edf3;border:1px solid rgba(255,255,255,.18)}
  .ft{display:flex;gap:8px;align-items:center;padding:12px 16px;border-top:1px solid rgba(255,255,255,.08)}
  .ft{flex-wrap:wrap}
  .ft .note{flex:1;min-width:0;color:#8b96a5;font-size:12px;line-height:1.35}
  .ft .note b{display:block;color:#e8edf3;font-size:12.5px}
  .ft .note i{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:6px;background:#3ddc84;font-style:normal}
  .ft .note.d i{background:#ffb44d}.ft .note.f i{background:#ff5a5a}
  .btn[disabled]{opacity:.45;pointer-events:none}
  .lnk{all:unset;cursor:pointer;color:#8b96a5;font-size:12px;text-decoration:underline;text-underline-offset:3px;margin-top:14px;display:inline-block}.lnk:hover{color:#fff}
  .warn{color:#ffb44d;font-size:12px;margin-top:8px}
  .hint{margin:6px 0 0;color:#8b96a5;font-size:12px}
  select[data-f=theme]{padding-right:34px;background:#141a24 url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8'%3E%3Cpath d='M1 1l5 5 5-5' fill='none' stroke='%239aa4b2' stroke-width='1.6'/%3E%3C/svg%3E") no-repeat right 13px center}
  .mdl{display:flex;align-items:center;gap:8px;padding:10px 10px 10px 12px;border-radius:12px;background:#121822}
  .mdl>div{flex:1;min-width:0}.mdl b{display:block;color:#fff;font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.mdl p{margin:2px 0 0;color:#8b96a5;font-size:12px}
  .mini{position:fixed;right:14px;bottom:76px;z-index:2147483000;display:none;align-items:center;gap:8px;min-height:44px;padding:0 18px;border-radius:99px;background:#0b0f16;color:#fff;
    border:1px solid rgba(154,214,255,.3);font-weight:700;box-shadow:0 10px 30px rgba(0,0,0,.4)}
  .p.min{display:none}.p.min ~ .mini{display:flex}
  @media (max-width:760px){.p{top:auto;left:8px;right:8px;bottom:8px;width:auto;max-height:62vh}}
  </style>
  <div class="p" role="dialog" aria-label="Site builder"><div class="hd"><div><b>Site builder</b><small>Changes stay a draft until you publish.</small></div>
    <button class="x" data-a="min" aria-label="Minimise" title="Minimise">–</button><button class="x" data-a="close" aria-label="Close the builder" title="Close">✕</button></div>
    <div class="bd"></div>
    <div class="ft"></div></div>
  <button class="mini" data-a="max">✎ Site builder</button>`;
  const P = sh.querySelector('.p'), B = sh.querySelector('.bd'), F = sh.querySelector('.ft');
  const THEMES = window.PHK_THEMES || null, MODEL_SLOT = root.dataset.model || '';
  const themeNow = () => S.theme || KIT.theme?.id || '';
  let modelName = '';
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const brandNow = () => (document.querySelector('[data-brand]')?.textContent || '').trim();
  const accentNow = () => { const v = getComputedStyle(root).getPropertyValue('--accent').trim(); return /^#[0-9a-f]{6}$/i.test(v) ? v : '#4c8dff'; };
  // the list in page order, added blocks included
  const list = () => {
    return [...document.querySelectorAll('[data-sid],[data-blk]')].map(el => el.dataset.blk
      ? { blk: el.dataset.blk, el, name: (el.querySelector('h2,blockquote,p,h3')?.textContent || BLOCKS[S.blocks.find(b => b.id === el.dataset.blk)?.type]?.name || 'Block').trim().slice(0, 38) }
      : sections.find(s => s.sid === el.dataset.sid)); };
  render = () => {
    const L = list(); const movable = L.filter(x => x.blk || !x.scene);
    B.innerHTML = `
      <h4>Words and photos</h4>
      <button class="tog" data-a="edit" style="width:100%"><div style="flex:1"><b>${editing ? 'Editing is on' : 'Turn on editing'}</b><p>${editing ? 'Click any words on the page and type. Click a photo to swap it.' : 'Then click any words on the page to change them.'}</p></div><div class="sw ${editing ? 'on' : ''}"></div></button>
      <h4>Name and colour</h4>
      <div class="row"><input type="text" data-f="brand" placeholder="Your name or business" value="${esc(S.brand || brandNow())}" maxlength="40" aria-label="Name"><input type="color" data-f="accent" value="${S.accent || accentNow()}" aria-label="Main colour"></div>
      ${THEMES ? `<h4>Theme</h4>
      <select data-f="theme" aria-label="Theme" style="margin-top:0">${Object.values(THEMES).map(t => `<option value="${esc(t.id)}" ${t.id === themeNow() ? 'selected' : ''}>${esc(t.label || t.id)}</option>`).join('')}</select>
      <p class="hint">The same design reworded and recoloured for another trade. Your name and colour stay.</p>` : ''}
      ${MODEL_SLOT ? `<h4>Your 3D model</h4>
      <div class="mdl"><div><b>${S.model ? esc(modelName || 'Your model') : 'Sample model'}</b><p>${S.model ? 'Showing in place of the sample.' : `Show ${esc(MODEL_SLOT)} instead of the sample: a .glb from a 3D scan app, an architect or Blender, up to 20 MB.`}</p></div>
        <button class="btn g" data-a="model">${S.model ? 'Replace' : 'Upload'}</button>${S.model ? '<button class="x" data-a="nomodel" aria-label="Use the sample model again" title="Use the sample again">✕</button>' : ''}</div>
      ${modelNote ? `<div class="warn">${modelNote}</div>` : ''}` : ''}
      <h4>Sections</h4>
      <div class="secs">${L.map(x => {
        if (!x.blk && x.scene) return `<div class="sec"><span title="${esc(x.name)}">${esc(x.name)}</span><span class="lock" title="The 3D scene is built for this design. I can change it for you.">3D scene · locked</span></div>`;
        const mi = movable.indexOf(x), off = !x.blk && S.hidden.includes(+x.sid), key = x.blk ? 'b' + x.blk : 's' + x.sid;
        return `<div class="sec ${off ? 'off' : ''} ${x.blk ? 'new' : ''}" data-k="${key}"><span title="${esc(x.name)}">${esc(x.name)}</span>
          <button class="ib" data-a="up" ${mi <= 0 ? 'disabled' : ''} aria-label="Move up" title="Move up">↑</button><button class="ib" data-a="down" ${mi >= movable.length - 1 ? 'disabled' : ''} aria-label="Move down" title="Move down">↓</button>
          ${x.blk ? '<button class="ib" data-a="del" aria-label="Delete this block" title="Delete">🗑</button>' : `<button class="ib" data-a="hide" aria-label="${off ? 'Show' : 'Hide'}" title="${off ? 'Show' : 'Hide'}">${off ? '◌' : '◉'}</button>`}</div>`;
      }).join('')}</div>
      <h4>Add a section</h4>
      <div class="adds">${Object.entries(BLOCKS).map(([k, b]) => `<button data-add="${k}">+ ${b.name}</button>`).join('')}</div>
      <select data-f="after" aria-label="Where to add it">${L.map(x => `<option value="${x.blk ? 'b' + x.blk : 's' + x.sid}" ${x === L[L.length - 2] ? 'selected' : ''}>After: ${esc(x.name)}</option>`).join('')}</select>
      ${saveNote ? `<div class="warn">${saveNote}</div>` : ''}
      <div class="pro"><b>Want something bigger?</b><p>New pages, a booking or shop feature, or a change to the 3D scene itself: I'll build it for you.</p>
        <ul><li>A new page or feature</li><li>Changes to the 3D scene</li><li>Online booking, a shop, a newsletter</li></ul>
        <a class="btn" href="${studio}?spec=${encodeURIComponent(id)}#grow" target="_top">See prices for changes →</a></div>
      ${!same(S, blank()) ? '<button class="lnk" data-a="original">Start over from the original design</button>' : ''}`;
    const d = dirty();
    const note = pubState === 'demo' ? ['d', 'Demo design', 'On your own site, Publish makes these changes live for everyone. Here they stay in this browser.']
      : pubState === 'busy' ? ['d', 'Publishing…', 'Sending your changes.']
      : pubState === 'fail' ? ['f', 'Couldn\'t publish', 'The publish service didn\'t answer. Your draft is safe here. Download it and send it to me.']
      : pubState === 'done' ? ['', 'Published', 'Your changes are live for everyone.']
      : d ? ['d', 'Draft', 'Only you can see these changes until you publish.']
      : ['', hasPub ? 'Live' : 'The original design', hasPub ? 'Everything here is published.' : 'Nothing changed yet.'];
    F.innerHTML = `<span class="note ${note[0]}"><b><i></i>${note[1]}</b>${note[2]}</span>` +
      (pubState === 'fail' ? '<button class="btn g" data-a="download">Download</button>' : '') +
      (d && pubState !== 'busy' ? '<button class="btn g" data-a="discard">Discard</button>' : '') +
      `<button class="btn" data-a="publish" ${d && pubState !== 'busy' ? '' : 'disabled'}>Publish</button>`;
  };

  /* ---------- publish ---------- */
  // photos you added are kept in the draft as data: URLs; publishing turns each into a file in uploads/
  const hash = str => { let h = 2166136261; for (let i = 0; i < str.length; i += 7) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36) + str.length.toString(36); };
  function packForPublish() {
    const images = {}, out = JSON.parse(JSON.stringify(S));
    const take = url => { const name = hash(url) + '.jpg'; images[name] = url.split(',')[1]; return 'uploads/' + name; };
    for (const k in out.img) if (out.img[k].startsWith('data:')) out.img[k] = take(out.img[k]);
    if (out.model.startsWith('data:')) { const name = hash(out.model) + '.glb'; images[name] = out.model.split(',')[1]; out.model = 'uploads/' + name; }
    for (const b of out.blocks) b.html = b.html.replace(/src="(data:image\/[a-z]+;base64,[^"]+)"/g, (_, u) => `src="${take(u)}"`);
    return { state: out, images };
  }
  async function publish() {
    if (DEMO) { pubState = 'demo'; return render(); }
    pubState = 'busy'; render();
    const { state, images } = packForPublish();
    try {
      const r = await fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ page: location.pathname, state, images }) });
      if (!r.ok) throw new Error(r.status + ' ' + (await r.text()).slice(0, 120));
      PUB = norm(state); hasPub = true; S = norm(JSON.parse(JSON.stringify(state)));
      // the photos on the page are still the data: URLs from the draft, which look the same: no reload needed
      try { localStorage.removeItem(KEY); } catch (_) {}
      pubState = 'done';
    } catch (err) { console.warn('Publish failed:', err); pubState = 'fail'; }
    render(); mark();
  }
  function download() {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' }));
    a.download = 'site.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  const reloadEditing = () => { const u = new URL(location.href); u.searchParams.set('edit', ''); location.href = u.toString().replace('edit=', 'edit'); };

  /* ---------- panel actions ---------- */
  const flash = el => { if (!el) return; el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.classList.add('phkb-flash'); setTimeout(() => el.classList.remove('phkb-flash'), 900); };
  const findK = k => k[0] === 'b' ? document.querySelector(`[data-blk="${k.slice(1)}"]`) : sections.find(s => s.sid === k.slice(1))?.el;
  function move(k, dir) {
    const L = list().filter(x => x.blk || !x.scene), i = L.findIndex(x => (x.blk ? 'b' + x.blk : 's' + x.sid) === k), j = i + dir;
    if (i < 0 || j < 0 || j >= L.length) return;
    const a = L[i].el, b = L[j].el; if (dir < 0) b.before(a); else b.after(a);
    persistOrder(); flash(a);
  }
  // order is saved as the movable sections' new sequence; added blocks remember which section they follow
  function persistOrder() {
    const L = list();
    S.order = L.filter(x => !x.blk && !x.scene).map(x => +x.sid);
    let last = -1; const seq = [];
    for (const x of L) { if (!x.blk) { last = +x.sid; continue; } const b = S.blocks.find(y => y.id === x.blk); if (b) { b.after = last; seq.push(b); } }
    S.blocks = seq;   // page order, so they re-mount in sequence
    save();
  }
  sh.addEventListener('click', e => {
    const t = e.target.closest('[data-a],[data-add]'); if (!t) return; const a = t.dataset.a, row = t.closest('[data-k]')?.dataset.k;
    if (a === 'close') close();
    else if (a === 'min') { P.classList.add('min'); root.classList.remove('phkb-open'); }
    else if (a === 'max') { P.classList.remove('min'); root.classList.add('phkb-open'); }
    else if (a === 'edit') setEditing(!editing);
    else if (a === 'up' || a === 'down') move(row, a === 'up' ? -1 : 1);
    else if (a === 'hide') { const sid = +row.slice(1), i = S.hidden.indexOf(sid); i >= 0 ? S.hidden.splice(i, 1) : S.hidden.push(sid);
      const el = findK(row); el.classList.toggle('phkb-hid', i < 0); if (i >= 0) flash(el); save(); }
    else if (a === 'del') { const el = findK(row); el?.remove(); S.blocks = S.blocks.filter(b => 'b' + b.id !== row); save(); }
    else if (a === 'model') pickModel().then(r => { if (!r) return; if (r.err) { modelNote = r.err; return renderSafe(); }
      S.model = r.url; modelName = r.name; KIT.setModel?.(r.url); save(); });
    else if (a === 'nomodel') { S.model = ''; modelName = ''; KIT.setModel?.(null); save(); }
    else if (a === 'publish') publish();
    else if (a === 'download') download();
    else if (a === 'discard') { if (!confirm('Throw away the changes you haven\'t published? Your live site stays as it is.')) return;
      try { localStorage.removeItem(KEY); } catch (_) {} reloadEditing(); }
    else if (a === 'original') { if (!confirm('Start over from the original design? This makes a draft with none of your changes. Your live site stays as it is until you publish.')) return;
      S = blank(); save(); reloadEditing(); }
    else if (t.dataset.add) {
      const type = t.dataset.add, after = sh.querySelector('[data-f=after]').value, b = { id: Date.now().toString(36), type, html: BLOCKS[type].html, after: -1 };
      const ref = findK(after); const el = mountBlock(b); ref?.after(el);
      S.blocks.push(b); persistOrder(); if (!editing) setEditing(true); flash(el); el.querySelector('[data-edit]')?.focus();
    }
  });
  sh.addEventListener('change', e => {
    if (e.target.dataset.f !== 'theme') return;
    const v = e.target.value; if (v === themeNow()) return;
    // a theme rewrites the page's words, so word changes made under the old one can't carry over
    if (Object.keys(S.text).length && !confirm('Switch theme? The words you changed on the page go back to the new theme\'s wording. Your name, colour, photos and sections stay.')) { e.target.value = themeNow(); return; }
    S.theme = v; S.text = {}; save(); reloadEditing();
  });
  sh.addEventListener('input', e => {
    const f = e.target.dataset.f;
    if (f === 'brand') { S.brand = e.target.value; KIT.apply?.(S.brand, undefined); save(); }
    if (f === 'accent') { S.accent = e.target.value; KIT.apply?.(undefined, S.accent); save(); }
  });
  // render() rebuilds the panel, so skip it while a panel field has focus (typing keeps its place)
  const renderSafe = render; render = () => { if (sh.activeElement && sh.activeElement.matches('input')) return; renderSafe(); };

  function open() { if (!host.isConnected) document.body.appendChild(host); P.classList.remove('min'); root.classList.add('phkb-open'); setEditing(true); render(); }
  function close() { setEditing(false); host.remove(); root.classList.remove('phkb-open'); }

  /* ---------- start: index once the page's own scripts have filled it in ---------- */
  let ready = false, starting = false; const queue = [];
  mark = () => { const b = document.querySelector('.spec-bar .ed'); if (b) b.innerHTML = '✎ Edit<i> this site</i>' + (dirty() ? ' · draft' : ''); };
  const livePromise = DEMO || !document.querySelector('meta[name="phk-published"],meta[name="phk-publish"]') ? Promise.resolve(null) : fetch(PUB_URL, { cache: 'no-store' }).then(r => r.ok ? r.json() : null).catch(() => null);
  const start = async () => {
    if (starting) return; starting = true;
    const live = await livePromise; if (live) { PUB = norm(live); hasPub = true; }
    let draft = null; try { draft = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (_) {}
    S = norm(draft || PUB);
    if (S.theme) KIT.setTheme?.(S.theme);     // before indexing: the theme decides the words
    index(); applyAll(); mark(); ready = true; queue.splice(0).forEach(f => f());
  };
  if (document.readyState === 'complete') setTimeout(start, 250); else addEventListener('load', () => setTimeout(start, 250));
  window.PHKBuilder = { open: () => ready ? open() : queue.push(open), close, dirty: () => dirty() };
})();
