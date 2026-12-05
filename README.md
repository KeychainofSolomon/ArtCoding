# ArtCoding

Pictures drawn by a program, the way a computer artist of around 1990 drew them by hand. Made for the Duel Summoners app.

## What it is for

Old game screens (PC-98 adventures, 16-bit dungeon crawls, 8-bit occult dashboards) share a look that comes from how they were made:

1. **Very few colours** (16 on screen). So every blend is a pattern of two colours (dithering), never a smooth fade.
2. **A coarse pixel grid**, one-pixel lines, a black outline round things.
3. **Ornament everywhere**: scrollwork, gems, double rules, hatching, engraved dials and circles, with black left empty between.
4. **Symmetry**: a corner or a half is drawn once and mirrored.

`artcoding.js` gives a program those same habits as tools. Nothing in it is copied from any game. Only the method is old; every picture is new.

## See it

```
node examples/plate.js            (writes out/plate-grimoire.png)
node examples/plate.js lantern    (another seed: the same family, a different picture)
```

The word after the command is the **seed**. The same seed always draws the same picture. A new seed draws a new one that still belongs.

## What is in it

| Tool | What it draws |
|---|---|
| `Canvas` | the grid of colour numbers: pixels, lines, arcs, discs, fills, mirroring, outlines, saving a PNG |
| `shade`, `Canvas.dither` | a blend as a pattern of two neighbouring colours |
| `scroll` | a run of scrollwork: a wavy stem throwing curls and leaves, mirrored about its middle |
| `gem` | a cabochon in a bezel, lit from the top left |
| `frame`, `frameTile` | a frame: double rule, patterned channel, gems at the corners, a crest of scrollwork |
| `magicCircle` | rings, a star, an inner figure, small signs round the rim |
| `dial` | an engraved gauge with a needle |
| `velvet`, `stone`, `hatch` | grounds: hanging folds, dressed stone, an engraver's shadow |
| `text` | a 3 x 5 alphabet for engraving labels |
| `skull` | the one thing drawn by hand, because no rule draws it well |

The palette is `GRIMOIRE`: sixteen colours, greys on purple, with one red, one gold and one cold light.

## Rules of the house

- One palette of 16 per picture. A picture that needs a seventeenth is redesigned.
- No smoothing, no fades, no transparency except a clean hole.
- Art is enlarged by whole numbers only (2x, 3x).
- A generator takes a seed and nothing else random.
- No library. It runs with Node alone and writes its own PNG files.
