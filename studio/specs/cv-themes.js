/* CV portfolio content, shared by the journey designs (The Line, Constellation). One person's story as eight stops:
   five done, one now, two still to come (the plan). Three versions: high school student, university student / new
   grad, working professional. Each page calls PHK_CV(name) to get its themes; elements marked data-t="key" take the
   text (s1n = stop 1's short name, s1k kicker, s1h title, s1p text, s1g tags, s1d details).
   Every name, school, job, number and date here is a made-up placeholder. Written by Claude (Anthropic) for PHK Studio. */
window.PHK_CV = (name, accents = ['#ffb000', '#2fd47a', '#ff4d6d']) => {
  const first = name.split(' ')[0];
  const tags = list => list.map(t => `<span>${t}</span>`).join('');
  const ul = list => '<ul>' + list.map(x => Array.isArray(x) ? `<li class="row"><span>${x[0]}</span><span>${x[1]}</span></li>` : `<li>${x}</li>`).join('') + '</ul>';
  const build = (stops, extra) => {
    const text = { ...extra };
    stops.forEach(([n, k, h, p, g, d], i) => Object.assign(text, { [`s${i + 1}n`]: n, [`s${i + 1}k`]: k, [`s${i + 1}h`]: h, [`s${i + 1}p`]: p, [`s${i + 1}g`]: tags(g), [`s${i + 1}d`]: d }));
    return text;
  };
  return {
    highschool: { id: 'highschool', label: 'High school student', brand: name, accent: accents[0], title: `${name} · Student`, text: build([
      ['Hometown', 'Who I am · 2008 –', 'Grew up in Kingston, Ontario.', 'Grade 12 student who likes taking things apart, putting them back together, and explaining how they work.',
        ['English · fluent', 'Spanish · learning'], '<h4>School</h4>' + ul([['2022–26', 'Kingston Collegiate, honour roll every year'], ['2025', 'Summer course: intro to engineering design']]) + '<h4>Outside school</h4>' + ul(['Hockey since I was six', 'Club chess on Thursdays'])],
      ['Robotics', 'Project · 2024–26', 'Captain of a robotics team that almost made worlds.', 'Led 14 people through two seasons. I built the drivetrain and the scouting app the whole league ended up borrowing.',
        ['Robotics', 'Python', 'CAD'], ul(['Provincial finalists, 2026', 'Scouting app used by 9 other teams', 'Ran the rookie training sessions'])],
      ['First job', 'Work · Summers 2024–25', 'Lifeguard, then head guard.', 'Two summers at the city pool. Learned to stay calm when it matters and to train people younger than me.',
        ['Lifesaving certified', 'First aid'], ul(['Promoted to head guard in year two', 'Trained 6 new guards'])],
      ['Tutoring', 'Community · 2023 –', 'Free math tutoring at the library.', 'Tuesday nights for grades 6 to 9. It started with two kids. Now there\'s a waitlist.',
        ['Volunteer', '120+ hours'], ul(['Started the program with a librarian', 'Wrote the practice sheets we still use'])],
      ['Interests', 'Outside school', 'Hockey, chess and too many podcasts.', 'Playing defence since I was six. Podcasts about how cities, bridges and power grids work.',
        ['Hockey', 'Chess', 'Podcasts'], ul(['Rep hockey, AA', 'Chess club rating 1450 and climbing'])],
      ['Now', 'Now · 2026–27', 'Grade 12, applying to engineering.', 'Finishing high school and applying to mechanical engineering programs with co-op.',
        ['Applying now'], ul(['Top six average: 92%', 'Applications in by January'])],
      ['University', 'Next · 2027', 'Mechanical engineering, co-op.', 'First choice is a co-op program, so I can work while I learn.',
        ['The plan'], ul(['Join the Formula student team', 'First co-op term in year two'])],
      ['Someday', 'The goal', 'Build things that help cities run.', 'Transit, energy, water: the things nobody notices until they break.',
        ['The goal'], ul(['The dashed line is the plan, not the promise'])],
    ], { tag: 'Student · Builder · Future engineer', lead: `I'm ${first}. This is my line so far, and where it goes next.`, status: 'Applying to university · 2027',
      contact: 'Next stop: a conversation.', contactp: 'Coaches, teachers, admissions or a summer job: I\'d love to hear from you.' }) },

    student: { id: 'student', label: 'University student / new grad', brand: name, accent: accents[1], title: `${name} · Economics & computer science`, text: build([
      ['Hometown', 'Who I am', 'From Kingston, studying in Toronto.', 'Final-year student in economics and computer science. I like problems where the data and the people both matter.',
        ['English · fluent', 'French · working'], '<h4>Background</h4>' + ul([['2008', 'Born in Kingston, Ontario'], ['2023', 'Moved to Toronto for university']])],
      ['Degree', 'Education · 2023–27', 'Economics and computer science.', 'Dean\'s list twice. My thesis asks how a new subway line changes the rent around it.',
        ['Economics', 'Python', 'Statistics'], ul([['GPA', '3.8 / 4.0'], ['Thesis', 'Transit and housing prices'], ['Courses', 'Econometrics, Data structures, Urban economics']])],
      ['Internship', 'Work · Summer 2026', 'Data intern at the city transit agency.', 'Built a dashboard the planning team now opens every Monday to find the late buses.',
        ['SQL', 'Python', 'Dashboards'], ul(['Cut a monthly report from 2 days to 20 minutes', 'Presented to the head of planning'])],
      ['Research', 'Research · 2025–26', 'Research assistant, urban economics lab.', 'Cleaned twenty years of housing data and co-wrote a working paper.',
        ['Research', 'R', 'Writing'], ul(['Co-author on one working paper', 'Built the lab\'s data pipeline'])],
      ['Debate', 'Campus · 2024–26', 'President of the debate society.', 'Sixty members, two national tournaments, and a lot of late nights arguing about policy.',
        ['Leadership', 'Public speaking'], ul(['Doubled membership in a year', 'Semi-finalist at nationals'])],
      ['Now', 'Now · 2026–27', 'Final year, and job hunting.', 'Graduating in April. Looking for analyst roles in public policy, transit or housing.',
        ['Open to roles'], ul(['Available from May 2027', 'Toronto or remote'])],
      ['First role', 'Next · 2027', 'An analyst job where the work turns into decisions.', 'Somewhere the numbers end up in front of the people who decide.',
        ['The plan'], ul(['Public sector or a policy-focused company'])],
      ['Grad school', 'The goal', 'A master\'s in public policy.', 'Then a career making cities easier to live in.',
        ['The goal'], ul(['The dashed line is the plan, not the promise'])],
    ], { tag: 'Economics · Data · Cities', lead: `I'm ${first}. Here's where I've been, and where I'm headed.`, status: 'Graduating 2027 · Open to roles',
      contact: 'Next stop: your team?', contactp: 'Recruiters, researchers or anyone working on cities: let\'s talk.' }) },

    pro: { id: 'pro', label: 'Working professional', brand: name, accent: accents[2], title: `${name} · Product leader`, text: build([
      ['Hometown', 'Who I am', 'Ten years in, still asking why.', 'Product manager in Toronto. I started as an engineer and never stopped wanting to know how the whole thing works.',
        ['English', 'French'], '<h4>Background</h4>' + ul([['Kingston', 'Grew up'], ['Toronto', 'Home since 2012']])],
      ['Degree', 'Education · 2012–16', 'Systems engineering, then the switch.', 'An engineering degree taught me to build; a co-op at a startup taught me to ask who it was for.',
        ['Engineering', 'Co-op'], ul([['BEng', 'Systems design engineering'], ['Co-ops', '4 terms, 3 companies']])],
      ['Engineer', 'Work · 2016–19', 'Software engineer at a logistics startup.', 'Employee number twelve. Built the routing tools 200 drivers used every day.',
        ['Go', 'Maps', 'Logistics'], ul(['Cut average route time by 14%', 'First on-call rotation, wrote the runbook'])],
      ['Payments', 'Work · 2019–23', 'Product manager, payments.', 'Led a team of nine and launched instant payouts for 40,000 small businesses.',
        ['Product', 'Fintech', 'Team of 9'], ul(['Instant payouts: $1.2B in year one', 'Hired and grew three PMs'])],
      ['Platform', 'Work · 2023–26', 'Senior product manager, platform.', 'Took a platform nobody wanted to touch and gave it a roadmap teams line up for.',
        ['Platform', 'Strategy'], ul(['12 product teams build on it', 'Deploys from weekly to daily'])],
      ['Now', 'Now · 2026', 'Looking for what\'s next.', 'Open to director-level product roles at companies building public infrastructure.',
        ['Open to roles'], ul(['Toronto, hybrid or remote', 'Available from January'])],
      ['Lead', 'Next', 'Lead a product organisation.', 'Build a team that ships calm, useful things.',
        ['The plan'], ul(['Director of product, infrastructure or civic tech'])],
      ['Founder', 'The goal', 'Start something of my own.', 'A company that makes the boring, essential parts of a city work better.',
        ['The goal'], ul(['The dashed line is the plan, not the promise'])],
    ], { tag: 'Product · Platforms · Payments', lead: `I'm ${first}. Ten years of building, one line.`, status: 'Open to director roles · 2026',
      contact: 'Next stop: your company?', contactp: 'Hiring for product leadership, or want a second opinion on a roadmap? Say hi.' }) },
  };
};
