/* PHK Studio: the spec gallery, the live customizer and the two request forms. */

/* ---- Edit these: prices, timing and where requests go ---- */
const CONFIG = {
  currency: 'CAD',
  specPrice: 450,            // a spec design, customized and launched
  customFrom: 1500,          // custom sites start here
  specDays: '1 week',
  customWeeks: '2–4 weeks',
  email: '',                 // set to your public email to send requests by email; empty = copy + Instagram DM
  instagram: 'preston.inter',
  addons: [
    { id: 'copy',   label: 'I write the words',        note: 'Copywriting from a short chat', price: 120, days: 2 },
    { id: 'form',   label: 'Contact or booking form',  note: 'Messages go to your email',     price: 60,  days: 1 },
    { id: 'page',   label: 'Extra page',               note: 'Menu, gallery, about…',         price: 80,  days: 1, qty: true },
    { id: 'domain', label: 'Domain and launch setup',  note: 'Your .com connected, email too', price: 40, days: 0 },
    { id: 'care',   label: '3 months of edits',        note: 'Up to 2 changes a month',       price: 90,  days: 0 },
    // only offered on designs whose scene can show a client's own model (see `model` in SPECS)
    { id: 'model',  label: 'Your real place in 3D',    note: 'I prepare your scan or model for the scene', price: 150, days: 3, only: 'model' },
  ],
  // changes after launch, for anything the built-in builder can't do (price = fixed, from = starting price)
  edits: [
    { label: 'Small change',           note: 'A fix or tweak, done within two days',    price: 25 },
    { label: 'New section',            note: 'Designed to match the rest of your site', price: 60 },
    { label: 'New page',               note: 'Menu, gallery, about, events…',           price: 80 },
    { label: 'New feature',            note: 'Booking, a shop, a newsletter sign-up',   from: 150 },
    { label: 'Change to the 3D scene', note: 'New objects, motion or interactions',     from: 200 },
  ],
};

