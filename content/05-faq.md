---
title: Questions and answers
slug: faq
order: 5
summary: Short answers to the questions people ask first about Earth Metric Time.
---

# Questions and answers

## The basics

**What is Earth Metric Time, in one sentence?**
The time is the fraction of the day that has passed, the date is a year and a day number, and both are the same for everyone on Earth: `2026@346.534`.

**How do I read `2026@346.534`?**
"2026 at day 346.534." The year is 2026; 346 whole days of it have gone by; and the current day is 53.4 per cent over.

**How do I say the time?**
"Five thirty-four E-M-T." Always say the letters. Without them it sounds like an ordinary clock time.

**Why `.534` on the clock but `534emt` in writing?**
On a clock face nothing else could be meant, so the bare decimal is enough. In a message or a document, a three-digit number on its own could be anything, so it carries the suffix.

**How long is one tick of the last digit?**
86.4 seconds — a little under a minute and a half. It is called a milliday. For anything finer, add two more digits: `.53412`.

**Is it the same time everywhere?**
Yes. That is the point. `.534` in Nairobi is `.534` in Vancouver, at the same instant.

**So when is noon?**
There is no single noon. The sun is highest over London at about `.500`, over New York at about `.700`, over Delhi at about `.285`, and over Tokyo at about `.110`. Your day keeps its shape; it sits at a different place on the dial depending on where you live.

**What happens to daylight saving time?**
The clock never changes. If a school or a shop wants to start earlier in summer, it changes its hours, not the clock — and each can decide for itself.

## The calendar

**What happened to the months?**
They are gone. A year is 52 weeks in four quarters of 13 weeks. If you want something month-sized, four weeks is always 28 days.

**Do weekends still exist?**
Yes. The seven-day week is untouched and never interrupted. Days 5 and 6 of every week are Saturday and Sunday.

**Why does the year start on a Monday?**
So that the day number tells you the weekday, every year, with no calendar to consult. Day 346 is always a Thursday.

**Why do days count from zero?**
Because the number means "days elapsed". At the first moment of the year, zero days have passed. That is what lets the date and the time join into one decimal number.

**What is the leap week?**
The year is 364 days, about a day and a quarter short of the Earth's orbit. Rather than add odd days, which would break the weeks, the difference is saved up and added as a whole extra week every five or six years. 2026 has one; the next are 2032, 2037 and 2043.

**When is my birthday?**
Whatever day number you were born on. It will fall on the same weekday every year. If you were born in a leap week, your day number exists only in long years, and by convention you would use the last day of the year in the others — or, as the authors of a similar calendar cheerfully suggest:

> "Be like Queen Elizabeth: celebrate your birthday on a date of your choosing!"

**When is New Year?**
On day 0, a Monday, somewhere between 29 December and 4 January of the ordinary calendar. For a few days around then the two calendars show different year numbers. 1 January 2027 is `2026@368`.

**What about Christmas, Eid, Diwali, Passover, Easter?**
Religious and national calendars are untouched. They set their dates by their own rules, as they do now, and those dates can be written in Earth Metric Time like any others. 25 December 2026 is `2026@361`. The week, which most of these calendars depend on, is never broken.

**Do the seasons stay put?**
Nearly. Because the year is occasionally a week longer, a solstice or equinox can fall on any of about nine day numbers, where in the ordinary calendar it stays within three.

## Living with it

**Won't the date change in the middle of my day?**
For most of the world, no; for some, yes. It changes at midnight to 3 am in Europe and Africa, around dawn or breakfast in South and East Asia, and in the late afternoon or evening in the Americas. In eastern Australia and New Zealand it falls in mid-morning or at midday. We studied this carefully; see [the first objection](/objections/).

**How do I know what time to call someone abroad?**
You need to know their hours — roughly when their day starts on the shared clock. That is the same knowledge a time zone gives you, in a different form. What you no longer need is to convert the time itself: `.600` is `.600` for both of you.

**Is this an official standard?**
No. It is a proposal, with a published specification and working tools (see [Get it](/get/)). It is built entirely from official standards — the international UTC day, the ISO 8601 week-year, the astronomers' Modified Julian Date — but nobody has approved the combination.

**Do I have to give up my ordinary clock?**
No, and you could not if you wanted to: the rest of the world runs on it. Earth Metric Time is an exact conversion of UTC, so the two always agree. Use it alongside.

**Can I change the clock on my phone to this?**
Not the built-in one. Phone and computer makers do not let other software replace the system clock. What is possible is a clock beside the usual one, and those now exist as source code you can build yourself: an Android app with home-screen widgets, a Wear OS app and watch face, all run on Android emulators, automatically on every change; iPhone, Apple Watch, widget and Mac apps, which compile with Apple's tools but have not yet run on a physical iPhone or Watch; a browser extension for Chrome and Firefox; and a command-line tool for Linux, macOS and Windows. On a computer you can go one step further and set the system clock itself from a metric stamp: on throwaway Linux, macOS and Windows machines hosted by GitHub, the `emt` tool (and on Windows, its PowerShell module and tray app) set the clock, read the change back and put it back as it was. Nothing has been published to an app store or a package registry. [Get it](/get/) says exactly what has been tested, and where.

