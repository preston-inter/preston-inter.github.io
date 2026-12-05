/* The creator design's base themes: the same 3D TV that changes channel as you scroll, reworded for a podcast, a
   video channel, or a musician. The first theme is the page as written (a key a theme leaves out keeps the page's
   own text). Names, numbers and dates are placeholders. Written by Claude (Anthropic) for PHK Studio. */
(() => {
  const ch = (n, k, head, p, btns, h = 'h2') => `<div class="k"><span>CH ${n}</span> ${k}</div>
        <${h}${h === 'h1' ? ' data-brand' : ''}>${head}</${h}>
        <p>${p}</p>
        <div class="btns">${btns.map(([t, href = '#'], i) => `<a class="btn${i ? '' : ' p'}" href="${href}">${t}</a>`).join('')}</div>`;
  const dial = s => s + '<b></b>';
  const list = (head, sub, eps) => `\n  <div class="sh"><h2>${head}</h2><p>${sub}</p></div>\n` +
    eps.map(([n, t, s, d, len]) => `  <a class="ep" href="#"><span class="n">${n}</span><h3>${t}<small>${s}</small></h3><span>${d}</span><span>${len}</span><i class="pl">▶</i></a>`).join('\n') + '\n';
  const facts = f => f.map(([b, s]) => `<div><b>${b}</b><span>${s}</span></div>`).join('');
  const spon = (h, p) => `<h2>${h}</h2><p>${p}</p>`;
  window.PHK_THEMES = {
    podcast: { id: 'podcast', label: 'Podcast', brand: 'Low Orbit', accent: '#ff4a3d', title: 'Low Orbit · A podcast', text: {} },
    video: { id: 'video', label: 'Video channel', brand: 'Low Orbit', accent: '#3b6df0', title: 'Low Orbit · A video channel',
      text: {
        ch0: ch('03', 'On air', 'Low Orbit', 'A channel about how ordinary things are made, filmed on the factory floor and edited in a closet.',
          [['▶ Watch the latest', '#episodes'], ['YouTube'], ['TikTok'], ['Instagram']], 'h1'),
        ch1: ch('04', 'New this week', 'Inside the pencil factory', 'Video 86. Two billion pencils a year, one very loud machine. 24 minutes.', [['▶ Watch', '#episodes'], ['Behind the scenes']]),
        ch2: ch('05', 'Shorts', 'Sixty seconds of satisfying.', 'A new short every day. The one about the glass-blower did 4 million views.', [['Watch on YouTube'], ['TikTok']]),
        ch3: ch('07', 'Who we are', 'Two friends, one camera, a lot of B-roll.', 'Dana films. Rui edits and narrates. We\'ve been posting every week since 2021.', [['About the channel']]),
        ch4: ch('09', 'Work with us', 'Want your factory on camera?', 'We visit makers, workshops and plants that don\'t usually let cameras in.', [['Sponsor a video', '#sponsor'], ['Email us']]),
        d0: dial('03 ON AIR'), d1: dial('04 LATEST'), d2: dial('05 SHORTS'), d3: dial('07 ABOUT'), d4: dial('09 WORK WITH US'),
        list: list('Every video', 'New ones every Sunday. Most are under half an hour.', [['86', 'Inside the pencil factory', 'Two billion a year', 'Nov 30', '24:10'],
          ['85', 'How a bell is cast', 'Bronze, sand and patience', 'Nov 23', '19:42'], ['84', 'The neon sign shop', 'Bending glass by hand', 'Nov 16', '21:05'],
          ['83', 'Making a hockey stick', 'Carbon, heat and a lot of sanding', 'Nov 9', '17:38'], ['82', 'The mattress factory', 'Springs by the million', 'Nov 2', '22:51'],
          ['81', 'Q&amp;A from the closet', 'Your questions, our gear', 'Oct 26', '31:20']]),
        facts: facts([['86', 'videos since 2021'], ['240k', 'subscribers'], ['31M', 'total views'], ['1', 'very patient editor']]),
        spon: spon('Sponsor a video.', 'One integrated spot, filmed the way we\'d actually talk about it. We only take sponsors we\'d use ourselves.') } },
    music: { id: 'music', label: 'Musician & band', brand: 'Low Orbit', accent: '#ffb02e', title: 'Low Orbit · Music',
      text: {
        ch0: ch('03', 'On air', 'Low Orbit', 'A two-piece band making late-night synth pop in a closet lined with moving blankets.',
          [['▶ Play the new single', '#episodes'], ['Spotify'], ['Apple Music'], ['Bandcamp']], 'h1'),
        ch1: ch('04', 'Out now', 'After Midnight', 'The new single. Recorded on a snow day, mixed in a week. 3 minutes 41.', [['▶ Listen', '#episodes'], ['Lyrics']]),
        ch2: ch('05', 'Videos', 'Live from the closet.', 'Stripped-down sessions every month. The cover of a car-commercial jingle somehow did a million views.', [['Watch on YouTube'], ['TikTok']]),
        ch3: ch('07', 'The band', 'Two friends, one closet, a lot of synths.', 'Dana sings and writes. Rui plays everything else and produces. Together since 2021.', [['About the band']]),
        ch4: ch('09', 'Tour', 'Spring tour. Twelve cities.', 'Small rooms, loud nights. Tickets go on sale Friday at 10am.', [['Get tickets', '#sponsor'], ['Join the mailing list']]),
        d0: dial('03 ON AIR'), d1: dial('04 OUT NOW'), d2: dial('05 VIDEOS'), d3: dial('07 THE BAND'), d4: dial('09 TOUR'),
        list: list('Discography', 'Every release, newest first. Also on vinyl at shows.', [['06', 'After Midnight', 'Single', 'Nov 2026', '3:41'],
          ['05', 'Lift Bridge', 'EP · 5 songs', 'Jun 2026', '19:20'], ['04', 'Moving Blankets', 'Single', 'Feb 2026', '3:58'],
          ['03', 'Snow Day', 'Album · 10 songs', 'Sep 2025', '38:14'], ['02', 'Escalator', 'Single', 'Mar 2025', '4:02'],
          ['01', 'Low Orbit', 'Debut EP · 4 songs', 'Oct 2024', '15:47']]),
        facts: facts([['6', 'releases since 2024'], ['90k', 'monthly listeners'], ['42', 'shows played'], ['3', 'broken keytars']]),
        spon: spon('Book the band.', 'Clubs, festivals, the occasional wedding if the couple has good taste. We bring our own lights.') } },
  };
})();