const SPECS = [
  { id: 'village',      kind: 'portfolio', name: 'Sam Rivera',         type: 'Personal CV · Portfolio',   accent: '#ff8a3d', ask: 'Where are you at?',
    themes: [['highschool', 'High school student', '#ff8a3d'], ['student', 'University / new grad', '#2fb67c'], ['pro', 'Working professional', '#e0457b']],
    blurb: 'Your story as an island village you explore, not scroll. Every house is a part of your life; pick one and a little figure walks there. The houses you\'ve lived through are lit, the next one is still in scaffolding. Modelled in Blender.', palette: ['#ff8a3d', '#2fb67c', '#e0457b', '#3d8bff', '#ffc94d'] },
  { id: 'collection',   kind: 'portfolio', name: 'Noor Haddad',        type: 'Personal CV · Portfolio',   accent: '#d6a03a', ask: 'Where are you at?',
    themes: [['highschool', 'High school student', '#d6a03a'], ['student', 'University / new grad', '#4fb38a'], ['pro', 'Working professional', '#d0605a']],
    blurb: 'Your life as objects on a museum table: a photo of home, a robot, a lifebuoy. Pick one up and it floats to you with its story. What comes next waits under glass. Every object modelled in Blender.', palette: ['#d6a03a', '#4fb38a', '#d0605a', '#6f8fd8', '#f3ece0'] },
  { id: 'line',         kind: 'portfolio', name: 'Jordan Reyes',       type: 'Personal CV · Portfolio',   accent: '#ffb000', ask: 'Where are you at?',
    themes: [['highschool', 'High school student', '#ffb000'], ['student', 'University / new grad', '#2fd47a'], ['pro', 'Working professional', '#ff4d6d']],
    blurb: 'Your life as a metro line through a city at night, modelled in Blender. Every stop is something you\'ve done; the train waits at now, and the track ahead is still being built.', palette: ['#ffb000', '#2fd47a', '#ff4d6d', '#38a3ff', '#c77dff'] },
  { id: 'constellation', kind: 'portfolio', name: 'Ava Lindqvist',     type: 'Personal CV · Portfolio',   accent: '#f5c46b', ask: 'Where are you at?',
    themes: [['highschool', 'High school student', '#f5c46b'], ['student', 'University / new grad', '#8fd3ff'], ['pro', 'Working professional', '#ff9f8f']],
    blurb: 'From a hilltop at night, each part of your story is a star. Scroll and the telescope turns to the next one and draws the line; the stars ahead are faint, joined by a dashed line.', palette: ['#f5c46b', '#8fd3ff', '#ff9f8f', '#b8f5a0', '#ffffff'] },
  { id: 'photographer', kind: 'portfolio', name: 'Mara Lind',          type: 'Photographer · Videographer', accent: '#e3c79a', ask: 'What do you shoot?',
    themes: [['everyday', 'Portrait & everyday', '#e3c79a'], ['sports', 'Sports & action', '#9ad6ff']],
    blurb: 'Your photos on a 3D ring that bends as you spin it. Drag, click to open, then a filterable gallery below. Portrait or sports versions.', palette: ['#e3c79a', '#9ad6ff', '#ff8a65', '#c5e1a5', '#ffffff'] },
  { id: 'developer',    kind: 'portfolio', name: 'Sam Okafor',         type: 'Developer · Student',       accent: '#ff5a1f', ask: 'Where are you at?',
    themes: [['student', 'Student & new grad', '#ff5a1f'], ['engineer', 'Software engineer', '#2563eb'], ['data', 'Data & AI', '#059669']],
    blurb: '7,500 particles form your name, then morph into a new shape for every section. Projects, experience and a terminal. Student, engineer or data & AI versions.', palette: ['#ff5a1f', '#2563eb', '#059669', '#9333ea', '#db2777'] },
  { id: 'designer',     kind: 'portfolio', name: 'Theo Vance',         type: 'Designer · Creative',       accent: '#ff4fa3', ask: 'What do you design?',
    themes: [['brand', 'Brand & graphic', '#ff4fa3'], ['product', 'Product & UX', '#7cc7ff'], ['illustrator', 'Illustrator', '#ffb02e']],
    blurb: 'A cartoon blob and toys you can poke, push and pop, with huge type and sticker-style cards. Brand, product or illustrator versions.', palette: ['#ff4fa3', '#7cc7ff', '#ffb02e', '#a78bfa', '#2ee59d'] },
  { id: 'creator',      kind: 'portfolio', name: 'Low Orbit',          type: 'Podcast · Creator · Channel', accent: '#ff4a3d', ask: 'What do you make?',
    themes: [['podcast', 'Podcast', '#ff4a3d'], ['video', 'Video channel', '#3b6df0'], ['music', 'Music', '#ffb02e']],
    blurb: 'A 3D TV on legs. Scroll and it changes channel, one section per channel: latest episode, clips, hosts, call-in line. Podcast, video channel or band versions.', palette: ['#ff4a3d', '#3b6df0', '#ffb02e', '#2ee59d', '#e8d2bd'] },
  { id: 'roastery',     kind: 'business',  name: 'Ember & Oak',        type: 'Café · Restaurant · Shop',  accent: '#c2552d',
    blurb: 'Coffee beans swirl and pour into a 3D cup modelled in Blender. A roast slider recolours them live. Menu, story and hours.', palette: ['#c2552d', '#3f6b4f', '#b88a2e', '#7a3b52', '#2d5d8a'] },
  { id: 'trades',       kind: 'business',  name: 'Northline',          type: 'Trades · Local service',    accent: '#ffc21a', model: true, ask: 'Which trade?',
    themes: [['electric', 'Electrician', '#ffc21a'], ['plumbing', 'Plumber', '#38a3ff'], ['hvac', 'Heating & cooling', '#ff6a3d'], ['roofing', 'Roofer', '#ff8f3a'], ['reno', 'Renovations', '#3ddc84']],
    blurb: 'One design, five trades: electrician, plumber, heating, roofing or renovations. A 3D house lights up room by room and the walls go x-ray to show the work. Or show your own house.', palette: ['#ffc21a', '#38a3ff', '#ff6a3d', '#3ddc84', '#ff4d6d'] },
  { id: 'realestate',   kind: 'business',  name: 'The Calder',         type: 'Real estate · Venue',       accent: '#e0a458', model: true,
    blurb: 'Scroll from the building, to the floors, to one home. Inside, a slider moves the sun so buyers see where the light lands. Send a 3D scan and it shows your real building.', palette: ['#e0a458', '#7fb3d5', '#c96b5b', '#8fbf8a', '#f2efe9'] },
  { id: 'startup',      kind: 'business',  name: 'Halden',             type: 'Startup · App · Product',   accent: '#5b5bf6',
    blurb: 'The product as a 3D week of work: overloaded blocks glow red, then arc to whoever has room. Features and pricing.', palette: ['#5b5bf6', '#0ea5a4', '#e5484d', '#f76b15', '#111827'] },
  { id: 'printshop',    kind: 'business',  name: 'Juniper Hale',       type: 'Artist · Print shop',       accent: '#ff48b0',
    blurb: 'A gallery wall of framed prints. Click one and it comes off the wall with sizes and prices. Flip to a plain list any time.', palette: ['#ff48b0', '#0078bf', '#00838a', '#ff6c2f', '#1d1a17'] },
];

