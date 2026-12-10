---
title: When should the world's date change?
slug: study
order: 4.5
summary: A population study of every instant the worldwide date could change at, judged by where people live and what they are doing. Midnight UTC turns out to be close to the best there is.
---

# When should the world's date change?

Earth Metric Time has one date for the whole planet, so the day number and the weekday turn over at the same physical instant for everyone. That instant is midnight UTC. This page summarises a study, carried out for this project, that asked whether a different instant would be better, and what it costs to stay where we are. The [full report](https://github.com/wrodenbusch/metric-time/blob/main/research/day-start/report.md), with its method, tables and code, is in the code repository.

## The short answer

1. **Midnight UTC is already close to the best available instant.** The good window is short and lopsided: roughly 22:00 to 00:00 UTC. Midnight UTC is its last good minute. One hour later China's working day has started, and the share of humanity at work when the date changes jumps from 3.5% to 23%.
2. **The best single instant depends on what is counted.** Fewest people awake: 22:00 UTC (19% awake, against 42% at midnight UTC). Fewest people at work, and the shallowest cut into anyone's waking day: 23:00 UTC. Closest to people's own midnight, or fewest people in daylight: 19:00 to 20:00 UTC. Closest to people's own sunrise: 01:10 UTC, with midnight UTC nearly as good.
3. **The measure the study defends is how deep into a person's waking day the change cuts.** On it the best instant is 23:00 UTC, and midnight UTC is six minutes per person worse, on a scale where the worst instant scores about five hours. That is the price of staying, and it is small.
4. **Midnight on the antimeridian (12:00 UTC), the logic behind today's date line, is close to the worst possible choice** for a single worldwide instant: 96% of people are awake and 36% are at work. The date line works today because each place changes date at its own midnight.
5. **The case for midnight UTC strengthens over the century.** As population shifts toward Africa, which is asleep at 00:00 UTC, the share awake at the change falls from 42% now to 35% in 2050 and 26% in 2100.

The study's recommendation was to keep midnight UTC, and that is what the specification does. If the remaining improvement were ever wanted, the move would be one hour earlier, never later.

![Two bar charts of world population by longitude, one for a date change at 00:00 UTC and one for 23:00 UTC, with a band marking where it is night (23:00 to 07:00 by the Sun) and a band marking working hours (09:00 to 17:00). At 00:00 UTC the night band covers Europe, Africa and India; China, at 110 to 120 degrees east, lies just past its morning edge; the Americas sit between the two bands; almost nobody is in the working-hours band.](/assets/charts/07_longitude_vs_night.png)

## Three traditions at once

People have begun the day at sunset, at sunrise and at midnight. A change at midnight UTC gives each large region one of those three:

| Region | Share of world | Local time at 00:00 UTC | Which tradition it resembles |
|---|---|---|---|
| Europe and Africa | 28% | midnight to 3 am | the midnight day |
| South and East Asia | 59% | 5 am (Pakistan), 5:30 (India), 7 am (Jakarta, Bangkok), 8 am (China), 9 am (Japan, Korea) | the sunrise day |
| The Americas | 13% | 4 pm (Los Angeles, winter) to 9 pm (São Paulo) | the sunset day |

Almost nobody has the change at mid-day; the exception is eastern Australia and New Zealand, under 1% of the world, where it falls between mid-morning and early afternoon. The others who feel it are the Americas, where it always falls in the late afternoon or evening, and East Asia, where it falls just as the day starts.

## How deep the change cuts

A plain count of people awake treats a change at ten past seven in the morning as badly as one at three in the afternoon. The harm is not the same. One lived day carrying two dates costs a sleeper nothing, costs little to someone who has just got up or is about to go to bed, and costs most in the middle of the day. So the study scores each person by the hours from the change to the nearer end of their waking day, zero if they are asleep, and averages over everyone.

![Line chart: mean hours from the date change to the nearer end of the waking day, by instant. The minimum, about 0.6 to 0.8 hours, is at 23:00 UTC; midnight UTC is nearly as low; the worst instants, near 09:30 UTC, reach about 5 hours.](/assets/charts/03_split_depth.png)

The floor is lopsided. Moving earlier than 22:00 UTC costs little at first. Moving later than midnight UTC is a cliff:

| Instant (UTC) | 21:00 | 22:00 | 23:00 | 00:00 | 01:00 | 02:00 | 03:00 |
|---|---|---|---|---|---|---|---|
| Awake (07:00 to 23:00 on the legal clock) | 25% | 19% | 36% | 42% | 45% | 64% | 62% |
| In working hours | 6.9% | 4.0% | 1.7% | 3.5% | 23% | 29% | 32% |
| Depth of cut (hours) | 0.98 | 0.76 | 0.64 | 0.75 | 0.91 | 1.19 | 1.65 |

The 1.9 billion more people awake at midnight UTC than at 22:00 are almost all in East and South-East Asia at 7 to 9 in the morning. For them the date changes around breakfast, which is how a sunrise-based day has always worked.

## Where it falls, city by city

Legal clock time at four candidate instants; winter / summer where they differ.

| City | 22:00 UTC | 23:00 UTC | 00:00 UTC (the rule) | 12:00 UTC |
|---|---|---|---|---|
| Tokyo, Seoul | 07:00 | 08:00 | 09:00 | 21:00 |
| Shanghai, Beijing, Manila | 06:00 | 07:00 | 08:00 | 20:00 |
| Jakarta, Bangkok | 05:00 | 06:00 | 07:00 | 19:00 |
| Delhi, Mumbai | 03:30 | 04:30 | 05:30 | 17:30 |
| Karachi | 03:00 | 04:00 | 05:00 | 17:00 |
| Moscow, Istanbul | 01:00 | 02:00 | 03:00 | 15:00 |
| Cairo | 00:00 / 01:00 | 01:00 / 02:00 | 02:00 / 03:00 | 14:00 / 15:00 |
| Lagos, Kinshasa | 23:00 | 00:00 | 01:00 | 13:00 |
| Paris | 23:00 / 00:00 | 00:00 / 01:00 | 01:00 / 02:00 | 13:00 / 14:00 |
| London | 22:00 / 23:00 | 23:00 / 00:00 | 00:00 / 01:00 | 12:00 / 13:00 |
| São Paulo, Buenos Aires | 19:00 | 20:00 | 21:00 | 09:00 |
| New York | 17:00 / 18:00 | 18:00 / 19:00 | 19:00 / 20:00 | 07:00 / 08:00 |
| Chicago | 16:00 / 17:00 | 17:00 / 18:00 | 18:00 / 19:00 | 06:00 / 07:00 |
| Mexico City | 16:00 | 17:00 | 18:00 | 06:00 |
| Los Angeles | 14:00 / 15:00 | 15:00 / 16:00 | 16:00 / 17:00 | 04:00 / 05:00 |

Moving the instant earlier helps Asia and hurts the Americas, hour for hour: at 23:00 UTC the change reaches Los Angeles at 3 pm in winter. The Americas are 13% of the world and are entirely awake at every instant from 19:00 to 00:00 UTC, so no instant in the good window spares them. To see where the change falls in your own day, use [Your day](/your-day/).

![Two world maps of where people live, shaded grey where it is night on 20 March: one for a date change at 00:00 UTC, one for 23:00 UTC, with the sunrise and sunset lines for June and December. At 00:00 UTC Europe, Africa and India are in the dark, the Americas are in afternoon light, and the sunrise line runs just west of China.](/assets/charts/08_world_map_day_night.png)

## The century ahead

Africa is projected to grow from 1.5 billion people to 3.8 billion by 2100 while Asia peaks and falls back. The world's centre of population moves about 1.3 hours of solar time westward, and every optimum drifts later, toward midnight UTC. By 2100 midnight UTC is itself the best instant on the depth-of-cut measure.

![Chart of the share of world population awake at each candidate instant, for the populations of 2025, 2050 and 2100. The share awake at midnight UTC falls from 42% to 35% to 26%.](/assets/charts/06_future_population.png)

## How it was done

Population comes from the European Commission's Global Human Settlement Layer for 2025, on a grid of about one kilometre, summed into quarter-degree cells. Each cell was given its real legal clock for every day of 2026, so summer time, China's single zone and India's half hour are all respected, and the position of the Sun was computed for each. Every minute of the UTC day was then scored as a candidate. Sunrise and sunset times were checked against the US Naval Observatory to within a minute, and the population total against the United Nations figure to within 0.5%. Future populations scale each country by the UN's 2024 medium projection.

## Caveats

- **The models of waking and working are crude.** Everyone is assumed to keep the same hours on the same clock, every day is a weekday, and nobody works shifts. Real sleep timing differs between countries by an hour or more. Read "fewest awake at 22:00 UTC" as give or take an hour.
- **The step at 23:00 UTC is China.** Whether 19% or 36% of the world is awake at 23:00 UTC depends entirely on whether China is assumed to get up before or after 07:00 Beijing time. The depth-of-cut measure does not rest on that step, which is one reason the study prefers it.
- **The population grid is an estimate** built from censuses, some of them old, and can under-count scattered rural populations. This cannot move the result much: it depends on billions of people being in the right time zone, not the right square kilometre.
- **The projections to 2100 are uncertain by billions**, scale whole countries evenly, and hold today's time-zone rules fixed.
- **Not attempted:** weighting people by economic activity, travel or communication, which would pull the best instant toward sparing North America, Europe and East Asia; and any measure of the one-off cost of moving away from midnight UTC.
- **What no study of this kind can show** is whether the best available instant is good enough. It shows that the choice is close to the best; it does not show that people would accept a weekday that changes at six in the evening.

---

Sources

- The full report, code and per-instant results: https://github.com/wrodenbusch/metric-time/blob/main/research/day-start/report.md
- Population: European Commission Joint Research Centre, GHS-POP R2023A, epoch 2025.
- Projections: United Nations, World Population Prospects 2024, medium variant.
- Time zones: the IANA tz database. Boundaries and cities: Natural Earth.
