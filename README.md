# Runway Rush

A casual top-down airport game on a sunny cartoon island. Draw a path from each arriving aircraft to the runway of its colour, keep them apart, and land as many as you can.

## Play

Open `index.html` through any web server, or turn on GitHub Pages for this repository (Settings → Pages → Deploy from a branch → `main`, `/ (root)`). The game is plain HTML, CSS and JavaScript, with no build step.

To try it locally:

```
python3 -m http.server
```

then open http://localhost:8000.

## Menu, settings and records

- The main menu has **New game**, **Settings**, **Records** and **How to play**, with planes landing by themselves in the background.
- **Settings:** sound, vibration, game speed (relaxed, normal, fast), the version number, **Check for updates**, **Install app** and resetting records.
- **Records:** best score, most landings, best combo, stars, total landings, games played, and your top five runs. Everything is saved in the browser.
- On a phone held upright, the game asks you to turn it sideways.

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

- Every landing scores 10 points × your combo.
- Landing again within 8 seconds raises the combo by one. A near miss resets it to ×1.
- Stars at 20, 40 and 60 landings. Your best score is saved in the browser.
- Traffic gets busier as you land more aircraft.

## Project layout

| Path | What it is |
| --- | --- |
| `index.html` | Page, HUD, menu and screens |
| `version.js` | The app version, used by the page and the service worker |
| `sw.js`, `manifest.webmanifest` | Offline cache and install details |
| `icons/` | App icons (`tools/icon.html` is the source, `tools/make_icons.js` renders it) |
| `js/game.js` | Game logic and drawing |
| `assets/map.jpg` | Island airport map |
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