/* ---- helpers ---- */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const money = n => new Intl.NumberFormat('en-CA', { style: 'currency', currency: CONFIG.currency, maximumFractionDigits: 0 }).format(n);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const slug = s => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '').slice(0, 24);

/* fill prices and timings from CONFIG */
$$('[data-price]').forEach(e => e.textContent = money(e.dataset.price === 'spec' ? CONFIG.specPrice : CONFIG.customFrom));
$$('[data-config]').forEach(e => e.textContent = CONFIG[e.dataset.config]);
/* paid changes after launch */
$('#editPrices').innerHTML = CONFIG.edits.map(x => `<li><span>${esc(x.label)}<small>${esc(x.note)}</small></span><b>${x.from ? 'from ' + money(x.from) : money(x.price)}</b></li>`).join('');
$$('[data-edit-from]').forEach(e => e.textContent = money(Math.min(...CONFIG.edits.map(x => x.price || x.from))));
{
  const o = $$('#cform select option');
  o[1].textContent = `${money(CONFIG.customFrom)} – ${money(CONFIG.customFrom * 2)}`;
  o[2].textContent = `${money(CONFIG.customFrom * 2)}+`;
}

/* scale a 1280-wide iframe to fit its box */
function fit(box, frame, w = 1280) {
  const ro = new ResizeObserver(() => {
    if (box.classList.contains('phone')) return;
    const s = box.clientWidth / w;
    frame.style.width = w + 'px';
    frame.style.height = (box.clientHeight / s) + 'px';
    frame.style.transform = `scale(${s})`;
  });
  ro.observe(box);
  return ro;
}

/* ---- gallery ---- */
const grid = $('#specGrid');
grid.innerHTML = SPECS.map(s => `
  <article class="spec" data-kind="${s.kind}" style="--c:${s.accent}">
    <a class="thumb" href="specs/${s.id}/" target="_blank" rel="noopener" aria-label="Preview ${esc(s.name)}">
      <iframe data-src="specs/${s.id}/?embed&thumb" title="${esc(s.name)} preview" tabindex="-1" loading="lazy"></iframe></a>
    <div class="meta"><div class="type">${s.type}</div><h3><i></i>${esc(s.name)}</h3><p>${s.blurb}</p>
      <div class="row"><a href="specs/${s.id}/" target="_blank" rel="noopener">Preview ↗</a><a class="ed" href="specs/${s.id}/?edit" target="_blank" rel="noopener" title="Open it with the builder on">✎ Edit</a><a class="go" href="#customize" data-use="${s.id}">Make it yours</a></div></div>
  </article>`).join('');

