# Runway Rush

A casual top-down airport game on a sunny cartoon island. Draw a path from each arriving aircraft to the runway of its colour, keep them apart, and land as many as you can.

## Play

Open `index.html` through any web server, or turn on GitHub Pages for this repository (Settings → Pages → Deploy from a branch → `main`, `/ (root)`). The game is plain HTML, CSS and JavaScript, with no build step.

To try it locally:

```
python3 -m http.server
```

then open http://localhost:8000.

## Menu, levels and shop

- The main menu has **Play**, **Shop** (with your coins), **Settings**, **Records** and **How to play**, with planes landing by themselves in the background.
- **Play** opens the level map: 12 levels on Sunny Isle plus **Endless**. Each level opens with a briefing (goal, weather, star targets, your bonuses) and has its own Shop button.
- **Settings:** sound, vibration, full screen, text size (Normal, Large, Extra large), the version number, **Check for updates**, **Install app**, **Exit game** and resetting all progress.
- **Records:** level stars and levels cleared, coins earned, endless best score, landings and stars, best combo, total landings, games played, and your top five endless runs. Everything is saved in the browser.
- On a phone held upright, the game asks you to turn it sideways.

## Levels

30 levels on five airports, six levels each. Every airport unlocks when you finish the last level of the one before.

| Airport | Levels | Runways | Weather |
| --- | --- | --- | --- |
| Sunny Isle | 1–6 | Red, yellow, blue helipad | Clear, dusk, rain |
| Snowcap Peaks | 7–12 | Red, yellow, blue helipad | Snowfall, clear, night, fog, blizzard |
| Twin Coast | 13–18 | Red and orange side by side, yellow, blue helipad | Clear, dusk, rain, night, fog, storm |
| Valley Cross | 19–24 | Red and orange crossing, yellow, blue helipad | Clear, dusk, rain, night, fog, storm |
| Desert Oasis | 25–30 | Red, orange, yellow, blue helipad, at any angle | Clear, dusk, sandstorm, night |

**Runway layouts change from level to level.** The airport pictures have no runways: each level places its own, at its own angles, from a fixed seed, so a level looks the same every time. The rules (in "runway layouts" in `js/game.js`):

- every landing end, and the 170 px before it, stays well inside the screen, away from the edges (where Android opens its bars) and from the corner buttons;
- runways only go on open ground (`js/ground.js`, made by `tools/open_ground.py`), never on water, buildings, town or forest;
- the first two levels of an airport use gentle, nearly level runways with lots of room; later levels use any angle and less room;
- on Twin Coast the orange runway runs beside the red one, on Valley Cross the two cross.

Within each airport the goal, traffic and speed go up, and express flights get more common. New aircraft arrive along the way: helicopters (level 2), express flights (3), wide-bodies and seaplanes (5), orange jets (13) and orange propeller planes (14). Orange planes land on the orange runway.

- A level is won by landing its goal. One star for finishing, two and three stars for reaching the point targets in the briefing (14 and 22 points per landing needed on average).
- Finishing a level unlocks the next one. A collision ends the level, but you keep the coins you earned.
- **Endless** keeps the old open-ended game: traffic grows, the weather changes every 10 landings, stars at 20, 40 and 60 landings.
- Levels are defined in `LEVELS` in `js/game.js`, airports in `MAPS` (a runway-free background). `docs/NEW-MAPS.md` has Nano Banana prompts for more airports. Each colour must have exactly one landing spot per airport.

## Coins and bonuses

- Every landing pays 3 coins. **Express flights** (gold ring and coin badge) pay 20 more if they land before the ring runs out, plus 25 extra points.
- Finishing a level pays 15 coins + 10 per star, plus 50 the first time.
- New players start with 100 coins, one Auto-avoid and one Time freeze.
- Bonuses are bought in the **Shop** and used during a level from the buttons in the bottom-left corner:

