/* The designer design's base themes: the same blob, toys and sticker cards, reworded for a brand designer, a
   product (UX) designer, or an illustrator. The first theme is the page as written (a key a theme leaves out keeps
   the page's own text). Names and projects are placeholders. Written by Claude (Anthropic) for PHK Studio. */
(() => {
  const mq = list => { const one = list.map(s => `<span>${s}</span><i>✺</i>`).join(''); return '\n  ' + one + '\n  ' + one + '\n'; };
  const cap = (h, tag) => `<h3>${h}</h3><span>${tag}</span>`;
  const about = (h, p1, p2, chips) => `<h2>${h}</h2>\n    <p>${p1}</p>\n    <p>${p2}</p>\n    <div class="chips">${chips.map(c => `<span>${c}</span>`).join('')}</div>`;
  const poke = '<br><span class="poke">✦ Click anywhere up here</span>';
  window.PHK_THEMES = {
    brand: { id: 'brand', label: 'Brand & graphic', brand: 'Theo Vance', accent: '#ff4fa3', title: 'Theo Vance · Designer', text: {} },
    product: { id: 'product', label: 'Product & UX', brand: 'Theo Vance', accent: '#7cc7ff', title: 'Theo Vance · Product designer',
      text: {
        h1: 'Apps that feel<br><span class="a">obvious</span> <span class="s"></span>',
        intro: 'I\'m <b data-brand>Theo Vance</b>, a product designer who turns complicated tools into screens people get on the first try.' + poke,
        sticker: 'Open to<br>new roles<br>✦ 2027',
        mq: mq(['Product design', 'UX research', 'Design systems', 'Prototyping', 'Accessibility']),
        a1: 'Book<br>it.', a4: 'Fewer<br><em>clicks.</em>',
        w1: cap('Clinic booking, redesigned', 'Product'), w2: cap('Tidy, a chores app', 'Mobile'),
        w3: cap('Grid, a design system', 'Systems'), w4: cap('Checkout that converts', 'Case study'),
        about: about('Serious about users. Not about myself.', 'Six years designing apps and dashboards with small teams. I talk to users early, prototype fast and measure what changed.',
          'Off the clock I run a design-critique night and lose at chess.', ['Figma', 'Prototyping', 'User interviews', 'Design systems', 'Usability tests', 'HTML & CSS']) } },
    illustrator: { id: 'illustrator', label: 'Illustrator & artist', brand: 'Theo Vance', accent: '#ffb02e', title: 'Theo Vance · Illustrator',
      text: {
        h1: 'Drawings with<br><span class="a">a wink</span> <span class="s"></span>',
        intro: 'I\'m <b data-brand>Theo Vance</b>, an illustrator who draws for books, packaging and walls big enough to need a ladder.' + poke,
        sticker: 'Taking<br>commissions<br>✦ 2027',
        mq: mq(['Editorial', 'Picture books', 'Packaging', 'Murals', 'Characters']),
        a1: 'Pip &amp;<br>Moss', a4: 'Draw it<br><em>bigger.</em>',
        w1: cap('Pip &amp; Moss picture book', 'Books'), w2: cap('Sticker pack for a chores app', 'Characters'),
        w3: cap('Tea tin patterns', 'Packaging'), w4: cap('Library mural, 9 metres', 'Mural'),
        about: about('Serious about drawing. Not about myself.', 'Ten years of drawing for publishers, brands and the odd very patient café owner. Pencil first, colour last.',
          'When I\'m not drawing I\'m drawing something else.', ['Procreate', 'Gouache', 'Illustrator', 'Lettering', 'Murals', 'Workshops']) } },
  };
})();