$$('.thumb', grid).forEach(t => fit(t, $('iframe', t)));
// load thumbnails only when they come near the screen
const io = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return;
  const f = $('iframe', e.target); if (!f.src) f.src = f.dataset.src;
  io.unobserve(e.target);
}), { rootMargin: '300px' });
$$('.thumb', grid).forEach(t => io.observe(t));
// thumbnails play for a moment when they load, then rest until hovered
const run = (f, on) => f.contentWindow && f.contentWindow.postMessage({ type: 'spec-run', on }, '*');
$$('.thumb', grid).forEach(t => {
  const f = $('iframe', t);
  f.addEventListener('load', () => setTimeout(() => { if (!t.matches(':hover')) run(f, false); }, 3500));
  t.addEventListener('mouseenter', () => run(f, true));
  t.addEventListener('mouseleave', () => run(f, false));
});

$$('.tabs button').forEach(b => b.onclick = () => {
  $$('.tabs button').forEach(x => x.classList.toggle('on', x === b));
  $$('.spec', grid).forEach(c => c.hidden = b.dataset.k !== 'all' && c.dataset.kind !== b.dataset.k);
});

/* ---- customizer ---- */
const state = { spec: SPECS[0].id, brand: '', accent: '', theme: '', device: 'desk', qty: {} };
const pick = $('#czPick'), sw = $('#czSw'), adds = $('#czAdds');
const frame = $('#czFrame'), fwrap = $('#czFrameWrap');
fit(fwrap, frame);

pick.innerHTML = SPECS.map(s => `<button type="button" data-id="${s.id}" style="--c:${s.accent}"><i></i><span>${esc(s.name)}<small>${s.type.split(' · ')[0]}</small></span></button>`).join('');
adds.innerHTML = CONFIG.addons.map(a => `
  <label class="add"><input type="checkbox" data-add="${a.id}">
    <span>${a.label}<small>${a.note}</small></span>
    ${a.qty ? `<span class="qty"><button type="button" data-q="-1" aria-label="Fewer">−</button><span>1</span><button type="button" data-q="1" aria-label="More">+</button></span>`
            : `<b>+${money(a.price)}</b>`}
  </label>`).join('');

$$('.add', adds).forEach(l => {
  const id = $('input', l).dataset.add, a = CONFIG.addons.find(x => x.id === id);
  if (!a.qty) return;
  state.qty[id] = 1;
  $$('[data-q]', l).forEach(b => b.onclick = e => {
    e.preventDefault();
    state.qty[id] = Math.max(1, Math.min(6, state.qty[id] + +b.dataset.q));
    $('.qty span', l).textContent = state.qty[id];
    $('input', l).checked = true;
    total();
  });
});
adds.addEventListener('change', total);

// add-ons that only some designs offer (the 3D model one) show only with those designs
function fitAddons() {
  const s = SPECS.find(x => x.id === state.spec);
  CONFIG.addons.forEach(a => { if (!a.only) return; const i = $(`[data-add="${a.id}"]`, adds), ok = !!s[a.only];
    i.closest('.add').hidden = !ok; if (!ok) i.checked = false; });
  total();
}
function chosenAddons() {
  return CONFIG.addons.filter(a => $(`[data-add="${a.id}"]`, adds).checked).map(a => ({ ...a, n: a.qty ? state.qty[a.id] : 1 }));
}
function total() {
  const list = chosenAddons();
  const sum = CONFIG.specPrice + list.reduce((t, a) => t + a.price * a.n, 0);
  const days = 7 + list.reduce((t, a) => t + a.days * a.n, 0);
  $('#czTotal').textContent = money(sum);
  $('#czDays').textContent = `Ready in about ${days} days · ${CONFIG.currency}`;
  // show per-page price on the stepper add-on
  const pa = CONFIG.addons.find(a => a.qty);
  if (pa) $(`[data-add="${pa.id}"]`, adds).closest('.add').querySelector('small').textContent = `${pa.note} · ${money(pa.price)} each`;
  return { sum, days, list };
}

