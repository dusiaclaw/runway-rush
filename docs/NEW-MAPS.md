# Airport backgrounds: Nano Banana prompts

The game draws the runways and the helipad itself, so each level can have its own layout. The airport pictures must therefore have **no runways and no helipad**: only the ground, the terminal area and the scenery.

The five backgrounds in the game now (`assets/bg-*.jpg`) were made by painting over the runways in the earlier maps, so some areas look a little flat. New runway-free images will look better: generate them with the prompts below, save each as `assets/bg-<airport>.jpg` (same names as now), then run `tools/open_ground.py` (see the README) so the game knows where runways fit.

Attach `assets/src/map-sunny-original.jpg` as the style reference to every request.

## Shared style block

Paste this at the start of each prompt.

```
Use the attached airport map as the exact style reference: same bright cartoon
look, same flat colours and soft shading, same line weight, same scale of
trees and buildings, and the same straight top-down camera.
Buildings are drawn only as roofs, seen from directly above, with no walls or
fronts visible, and each casts a short soft shadow to the bottom-right.
IMPORTANT: draw NO runways, NO helipad, NO landing strips and NO long straight
paved areas anywhere. The game draws those itself on top of this picture.
The image is a game background: no aircraft, no people, no text, no labels,
no UI, no watermark. 16:9, at least 2688×1512, PNG.

Layout: the terminal building, its apron, control tower, hangars and car park
fill only the bottom-right corner (about one fifth of the picture). The whole
middle of the picture, from the left third to the right third and from the top
quarter to the bottom quarter, is wide open flat ground with nothing on it:
no trees, no buildings, no water, no roads. Scenery (trees, water, hills,
fields, town) sits only around the outer edges.
```

## 1. Sunny Isle (summer)

```
[style block]
A sunny tropical island. Bright green grass in the open middle, a sandy beach
and turquoise sea along the left and bottom-left edges, a winding blue river
along the top edge, a few round trees and striped crop fields near the edges.
```

## 2. Snowcap Peaks (winter)

```
[style block]
A snowy mountain valley. Smooth white snow in the open middle, dark green pine
forests and grey rocky slopes along the top edge, a frozen blue lake in the
bottom-left corner, a few snowy fir trees near the edges.
```

## 3. Twin Coast (spring)

```
[style block]
A green coastal plain in spring. Fresh green grass with small patches of
flowers in the open middle, blue sea with a small harbour and boats along the
left edge, a lighthouse on a rocky point in the top-left corner, flowering
trees near the edges.
```

## 4. Valley Cross (autumn)

```
[style block]
An inland valley in autumn. Golden-green grass in the open middle, forests in
orange, red and yellow autumn colours along the top and left edges, a winding
river along the top, a small town with flat roofs in the bottom-left corner.
```

## 5. Desert Oasis (dry season)

```
[style block]
A desert airport. Smooth pale sand in the open middle with soft dune ripples,
an oasis pond with palm trees on the left edge, red rock canyon walls in the
top-left and bottom-left corners, a few cacti near the edges.
```

## If a result is off

Add the matching line at the end and generate again:

- It drew a runway anyway: "There is no runway in this picture. The middle is empty open ground."
- Scenery fills the middle: "Move every tree, building and lake to the outer edges; keep the middle completely empty."
- Buildings at an angle: "Imagine a drone hovering directly above each building, pointing straight down."
