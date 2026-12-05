/* Spec kit: shared by every spec design.
   - ?brand=Name   swaps every [data-brand] text (and [data-initial] for the first letter)
   - ?accent=hex   sets the page's --accent colour
   - ?embed        hides the spec banner (used for thumbnails and the customizer preview)
   - ?edit         opens the site builder (spec-builder.js), the simple editor every spec comes with
   - ?theme=id     picks one of the design's base themes (a spec page lists them in window.PHK_THEMES): the same
                   layout and 3D, reworded and recoloured for another trade or kind of person. Elements marked
                   data-t="key" take that theme's text for key (HTML allowed); the theme can also set the default
                   brand, accent and page title. The page hears 'spec:theme' to restyle its 3D.
   - ?model=url    a client's own 3D model (.glb). Specs that can show one hear 'spec:model' and swap it in.
   The studio page also sends {type:'spec', brand, accent, theme} by postMessage for live edits. */
(() => {
  const root = document.documentElement;
  const q = new URLSearchParams(location.search);
  const id = root.dataset.spec || '';
  const orig = {};

  function apply(brand, accent) {
    if (typeof brand === 'string') {
      const b = brand.trim();
      document.querySelectorAll('[data-brand]').forEach(e => {
        if (!(e.dataset.brandOrig)) e.dataset.brandOrig = e.textContent;
        e.textContent = b || e.dataset.brandOrig;
      });
      document.querySelectorAll('[data-initial]').forEach(e => {
        if (!(e.dataset.initialOrig)) e.dataset.initialOrig = e.textContent;
        e.textContent = (b || e.dataset.initialOrig).trim().charAt(0).toUpperCase();
      });
    }
    if (typeof accent === 'string') {
      if (/^#?[0-9a-f]{6}$/i.test(accent)) root.style.setProperty('--accent', accent[0] === '#' ? accent : '#' + accent);
      else if (accent === '') root.style.removeProperty('--accent');
      dispatchEvent(new CustomEvent('spec:accent'));
    }
    if (typeof brand === 'string') dispatchEvent(new CustomEvent('spec:brand'));
  }

  // nothing (a glow, a tilted marquee, a 3D label) may widen the page on a phone and make it scroll sideways
  const guard = document.createElement('style'); guard.textContent = 'html,body{overflow-x:clip}'; document.head.appendChild(guard);

  /* base themes */
  let theme = null; const base = new Map();
  function setTheme(tid) {
    const T = window.PHK_THEMES; if (!T) return;
    const t = T[tid] || T[Object.keys(T)[0]]; if (!t || t === theme) return; theme = t;
    // a key the theme leaves out keeps the page's own markup, so the first (default) theme can just be the HTML as written
    document.querySelectorAll('[data-t]').forEach(e => { if (!base.has(e)) base.set(e, e.innerHTML);
      const v = t.text?.[e.dataset.t] ?? base.get(e); if (e.innerHTML !== v) e.innerHTML = v; });
    if (t.title) document.title = t.title;
    root.dataset.theme = t.id;
    // a theme's brand and colour are defaults: a name or colour the client chose still wins
    document.querySelectorAll('[data-brand]').forEach(e => { e.dataset.brandOrig = t.brand || e.dataset.brandOrig; });
    document.querySelectorAll('[data-initial]').forEach(e => { e.dataset.initialOrig = (t.brand || e.dataset.initialOrig || '').charAt(0); });
    if (t.accent) root.style.setProperty('--theme-accent', t.accent);
    apply(cur.brand ?? '', cur.accent ?? '');
    if (!cur.accent && t.accent) { root.style.setProperty('--accent', t.accent); dispatchEvent(new CustomEvent('spec:accent')); }
    dispatchEvent(new CustomEvent('spec:theme', { detail: t }));
  }
  const cur = { brand: q.get('brand') ?? undefined, accent: q.get('accent') ?? undefined };
  const applyAll = (brand, accent, th) => {
    if (brand !== undefined) cur.brand = brand; if (accent !== undefined) cur.accent = accent || undefined;
    if (th) setTheme(th);
    apply(brand, accent);
    if (accent === '' && theme?.accent) { root.style.setProperty('--accent', theme.accent); dispatchEvent(new CustomEvent('spec:accent')); }
  };
  apply(q.get('brand') ?? undefined, q.get('accent') ?? undefined);
  if (window.PHK_THEMES) setTheme(q.get('theme') || '');
  window.PHKSpec = { apply, setTheme, get theme() { return theme; },
    // a model to show in place of the design's own: from ?model=, the builder, or the published site
    model: q.get('model') || null, setModel(url) { this.model = url; dispatchEvent(new CustomEvent('spec:model', { detail: url })); } };

  window.addEventListener('message', e => {
    if (e.origin !== location.origin || !e.data) return;
    if (e.data.type === 'spec') applyAll(e.data.brand, e.data.accent, e.data.theme);
    if (e.data.type === 'spec-model') window.PHKSpec.setModel(e.data.url);
    if (e.data.type === 'spec-run') dispatchEvent(new CustomEvent('spec:run', { detail: !!e.data.on }));
  });

  // Forms in specs are for show: never send anything.
  document.addEventListener('submit', e => {
    e.preventDefault();
    const f = e.target, b = f.querySelector('button, [type=submit]');
    if (b) { const t = b.textContent; b.textContent = 'Sample form: nothing was sent'; setTimeout(() => b.textContent = t, 2200); }
  });

  if (q.has('embed')) { root.classList.add('spec-embed'); return; }

  // the builder: load it when asked for, when this browser has a draft for this design,
  // or when the site has published changes (site.json next to the page), which it then applies for every visitor
  const kitSrc = document.currentScript?.src || '';
  let saved = false; try { saved = !!localStorage.getItem('phk-builder:' + id); } catch (_) {}
  const loadBuilder = () => new Promise(res => {
    if (window.PHKBuilder) return res(window.PHKBuilder);
    const s = document.createElement('script'); s.src = new URL('spec-builder.js', kitSrc || location.href).href; s.onload = () => res(window.PHKBuilder); document.head.appendChild(s);
  });
  const openBuilder = () => loadBuilder().then(b => b && b.open());
  if (q.has('edit')) openBuilder();
  else if (saved) loadBuilder();
  // (only where there is something to load: Publish adds <meta name="phk-published"> to the page when it writes site.json
  //  (tools/server.py locally), and a client site with its own publish service names it in <meta name="phk-publish">.
  //  The showcase designs have neither, so they never ask for a file that isn't there.)
  else if (document.querySelector('meta[name="phk-published"],meta[name="phk-publish"]'))
    fetch(new URL('site.json', location.href), { method: 'HEAD', cache: 'no-store' }).then(r => { if (r.ok) loadBuilder(); }).catch(() => {});

  const css = `
  .spec-bar{position:fixed;left:0;right:0;margin:0 auto;width:max-content;bottom:16px;z-index:9999;display:flex;align-items:center;gap:12px;
    background:#05070b;color:#e8edf3;border:1px solid rgba(154,214,255,.25);border-radius:99px;padding:7px 7px 7px 16px;
    font:500 12.5px/1.2 "Manrope",system-ui,sans-serif;box-shadow:0 10px 40px rgba(0,0,0,.35);max-width:calc(100vw - 24px)}
  .spec-bar b{font-weight:700;white-space:nowrap}
  .spec-bar span{color:#9aa4b2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .spec-bar a{flex:none;text-decoration:none;color:#05070b;background:#9ad6ff;border-radius:99px;padding:8px 13px;font-weight:700}
  .spec-bar a.ghost{background:transparent;color:#e8edf3;border:1px solid rgba(232,237,243,.18)}
  .spec-bar .ed{all:unset;cursor:pointer;flex:none;color:#e8edf3;border:1px solid rgba(154,214,255,.35);border-radius:99px;padding:8px 13px;font-weight:700}
  .spec-bar .ed:hover{background:rgba(154,214,255,.12)}
  .spec-bar .x{all:unset;cursor:pointer;color:#7d8796;padding:0 6px;font-size:15px}
  .spec-bar .ed i{font-style:normal}
  .spec-bar{overflow:hidden}
  @media (max-width:640px){.spec-bar span{display:none}.spec-bar .ghost{display:none}.spec-bar .ed i{display:none}.spec-bar{gap:8px;padding-left:12px}.spec-bar b{flex:none}}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  const bar = document.createElement('div');
  bar.className = 'spec-bar';
  bar.innerHTML = `<b>Spec design</b><span>A sample site for a made-up ${root.dataset.kind || 'business'}.</span>
    <a class="ghost" href="../../#specs">All designs</a><button class="ed" type="button" title="Try the editor that comes with this site">✎ Edit<i> this site</i></button><a href="../../?spec=${encodeURIComponent(id)}#customize">Make it yours →</a>
    <button class="x" type="button" aria-label="Hide this bar">✕</button>`;
  bar.querySelector('.x').onclick = () => bar.remove();
  bar.querySelector('.ed').onclick = openBuilder;
  document.body.appendChild(bar);
})();