function swatches() {
  const s = SPECS.find(x => x.id === state.spec);
  sw.innerHTML = s.palette.map(c => `<button type="button" style="--c:${c}" data-c="${c}" aria-label="Colour ${c}"></button>`).join('') +
    `<label title="Any colour"><input type="color" value="${state.accent || s.accent}" aria-label="Pick any colour"></label><button type="button" class="reset">reset</button>`;
  markSwatch();
  $$('[data-c]', sw).forEach(b => b.onclick = () => { state.accent = b.dataset.c === baseAccent(s) ? '' : b.dataset.c; markSwatch(); send(); });
  $('input', sw).oninput = e => { state.accent = e.target.value; markSwatch(); send(); };
  $('.reset', sw).onclick = () => { state.accent = ''; markSwatch(); send(); };
}
const baseAccent = s => (s.themes?.find(t => t[0] === state.theme) || [])[2] || s.accent;
function markSwatch() {
  const s = SPECS.find(x => x.id === state.spec), cur = (state.accent || baseAccent(s)).toLowerCase();
  let hit = false;
  $$('[data-c]', sw).forEach(b => { const on = b.dataset.c.toLowerCase() === cur; b.classList.toggle('on', on); hit ||= on; });
  $('label', sw).classList.toggle('on', !hit);
}

function src(embed = true) {
  const q = new URLSearchParams();
  if (embed) q.set('embed', '');
  if (state.brand) q.set('brand', state.brand);
  if (state.accent) q.set('accent', state.accent.replace('#', ''));
  if (state.theme) q.set('theme', state.theme);
  return `specs/${state.spec}/?${q.toString().replace('embed=', 'embed')}`;
}
function send() {
  try { frame.contentWindow.postMessage({ type: 'spec', brand: state.brand, accent: state.accent, theme: state.theme || undefined }, location.origin); } catch (_) {}
  $('#czOpen').href = src(false);
  $('#czUrl').textContent = (state.brand ? slug(state.brand) || 'yoursite' : 'yoursite') + '.com';
}
// a design with base themes asks which kind (trade, kind of photographer…), and the preview rewrites itself for it
const themesBox = $('#czThemes'), themeRow = $('#czTheme');
function themes() {
  const s = SPECS.find(x => x.id === state.spec);
  themesBox.hidden = !s.themes;
  themesBox.querySelector('span').textContent = s.ask || 'Which kind?';
  themeRow.innerHTML = (s.themes || []).map(([id, label, c]) => `<button type="button" data-t="${id}" style="--c:${c}" class="${(state.theme || s.themes[0][0]) === id ? 'on' : ''}">${esc(label)}</button>`).join('');
}
themeRow.onclick = e => { const b = e.target.closest('[data-t]'); if (!b) return;
  state.theme = b.dataset.t; state.accent = ''; themes(); markSwatch(); send(); };
function setSpec(id, theme = '') {
  if (!SPECS.some(s => s.id === id)) id = SPECS[0].id;
  state.spec = id; state.accent = ''; state.theme = SPECS.find(x => x.id === id).themes?.some(t => t[0] === theme) ? theme : '';
  $$('button', pick).forEach(b => b.classList.toggle('on', b.dataset.id === id));
  themes(); fitAddons(); swatches();
  frame.src = src();
  send();
  $('#tryBuilder').href = `specs/${id}/?edit`;
}
frame.addEventListener('load', send);
pick.onclick = e => { const b = e.target.closest('button'); if (b) setSpec(b.dataset.id); };
$('#czBrand').oninput = e => { state.brand = e.target.value; send(); };
$$('.dev button').forEach(b => b.onclick = () => {
  $$('.dev button').forEach(x => x.classList.toggle('on', x === b));
  state.device = b.dataset.d;
  fwrap.classList.toggle('phone', state.device === 'phone');
  if (state.device === 'phone') { frame.style.transform = ''; frame.style.width = ''; frame.style.height = ''; }
  else { const s = fwrap.clientWidth / 1280;
    frame.style.width = '1280px'; frame.style.height = (fwrap.clientHeight / s) + 'px'; frame.style.transform = `scale(${s})`; }
});

