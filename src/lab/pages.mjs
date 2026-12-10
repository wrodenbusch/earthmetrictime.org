// The time lab's experiment pages, built by build.mjs to /lab/<slug>/.
// Each body lives in src/lab/<file>; its script in assets/lab/<script>; the shared styles in
// assets/lab/lab.css. The index (/lab/) is in TOOLS in build.mjs, its body in src/lab/index.html.
export const LAB = [
  { slug: 'sundial', file: 'sundial.html', script: 'lab/sundial.js', img: 'lab-sundial.webp',
    title: 'The sundial', short: 'Drag the Sun and watch the shadow',
    desc: 'Drag the Sun across the sky and watch a sundial’s shadow move. Find out why the sundial, your clock and Earth Metric Time never quite agree.' },
  { slug: 'clocks', file: 'clocks.html', script: 'lab/clocks.js', img: 'lab-clocks.webp',
    title: 'One moment, many clocks', short: 'Turn one clock, and every other follows',
    desc: 'One instant read by a dozen clocks from history: French decimal hours, Swatch beats, seasonal hours, Italian hours, Chinese double-hours, Julian Date and Unix time. Change any one and the rest follow.' },
  { slug: 'bases', file: 'bases.html', script: 'lab/bases.js', img: 'lab-bases.webp',
    title: 'The day in other bases', short: 'Hexadecimal, duodecimal, binary — or your own',
    desc: 'The same moment counted in base 16, 12, 20, 60 and binary, and a workshop to design your own division of the day and see how neat or awkward its units are.' },
  { slug: 'calendar', file: 'calendar.html', script: 'lab/calendar.js', img: 'lab-calendar.webp',
    title: 'Build a calendar', short: 'Pick the leap rules, watch the seasons drift',
    desc: 'Choose a year length and a leap rule and watch your calendar drift against the seasons over thousands of years: Julian, Gregorian, the leap-week year and your own.' },
  { slug: 'dateline', file: 'dateline.html', script: 'lab/dateline.js', img: 'lab-dateline.webp',
    title: 'Chase the date', short: 'Fly round the world and watch the date change',
    desc: 'Spin the Earth under the Sun, fly a plane round the world, and see where today ends and tomorrow begins — and why an Earth Metric Time stamp never changes on the way.' },
];
