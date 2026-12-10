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
