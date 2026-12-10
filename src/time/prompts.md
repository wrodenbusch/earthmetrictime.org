# Image prompts for /time/

The pictures on the timeline page (`/time/`) were generated from these prompts, one image per prompt,
in the "lantern paper" look of the companion film's style bible (`metric-time/film/style-bible.md`):
back-lit cut paper, indigo and amber, bone highlights, one gold thread, engraved line only on
instruments. No picture contains text or numerals; every label is set in the HTML.

**How they were made.** With the Codex CLI's built-in image tool (signed in with a ChatGPT account,
no API key), one non-interactive call per image:

    codex exec --skip-git-repo-check -s workspace-write -C <empty dir> "<instruction + prompt>" < /dev/null

The instruction asks for exactly one landscape (3:2) image from the prompt, unaltered, copied into the
working directory. The result is resized and saved as WebP by `tools/time-images.py`, which writes
`assets/time/<name>-1200.webp` and `<name>-640.webp`.

Every prompt is the style block, then the scene, then the exclusion line. To regenerate one image,
paste those three parts together.

## Style block (verbatim at the start of every prompt)

> Hand-cut paper silhouette illustration staged in layered depth like a toy theatre, backlit as if by a
> single lantern. Deep indigo night-paper and warm amber light, bone-white paper highlights. Visible
> paper fibre, soft hand-cut edges with a faint lighter rim where the light catches the paper's
> thickness, tiny pinpricks for stars. Fine copperplate-engraving linework on instruments, dials and
> maps only. Rounded, gentle human figures in silhouette, in profile, with no facial features. A
> single thin gold thread runs through the scene. Wide landscape composition with calm empty space.

## Exclusion line (verbatim at the end of every prompt)

> No text, no letters, no numerals, no logos, no flags, no photorealism, no 3D gloss, no lens blur, no
> skulls or skeletal figures, no gore, no modern UI.

## Scenes

### thread — the page's title picture
A long night panorama: the gold thread winds from left to right across an indigo sky full of pinprick
stars, passing through a row of tiny paper scenes standing on a low horizon: a stone shadow clock, a
stepped tower, a sailing ship on paper waves, a steam train with tissue smoke, a lit window, and at the
far right an empty ring of gold thread with nothing inside it.

### stars — Egypt, twelve and twelve
Night beside a wide river cut from layered indigo paper. Small clusters of pinprick stars rise in a slow
procession over the eastern horizon; a robed watcher sits in profile on a flat temple roof following
them, holding a plain board engraved with a blank grid of columns. On the far bank a simple stone
shadow clock on a step catches the first amber of dawn. The gold thread runs from the watcher's hand to
the rising stars. A touch of verdigris on the river reeds.

### crescent — Babylon, sixty and the evening
Sunset over a flat city of mud-brick terraces and a stepped temple tower, cut from amber and indigo
paper. A thin new crescent moon hangs low on the western horizon just after the sun has set; two
figures in profile on a rooftop point to it, one holding a small blank clay tablet. The gold thread
hangs from the tip of the crescent down to the tablet.

### week — seven days that never broke
A village at the turn of day, amber daylight on the left fading to indigo night on the right. Across
the whole width runs the gold thread like a washing line, and on it hang seven cut-paper cloths pegged
at even intervals, each a slightly different shade of bone, amber and indigo. Above them: a sun, a
moon and five small bright planets. Villagers in silhouette, in varied dress, walk beneath; one
reaches up to move a peg along the line.

### leaves — 1582, ten days lifted out
A stone convent window at night glowing amber; inside, in silhouette, a veiled nun sits beside a single
candle. Above the convent, ten blank bone-paper calendar leaves peel away from a hanging calendar and
fly off as paper birds into a starry indigo sky. The gold thread rises from the candle flame up through
the flock without breaking.

### water — China, a hundred parts of the day
An old courtyard at dusk with curved tiled roofs cut from indigo paper and a single amber lantern. In
the centre stands a tall stepped water clock: four bronze vessels on a wooden stair, water trickling
from one to the next, the lowest holding an upright float rod engraved with a hundred fine blank
notches. A scholar in a long robe and soft cap stands in profile reading the rod. The gold thread rises
from the float into the sky. Verdigris on the bronze vessels.

