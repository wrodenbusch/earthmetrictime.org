---
title: How it works
slug: how-it-works
order: 2
summary: The clock is the fraction of the day elapsed, the date is a year and a day number, and both are exact conversions of the time standard the world already keeps.
---

# How it works

Everything on this page follows from two ideas. The time is the fraction of the day that has passed. The date is a year and a count of days.

## The clock

A day runs from `.000` to `.999`. The reading is how much of the day is gone.

| Reading | How much of the day | On an ordinary clock (UTC) |
|---|---|---|
| `.000` | none | 00:00 |
| `.250` | a quarter | 06:00 |
| `.500` | half | 12:00 |
| `.534` | 53.4% | 12:48 |
| `.750` | three quarters | 18:00 |
| `.999` | all but a moment | 23:58 |

Three digits are enough for daily life. The last digit ticks over every 86.4 seconds, a little under a minute and a half. Where an ordinary clock would have a seconds hand, use five digits: `.53412`. The fifth digit changes a little faster than once a second.

Clocks never round up. `.534` means "somewhere in the 535th thousandth of the day", exactly as 12:48 on a digital clock means some time before 12:49.

The time lab has two experiments for getting a feel for this: [one moment, many clocks](/lab/clocks/) turns a single instant and shows it on the old clocks and the decimal one together, and [the day in other bases](/lab/bases/) counts the same day in base sixty, ten, twelve or sixteen, so you can see what the choice of base actually changes.

### One clock, everywhere

The day begins at midnight on the international time standard, UTC, and the same reading is showing all over the world at the same instant. There are no time zones and no daylight saving time.

What differs from place to place is what people are doing. Here is the same working day, nine to five, in six cities:

| City | Starts | Ends | The date changes at |
|---|---|---|---|
| London (winter) | `.375` | `.708` | midnight |
| Lagos | `.333` | `.666` | 1 am |
| Delhi | `.145` | `.479` | 5:30 am |
| Tokyo | `.000` | `.333` | 9 am |
| Sydney (summer) | `.916` | `.250` the next day | 11 am |
| Chicago (winter) | `.625` | `.958` | 6 pm |

Two things in that table deserve a second look, because they are the awkward part of the system and there is no point hiding them.

First, most of those numbers are not round. One hour is `.041666…` of a day, and a quarter of an hour is `.0104166…`. A decimal day does not divide neatly into the hours, half-hours and eight-hour shifts we are used to. In practice people on this clock would not open at `.375`; they would open at `.380`, or `.400`, and the working day would settle on round decimal numbers the way it once settled on round hours. But during any period when the two systems are used side by side, every conversion is approximate.

Second, look at Sydney and Chicago. With one date for the whole world, the date does not change at everyone's midnight. In Sydney the working day begins on one date and ends on the next. In Chicago, Friday evening is already Saturday. This is the most serious objection to the whole idea, and it has [its own section](/objections/).

### Saying it

`534emt` is said **"five thirty-four E-M-T"**.

The suffix matters. Without it, "five thirty-four" is a perfectly good time on the old clock, and the two are hours apart. So when a time is written on its own it carries the suffix — `534emt`, or `534 EMT` in a sentence — and when it is spoken the letters are always said. It works the way "five thirty-four Eastern" works today.

On a clock face, where nothing else could be meant, the reading is shown as `.534`.

### Lengths of time

Durations are plain decimal days, with the ordinary metric prefixes.

| Unit | Written | Is | In old units |
|---|---|---|---|
| day | `1 d` | the whole day | 24 hours |
| deciday | (written out) | a tenth | 2 h 24 min |
| centiday | (written out) | a hundredth | 14 min 24 s |
| milliday | `1 md` | a thousandth | 1 min 26.4 s |
| microday | `1 µd` or `1 ud` | a millionth | 86.4 milliseconds |

A ninety-minute film is `62.5 md`. A meeting from `.600` to `.650` lasts fifty millidays, and you did that sum without thinking about it. That is the point.

Going the other way is less tidy: one hour is 41⅔ millidays, and one second is about 11.6 microdays. Physics keeps the second — [what a second is](/science/second/) is its own story. Earth Metric Time is for people, not for laboratories.

## The calendar

A date is a year and a day number: `2026@346`.

**Days count from zero.** Day 0 is the first day of the year. The number says how many whole days have gone by, so that a date and a time join into a single decimal: `2026@346.534` is 346.534 days into 2026.

**Every year starts on a Monday.** That makes the day number tell you the weekday, forever:

| Day number divided by 7 leaves | 0 | 1 | 2 | 3 | 4 | 5 | 6 |
|---|---|---|---|---|---|---|---|
| | Monday | Tuesday | Wednesday | Thursday | Friday | Saturday | Sunday |

Day 346 is a Thursday. It was last year and it will be next year. A birthday on day 200 is always a Friday.

**The week is untouched.** Weeks run exactly as they do now, Monday to Sunday, with no break and no extra days. Week 0 is days 0 to 6.

**A year is 364 days: exactly 52 weeks, in four equal quarters of 13 weeks.** Every quarter is 91 days and starts on a Monday.

