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
- **Settings:** sound, vibration, full screen, the version number, **Check for updates**, **Install app**, **Exit game** and resetting all progress.
- **Records:** level stars and levels cleared, coins earned, endless best score, landings and stars, best combo, total landings, games played, and your top five endless runs. Everything is saved in the browser.
- On a phone held upright, the game asks you to turn it sideways.

## Levels

| # | Level | Goal | Weather | What's new |
| --- | --- | --- | --- | --- |
| 1 | First Flights | 8 | Clear | Red jets and yellow planes only |
| 2 | Chopper Day | 12 | Clear | Blue helicopters |
| 3 | Express Mail | 14 | Clear | Express flights |
| 4 | Golden Hour | 16 | Dusk | Busier traffic |
| 5 | Heavy Metal | 18 | Clear | Wide-bodies and seaplanes |
| 6 | Rain Check | 20 | Rain | |
| 7 | Night Shift | 20 | Night | Runway and navigation lights |
| 8 | Pea Soup | 22 | Fog | Fog banks hide planes |
| 9 | Rush Hour | 28 | Dusk | Up to 7 planes at once |
| 10 | Thunder Night | 26 | Storm | Lightning |
| 11 | Fog Express | 28 | Fog | Many express flights |
| 12 | Grand Finale | 36 | Storm | Fastest traffic |

- A level is won by landing its goal. One star for finishing, two and three stars for reaching the point targets in the briefing (14 and 22 points per landing needed on average).
- Finishing a level unlocks the next one. A collision ends the level, but you keep the coins you earned.
- **Endless** keeps the old open-ended game: traffic grows, the weather changes every 10 landings, stars at 20, 40 and 60 landings.
- Levels are defined in `LEVELS` in `js/game.js`. All use the Sunny Isle map for now; `docs/NEW-MAPS.md` has Nano Banana prompts for new airports, and `MAPS` is where a new airport goes.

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
| Red jets and red wide-bodies | The long runway, from its red end (top right) |
| Yellow propeller planes and seaplanes | The short runway, from its yellow end (top) |
| Blue helicopters | The helipad |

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
| `assets/map.jpg` | Island airport map |
| `docs/NEW-MAPS.md` | Nano Banana prompts for more airports |
| `assets/sprites/` | Aircraft, buildings and effects, cut out with transparency |
| `assets/src/` | Original generated sprite sheets on magenta backgrounds |
| `tools/cut_sprites.py` | Cuts a magenta sprite sheet into transparent PNGs |
| `prototypes/radar/` | The earlier radar-style prototype and its design notes |

The landing targets in `js/game.js` (`T`) are measured in map pixels. If you replace the map, update them to match its runways and helipad.

To cut a new sheet:

```
pip install pillow numpy scipy
python3 tools/cut_sprites.py assets/src/aircraft.jpg out/
```
