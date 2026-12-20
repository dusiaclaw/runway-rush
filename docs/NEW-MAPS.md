# New airports: Nano Banana prompts

Five airports are in the game: Sunny Isle, Snowcap Peaks, Twin Coast, Valley Cross and Desert Oasis. To add more: each one needs a new map image, then its runway coordinates are measured and added to `MAPS` in `js/game.js`, and some levels point at it.

## Rules every new map must follow

So the colour rules keep working, every airport needs the same three landing spots:

- one **long runway** with **red** threshold stripes at both ends,
- one **short runway** with **yellow** threshold stripes at both ends,
- one round **helipad** with a **blue** ring and a white H.
- optionally one more runway in **orange** (parallel or crossing), for orange planes.

Never use the same colour for two landing spots: a blue runway next to the blue helipad would be ambiguous.

Attach `assets/map.jpg` (Sunny Isle) as the style reference to every request.

## Shared style block

Paste this at the start of each prompt.

```
Use the attached airport map as the exact style reference: same bright cartoon
look, same flat colours and soft shading, same line weight, same scale of
runways, trees and buildings, and the same straight top-down camera.
Buildings are drawn only as roofs, seen from directly above, with no walls or
fronts visible, and each casts a short soft shadow to the bottom-right.
The image is a game background: no aircraft, no people, no text, no labels,
no UI, no watermark. 16:9, at least 2688×1512, PNG.
```

## 1. Snowcap Peaks (winter mountain airport)

```
[style block]
A small airport in a snowy mountain valley. Snow-covered ground, dark green
pine forests, frozen blue lake in one corner, grey rocky slopes along the top
edge. Exactly the same runway set as the reference: one long dark-grey runway
running diagonally across the middle with red threshold stripes at both ends,
one short runway with yellow threshold stripes at both ends that does not touch
the long runway, and one round helipad with a blue ring and a white H on a
cleared pad. The runways and taxiways are cleared of snow, with snow banks
along their edges. A small wooden terminal with a snowy roof, a control tower,
two hangars and a fuel farm, all seen from directly above.
```

## 2. Desert Oasis (hot desert airport)

```
[style block]
An airport in a sandy desert. Warm sand with soft dunes, a turquoise oasis pond
ringed by palm trees, a few red rock mesas near the edges, cacti dotted around.
Exactly the same runway set as the reference: one long runway with red
threshold stripes at both ends, one short runway with yellow threshold stripes
at both ends that does not touch the long runway, and one round helipad with a
blue ring and a white H. A domed sandstone terminal, a control tower, hangars
and fuel tanks, all seen from directly above as roofs.
```

## 3. Harbour City (busy city airport by the sea)

```
[style block]
A city airport on reclaimed land beside a harbour. Deep blue sea along one side
with small boats and piers, city blocks with flat rooftops and green parks along
the other sides, a highway curving past. Exactly the same runway set as the
reference: one long runway with red threshold stripes at both ends that runs
along the water, one short runway with yellow threshold stripes at both ends
that does not touch the long runway, and one round helipad with a blue ring and
a white H on a rooftop-style pad near the terminal. A large modern terminal with
jet bridges, a control tower, cargo hangars and a fuel farm, all from directly
above.
```

## If the result is off

- Runways too small or too big: add "Runways the same width and length relative to the image as in the reference."
- Buildings drawn at an angle: add "Imagine a drone hovering directly above each building, pointing straight down."
- The two runways cross: add "The two runways must not cross or touch each other."

Send the finished images back and they can be measured and added as new level sets.