**There are no months.** The month is a leftover from trying to follow the moon, and it fits neither the week nor the year. If you want a period between the week and the quarter, four weeks is always 28 days.

### The leap week

The Earth takes about 365¼ days to go round the sun, not 364. Instead of adding a stray day here and there, which would break the weeks, Earth Metric Time lets the difference build up and then adds a whole extra week: days 364 to 370. This happens in 71 years out of every 400, at gaps of five or six years. The leap week belongs to no quarter, so the quarters are the same length in every year.

2026 is one of the long years. Its leap week begins on Monday 28 December 2026, which is `2026@364`.

This is not a new rule. It is the week-numbering year of the international date standard, ISO 8601, which already decides which years have 53 weeks. If your calendar app shows week numbers, it is already doing this arithmetic.

### The awkward cases

**The new year does not start on 1 January.** It starts on the Monday nearest to it, somewhere between 29 December and 4 January. So for a few days around most New Years, the Earth Metric Time year and the ordinary calendar year have different numbers.

| Ordinary date | Earth Metric Time |
|---|---|
| Friday 25 December 2026 | `2026@361` |
| Monday 28 December 2026 | `2026@364` (leap week begins) |
| Thursday 31 December 2026, one second before midnight UTC | `2026@367.99998` |
| Friday 1 January 2027 | `2026@368` — still 2026 |
| Monday 4 January 2027 | `2027@000` |
| Monday 30 December 2024 | `2025@000` — already 2025 |
| Saturday 1 January 2000 | `1999@362` |

**The day number is not the ordinary "day of the year".** People who work with day-of-year dates — the number stamped on an egg carton, for instance — count from 1 January, starting at 1. Earth Metric Time counts from the first Monday, starting at 0. The two are usually a few days apart.

**A birthday in the leap week comes round every five or six years.** One day in every 294 falls in a leap week. The rule for "the same day next year" is to keep the day number, and if that day does not exist, to use the last day of the year.

**The seasons wander a little.** Because the year is sometimes a week longer, the June solstice falls anywhere within a nine-day range of day numbers, where in the ordinary calendar it stays within three.

## Worked examples

| Event | Ordinary reckoning | Earth Metric Time |
|---|---|---|
| The moment used on this site | Thursday 10 December 2026, 12:48:58 UTC | `2026@346.534` |
| The first Moon landing | Sunday 20 July 1969, 20:17:40 UTC | `1969@202.84560` |
| The Unix computer clock starts | Thursday 1 January 1970, 00:00 UTC | `1970@003.000` |
| UTC stops adding leap seconds | Thursday 20 May 2027 | `2027@136` |
| Old 32-bit computer clocks run out | Tuesday 19 January 2038, 03:14:07 UTC | `2038@015.13480` |

## One number, for computers

Sometimes you want a single number with no year in it at all. Astronomers have had one since 1957: the Modified Julian Date, a count of days from a fixed starting point, with the time as a decimal. Earth Metric Time uses it unchanged.

`MJD 61384.534`

is the same instant as `2026@346.534`. The part after the point is the same clock reading. The bodies that keep the world's official time already publish their bulletins this way.

## An exact conversion

Earth Metric Time is not a new count of time. It is a way of writing the count the world already keeps.

1. Take the instant in UTC.
2. The year and week are the ISO 8601 week-year and week number. The day is (week − 1) × 7, plus the number of days since Monday.
3. The fraction is the seconds since midnight UTC, divided by 86,400.

Every day is exactly 86,400 seconds. From 20 May 2027 the world's timekeepers will stop inserting leap seconds into UTC, so there will be no exceptions; the 27 leap seconds inserted between 1972 and 2016 are simply not representable.

The full definition, with a reference implementation and test cases, is in [the specification](/spec/). To convert any date and time, use the [converter](/convert/).

Because the conversion is exact, it can be checked exactly. Libraries for twenty-two programming languages, for SQL databases and for spreadsheet formulas all pass one shared test suite. A randomised cross-check went further, comparing twenty-two independent implementations with the reference answer by answer, over hundreds of thousands of random cases each. It found twelve real bugs. All of them were at the extreme edges — durations near the limit of what 64-bit storage can hold, Unix times before 1970 in the command-line tool, dates very far in the future in PostgreSQL — and all twelve were fixed, each with a test so that it stays fixed. "Exact" is a claim, and this is how it is kept honest.

[The history →](/history/)

---

Sources

- ISO 8601 week-numbering year (freely available working draft): https://www.loc.gov/standards/datetime/iso-tc154-wg5_n0038_iso_wd_8601-1_2016-02-16.pdf
- Modified Julian Date, International Astronomical Union resolution B1 (1997): https://www.iau.org/static/resolutions/IAU1997_French.pdf
- The decision to make UTC continuous from 20 May 2027 (General Conference on Weights and Measures, 2026, Resolution 5): https://www.bipm.org/en/cgpm-2026/resolution-5
- The day as a unit of 86,400 seconds, in the SI Brochure: https://www.bipm.org/en/publications/si-brochure
