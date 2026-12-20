# Runway Rush: design draft

A browser air-traffic-control game for sim fans. You are the approach controller for a fictional airport. Aircraft come in from the edges of a top-view radar. You vector them onto the runway approach, keep them apart and land them safely.

## 1. Core loop

1. An aircraft appears at the edge of the sector. It has a callsign, a weight class (Light, Medium or Heavy), an altitude, a speed, a fuel state and a scheduled arrival time.
2. You select it and give it instructions: heading, altitude, speed, or "cleared ILS runway 27".
3. It turns, climbs or descends, and changes speed at realistic rates: a standard-rate turn is 3° per second, descents take about 1,800 ft/min, and speed changes are gradual.
4. It intercepts the localizer (the approach course) and the glide slope, then lands. Points are awarded on touchdown and graded on quality.
5. Traffic builds up over a **shift** of 20 to 40 minutes. Time compression (x1, x2, x4) keeps quiet periods short.

### Commands

| Input | Effect |
| --- | --- |
| Click an aircraft | Select it and open its data tag and command strip |
| Drag from the aircraft | Draw a heading vector (snaps to 5°) |
| Keyboard `H270`, `A3000`, `S180`, `I27L` | Heading, altitude, speed, cleared for the ILS approach |
| `G` | Go around |
| `Space` | Pause (commands can still be given) |
| `1`, `2`, `4` | Time compression |

### Rules that make it a real sim

- **Separation:** aircraft must stay at least 3 NM apart horizontally or 1,000 ft apart vertically. A breach triggers a conflict alert and both data tags turn red.
- **Wake turbulence:** behind a Heavy, a Light needs 6 NM and a Medium needs 5 NM on final.
- **Approach capture:** the intercept angle must be 30° or less, and the aircraft must join the glide slope from below at or under the platform altitude. Otherwise it overshoots the course or ends up too high, and must go around.
- **Wind** decides which runway end is in use. A wind shift during the shift forces a runway change.
- **Weather** brings storm cells to vector around, crosswind limits per weight class, and low visibility that makes the ILS mandatory.
- **Emergencies:** a low-fuel aircraft (PAN) or a mayday must be landed first.

## 2. Point system

### Points per landing

```
landing score = base × approach grade × punctuality + bonuses
```

| Part | Values |
| --- | --- |
| **Base** by weight class | Light 100, Medium 150, Heavy 250 |
| **Approach grade** | **Perfect** ×1.5: intercept ≤ 20°, stable by 1,000 ft, no speed changes on short final. **Good** ×1.0. **Rough** ×0.6: steep intercept or late speed reduction |
| **Punctuality** against the scheduled arrival | Within ±2 min ×1.2. Up to 5 min late ×1.0. Later ×0.8 |
| **Efficiency bonus** | Up to +50 when the flown track is close to the shortest possible route |
| **Fuel bonus** | +100 for landing a low-fuel aircraft before its fuel runs out |
| **Emergency bonus** | +300 for landing a mayday aircraft within its time limit |

### Penalties

| Event | Points |
| --- | --- |
| Loss of separation | −200, plus −20 for every second it lasts |
| Wake turbulence spacing violated | −100 |
| Go-around | −50 (a go-around always costs less than landing badly) |
| Aircraft leaves the sector without permission | −150 |
| Aircraft runs out of fuel or two aircraft collide | Shift over |

### Streak multiplier

Every Perfect landing in a row raises the multiplier by 0.25×, up to 3×. Any penalty resets it to 1×. The multiplier is shown large in the HUD, so a streak feels like something to protect.

## 3. Shift report card

At the end of each shift the game shows a report card with four ratings from A to F:

- **Safety:** conflicts, closest approach between aircraft, wake turbulence violations
- **Efficiency:** extra track miles, holding time
- **Punctuality:** average delay against schedule
- **Throughput:** landings per hour compared with runway capacity

It also shows a **replay** of the whole shift with every aircraft's track drawn on the scope. Sim fans love studying their own flows.

## 4. Progression

- **Career ranks:** Trainee, Approach Controller, Senior Controller, Chief Controller. Each rank needs a minimum report card grade.
- **Unlocks by rank:**
  1. One runway, calm weather
  2. Crosswind, then a runway change during the shift
  3. Parallel runways (independent approaches need 1,000 ft of vertical separation until the aircraft are established)
  4. Storm cells, low visibility, night operations
  5. Departures that share the runway, so you must leave gaps in the arrival stream
- **Fictional airports**, each with its own terrain, restricted airspace and approach shapes.

## 5. Challenges and replay value

- **Daily challenge:** the same seeded traffic for every player that day, with a local leaderboard to start. An online leaderboard needs a small backend.
- **Scenarios:** "Fog bank", "Holiday rush", "Three emergencies", "Runway closed".
- **Achievements**, for example:
  - *Silk* for 10 Perfect landings in a row
  - *Fuel whisperer* for saving 5 low-fuel aircraft in one shift
  - *Clean sheet* for a 30-minute shift with no conflicts
  - *Heavy metal* for landing 20 Heavies
  - *Storm chaser* for landing through an active storm cell gap

## 6. Smooth top-view graphics

- **Canvas 2D** sized to `devicePixelRatio`, so lines are sharp on high-resolution screens.
- **Fixed-step simulation at 60 Hz**, with interpolation between steps when drawing, so movement stays smooth at any frame rate and at every time compression.
- **Aircraft** drawn as vector silhouettes that bank in turns, with a fading trail of history dots and a leader line that projects 1 minute ahead.
- **Approach cone** drawn on the runway, lit when an aircraft is cleared and established.
- **Smooth camera** zoom and pan, with easing.
- **Visual style options:** a classic dark green radar scope, a modern dark grey radar screen, or a stylized map with terrain and coastline.
- **Sound:** synthesized radio blips, a conflict alert tone and a touchdown chime, made with WebAudio, so no audio files are needed.

## 7. Prototype scope (MVP)

1. One airport with one runway (both ends), and wind that sets the active end
2. Light, Medium and Heavy aircraft with heading, altitude, speed and ILS commands
3. Separation and wake turbulence checks, conflict alerts and go-arounds
4. The full point system with streaks, plus the shift report card
5. Smooth radar rendering with trails, leader lines and the approach cone
6. Best scores saved in the browser (localStorage)

Later: parallel runways, weather, departures, replays, daily challenge, more airports.