### tower — the clock in the square, hours from sunset
A small hill town at sunset, cut from amber and indigo paper. A square stone tower holds a large clock
with a single hand and a blank engraved dial divided into twenty-four equal segments. Below in the
square, people in silhouette finish the day's work: a mason lays down his tools, a woman carries a
basket home, a cart turns for home. The sun's last disc sits on the hills; the gold thread runs from
the sun to the tip of the clock hand.

### sea — longitude, a clock carried everywhere
A storm-dark sea of layered indigo paper waves, with a three-masted ship riding a straight engraved
meridian line as if on a rail. In the foreground a carpenter's hands, in silhouette, open a round brass
sea clock, its engraved face blank, its gears drawn in fine copperplate line. A lighthouse with an
amber lamp on a distant rocky shore. The gold thread is the meridian beneath the ship. Verdigris on the
brass.

### decimal — Paris, a day of ten hours
A study at candlelight in the 1790s, cut from paper: a scholar in a powdered wig and long coat sits in
profile at a desk with a quill, holding up a paper pocket watch with a single hand and a blank dial
divided into ten large segments. On the wall behind, a large engraved clock face with ten blank
divisions and ribbon hands. A tall window shows city rooftops under stars. Oxblood ribbons on the clock
hands. The gold thread runs from the quill to the watch.

### railway — two minute hands, one telegraph wire
A railway station at evening in the nineteenth century, cut from paper: a steam locomotive under an
iron-and-glass canopy, its smoke in translucent tissue. A large station clock hangs from the roof with
two minute hands, one dark and one pale bone, set a little apart on a blank engraved face. Travellers
in silhouette in top hats and bonnets; a small woman in a long coat and little hat holds up a pocket
watch that glows like a lantern. Telegraph wires leave the station; one of them is the gold thread.

### meridian — Washington, 1884
Seen from directly above, a long oval conference table in a grand hall, arranged like an orrery: around
it seated delegates in silhouette, varied in dress, their papers bone-white and blank. At the centre of
the table a paper globe with fine engraved meridians; the gold thread runs as one meridian from pole to
pole across the globe and on across the table. A man in a bowler hat stands holding an open pocket
watch; a bearded man rests a hand on a surveyor's theodolite on a tripod.

### evening — daylight saving, invented for insects
A long summer evening on a hillside above a harbour town of wooden houses, cut from amber and bone
paper with long indigo shadows. A man in silhouette with a butterfly net stands in a meadow full of
small paper moths; with his other hand he gently pushes forward the hand of a large blank-faced clock
standing in the grass. The gold thread runs from the rim of his net to the low sun.

### machine — the leap second
A towering, much-repaired astronomical clock in a dim hall, built from mismatched dials, gears, a moon
disc and little automaton figures, all in engraved line on paper, affectionate and slightly comic. The
clock has paused mid-strike: a small extra bell swings while the little automata tumble over one
another. Through a tall window, an observatory dome under stars. The gold thread kinks once in front of
the clock and then straightens. Verdigris on the old brass.

### reformer — a calendar with a blank day
A woman in a 1930s hat and long coat stands in silhouette on a paper plaza holding up a large
bone-paper calendar sheet of blank squares, with one square at the end set apart and glowing amber.
Facing her across the plaza, a skyline of places of worship shown only as architecture: bell towers, a
dome with a minaret, a synagogue with a rounded facade, all with small lit windows. Behind her, a
modern assembly building with many windows. The gold thread runs unbroken from her calendar to the
towers. Oxblood on her coat.

### beat — a thousand beats over a lake
A calm mountain lake at night between dark paper mountains. Above it hangs a huge round wristwatch the
size of the moon, its face blank bone paper ringed with a thousand fine engraved ticks, glowing amber.
A straight meridian of gold thread drops from the watch through the roof of a small lakeside factory.
A tiny satellite with paper wings crosses the starry sky. No brand marks of any kind.

### island — the day Samoa deleted
A small tropical island asleep under a pale moon, palm trees cut from indigo paper, a few houses with
amber windows. Across the sky the gold thread is strung like a line, and on it hang seven blank
bone-paper cards pegged in a row. A large, gentle hand in silhouette lifts one card out of the middle
of the row, leaving a gap. A sea of layered paper waves; a faint dawn on the horizon.

