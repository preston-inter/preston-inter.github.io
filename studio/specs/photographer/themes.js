/* The photographer design's base themes: one layout and one 3D photo ring, reworded and re-photographed per kind of
   photographer. The spec kit applies each theme's text (every [data-t] key) and colour; the page reads `photos`
   (the folder its nine pictures live in, always the same nine slots: reel, m01–m08, so the ring keeps its shape).
   Everyday photos: free stock from Unsplash. Sports photos: scenes rendered in Blender (tools/studio/render_mara.py).
   All names, prices and wording are placeholders. Written by Claude (Anthropic) for PHK Studio. */
(() => {
  const grid = list => list.map(([cat, label, alt], i) =>
    `<figure data-cat="${cat}"><img loading="lazy" src="__/m${String(i + 1).padStart(2, '0')}.jpg" alt="${alt}"><figcaption>${label} · ${String(i + 1).padStart(2, '0')}</figcaption></figure>`).join('');
  const filters = list => `<button class="on" data-f="all">All</button>` + list.map(([id, label]) => `<button data-f="${id}">${label}</button>`).join('');
  const rows = list => list.map(([t, p, price], i) => `<div><span>0${i + 1}</span><div><h3>${t}</h3><p>${p}</p></div><b>${price}</b></div>`).join('');
  const T = {
    everyday: { id: 'everyday', label: 'Portrait & everyday', brand: 'Mara Lind', accent: '#e3c79a', photos: 'img/', title: 'Mara Lind · Photography',
      text: {
        cap: '<h1>Light, people,<br><i>held still.</i></h1><p>Portrait, travel and everyday photography. People, places and the small moments in between.</p>',
        intro: "I'm <b data-brand>Mara Lind</b>, a photographer who follows the light: a face by a window, a lake under fog, a street in the rain. I care about the quiet second just before anyone notices the camera.",
        filters: filters([['portraits', 'Portraits'], ['places', 'Places'], ['moments', 'Moments']]),
        grid: grid([['places', 'Places', 'A turquoise lake below misty mountains'], ['portraits', 'Portraits', 'A woman with curly hair in warm window light'],
          ['moments', 'Moments', 'Three people with umbrellas crossing a wet street'], ['places', 'Places', 'Pine trees fading into fog'],
          ['places', 'Places', 'A small white house on an orange hill under a blue sky'], ['portraits', 'Portraits', 'A woman holding a red book in a field at sunset'],
          ['moments', 'Moments', 'A pink umbrella on a busy city street'], ['portraits', 'Portraits', 'A black and white portrait of a woman']]),
        svcs: rows([['Portraits', 'An hour on location or in natural light at home, 20+ edited images within a week.', 'from $180'],
          ['Weddings &amp; events', 'Candid coverage from the first look to the last dance.', 'from $900'],
          ['Brands &amp; travel', 'Places, products and campaigns. Photo and short video.', 'quote']]),
        book: 'Booking spring and summer' } },
    sports: { id: 'sports', label: 'Sports & action', brand: 'Mara Lind', accent: '#9ad6ff', photos: 'img/sports/', title: 'Mara Lind · Sports photography',
      text: {
        cap: '<h1>Fast things,<br><i>held still.</i></h1><p>Sports and action photography. Teams, athletes and brands who move for a living.</p>',
        intro: "I'm <b data-brand>Mara Lind</b>, a photographer who shoots from the boards, the bottom of the run, and wherever the action is. I care about the split second before the moment everyone else catches.",
        filters: filters([['ice', 'Ice'], ['action', 'Action'], ['places', 'Places']]),
        grid: grid([['ice', 'Ice', 'A puck on the ice'], ['places', 'Places', 'An outdoor rink at night under a string of lights'],
          ['action', 'Action', 'Skate tracks carved into the ice'], ['places', 'Places', 'A figure on a snow ridge at dawn'],
          ['ice', 'Ice', 'Centre ice from above, a skater and a long shadow'], ['action', 'Action', 'A skier in the air'],
          ['ice', 'Ice', 'The goal post and net'], ['action', 'Action', 'A puck sliding across the ice']]),
        svcs: rows([['Game day', 'Full-game coverage, 40+ edited images within 48 hours.', 'from $250'],
          ['Athlete portraits', 'On-location or studio, for recruiting, media and socials.', 'from $180'],
          ['Brand &amp; events', 'Launches, tournaments and campaigns. Photo and short video.', 'quote']]),
        book: 'Booking for next season' } },
  };
  // the grid's photo paths follow each theme's folder
  for (const t of Object.values(T)) t.text.grid = t.text.grid.replaceAll('__/', t.photos);
  window.PHK_THEMES = T;
})();
