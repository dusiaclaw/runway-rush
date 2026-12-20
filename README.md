# Runway Rush

A browser air traffic control game, shown from above on a radar scope. You are the approach controller: give arriving aircraft headings, altitudes and speeds, clear them for the approach to runway 27, keep them apart and land them for points.

## Play

Open `index.html` in a browser. It is one file with nothing to install or build.

## Controls

| Input | Action |
| --- | --- |
| Click an aircraft or a strip | Select it |
| Drag from an aircraft | Set its heading (snaps to 5°) |
| Drag empty space, scroll | Pan, zoom |
| `←` `→` | Heading −5° / +5° |
| `↑` `↓` | Altitude +1,000 / −1,000 ft |
| `[` `]` | Speed −10 / +10 kt |
| `I` | Clear for the ILS approach to runway 27 |
| `G` | Go around |
| `Tab` | Next aircraft |
| `Space` | Pause |
| `1` `2` `4` | Time speed |

Typed commands also work, for example `H270 A3000 S180 I`.

## Scoring

Each landing scores `base × approach grade × punctuality + bonuses`, multiplied by your streak:

- **Base:** Light 100, Medium 150, Heavy 250.
- **Approach grade:** Perfect ×1.5, Good ×1.0, Rough ×0.6, from the intercept angle, joining the glide slope from below, and a stable speed at 2 NM.
- **Punctuality:** ×1.2 within 2 minutes of schedule, ×0.8 if more than 5 minutes late.
- **Bonuses:** up to +50 for a short track, +100 for landing a low-fuel aircraft.
- **Streak:** each Perfect landing in a row adds ×0.25, up to ×3.

Penalties reset the streak: loss of separation −200 plus −20 a second, wake spacing −100, go-around −50, aircraft leaving the sector −150. A collision or running out of fuel ends the shift. After 30 minutes of game time you get a report card grading Safety, Efficiency, Punctuality and Throughput.

See [DESIGN.md](DESIGN.md) for the full design and roadmap.