### ring — one clock for the Earth
A paper globe of the Earth seen from above the North Pole, cut from bone paper with verdigris-tinted
land, on an indigo starry ground, lit from one side by a single amber lamp so that half the globe is in
day and half in night. Around it floats an empty circular ring of thin gold thread, without numerals or
hands, and a little more than half of the ring is filling with soft amber light, clockwise, like a
glass filling. Tiny silhouettes of people of many lands stand on the globe's rim looking up.

## Quirk cards

Pictures for the quirk cards at `/time/quirks/`, same style block and exclusion line. Cards about a
story the timeline already illustrates reuse that era's picture.

### q_sweden — thirty days hath February
An almanac page for one month, cut from bone paper with a blank engraved grid of squares, growing one
extra square off its edge like a paper tab; beside it a bewildered king in a tricorne hat, in
silhouette, counting on his fingers. Indigo night window behind, amber candle light.

### q_invasion — the fleet that landed before it sailed
A fleet of small paper sailing ships arriving at a chalk-cliffed shore in amber dawn light, while
across the sea at a far harbour the same ships' wakes have not yet left the quay. The gold thread runs
along the wakes in a loop.

### q_riots — the riots that never were
A crowd of silhouettes in eighteenth-century hats and coats under a large blank cloth banner; the
banner is peeling away like paper to reveal a single landlord behind it, holding out an open hand for
rent. Amber street lamps, indigo sky.

### q_quills — two writers, one date
Two goose quills falling side by side through an indigo sky toward two open blank calendars on a desk,
the calendars' pages fanned so that one is ten leaves behind the other. A candle, a gold thread linking
the two quills.

### q_philippines — the Tuesday the Philippines skipped
An engraved sea chart of the Pacific on bone paper: a dotted galleon route east toward the Americas
fading away, a bright route west toward the Asian coast glowing amber, and one small blank day-card
falling off the chart's edge into the indigo.

### q_alaska — the same Friday twice
A snowy northern harbour cut from indigo and bone paper with wooden houses and a ship at anchor; two
identical small amber suns rise one after the other on the same gold thread above the hills.

### q_diomede — tomorrow island
Two small rocky islands facing each other across a narrow strait like two shadow puppets, sea of
layered paper waves; over the left island a low sun, over the right the same sun a little further
along its arc, a gold thread strung between the two.

### q_kiribati — the country in two days
A long string of small atolls across an indigo ocean, with a seam of amber light running through the
middle of the string; a large gentle hand in silhouette lifts the seam and lays it round the outside of
the atolls.

### q_magellan — the day the sailors lost
A battered ship's log book lying open beside a harbour master's ledger on a quay, both with blank
pages, the two pages not lining up; behind them a paper globe wound once round with the gold thread,
and a weathered ship in a sunlit harbour.

### q_bristol — two minute hands
The front of a classical stone exchange building cut from bone paper, with a large clock on its
pediment bearing two minute hands, one dark and one gilt, a little apart on a blank engraved face.
Market people in silhouette below, amber afternoon light.

### q_kashgar — two clocks, one street
One narrow street of mud-brick houses with two clock towers facing each other, their blank faces set
two hours apart; between them a guide in silhouette holds up two fingers to one small crowd and four
fingers to another. Amber evening light.

### q_eucla — a time zone with a road sign
An empty flat plain to the horizon at sunset, a single straight road, one lone roadhouse with an amber
window and one blank road sign, each throwing a very long indigo shadow. A gold thread runs along the
road.

### q_pole — the South Pole keeps a far-away clock
The meridians drawn as engraved lines converging on a small lit hut at the South Pole like the ribs of
an umbrella, on a field of bone-white snow under an indigo sky; through the hut's window a round clock.
The gold thread runs from the hut away over the horizon toward a distant city glow.

### q_twentyfive — twenty-five o'clock
A clock dial on a wall in a lantern-lit narrow alley at night, whose blank engraved divisions spill
over its rim and continue down the wall like a staircase of extra segments; small bar fronts with
amber noren curtains (no lettering), a late figure walking home.