**I write software. Is there a library?**
There are libraries for twenty-one programming languages, for SQL databases (PostgreSQL, MySQL, MariaDB, SQL Server and SQLite) and for spreadsheets (LibreOffice and Excel formulas, and Google Sheets), all passing the same shared test suite. Passing a fixed list of cases is not the same as being right, so twenty-two of the implementations were also checked against the reference answer by answer, on hundreds of thousands of random cases each. That found twelve real bugs, all at the extreme edges — durations near the limit of what 64-bit storage can hold, Unix times before 1970 in the command-line tool, dates very far in the future in PostgreSQL — and all twelve are fixed, each with a test to keep it fixed. None of it has been published to any package registry yet; it is source code in the public repository. See [Get it](/get/).

## For the technically minded

**How is it defined exactly?**
As a function of Unix time. Every day is exactly 86,400 seconds; the day number comes from the ISO 8601 week date; the fraction is seconds since 00:00 UTC divided by 86,400, truncated and never rounded. The [specification](/spec/) and a reference implementation are published with the project.

**What is a second, then?**
No longer a fraction of the day. Since the atomic definition, a second is a fixed count of the vibrations of a caesium atom, which is why the second and the Earth's turning slowly drift apart. Earth Metric Time is built on the day, so it inherits the day's 86,400 seconds and leaves the second to physics. [The science of time](/science/) explains [what a second is](/science/second/), why the Earth is a slowing clock and how the world's time scales are kept.

**What about leap seconds?**
From 20 May 2027 UTC will no longer have them; the world's metrology conference decided in 2026 that UTC will run continuously. The 27 leap seconds inserted between 1972 and 2016 cannot be represented, which is the same limitation Unix time has.

**Isn't the "milliday" against the rules of the metric system?**
It used to be. From 2006 until 2024 the official handbook of the SI said that prefixes were not to be used with the units of time; the 2006 edition said they "are never used with the units of time: minute, min; hour, h; day, d". The current text, revised in 2026, no longer contains that sentence. It lists the day as a unit equal to 86,400 seconds and is silent on prefixes. So the milliday is neither forbidden nor blessed.

**Why does the stamp use `@`?**
It reads naturally ("2026 at 346"), it is on every keyboard, and no other way of writing a calendar date uses it, so a stamp cannot be mistaken for a date in some other system. It has a real drawback, which we have measured: `2026@346.534` has the shape of an e-mail address, and a good deal of common software accepts it as one. The [objections page](/objections/) gives the details and what the project does about it.

**Isn't `.534` the same as Swatch Internet Time `@534`?**
Nearly. A Swatch "beat" is also a thousandth of a day, but Swatch counted from midnight in Switzerland, not from midnight UTC. `.534` here is `@575` in Swatch's system. For that reason `@534` is never used to write a time in Earth Metric Time.

**Why not just use ISO 8601 and UTC?**
For machines, do. `2026-12-10T12:48:58Z` is the same instant and every computer understands it. Earth Metric Time is for people: one number instead of six, arithmetic you can do in your head, and a calendar in which the weekday never moves.

**Is there a single-number form?**
Yes: the Modified Julian Date, which astronomers and timekeeping laboratories already use. `MJD 61384.534` is the same instant as `2026@346.534`.

## The big question

**Do you seriously expect the world to switch?**
No. Every change to clocks or calendars that has ever succeeded was imposed by governments, and the nearest proposal to this one has gone a decade without an adopter. What we expect is more modest: that people who arrange things across time zones, or who do sums with dates, will find it useful as a second clock. If it never becomes more than that, it will still have been worth making. [The objections page](/objections/) goes through this in full.

[Oddities →](/oddities/)

---

Sources

- The leap-week birthday remark, from the Hanke–Henry Permanent Calendar's questions and answers: http://hankehenryontime.com/html/qanda.html
- SI Brochure, 8th edition (2006) and current 9th edition: https://www.bipm.org/en/publications/si-brochure
- Continuous UTC from 20 May 2027 (CGPM 2026, Resolution 5): https://www.bipm.org/en/cgpm-2026/resolution-5
- Swatch Internet Time (archived 1999 page): https://web.archive.org/web/19991128101456/http://www.swatch.com/internettime/internettime.php3
- ISO 8601 week dates (working draft): https://www.loc.gov/standards/datetime/iso-tc154-wg5_n0038_iso_wd_8601-1_2016-02-16.pdf
- Modified Julian Date (IAU 1997, Resolution B1): https://www.iau.org/static/resolutions/IAU1997_French.pdf
