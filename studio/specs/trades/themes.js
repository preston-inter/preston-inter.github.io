/* The trades design's base themes: one layout, one 3D house, reworded and recoloured per trade.
   The spec kit applies the text (every [data-t] key) and the brand and colour; the page's 3D reads the rest:
   flow = what runs through the walls (wire, water, air, or nothing), and each service's mode = what the house shows
   for it (all, focus:<room>, flicker, scan, roof). All names, numbers and reviews are placeholders.
   Written by Claude (Anthropic) for PHK Studio. */
(() => {
  const I = {
    panel: '<rect x="4" y="3" width="16" height="18" rx="1"/><path d="M8 7h8M8 11h8M8 15h3"/>',
    ev: '<path d="M5 18V8a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v10M3 18h14M15 10h2a2 2 0 0 1 2 2v3a1 1 0 0 0 2 0V8l-2-2"/>',
    bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.6.6 1 1.5 1 2.5h6c0-1 .4-1.9 1-2.5A6 6 0 0 0 12 3z"/>',
    house: '<path d="M3 21h18M5 21V9l7-5 7 5v12M10 21v-6h4v6"/>',
    bolt: '<path d="M13 2 3 14h9l-1 8 10-12h-9z"/>',
    check: '<path d="M9 11l3 3L22 4M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
    drop: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>',
    drain: '<circle cx="12" cy="12" r="8"/><path d="M8 12h8M12 8v8"/>',
    tank: '<rect x="7" y="3" width="10" height="16" rx="3"/><path d="M10 21h4M12 7v4"/>',
    pipe: '<path d="M3 8h8a3 3 0 0 1 3 3v10M3 12h6a1 1 0 0 1 1 1v8"/>',
    flame: '<path d="M12 3c1 3 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z"/>',
    snow: '<path d="M12 3v18M4.5 7.5l15 9M19.5 7.5l-15 9"/>',
    fan: '<circle cx="12" cy="12" r="2"/><path d="M12 10c0-4 3-6 5-5s0 5-3 6M14 12c4 0 6 3 5 5s-5 0-6-3M12 14c0 4-3 6-5 5s0-5 3-6M10 12c-4 0-6-3-5-5s5 0 6 3"/>',
    thermo: '<path d="M14 14.8V4a2 2 0 0 0-4 0v10.8a4 4 0 1 0 4 0z"/>',
    roof: '<path d="M2 12 12 4l10 8M5 10v10h14V10"/>',
    gutter: '<path d="M3 6h18l-2 4H5zM17 10v10"/>',
    sky: '<rect x="5" y="5" width="14" height="14" rx="1"/><path d="M12 5v14M5 12h14"/>',
    storm: '<path d="M6 16a4 4 0 0 1 0-8 6 6 0 0 1 11.5-1.5A4.5 4.5 0 0 1 18 16M11 13l-2 4h4l-2 4"/>',
    kitchen: '<rect x="3" y="10" width="18" height="10" rx="1"/><path d="M3 14h18M8 6h8M12 3v3"/>',
    bath: '<path d="M4 12h16v3a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM6 12V5a2 2 0 0 1 4 0"/>',
    stairs: '<path d="M3 21h5v-5h5v-5h5V6h3"/>',
    plus: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M12 8v8M8 12h8"/>',
  };
  const svcs = list => list.map(([id, mode, icon, t, sub]) =>
    `<button data-svc="${id}" data-mode="${mode}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">${I[icon]}</svg><span><b>${t}</b><small>${sub}</small></span><i>→</i></button>`).join('');
  const stats = list => list.map(([n, u, l]) => `<div><strong>${n}<em>${u}</em></strong><span>${l}</span></div>`).join('');
  const revs = list => list.map(([q, w]) => `<div><div class="st">★★★★★</div><p>“${q}”</p><small>Sample customer · ${w}</small></div>`).join('');
  const opts = list => list.map(o => `<option>${o}</option>`).join('');

  window.PHK_THEMES = {
    electric: { id: 'electric', label: 'Electrician', brand: 'Northline Electric', accent: '#ffc21a', flow: 'wire', title: 'Northline Electric · Licensed electricians',
      text: { cta: 'See inside the walls ↓', clean: 'Floors covered, dust contained, power back the same day.', top: '⚡ 24/7 emergency service', tag: 'Booking this week · 3 slots left', h1: 'Power done <span>right</span> the first time.',
        lede: 'Panel upgrades, EV chargers, renovations and repairs. Upfront prices, clean job sites, and a licensed electrician on every call.',
        stats: stats([['15', '+', 'years in the trade'], ['2', 'hr', 'call-back promise'], ['4.9', '★', 'average rating'], ['100', '%', 'work to code, inspected']]),
        svcH: 'See inside the walls.', svcP: "Pick a service to see where we'd work.",
        svcs: svcs([['panel', 'all', 'panel', 'Panel upgrades', '100 to 200 amp, permits handled'], ['ev', 'focus:garage', 'ev', 'EV chargers', 'Level 2 home charging in a day'],
          ['light', 'focus:living', 'bulb', 'Lighting', 'Pot lights, dimmers, outdoor'], ['reno', 'focus:kitchen', 'house', 'Renovations', 'Kitchens, basements, additions'],
          ['emerg', 'flicker', 'bolt', 'Emergency repairs', 'Sparks, smells, no power. 24/7'], ['insp', 'scan', 'check', 'Inspections', 'For sales, insurance, peace of mind']]),
        reviews: revs([['Showed up on time, explained everything, and the price was exactly the quote.', 'Panel upgrade'], ['EV charger in before lunch. Cleaned up better than they found it.', 'EV charger'], ['Called at 10pm with a burning smell. They were here in 40 minutes.', 'Emergency']]),
        opts: opts(['Panel upgrade', 'EV charger install', 'Lighting', 'Renovation wiring', 'Something else']), band: "Lights flickering? Let's fix it.", licence: 'Licence #000000',
        on: 'Power <b>●</b> on', off: 'Power <b style="color:#6b7280">●</b> connecting' } },

    plumbing: { id: 'plumbing', label: 'Plumber', brand: 'Northline Plumbing', accent: '#38a3ff', flow: 'water', title: 'Northline Plumbing · Licensed plumbers',
      text: { cta: 'See every pipe ↓', clean: 'Floors covered, fixtures protected, water back on the same day.', top: '💧 24/7 emergency plumbing', tag: 'Same-day visits · 2 slots left today', h1: 'Water where it <span>should</span> be.',
        lede: 'Leaks, drains, water heaters and full re-pipes. Upfront prices, floors covered, and a licensed plumber on every call.',
        stats: stats([['20', '+', 'years in the trade'], ['1', 'hr', 'emergency response'], ['4.9', '★', 'average rating'], ['2', 'yr', 'workmanship warranty']]),
        svcH: 'See every pipe.', svcP: "Pick a service to see where the water goes.",
        svcs: svcs([['leak', 'flicker', 'drop', 'Leak repair', 'Found fast, fixed without wrecking walls'], ['drain', 'focus:kitchen', 'drain', 'Drain cleaning', 'Kitchens, showers, main lines'],
          ['heater', 'focus:garage', 'tank', 'Water heaters', 'Tank and tankless, installed in a day'], ['bath', 'focus:bed2', 'bath', 'Bathroom renos', 'Rough-in to the last fixture'],
          ['pipe', 'all', 'pipe', 'Re-piping', 'Whole-home copper or PEX'], ['camera', 'scan', 'check', 'Camera inspections', 'See inside the line before you buy']]),
        reviews: revs([['Found the leak behind the shower without opening the whole wall. Honest and quick.', 'Leak repair'], ['New water heater in and the old one hauled away by noon.', 'Water heater'], ['Basement was flooding on a Sunday. They answered and came straight over.', 'Emergency']]),
        opts: opts(['Leak repair', 'Blocked drain', 'Water heater', 'Bathroom renovation', 'Something else']), band: "Dripping tap? Let's fix it.", licence: 'Licence #000000',
        on: 'Water <b>●</b> flowing', off: 'Water <b style="color:#6b7280">●</b> off' } },

    hvac: { id: 'hvac', label: 'Heating & cooling', brand: 'Northline Heating & Air', accent: '#ff6a3d', flow: 'air', title: 'Northline Heating & Air · Furnaces, AC and heat pumps',
      text: { cta: 'Follow the air ↓', clean: 'Floors covered, filters changed, heat or cool back the same day.', top: '🔥 No-heat calls answered 24/7', tag: 'Fall tune-ups booking now', h1: 'The right <span>temperature</span> in every room.',
        lede: 'Furnaces, air conditioning, heat pumps and ducts. Honest advice, upfront prices, and certified technicians on every call.',
        stats: stats([['18', '+', 'years in the trade'], ['4', 'hr', 'no-heat response'], ['4.8', '★', 'average rating'], ['10', 'yr', 'parts warranty']]),
        svcH: 'Follow the air.', svcP: 'Pick a service to see where it reaches.',
        svcs: svcs([['furnace', 'focus:garage', 'flame', 'Furnace repair', 'Most fixed on the first visit'], ['ac', 'focus:attic', 'snow', 'Air conditioning', 'Installs, repairs, tune-ups'],
          ['heatpump', 'all', 'fan', 'Heat pumps', 'Heat and cool with one system'], ['ducts', 'flicker', 'pipe', 'Duct cleaning', 'Cleaner air, lower bills'],
          ['smart', 'focus:living', 'thermo', 'Smart thermostats', 'Set up and explained'], ['plan', 'scan', 'check', 'Maintenance plans', 'Two visits a year, priority booking']]),
        reviews: revs([['Furnace quit in January. Warm again the same evening, at the price they quoted.', 'Furnace repair'], ['They talked us out of a bigger unit we did not need. Saved us money.', 'Heat pump'], ['The upstairs is finally as cool as the rest of the house.', 'Air conditioning']]),
        opts: opts(['Furnace repair', 'Air conditioning', 'Heat pump', 'Duct cleaning', 'Something else']), band: "Too hot? Too cold? Let's fix it.", licence: 'Certified · Licence #000000',
        on: 'Air <b>●</b> moving', off: 'Air <b style="color:#6b7280">●</b> starting' } },

    roofing: { id: 'roofing', label: 'Roofer', brand: 'Northline Roofing', accent: '#ff8f3a', flow: 'none', title: 'Northline Roofing · Roof replacement and repair',
      text: { cta: 'See the roof ↓', clean: 'Tarps down, nails swept, the yard left tidier than we found it.', top: '🌧 Storm damage? Same-week tarping', tag: 'Free roof checks this month', h1: 'A roof you <span>never</span> think about.',
        lede: 'Replacements, repairs, gutters and skylights. Free inspections, clean sites, and a written warranty on every roof.',
        stats: stats([['25', '+', 'years on roofs'], ['48', 'hr', 'quote turnaround'], ['4.9', '★', 'average rating'], ['25', 'yr', 'workmanship warranty']]),
        svcH: 'From the ridge down.', svcP: 'Pick a service to see what we cover.',
        svcs: svcs([['replace', 'roof', 'roof', 'Roof replacement', 'Asphalt, metal and flat roofs'], ['leak', 'focus:attic', 'drop', 'Leak repair', 'Found and sealed, interior checked'],
          ['gutter', 'scan', 'gutter', 'Gutters', 'Seamless gutters and guards'], ['sky', 'focus:attic', 'sky', 'Skylights', 'New, replaced and resealed'],
          ['storm', 'flicker', 'storm', 'Storm damage', 'Tarping and insurance help'], ['insp', 'roof', 'check', 'Roof inspections', 'Photos and a written report']]),
        reviews: revs([['Crew was in and out in two days and the yard was spotless.', 'Roof replacement'], ['They sent photos of every problem before quoting. No pressure at all.', 'Inspection'], ['Tarped the roof the morning after the storm and dealt with our insurer.', 'Storm damage']]),
        opts: opts(['Roof replacement', 'Leak repair', 'Gutters', 'Inspection', 'Something else']), band: "Seeing a stain on the ceiling? Let's fix it.", licence: 'Licensed · Insured',
        on: 'Roof <b>●</b> checked', off: 'Roof <b style="color:#6b7280">●</b> checking' } },

    reno: { id: 'reno', label: 'Renovations', brand: 'Northline Renovations', accent: '#3ddc84', flow: 'none', title: 'Northline Renovations · Kitchens, baths and basements',
      text: { cta: 'Walk through it ↓', clean: 'Dust walls up, floors protected, the site swept every day.', top: '🔨 Booking spring projects now', tag: 'Free design consult', h1: 'Build it <span>once</span>. Build it right.',
        lede: 'Kitchens, bathrooms, basements and additions. A fixed price, one project manager, and a crew that cleans up every day.',
        stats: stats([['300', '+', 'projects finished'], ['1', '', 'project manager, start to end'], ['4.9', '★', 'average rating'], ['5', 'yr', 'workmanship warranty']]),
        svcH: 'Room by room.', svcP: 'Pick a project to see where it happens.',
        svcs: svcs([['kitchen', 'focus:kitchen', 'kitchen', 'Kitchens', 'Layouts, cabinets, counters'], ['bath', 'focus:bed2', 'bath', 'Bathrooms', 'Showers, tile, heated floors'],
          ['basement', 'focus:living', 'stairs', 'Basements', 'Suites, rec rooms, offices'], ['addition', 'focus:garage', 'plus', 'Additions', 'More room without moving'],
          ['whole', 'all', 'house', 'Whole-home', 'Gut renos, phased around you'], ['consult', 'scan', 'check', 'Design consults', '3D plans before we start']]),
        reviews: revs([['They finished the kitchen the week they said they would. That never happens.', 'Kitchen'], ['One person to call the whole way through. Made it easy.', 'Basement suite'], ['The 3D plan meant there were no surprises when it was built.', 'Addition']]),
        opts: opts(['Kitchen', 'Bathroom', 'Basement', 'Addition', 'Something else']), band: "Planning a project? Let's talk.", licence: 'Licensed · Insured',
        on: 'Project <b>●</b> planned', off: 'Project <b style="color:#6b7280">●</b> planning' } },
  };
})();