### q_nepal — a quarter of an hour from everyone
A Himalayan summit cut from layered bone and indigo paper under stars; the gold thread drops straight
from one star through the very peak. Below, a small clock face is turned a quarter-turn out of true
against a row of upright clock faces.

### q_mars — living on Mars time
An engineer in silhouette at a night desk beside a small model of a wheeled rover, a wristwatch with a
tiny red planet on its blank dial on her wrist; behind her a wall clock and a large red planet in the
window, the two clocks' hands drifting apart. Oxblood for the planet.

### q_twins — older on paper
A small hospital window lit amber in a dark seaside town; inside, in silhouette, two cradles side by
side under a large round wall clock whose blank-faced hour hand springs backward like a paper lever.
The gold thread leads from the clock out of the window to the stars.

### q_lebanon — two times for a week
A small coastal city at dusk, its towers and buildings each split down the middle by a seam of light,
the blank clock faces on the left halves an hour ahead of those on the right halves. Mountains behind,
sea in front.

### q_dark — the winter America went dark in the morning
Children in silhouette with satchels and small lanterns walking to school along a lane under a starry
indigo sky with no sign of dawn; a schoolhouse ahead with one blank clock face lit amber.

### q_bus — seven time changes in thirty-five miles
A small bus on a winding river road through hills, passing seven little church towers in a row, each
with a blank clock face whose hands point to a different hour. Amber afternoon light, indigo river.

### q_zune — the morning the music players froze
A small music box with its lid open, its pinned cylinder turning and turning on a single note, beside
a blank calendar page with one extra square at the end of its grid glowing amber. Indigo night room.

### q_weekyear — the letter that logged everyone out
A row of hanging blank calendar pages along the gold thread; one page has flipped over to a new year
three leaves too early, and a flock of small paper birds perched on the thread has fallen silent and
still.

### q_excel — the leap day that never was
An old ledger on a desk with a blank engraved grid of squares; one extra square that does not belong
sits in the row, and every later square is stacked on top of it like bricks in a wall leaning slightly.

### q_azure — the date that does not exist
A hand in silhouette holding a quill over a blank bone-paper certificate with a wax seal; the ink from
the quill curls back up into the air instead of forming a mark. Lamp light, indigo study.

### q_gps — the week counter that rolls over
A ring of small paper satellites with wing panels orbiting a paper globe in an indigo starry sky,
passing a small engraved counter wheel from one to the next like a relay baton; the gold thread is
their orbit.

### q_genes — names that became dates
A scholar's desk at night with a long blank page of handwritten-looking lines rendered as abstract
strokes; a few of the strokes are lifting off the page and folding into tiny calendar leaves. Microscope
in engraved line, amber lamp.

### q_belville — the woman who sold the time
A small woman in a long coat and little hat walking through London fog of translucent tissue paper, a
pocket watch glowing in her raised hand like a lantern; clock towers of the city lean down gently to
look at it. The gold thread is the watch chain.

### q_willett — the waste of daylight
A rider on horseback at sunrise passing along a street of terraced houses whose windows all have their
blinds drawn, the sun already high and amber behind the chimneys; long indigo shadows.

### q_eastman — thirteen months
A factory office cut from paper with a large wall calendar of thirteen identical blank pages fanned
out; through the window, the windows of other buildings each show a calendar of twelve pages.

### q_fleming — the missed train
A bearded man in a long coat alone on a night railway platform under a station clock with a blank
face, holding a timetable sheet; the train's tail lights vanishing into the dark; behind him, faintly
in the sky, a ring of twenty-four small blank discs around a paper globe.

### q_astronomer — the date that changed at lunchtime
An astronomer in silhouette at a large telescope inside an observatory dome at night; a narrow slit of
the dome open to the stars; on a small slate by the telescope a blank date card. The gold thread
runs from the slit to a noon sun drawn on the other side of the paper sky.

### q_iceland — a year of weeks
A turf-roofed farmhouse in endless midsummer light on a green hillside, amber sky; by the door a long
wooden tally stick notched in even groups, with one extra notch freshly carved, a knife beside it.
Verdigris on the turf.