| Bonus | Price | Effect |
| --- | --- | --- |
| Autopilot | 60 | Pick a colour: for 20 s every plane of that colour flies itself to its runway. Planes on autopilot keep clear of each other. |
| Auto-avoid | 90 | Works by itself: when two planes are about to collide, it steers them apart and makes them pass safely for 3 s. One is used per save. |
| Time freeze | 40 | Stops all traffic for 6 s while you draw paths. |
| Double coins | 50 | Landings pay double coins for 30 s. |

## Speed button

The button next to Pause cycles the game speed: **1×**, **2×** and **½×** (key `F`). Faster pays more: points and coins are ×1.5 at 2× and ×0.5 at ½×. The choice is remembered.

## Install and updates

The game is a Progressive Web App: `manifest.webmanifest` and `sw.js` let it be installed to the home screen and played offline. Installing needs HTTPS (GitHub Pages works) and a browser that supports it: Chrome or Edge on Android and desktop. On iPhone and iPad, use Share → Add to Home Screen.

To release a new version, change the number in `version.js` and the matching `?v=` on the two script tags at the end of `index.html` (that query stops browsers from mixing a new page with an old cached script). Players who tap **Check for updates** see the new version and an **Update now** button, which switches to it and reloads. Installed copies notice by themselves the next time they open.

## How to play

| Aircraft | Lands on |
| --- | --- |
| Red jets and red wide-bodies | The long runway, from the end with the arrow |
| Yellow propeller planes and seaplanes | The short runway, from the end with the arrow |
| Blue helicopters | The helipad |
| Orange jets and propeller planes | The orange runway (Twin Coast, Valley Cross and Desert Oasis) |

- Press on an aircraft and drag to draw its path. Finish on the touchdown point at the coloured end of its runway, roughly in line with the runway. The path locks with a chime.
- A marker at the edge of the screen shows where the next aircraft will appear.
- Aircraft without a path fly straight and turn back at the edge of the map.
- Two aircraft that get too close show a red warning ring. If they touch, the game ends.
- `Space`, `P` or `Esc` pauses.

## Scoring

- Every landing scores 10 points × your combo, plus 25 for an express flight, times the speed bonus.
- Landing again within 8 seconds raises the combo by one. A near miss resets it to ×1.

## Project layout

| Path | What it is |
| --- | --- |
| `index.html` | Page, HUD, menu and screens |
| `version.js` | The app version, used by the page and the service worker |
| `sw.js`, `manifest.webmanifest` | Offline cache and install details |
| `icons/` | App icons (`tools/icon.html` is the source, `tools/make_icons.js` renders it) |
| `js/game.js` | Game logic and drawing |
| `assets/bg-*.jpg` | Runway-free airport backgrounds: Sunny Isle, Snowcap Peaks, Twin Coast, Valley Cross, Desert Oasis |
| `js/ground.js` | Where runways may go on each background (`tools/open_ground.py`) |
| `tools/clear_runways.py` | Paints over runways drawn into a map image |
| `docs/NEW-MAPS.md` | Nano Banana prompts for more airports |
| `assets/sprites/` | Aircraft, buildings and effects, cut out with transparency |
| `assets/src/` | Original generated sprite sheets on magenta backgrounds |
| `tools/cut_sprites.py` | Cuts a magenta sprite sheet into transparent PNGs |
| `prototypes/radar/` | The earlier radar-style prototype and its design notes |

To replace a background, save the runway-free image as `assets/bg-<airport>.jpg` and rerun:

```
python3 tools/open_ground.py sunny:assets/bg-sunny.jpg snow:assets/bg-snow.jpg twin:assets/bg-twin.jpg cross:assets/bg-cross.jpg desert:assets/bg-desert.jpg > js/ground.js
```

To cut a new sheet:

```
pip install pillow numpy scipy
python3 tools/cut_sprites.py assets/src/aircraft.jpg out/
```