// "Make it yours" buttons in the gallery, and ?spec= links from spec pages
grid.addEventListener('click', e => { const a = e.target.closest('[data-use]'); if (a) setSpec(a.dataset.use); });
{ const q = new URLSearchParams(location.search); setSpec(q.get('spec') || SPECS[0].id, q.get('theme') || ''); }
total();
$('#czFine').textContent = CONFIG.email
  ? 'Opens your email app with everything filled in. Nothing is charged until we agree the plan.'
  : `Nothing is charged until we agree the plan. Prices in ${CONFIG.currency}.`;

/* ---- sending requests ---- */
function deliver(box, subject, body) {
  if (CONFIG.email) {
    location.href = `mailto:${CONFIG.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }
  const ig = `https://ig.me/m/${CONFIG.instagram}`;
  box.hidden = false;
  box.innerHTML = CONFIG.email
    ? `<h4>Your email app should open now.</h4><p>If it didn't, copy this and send it to <b>${esc(CONFIG.email)}</b>.</p><pre>${esc(body)}</pre>
       <div class="acts"><button class="btn sm" data-copy>Copy request</button></div>`
    : `<h4>Almost there: send it to me.</h4><p>Copy your request and send it to me on Instagram, <b>@${esc(CONFIG.instagram)}</b>. I'll reply within a day or two.</p><pre>${esc(body)}</pre>
       <div class="acts"><button class="btn sm" data-copy>Copy request</button><a class="btn sm ghost" href="${ig}" target="_blank" rel="noopener">Open Instagram DM ↗</a></div>`;
  $('[data-copy]', box).onclick = async e => {
    try { await navigator.clipboard.writeText(body); e.target.textContent = 'Copied ✓'; }
    catch (_) { e.target.textContent = 'Select the text above to copy'; }
  };
  box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

$('#cz').addEventListener('submit', e => {
  e.preventDefault();
  const s = SPECS.find(x => x.id === state.spec), t = total();
  const lines = [
    `Spec design request`,
    ``,
    `Design: ${s.name} (${s.type})${s.themes ? ', ' + (s.themes.find(t => t[0] === state.theme) || s.themes[0])[1].toLowerCase() + ' version' : ''}`,
    `Name on the site: ${state.brand || '(not set yet)'}`,
    `Main colour: ${state.accent || baseAccent(s) + ' (original)'}`,
    `Add-ons: ${t.list.length ? t.list.map(a => a.label + (a.qty ? ` ×${a.n}` : '')).join(', ') : 'none'}`,
    `Estimated total: ${money(t.sum)} ${CONFIG.currency}, about ${t.days} days`,
    ``,
    `From: ${$('#czName').value} <${$('#czEmail').value}>`,
    $('#czNotes').value ? `Notes: ${$('#czNotes').value}` : '',
  ].filter((l, i, a) => l !== '' || a[i - 1] !== '');
  deliver($('#czSent'), `Spec request: ${s.name}${state.brand ? ' for ' + state.brand : ''}`, lines.join('\n').trim());
});

// "Ask for a change" starts the message for them
$('#askChange').addEventListener('click', () => { const m = $('#cform [name=msg]'); if (!m.value) m.value = 'A change to my site: '; setTimeout(() => m.focus({ preventScroll: true }), 700); });

$('#cform').addEventListener('submit', e => {
  e.preventDefault();
  const f = new FormData(e.target);
  const body = [`Custom site enquiry`, ``, `From: ${f.get('name')} <${f.get('email')}>`, f.get('budget') ? `Budget: ${f.get('budget')}` : '', ``, f.get('msg')]
    .filter(l => l !== '').join('\n');
  deliver($('#cSent'), `Custom website: ${f.get('name')}`, body);
});
