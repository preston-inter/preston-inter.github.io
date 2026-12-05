/* The developer design's base themes: the same particle name and morphing shapes, reworded for a student, a working
   engineer, or someone in data and AI. The first theme is the page as written (a key a theme leaves out keeps the
   page's own text). `term` is what the hero terminal types. Names, projects and numbers are placeholders.
   Written by Claude (Anthropic) for PHK Studio. */
(() => {
  const proj = list => list.map(([t, tag, yr, p, st, num]) => `<a class="p" href="#"><h3>${t} <small>${tag}</small></h3><span class="yr">${yr}</span><p>${p}</p>
      <div class="st">${st.map(s => `<span>${s}</span>`).join('')}</div><div class="num">${num.map(([b, s]) => `<span><b>${b}</b> ${s}</span>`).join('')}</div></a>`).join('');
  const exp = list => list.map(([when, h, p]) => `<div><span>${when}</span><div><h4>${h}</h4><p>${p}</p></div></div>`).join('');
  const stack = (key, rest) => key.map(s => `<span class="k">${s}</span>`).join('') + rest.map(s => `<span>${s}</span>`).join('');
  const posts = list => list.map(([t, d]) => `<a href="#">${t}<span>${d}</span></a>`).join('');
  window.PHK_THEMES = {
    student: { id: 'student', label: 'Student & new grad', brand: 'Sam Okafor', accent: '#ff5a1f', title: 'Sam Okafor · Software engineer', text: {} },
    engineer: { id: 'engineer', label: 'Software engineer', brand: 'Sam Okafor', accent: '#2563eb', title: 'Sam Okafor · Senior software engineer',
      term: ['staff-ish engineer, ex-startup, still a tinkerer', '→ leading the payments platform\n→ mentoring two new engineers\n→ open to senior roles in 2027'],
      text: {
        status: '<span class="dot"></span>Open to senior roles · Remote',
        h1: 'I make big systems feel <span>small</span>.',
        lede: 'Software engineer, eight years in. Backend platforms, developer experience, and the migrations nobody else wanted to own.',
        work: proj([['Ledger v3', 'payments platform', '2026', 'Rebuilt the money-moving core with zero downtime. Twelve teams build on it now.', ['Go', 'Postgres', 'Kafka'], [['$2B', 'a year through it'], ['0', 'outages']]],
          ['Preview envs', 'internal tool', '2025', 'Every pull request gets its own working copy of the app in under a minute.', ['Kubernetes', 'TypeScript', 'Terraform'], [['3×', 'faster reviews']]],
          ['Quickdiff', 'open source', '2023', 'A visual diff for JSON and YAML that shows what actually changed.', ['Rust', 'WASM'], [['4k', 'stars']]]]),
        exp: exp([['2023 – now', 'Senior engineer, a payments company', 'Platform lead. Took deploys from weekly to forty a day.'],
          ['2020 – 2023', 'Engineer, an early-stage startup', 'Employee #6. Wrote the first version of most things, then rewrote them.'],
          ['2018 – 2020', 'Developer, a digital agency', 'Twenty-odd client builds, from shops to a museum guide.']]),
        stack: stack(['Go', 'TypeScript', 'Postgres'], ['Kafka', 'Kubernetes', 'Terraform', 'AWS', 'React', 'gRPC', 'Grafana']),
        posts: posts([['Shipping a database migration nobody noticed', 'Sep 2026'], ['On-call that doesn\'t burn people out', 'May 2026'], ['What "senior" meant at three different companies', 'Jan 2026']]),
        end: 'Let\'s build something.' } },
    data: { id: 'data', label: 'Data & AI', brand: 'Sam Okafor', accent: '#059669', title: 'Sam Okafor · Machine learning engineer',
      term: ['ML engineer, data person, chart enthusiast', '→ fine-tuning a model for support tickets\n→ writing about evals\n→ open to ML roles'],
      text: {
        status: '<span class="dot"></span>Open to ML roles · Hybrid',
        h1: 'I turn messy data into things that <span>decide</span>.',
        lede: 'Machine learning engineer. Models that ship, pipelines that don\'t break at 3am, and charts people actually read.',
        work: proj([['Ticket triage', 'ML in production', '2026', 'Routes 40k support tickets a week to the right team, with a human check on the hard ones.', ['Python', 'PyTorch', 'FastAPI'], [['91%', 'routed right'], ['6h', 'saved per agent / week']]],
          ['Forecast', 'analytics', '2025', 'A demand forecast for a grocery chain that cut waste on fresh food.', ['Python', 'dbt', 'BigQuery'], [['-18%', 'food waste']]],
          ['Evalkit', 'open source', '2025', 'A tiny library for testing model outputs the way you test code.', ['Python', 'pytest'], [['900', 'stars']]]]),
        exp: exp([['2024 – now', 'ML engineer, a retail company', 'Built the team\'s first production model and the pipeline under it.'],
          ['2022 – 2024', 'Data analyst, a city transit agency', 'Ridership dashboards used in every service-change meeting.'],
          ['2022', 'MSc, Data Science', 'Thesis on forecasting with sparse data.']]),
        stack: stack(['Python', 'SQL', 'PyTorch'], ['dbt', 'BigQuery', 'Airflow', 'pandas', 'scikit-learn', 'Docker', 'Observable']),
        posts: posts([['Your model is only as good as your evals', 'Oct 2026'], ['A chart a week for a year: what stuck', 'Jul 2026'], ['Why we didn\'t use a bigger model', 'Mar 2026']]),
        end: 'Let\'s find the signal.' } },
  };
})();
