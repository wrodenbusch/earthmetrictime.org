// The science-of-time chapters, rendered by build.mjs under /science/.
// The landing page itself (/science/) is a TOOLS entry in build.mjs, so it appears in the nav;
// these are the chapters beneath it. `file` is relative to the site root; `script` to /assets/.
export const SCIENCE = [
  { slug: 'science/second', file: 'src/science/second.html', script: 'science/second.js',
    title: 'What a second is',
    desc: 'The second is 9 192 631 770 oscillations of a caesium atom. How a caesium fountain and an optical clock count them, and how far clocks have come.' },
  { slug: 'science/earth', file: 'src/science/earth.html', script: 'science/earth.js',
    title: 'The Earth is a clock',
    desc: 'Solar and sidereal days, the equation of time, why noon moves with longitude, and a planet whose spin is slowing — the end of the leap second.' },
  { slug: 'science/relativity', file: 'src/science/relativity.html', script: 'science/relativity.js',
    title: 'Clocks that disagree',
    desc: 'Moving clocks run slow, and clocks high above the Earth run fast. Why every GPS satellite is corrected by about 38 microseconds a day.' },
  { slug: 'science/scales', file: 'src/science/scales.html', script: 'science/scales.js',
    title: 'The world’s time scales',
    desc: 'TAI, UTC, GPS time, POSIX time and Earth Metric Time: how they relate, what a leap second did to each, and what changes in 2027.' },
  { slug: 'science/body', file: 'src/science/body.html', script: 'science/body.js',
    title: 'The clock inside you',
    desc: 'The body’s own clock, set by daylight; social jetlag; what the studies find at the edges of wide time zones and after clock changes — and what that means for one worldwide clock.' },
];
