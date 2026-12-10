---
title: What time is it?
slug: why
order: 1
summary: The way we tell time runs on five number bases at once; Earth Metric Time replaces it with one decimal number that everyone on Earth reads the same way.
---

# What time is it?

It is one of the most often asked questions anywhere, and it seems simple to answer. You look at your phone and read "12:50".

Twelve fifty is not a number. It is two numbers, and they do not share a base.

## Five bases at once

Take the whole system we use to say when something happens, and count how it counts.

- **Base 24** for the hours of the day, in much of the world.
- **Base 12** for the hours everywhere else, where the count runs 12, 1, 2 … 11, so that "12" is doing the job of zero. The months of the year are counted in twelves as well.
- **Base 2** for AM and PM, which the twelve-hour clock needs in order to say which half of the day it means.
- **Base 60** for minutes, and again for seconds.
- **Base 10** for fractions of a second, and for counting the years.

Then there are two counts with no fixed base at all. The days in a month may be 28, 29, 30 or 31. The days in a year may be 365 or 366. And running through all of it is the week, a cycle of seven that fits neither the month nor the year, so that your birthday falls on a different weekday every time.

All of this is written in ordinary decimal digits and spoken as if it were an ordinary number. To say exactly when something happened takes six numbers, and then you have to add where you were standing, because the answer is different in the next country.

We are so used to it that the strangeness is hard to see. A child learning to tell the time sees it clearly. So does anyone who has tried to work out how long it is from 10:45 to 2:10, or what the date will be in 45 days, or what time a call at "three o'clock" means for the person at the other end.

None of this was designed. Twenty-four comes from the Egyptians, who divided the night by the rising of stars and the day by a sundial, twelve parts each. Sixty comes from Babylonian arithmetic, borrowed by Greek astronomers for fractions. The months are what is left of a Roman calendar that once tried to follow the moon. Each layer was added underneath the last, and nothing was ever taken away.

## One number

Earth Metric Time starts again from the one unit that nature gives us for free: the day.

The time is simply how much of the day has gone, written as a decimal.

`.534` means 53.4 per cent of the day is behind us. That is the whole clock. There are no hours, no minutes and no AM or PM, and nothing to convert, because it is already a plain number. Half past the day is `.500`. A quarter of the way through is `.250`.

The date works the same way. A year is a count of days, starting from zero. Today is day 346, so this moment is

`2026@346.534`

which reads "2026 at day 346.534" — a year, and one decimal number saying how many days of it have passed. Want to know how long until day 360? Subtract. Want to know what day it will be in 45 days? Add. Want the day of the week? Every year begins on a Monday and there are no months to get in the way, so day 346 is a Thursday this year, next year, and every year.

## One clock

And there is only one of them.

Earth Metric Time has a single clock for the whole planet. When it reads `.534` in Chicago it reads `.534` in Lagos, in Delhi and in Tokyo. There are no time zones and no daylight saving. Nobody's clock ever jumps forward or back. A meeting at `.600` is at `.600` for everyone invited.

Life does not change; the label does. People still get up with the light and go to bed in the dark. A baker in Chicago still opens at dawn. She simply calls it `.520` in winter, where today she calls it 6:30.

That is the claim, and it is a large one. It deserves three honest caveats straight away.

**It is not new.** Almost every part of this has been proposed before, some of it more than two centuries ago, by people including Lagrange, Poincaré and the inventor of time zones. Most of those attempts failed. [The history](/history/) names them and says what is different now.

**It has real costs.** With one worldwide date, the date changes at breakfast time in Asia and in the early evening in the Americas. [The objections page](/objections/) puts that and four other problems at full strength.

**It does not have to replace anything to be useful.** Earth Metric Time is an exact conversion of the international time standard, UTC. Every instant has one EMT reading and every EMT reading has one instant, with no tables to look up. You can use it today, next to the clock you already have: on this site, or with the apps, command-line tool, browser extension and programming libraries whose source is in the public repository. None of them is in an app store or package registry yet; they are code you can build. Some have been tested further than others — the Android apps run on emulators, the Apple apps compile but have not yet run on a physical iPhone or Watch — and [what exists and what state it is in](/get/) says exactly how far each has got.

## What is different this time

Three things, and they are the reason to try again.

**A clock now costs nothing.** In 1795 France abandoned its ten-hour day partly because replacing every clock in the country would have been ruinously expensive. A clock today is a few lines of software on a device you already own. Trying a new one is free and takes a minute to undo.

**Nothing here is invented.** The day is the international standard day. The year is the week-based year already defined in the international date standard and already used by large retailers, by tax law, and wherever people plan by week number. There is no new meridian, no new starting date and no new rule for leap years. Earth Metric Time is only a different way of writing numbers the world has already agreed on.

**The week is never broken.** Every twentieth-century attempt to tidy the calendar wanted a "blank day" outside the week, and every one was stopped by people for whom an unbroken seven-day cycle is sacred. This calendar adds a whole week instead, every five or six years. Monday always follows Sunday.

If you would rather see all this than read it, [the time lab](/lab/) has nine small experiments to play with, and [the timeline](/time/) follows the story from Egyptian star clocks to now.

[How it works →](/how-it-works/)

---

Sources

- Origins of the 24-hour day and base-60 minutes: https://en.wikipedia.org/wiki/Hour and https://en.wikipedia.org/wiki/Minute
- France's 1795 reasons for suspending decimal time (Prieur's note to the Convention), in *Procès-verbaux du Comité d'instruction publique*, vol. 5: https://archive.org/details/procsverbauxdu05fran
- The international date standard's week-based year (ISO 8601 working draft): https://www.loc.gov/standards/datetime/iso-tc154-wg5_n0038_iso_wd_8601-1_2016-02-16.pdf
- The fate of "blank day" calendars at the League of Nations: https://deriv.nls.uk/dcn23/1939/8435/193984356.23.pdf
