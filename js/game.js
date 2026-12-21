// Runway Rush: draw a path from each aircraft to the runway of its colour.
{
const VERSION = self.RR_VERSION || 'dev';
const W = 1344, H = 756;
const $ = id => document.getElementById(id);
const cv = $('cv'), ctx = cv.getContext('2d'), stage = $('stage');

/* ---------- maps ---------- */
// Each map is a 1344×756 image plus its three landing targets, in map pixels.
// Airports: runway-free backgrounds. Each level places its own runways (see "runway layouts").
// A runway target: centre, unit axis pointing in the landing direction, half length, half width
// and the touchdown point. The helipad is a circle.
// To add an airport: put a runway-free image in assets/, run tools/open_ground.py to update
// js/ground.js, add it here and point some levels at it with `map`.
const MAPS = {
  sunny:  {name: 'Sunny Isle',    img: 'assets/bg-sunny.jpg'},
  snow:   {name: 'Snowcap Peaks', img: 'assets/bg-snow.jpg'},
  twin:   {name: 'Twin Coast',    img: 'assets/bg-twin.jpg'},
  cross:  {name: 'Valley Cross',  img: 'assets/bg-cross.jpg'},
  desert: {name: 'Desert Oasis',  img: 'assets/bg-desert.jpg'},
};
const COL = {red: '#ff5a4a', yellow: '#ffc82e', blue: '#3aa0ff', orange: '#ff8a3d'};
const CNAME = {red: 'Red', yellow: 'Yellow', blue: 'Blue', orange: 'Orange'};
const MAPIMG = {}, LIGHTS = {}, MAPLOAD = {};
let T = {}, MAP = null, mapId = 'sunny', lk = 'endless';

// Aircraft: colour (which target), speed in map px/s, draw scale, spawn weight.
const TYPES = {
  jet_red:         {c: 'red',    sp: 45, sc: .5,  w: 30},
  heavy_red:       {c: 'red',    sp: 36, sc: .56, w: 14},
  prop_yellow:     {c: 'yellow', sp: 34, sc: .5,  w: 22},
  seaplane_yellow: {c: 'yellow', sp: 30, sc: .5,  w: 10},
  heli_blue:       {c: 'blue',   sp: 27, sc: .72, w: 24},
  jet_orange:      {c: 'orange', sp: 43, sc: .5,  w: 24},
  prop_orange:     {c: 'orange', sp: 33, sc: .5,  w: 14},
};
const SPRITES = [...Object.keys(TYPES), 'cloud_s', 'cloud_m', 'cloud_l', 'smoke_1', 'smoke_2', 'smoke_3',
  'ring_warn', 'warning', 'sparkle', 'confetti'];
const BASIC = ['jet_red', 'prop_yellow', 'heli_blue'];
const R3 = ['jet_red', 'heavy_red', 'prop_yellow', 'seaplane_yellow', 'heli_blue'];  // airports without an orange runway
const ALL4 = [...R3, 'jet_orange', 'prop_orange'];
const ORANGE1 = ['jet_red', 'jet_orange', 'prop_yellow', 'heli_blue'];
const STARS = [20, 40, 60];           // endless mode: stars at these landing counts
const EXPRESS_T = 28;                 // seconds an express flight has to land
const SPEEDS = [1, 2, .5];            // the corner speed button cycles through these
const SPDMUL = {1: 1, 2: 1.5, .5: .5}; // points and coins earned at each speed

/* ---------- levels ---------- */
// goal: landings to finish. cap: aircraft in the air at once (grows by up to 2).
// gap: seconds between arrivals, from the start to the end of the level.
// sp: speed factor. ex: share of express flights. wx: weather.
const LEVELS = [
  // Sunny Isle
  {map: 'sunny', name: 'First Flights', goal: 8,  types: ['jet_red', 'prop_yellow'], cap: 2, gap: [6.5, 5], sp: .9, ex: 0, wx: 'day', tip: 'Red jets land on the long runway, yellow planes on the short one.'},
  {map: 'sunny', name: 'Chopper Day',   goal: 12, types: BASIC, cap: 3, gap: [6.5, 4.8], sp: .95,  ex: 0,   wx: 'day',   tip: 'Blue helicopters join in. They land on the helipad, from any side.'},
  {map: 'sunny', name: 'Express Mail',  goal: 14, types: BASIC, cap: 3, gap: [6, 4.4],   sp: 1,    ex: .3,  wx: 'day',   tip: 'Planes with a gold ring are express flights. Land them before the ring runs out for 20 bonus coins.'},
  {map: 'sunny', name: 'Golden Hour',   goal: 16, types: BASIC, cap: 3, gap: [5.8, 4],   sp: 1,    ex: .2,  wx: 'dusk',  tip: 'Traffic picks up as the sun goes down.'},
  {map: 'sunny', name: 'Heavy Metal',   goal: 18, types: R3,    cap: 3, gap: [5.6, 3.8], sp: 1,    ex: .2,  wx: 'day',   tip: 'Big red wide-bodies and yellow seaplanes arrive. Wide-bodies need extra room.'},
  {map: 'sunny', name: 'Rain Check',    goal: 20, types: R3,    cap: 4, gap: [5.4, 3.6], sp: 1.05, ex: .2,  wx: 'rain',  tip: 'Rain makes the island harder to read. Watch the arrival markers.'},
  // Snowcap Peaks
  {map: 'snow',  name: 'Fresh Powder',  goal: 16, types: R3,    cap: 3, gap: [5.6, 3.8], sp: 1,    ex: .2,  wx: 'snow',  tip: 'Welcome to Snowcap Peaks. Every level has its own runway layout, and the snow never stops.'},
  {map: 'snow',  name: 'Ski Shuttle',   goal: 18, types: R3,    cap: 4, gap: [5.4, 3.6], sp: 1.05, ex: .25, wx: 'day',   tip: 'A sunny day on the slopes, and everybody is flying in.'},
  {map: 'snow',  name: 'Alpine Night',  goal: 20, types: R3,    cap: 4, gap: [5.2, 3.5], sp: 1.05, ex: .25, wx: 'night', tip: 'Night in the mountains. Follow the planes by their navigation lights.'},
  {map: 'snow',  name: 'Whiteout',      goal: 20, types: R3,    cap: 4, gap: [5.2, 3.4], sp: 1.05, ex: .25, wx: 'fog',   tip: 'Fog fills the valley and hides the planes inside it.'},
  {map: 'snow',  name: 'Avalanche Rush', goal: 26, types: R3,   cap: 5, gap: [4.6, 3],   sp: 1.1,  ex: .25, wx: 'snow',  tip: 'The whole ski resort is leaving at once.'},
  {map: 'snow',  name: 'Blizzard',      goal: 26, types: R3,    cap: 5, gap: [4.6, 3],   sp: 1.1,  ex: .3,  wx: 'blizzard', tip: 'A snowstorm at night. Keep calm and keep them apart.'},
  // Twin Coast
  {map: 'twin',  name: 'Twin Runways',  goal: 16, types: ORANGE1, cap: 3, gap: [5.8, 4], sp: 1,    ex: .15, wx: 'day',   tip: 'Orange planes land on the orange runway, right beside the red one. Don\'t mix them up!'},
  {map: 'twin',  name: 'Side by Side',  goal: 20, types: ALL4,  cap: 4, gap: [5.4, 3.6], sp: 1.05, ex: .2,  wx: 'dusk',  tip: 'Orange propeller planes and every other type join in.'},
  {map: 'twin',  name: 'Sea Breeze',    goal: 22, types: ALL4,  cap: 4, gap: [5.2, 3.4], sp: 1.1,  ex: .25, wx: 'rain',  tip: 'Rain rolls in from the sea.'},
  {map: 'twin',  name: 'Harbour Lights', goal: 22, types: ALL4, cap: 4, gap: [5, 3.3],   sp: 1.1,  ex: .25, wx: 'night', tip: 'Two long rows of runway lights. Pick the right one.'},
  {map: 'twin',  name: 'Coastal Fog',   goal: 24, types: ALL4,  cap: 5, gap: [4.8, 3.1], sp: 1.1,  ex: .3,  wx: 'fog',   tip: 'Sea fog hides the planes on the way in.'},
  {map: 'twin',  name: 'Storm Front',   goal: 28, types: ALL4,  cap: 5, gap: [4.4, 2.8], sp: 1.15, ex: .3,  wx: 'storm', tip: 'A thunderstorm over the coast.'},
  // Valley Cross
  {map: 'cross', name: 'Crossroads',    goal: 18, types: ORANGE1, cap: 3, gap: [5.6, 3.8], sp: 1.05, ex: .2, wx: 'day', tip: 'The red and orange runways cross. Time your landings so planes don\'t meet over the X.'},
  {map: 'cross', name: 'X Marks the Spot', goal: 22, types: ALL4, cap: 4, gap: [5.2, 3.4], sp: 1.1, ex: .25, wx: 'dusk', tip: 'Busier traffic over the crossing.'},
  {map: 'cross', name: 'Valley Rain',   goal: 24, types: ALL4,  cap: 4, gap: [5, 3.2],   sp: 1.1,  ex: .25, wx: 'rain',  tip: 'Rain over the valley.'},
  {map: 'cross', name: 'Night Cross',   goal: 24, types: ALL4,  cap: 5, gap: [4.8, 3.1], sp: 1.15, ex: .3,  wx: 'night', tip: 'Two runways cross in the dark.'},
  {map: 'cross', name: 'Fog Valley',    goal: 26, types: ALL4,  cap: 5, gap: [4.6, 3],   sp: 1.15, ex: .35, wx: 'fog',   tip: 'Lots of express flights, hidden in the fog.'},
  {map: 'cross', name: 'Crosswind Chaos', goal: 32, types: ALL4, cap: 5, gap: [4.2, 2.6], sp: 1.2, ex: .3,  wx: 'storm', tip: 'The busiest day the valley has ever seen.'},
  // Desert Oasis
  {map: 'desert', name: 'Mirage',       goal: 20, types: ALL4,  cap: 4, gap: [5.2, 3.4], sp: 1.1,  ex: .25, wx: 'day',   tip: 'Welcome to Desert Oasis. Check each runway\'s arrow: planes land from that end.'},
  {map: 'desert', name: 'Dune Dash',    goal: 24, types: ALL4,  cap: 4, gap: [5, 3.2],   sp: 1.15, ex: .3,  wx: 'dusk',  tip: 'Sunset over the dunes, and the traffic keeps coming.'},
  {map: 'desert', name: 'Sandstorm',    goal: 24, types: ALL4,  cap: 5, gap: [4.8, 3.1], sp: 1.15, ex: .3,  wx: 'sand',  tip: 'Blowing sand hides the planes. Watch for their rings and paths.'},
  {map: 'desert', name: 'Desert Night', goal: 26, types: ALL4,  cap: 5, gap: [4.6, 3],   sp: 1.2,  ex: .3,  wx: 'night', tip: 'A clear desert night. Only the runway lights guide you.'},
  {map: 'desert', name: 'Gold Rush',    goal: 28, types: ALL4,  cap: 5, gap: [4.4, 2.8], sp: 1.2,  ex: .55, wx: 'day',   tip: 'Express flights everywhere. A great level for earning coins.'},
  {map: 'desert', name: 'Grand Finale', goal: 40, types: ALL4,  cap: 5, gap: [3.8, 2.4], sp: 1.3,  ex: .35, wx: 'sand',  tip: 'The busiest day of all, in a sandstorm.'},
].map(l => ({...l, s2: Math.round(l.goal * 1.4) * 10, s3: Math.round(l.goal * 2.2) * 10}));
const WXNAME = {day: 'Clear skies', dusk: 'Dusk', rain: 'Rain', night: 'Night', fog: 'Fog', storm: 'Thunderstorm', snow: 'Snowfall', blizzard: 'Blizzard', sand: 'Sandstorm'};
const ENDLESS_WX = ['day', 'dusk', 'rain', 'night', 'fog', 'storm'];

/* ---------- shop ---------- */
const ITEMS = {
  auto:   {name: 'Autopilot',    price: 60, col: '#7b61ff', desc: 'Pick a colour: for 20 seconds every plane of that colour flies itself to its runway.'},
  shield: {name: 'Auto-avoid',   price: 90, col: '#3aa0ff', desc: 'Works by itself: when two planes are about to collide, it steers them apart. Used up once it saves you.'},
  freeze: {name: 'Time freeze',  price: 40, col: '#20b3d6', desc: 'Stops all traffic for 6 seconds so you can draw paths in peace.'},
  coin2:  {name: 'Double coins', price: 50, col: '#f0a400', desc: 'Every landing pays double coins for 30 seconds.'},
};
const ICON = {
  auto: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5 4.5 20.5 12 16.6l7.5 3.9z" fill="currentColor"/></svg>',
  shield: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 4 5.2v6c0 5 3.4 9.3 8 10.8 4.6-1.5 8-5.8 8-10.8v-6z" fill="currentColor"/></svg>',
  freeze: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 2.5v19M3.8 7.2l16.4 9.6M3.8 16.8l16.4-9.6M9 4.3l3 2 3-2M9 19.7l3-2 3 2"/></svg>',
  coin2: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9.5"/><path d="M6.8 9l3.6 6M10.4 9l-3.6 6M13.2 10.4c.3-1 1.1-1.5 2-1.5 1.1 0 1.8.7 1.8 1.6 0 1.6-2.8 2.5-3.8 4.5h4"/></svg>',
  lock: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10.5" rx="2.5" fill="currentColor"/><path d="M8.2 10.5V8a3.8 3.8 0 0 1 7.6 0v2.5" fill="none" stroke="currentColor" stroke-width="2.4"/></svg>',
};

const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const angTo = (x, y, tx, ty) => Math.atan2(tx - x, -(ty - y));
const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));
const lerpA = (a, b, k) => a + wrapA(b - a) * k;
const turnTo = (a, b, max) => a + clamp(wrapA(b - a), -max, max);
const starCount = n => STARS.filter(s => n >= s).length;
const spdLabel = s => s === .5 ? '½×' : s + '×';

/* ---------- saved settings, records and progress ---------- */
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
};
const settings = Object.assign({sound: true, vibrate: true, full: true, spd: 1, fs: 1.2, bs: 1, bo: 1}, store.get('runwayRush.settings', {}));
const FONTS = [1, 1.2, 1.4];
if (!FONTS.includes(settings.fs)) settings.fs = 1.2;
const BSIZES = [.8, 1, 1.25, 1.5], BOPAC = [1, .75, .5];
if (!BSIZES.includes(settings.bs)) settings.bs = 1;
if (!BOPAC.includes(settings.bo)) settings.bo = 1;
function applyButtons() { stage.style.setProperty('--bs', settings.bs); stage.style.setProperty('--bo', settings.bo); }
if (!SPEEDS.includes(settings.spd)) settings.spd = 1;
const blankRec = () => ({best: 0, mostLanded: 0, bestCombo: 0, total: 0, games: 0, stars: 0, top: []});
const rec = Object.assign(blankRec(), store.get('runwayRush.records', {}));
{ const old = store.get('runwayRush.best', 0); if (old > rec.best) rec.best = old; }
// New players start with some coins and two bonuses to try.
const blankProg = () => ({v: 2, coins: 100, earned: 0, unlocked: 1, stars: [], cleared: [], inv: {auto: 0, shield: 1, freeze: 1, coin2: 0}});
const prog = Object.assign(blankProg(), store.get('runwayRush.progress', {}));
prog.inv = Object.assign(blankProg().inv, prog.inv);
if (!prog.v) { prog.stars = prog.stars.slice(0, 6); prog.cleared = prog.cleared.slice(0, 6); prog.unlocked = Math.min(prog.unlocked, 7); prog.v = 2; }
const saveProg = () => store.set('runwayRush.progress', prog);

const IMG = {}, SH = {};
let S = null, fx = [], drawing = null, shake = 0, ac = null, scale = 1, dpr = 1, uiT = 0, ox = 0, oy = 0;
// The part of the map that is on screen (the map is cropped to fill the screen without bars).
const V = {x0: 0, y0: 0, x1: W, y1: H};
// Weather particles, in map pixels.
const FOG = Array.from({length: 7}, () => ({x: rnd(0, W), y: rnd(0, H), r: rnd(170, 270), v: rnd(6, 14)}));
const RAIN = Array.from({length: 170}, () => ({x: rnd(0, W + 200), y: rnd(0, H), v: rnd(.8, 1.2)}));
const SNOW = Array.from({length: 150}, () => ({x: rnd(0, W), y: rnd(0, H), r: rnd(1.6, 3.6), v: rnd(.6, 1.3), ph: rnd(0, 6.3)}));

/* ---------- runway layouts ----------
   The backgrounds have no runways: each level places its own, from a fixed seed, so a level is
   the same every time you play it. Every landing end (and the stretch before it) stays well
   inside the screen, away from the edges and the corner buttons. */
const RWSIZE = {red: {L: 205, w: 26}, orange: {L: 190, w: 26}, yellow: {L: 120, w: 19}};
const PAD_R = 44, TD = 38, APPROACH = 170;
const BOX = (x0, y0, x1, y1) => ({x0, y0, x1, y1});
const ENTRY = BOX(250, 185, 1094, 575);   // touchdown points
const APPR = BOX(150, 150, 1194, 606);    // the point 170 px before each touchdown
const BODY = BOX(46, 92, 1298, 664);      // the whole runway
const HUDBOX = [BOX(0, 0, 330, 205), BOX(400, 0, 944, 165), BOX(1110, 0, 1344, 160), BOX(880, 560, 1344, 756)];
const inBox = (b, x, y) => x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1;
const underHud = (x, y) => HUDBOX.some(b => inBox(b, x, y));
function seeded(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function openGround(key, x, y) {
  const g = self.RR_GROUND?.[key]; if (!g) return true;
  const r = g[Math.floor(y / 16)]; return !!r && r[Math.floor(x / 16)] === '1';
}
function segDist(a, b, c, d) {
  const cross = (p, q, r) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  if (cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0) return 0;
  const pd = (p, s, e) => { const vx = e.x - s.x, vy = e.y - s.y, t = Math.max(0, Math.min(1, ((p.x - s.x) * vx + (p.y - s.y) * vy) / (vx * vx + vy * vy || 1))); return Math.hypot(p.x - s.x - vx * t, p.y - s.y - vy * t); };
  return Math.min(pd(a, c, d), pd(b, c, d), pd(c, a, b), pd(d, a, b));
}
const ends = t => [{x: t.cx - t.dx * t.L, y: t.cy - t.dy * t.L}, {x: t.cx + t.dx * t.L, y: t.cy + t.dy * t.L}];
function makeRunway(c, x, y, th) {
  const {L, w} = RWSIZE[c], dx = Math.cos(th), dy = Math.sin(th);
  // (x, y) is the touchdown point; the runway runs on from there in the landing direction
  return {kind: 'rw', c, cx: x + dx * (L - TD), cy: y + dy * (L - TD), dx, dy, L, w, tx: x, ty: y};
}
// How hard a level's layout is: how much room runways keep and which angles they use.
function layMode(lv) {
  const L = LEVELS[lv];
  if (!L) return {lvl: 1, pair: null};
  const i = lv % 6, lvl = i < 2 ? 0 : i < 4 ? 1 : 2;
  return {lvl, pair: L.map === 'twin' ? 'parallel' : L.map === 'cross' ? 'cross' : null};
}
function layoutFor(key, cols, mode, seed) {
  const R = seeded(seed), rr = (a, b) => a + R() * (b - a);
  const gap = [120, 85, 60][mode.lvl], sep = [270, 220, 190][mode.lvl];
  const angle = () => mode.lvl === 0 ? (R() < .5 ? 0 : Math.PI) + rr(-.35, .35) : rr(0, Math.PI * 2);
  const rws = cols.filter(c => c !== 'blue'), pad = cols.includes('blue');
  // Place runways one at a time, each with many tries; start over if one finds no room.
  for (let attempt = 0; attempt < 400; attempt++) {
    const need = attempt < 150 ? .96 : attempt < 280 ? .9 : .82;
    const T = {};
    const tryRunway = c => {
      let t;
      if (c === 'orange' && T.red && mode.pair === 'parallel') {
        const r = T.red, side = R() < .5 ? -1 : 1, off = rr(125, 165), along = rr(-90, 90), flip = R() < .5 && mode.lvl > 0;
        const th = Math.atan2(r.dy, r.dx) + (flip ? Math.PI : 0), {L} = RWSIZE.orange;
        const cx = r.cx - r.dy * off * side + r.dx * along, cy = r.cy + r.dx * off * side + r.dy * along;
        t = makeRunway(c, cx - Math.cos(th) * (L - TD), cy - Math.sin(th) * (L - TD), th);
      } else if (c === 'orange' && T.red && mode.pair === 'cross') {
        const r = T.red, s = rr(-.3, .3) * r.L, th = Math.atan2(r.dy, r.dx) + (R() < .5 ? 1 : -1) * rr(.9, 1.6) + (R() < .5 ? Math.PI : 0);
        const {L} = RWSIZE.orange, k = rr(-.25, .25) * L, px = r.cx + r.dx * s, py = r.cy + r.dy * s;
        const cx = px + Math.cos(th) * k, cy = py + Math.sin(th) * k;
        t = makeRunway(c, cx - Math.cos(th) * (L - TD), cy - Math.sin(th) * (L - TD), th);
      } else t = makeRunway(c, rr(ENTRY.x0, ENTRY.x1), rr(ENTRY.y0, ENTRY.y1), angle());
      const ax = t.tx - t.dx * APPROACH, ay = t.ty - t.dy * APPROACH, [e0, e1] = ends(t);
      const nx = -t.dy, ny = t.dx;
      if (!inBox(ENTRY, t.tx, t.ty) || underHud(t.tx, t.ty) || !inBox(APPR, ax, ay) || underHud(ax, ay)) return null;
      if ([-1, 1].some(sa => [-1, 1].some(sb => !inBox(BODY, t.cx + t.dx * t.L * sa + nx * t.w * sb, t.cy + t.dy * t.L * sa + ny * t.w * sb)))) return null;
      let n = 0, good = 0;
      for (let s = -t.L; s <= t.L; s += 16) for (const u of [-t.w, 0, t.w]) { n++; if (openGround(key, t.cx + t.dx * s + nx * u, t.cy + t.dy * s + ny * u)) good++; }
      if (good / n < need) return null;
      for (const o of Object.values(T)) {
        const paired = mode.pair && o.c === 'red' && c === 'orange', crossing = paired && mode.pair === 'cross';
        const [f0, f1] = ends(o);
        if (!paired && segDist(e0, e1, f0, f1) < t.w + o.w + gap) return null;
        if (Math.hypot(t.tx - o.tx, t.ty - o.ty) < (paired && !crossing ? 150 : sep)) return null;
        // keep each approach clear of the other runways
        if (!crossing && (segDist({x: ax, y: ay}, {x: t.tx, y: t.ty}, f0, f1) < o.w + 34 || segDist({x: o.tx - o.dx * APPROACH, y: o.ty - o.dy * APPROACH}, {x: o.tx, y: o.ty}, e0, e1) < t.w + 34)) return null;
      }
      return t;
    };
    let ok = true;
    for (const c of rws) {
      let t = null;
      for (let k = 0; k < 500 && !t; k++) t = tryRunway(c);
      if (!t) { ok = false; break; }
      T[c] = t;
    }
    if (!ok) continue;
    if (pad) {
      let placed = false;
      for (let k = 0; k < 800 && !placed; k++) {
        const x = rr(ENTRY.x0, ENTRY.x1), y = rr(ENTRY.y0, ENTRY.y1);
        if (underHud(x, y)) continue;
        let bad = false;
        for (const o of Object.values(T)) {
          const [f0, f1] = ends(o);
          if (segDist({x, y}, {x, y}, f0, f1) < PAD_R + o.w + gap || Math.hypot(x - o.tx, y - o.ty) < sep * .7
            || segDist({x, y}, {x, y}, {x: o.tx - o.dx * APPROACH, y: o.ty - o.dy * APPROACH}, {x: o.tx, y: o.ty}) < PAD_R + 40) { bad = true; break; }
        }
        if (bad) continue;
        let n = 0, good = 0;
        for (let i = 0; i < 16; i++) for (const r of [0, PAD_R * .6, PAD_R + 8]) { n++; if (openGround(key, x + Math.cos(i / 16 * 6.283) * r, y + Math.sin(i / 16 * 6.283) * r)) good++; }
        if (good / n < need) continue;
        T.blue = {kind: 'pad', c: 'blue', cx: x, cy: y, r: PAD_R, tx: x, ty: y}; placed = true;
      }
      if (!placed) continue;
    }
    return T;
  }
  return null;
}

/* Drawing the runways onto the background, in the maps' cartoon style. */
const ASPH = '#454c5a', EDGE = '#d9dee4';
function rrect(g, x, y, w, h, r) { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); }
function paintRunway(g, t, pass) {
  const col = COL[t.c], {L, w} = t;
  g.save(); g.translate(t.cx, t.cy); g.rotate(Math.atan2(t.dy, t.dx));
  if (pass === 0) {        // shadow and pavement
    g.save(); g.translate(5, 7); g.fillStyle = 'rgba(30,50,20,.22)'; rrect(g, -L - 6, -w - 6, 2 * L + 12, 2 * w + 12, 10); g.fill(); g.restore();
    g.fillStyle = EDGE; rrect(g, -L - 6, -w - 6, 2 * L + 12, 2 * w + 12, 10); g.fill();
    g.fillStyle = ASPH; rrect(g, -L, -w, 2 * L, 2 * w, 6); g.fill();
  } else {                 // markings
    g.fillStyle = 'rgba(255,255,255,.85)';
    g.fillRect(-L + 6, -w + 4, 2 * L - 12, 2); g.fillRect(-L + 6, w - 6, 2 * L - 12, 2);
    for (let s = -L + 78; s < L - 70; s += 46) g.fillRect(s, -2.5, 26, 5);
    g.fillStyle = col;
    for (const e of [-1, 1]) {
      const n = Math.max(4, Math.round(w / 5)), bw = (2 * w - 10) / (2 * n - 1);
      for (let i = 0; i < n; i++) g.fillRect(e < 0 ? -L + 8 : L - 32, -w + 5 + i * 2 * bw, 24, bw);
    }
    // arrow at the landing end, pointing down the runway
    const ax = -L + 58;
    g.lineWidth = 6; g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = col;
    for (const o of [0, 16]) { g.beginPath(); g.moveTo(ax + o - 9, -w * .5); g.lineTo(ax + o + 5, 0); g.lineTo(ax + o - 9, w * .5); g.stroke(); }
  }
  g.restore();
}
function paintPad(g, t) {
  const {cx, cy, r} = t;
  g.save();
  g.fillStyle = 'rgba(30,50,20,.22)'; g.beginPath(); g.arc(cx + 5, cy + 7, r + 10, 0, 7); g.fill();
  g.fillStyle = EDGE; g.beginPath(); g.arc(cx, cy, r + 10, 0, 7); g.fill();
  g.fillStyle = ASPH; g.beginPath(); g.arc(cx, cy, r + 2, 0, 7); g.fill();
  g.lineWidth = 7; g.strokeStyle = COL.blue; g.beginPath(); g.arc(cx, cy, r - 7, 0, 7); g.stroke();
  g.fillStyle = '#fff'; const h = r * .62, s = h * .22;
  g.fillRect(cx - h * .5, cy - h * .5, s, h); g.fillRect(cx + h * .5 - s, cy - h * .5, s, h); g.fillRect(cx - h * .5, cy - s / 2, h, s);
  g.restore();
}
const COMP = {};
function composeMap(lk, id, TT) {
  if (COMP[lk]) return COMP[lk];
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.drawImage(MAPIMG[id], 0, 0, W, H);
  const rws = Object.values(TT).filter(t => t.kind === 'rw');
  for (const t of rws) paintRunway(g, t, 0);
  for (const t of rws) paintRunway(g, t, 1);
  if (TT.blue) paintPad(g, TT.blue);
  return COMP[lk] = c;
}
const LAYOUTS = {};
// Runways for a level (lv >= 0), endless (-1) or the menu (-2, borrowing the newest level's layout).
function layoutKey(lv) { return lv >= 0 ? 'lv' + lv : 'endless'; }
function layoutOf(lv) {
  const lk = layoutKey(lv);
  if (LAYOUTS[lk]) return LAYOUTS[lk];
  const L = LEVELS[lv], id = L?.map || 'sunny';
  const cols = [...new Set((L ? L.types : R3).map(k => TYPES[k].c))];
  const order = ['red', 'orange', 'yellow', 'blue'].filter(c => cols.includes(c));
  const m = layMode(lv), seed = lv >= 0 ? 1009 + lv * 7919 : 4242;
  // if the rules are too tight for this background, loosen them step by step
  return LAYOUTS[lk] = layoutFor(id, order, m, seed) || layoutFor(id, order, {...m, lvl: 2}, seed + 1)
    || layoutFor(id, order, {lvl: 2, pair: null}, seed + 2) || layoutFor(null, order, {lvl: 2, pair: null}, seed + 3);
}

function loadMap(id) { return MAPLOAD[id] ||= load(MAPS[id].img).then(i => { MAPIMG[id] = i; }); }
// The menu shows the airport of the newest level you have reached, once its image is loaded.
const menuLv = () => { const lv = prog.unlocked - 1, id = LEVELS[lv]?.map; return id && MAPIMG[id] ? lv : -1; };
function useMap(lv) {
  const src = lv === -2 ? menuLv() : lv;
  mapId = LEVELS[src]?.map || 'sunny';
  T = layoutOf(src); lk = layoutKey(src);
  MAP = MAPIMG[mapId] ? composeMap(lk, mapId, T) : null;
}
function fresh(st, lv = -1) {
  useMap(st === 'menu' ? -2 : lv);
  const L = LEVELS[lv];
  return {
    st, demo: st === 'menu', lv, t: 0, planes: [], marks: [], landed: 0, score: 0, coins: 0, combo: 1, maxCombo: 1, lastLand: -99,
    spawnT: st === 'menu' ? .3 : 1.2, warned: {}, id: 0, spd: st === 'menu' ? 1 : settings.spd, wx: L ? L.wx : 'day', stage: 1,
    freeze: 0, coin2: 0, auto: {}, flash: 0, boltT: rnd(4, 9),
    clouds: [{x: 160, y: 90, k: 'cloud_l', v: 7}, {x: 820, y: 520, k: 'cloud_m', v: 9}, {x: 560, y: 10, k: 'cloud_s', v: 11}],
  };
}
const radius = p => IMG[p.k].width * TYPES[p.k].sc * .36;
const level = () => LEVELS[S.lv];
const dark = () => S.wx === 'night' || S.wx === 'storm' || S.wx === 'blizzard';
const snowy = () => S.wx === 'snow' || S.wx === 'blizzard';

// How hard things are right now.
function diff() {
  if (S.demo) return {types: [...BASIC, 'jet_orange'].filter(k => T[TYPES[k].c]), cap: 3, gap: rnd(2.5, 4), sp: 1, ex: 0};
  const L = level(), n = S.landed;
  if (L) {
    const k = Math.min(1, n / L.goal);
    return {types: L.types, cap: L.cap + Math.min(2, Math.floor(n / 8)), gap: L.gap[0] + (L.gap[1] - L.gap[0]) * k, sp: L.sp, ex: L.ex};
  }
  return {types: n < 6 ? BASIC : R3, cap: 3 + Math.floor(n / 6), gap: Math.max(2.4, 6.5 - n * .12), sp: 1 + Math.min(.3, n * .006), ex: n < 4 ? 0 : .2};
}

/* ---------- sound and vibration ---------- */
function audio() { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume?.(); } catch (e) {} }
function tone(f, d, type = 'sine', v = .05, f2) {
  if (!ac || !settings.sound || S?.demo) return;
  try {
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d);
  } catch (e) {}
}
const buzz = ms => { if (settings.vibrate && !S?.demo) try { navigator.vibrate?.(ms); } catch (e) {} };
const say = (txt, col, big) => fx.push({k: 'text', x: (V.x0 + V.x1) / 2, y: (V.y0 + V.y1) / 2 - (big ? 0 : 60), txt, t: 0, life: big ? 2.4 : 1.8, big, col});

/* ---------- game rules ---------- */
function queueSpawn(D) {
  const keys = D.types, tot = keys.reduce((s, k) => s + TYPES[k].w, 0);
  let r = Math.random() * tot, k = keys[0];
  for (const q of keys) { r -= TYPES[q].w; if (r <= 0) { k = q; break; } }
  for (let i = 0; i < 12; i++) {
    const side = Math.floor(Math.random() * 4);
    const [x, y] = side === 0 ? [rnd(V.x0 + 120, V.x1 - 120), V.y0 - 50] : side === 1 ? [V.x1 + 50, rnd(V.y0 + 90, V.y1 - 90)]
      : side === 2 ? [rnd(V.x0 + 120, V.x1 - 120), V.y1 + 50] : [V.x0 - 50, rnd(V.y0 + 90, V.y1 - 90)];
    if ([...S.planes, ...S.marks].some(p => Math.hypot(p.x - x, p.y - y) < 240)) continue;
    S.marks.push({x, y, k, ex: Math.random() < D.ex, a: angTo(x, y, rnd(V.x0 + 280, V.x1 - 280), rnd(V.y0 + 150, V.y1 - 150)), t: S.demo ? .01 : 2.2});
    return;
  }
}

// Menu demo and Autopilot: give an aircraft a smooth path to its own runway.
function autoPath(p) {
  const tg = T[TYPES[p.k].c];
  const ax = tg.kind === 'rw' ? tg.tx - tg.dx * 170 : tg.cx, ay = tg.kind === 'rw' ? tg.ty - tg.dy * 170 : tg.cy;
  const cx = p.x + Math.sin(p.a) * 220, cy = p.y - Math.cos(p.a) * 220;
  p.path = [];
  for (let i = 1; i <= 28; i++) {
    const s = i / 28, u = 1 - s;
    p.path.push({x: u * u * p.x + 2 * u * s * cx + s * s * ax, y: u * u * p.y + 2 * u * s * cy + s * s * ay});
  }
  p.path.push({x: tg.tx, y: tg.ty});
  p.lock = true;
}

function earn(c) { S.coins += c; prog.coins += c; prog.earned += c; saveProg(); }

function land(p) {
  p.st = 'land'; p.lt = 0; p.lock = false; p.path = [];
  // only landings during play count (not the menu demo, nor planes still landing after the goal)
  if (S.demo || S.st !== 'play') return;
  S.landed++;
  S.combo = S.t - S.lastLand < 8 ? S.combo + 1 : 1;
  S.maxCombo = Math.max(S.maxCombo, S.combo);
  S.lastLand = S.t;
  const m = SPDMUL[S.spd], ex = p.ex > 0;
  const pts = Math.round((10 * S.combo + (ex ? 25 : 0)) * m);
  const coins = Math.max(1, Math.round((3 + (ex ? 20 : 0)) * m * (S.coin2 > 0 ? 2 : 1)));
  S.score += pts; earn(coins);
  const word = ex ? 'Express!' : S.combo >= 5 ? 'Amazing!' : S.combo >= 3 ? 'Combo!' : pick(['Smooth!', 'Nice!', 'Touchdown!']);
  fx.push({k: 'text', x: p.x, y: p.y - 44, txt: `+${pts} ${word}`, t: 0, life: 1.6});
  fx.push({k: 'coin', x: p.x, y: p.y - 4, txt: `+${coins}`, t: 0, life: 1.6});
  fx.push({k: 'sparkle', x: p.x, y: p.y, t: 0, life: .7});
  if (S.combo >= 3 || ex) fx.push({k: 'confetti', x: p.x, y: p.y, t: 0, life: 1.3});
  tone(660, .14); setTimeout(() => tone(ex ? 1320 : 990, .22), 110); buzz(20);
  const L = level();
  if (L) {
    if (S.landed >= L.goal) {
      S.st = 'done'; drawing = null;
      say('Level complete!', '#59b84a', 1);
      tone(784, .2); setTimeout(() => tone(1047, .35), 180);
      const run = S; setTimeout(() => { if (S === run) finishLevel(); }, 1500);
    }
  } else {
    if (STARS.includes(S.landed)) say(`Star ${STARS.indexOf(S.landed) + 1} earned!`, '#59b84a', 1);
    const stg = Math.floor(S.landed / 10) + 1;
    if (stg !== S.stage) { S.stage = stg; S.wx = ENDLESS_WX[(stg - 1) % ENDLESS_WX.length]; say(`Stage ${stg}: ${WXNAME[S.wx]}`, '#3aa0ff'); }
  }
}

function crash(a, b) {
  S.st = 'over';
  drawing = null;
  fx.push({k: 'boom', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, t: 0, life: 1.6});
  shake = .6;
  tone(180, .8, 'sawtooth', .08, 40); buzz([120, 60, 220]);
  const newBest = saveRun(), run = S;
  setTimeout(() => { if (S === run) showOver(newBest); }, 1300);
}

// Auto-avoid: spend one shield to steer two planes apart.
function avoid(a, b) {
  prog.inv.shield--; saveProg();
  for (const [p, o] of [[a, b], [b, a]]) {
    p.ghost = 3;
    if (!p.lock) { p.path = []; p.avoid = angTo(o.x, o.y, p.x, p.y); if (drawing?.id === p.id) drawing = null; }
  }
  fx.push({k: 'text', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 - 50, txt: 'Auto-avoid!', t: 0, life: 1.6, col: ITEMS.shield.col});
  tone(1200, .12, 'triangle', .05, 600); buzz(40);
}

function saveRun() {
  const endless = S.lv < 0, newBest = endless && S.score > rec.best && S.score > 0;
  rec.games++; rec.total += S.landed;
  rec.bestCombo = Math.max(rec.bestCombo, S.landed ? S.maxCombo : 0);
  if (endless) {
    rec.best = Math.max(rec.best, S.score);
    rec.mostLanded = Math.max(rec.mostLanded, S.landed);
    rec.stars = Math.max(rec.stars, starCount(S.landed));
    const d = new Date();
    rec.top.push({s: S.score, l: S.landed, d: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`});
    rec.top.sort((x, y) => y.s - x.s || y.l - x.l);
    rec.top = rec.top.slice(0, 5);
  }
  store.set('runwayRush.records', rec);
  return newBest;
}

function finishLevel() {
  const i = S.lv, L = LEVELS[i];
  const st = 1 + (S.score >= L.s2) + (S.score >= L.s3), first = !prog.cleared[i];
  const fromLandings = S.coins, reward = 15 + 10 * st + (first ? 50 : 0);
  earn(reward);
  prog.cleared[i] = true;
  prog.stars[i] = Math.max(prog.stars[i] || 0, st);
  prog.unlocked = Math.max(prog.unlocked, Math.min(LEVELS.length, i + 2));
  saveProg(); saveRun();
  $('dt').textContent = `Level ${i + 1} complete!`;
  $('dstars').innerHTML = starsHtml(st);
  $('ds').innerHTML = `Score <b>${S.score}</b> · <i class="coin"></i> <b>+${S.coins}</b> coins` +
    `<small>${fromLandings} from landings, ${reward} level reward${first ? ' with first-time bonus' : ''}</small>` +
    (st < 3 ? `<small>Next star at ${st === 1 ? L.s2 : L.s3} points</small>` : '');
  $('dnext').textContent = i + 1 < LEVELS.length ? 'Next level' : 'Play endless';
  panel('done');
}

function update(dt) {
  S.t += dt;
  const live = S.demo || S.st === 'play', fz = S.freeze > 0, D = diff();
  if (fz) S.freeze = Math.max(0, S.freeze - dt);
  if (S.coin2 > 0) S.coin2 = Math.max(0, S.coin2 - dt);
  for (const c in S.auto) if ((S.auto[c] -= dt) <= 0) delete S.auto[c];
  if (S.wx === 'storm' && !S.demo && (S.boltT -= dt) <= 0) {
    S.flash = 1; S.boltT = rnd(5, 11);
    setTimeout(() => tone(70, 1.4, 'sawtooth', .04, 30), 250);
  }

  const flying = S.planes.filter(p => p.st === 'air').length;
  if (live && !fz) {
    S.spawnT -= dt;
    if (!flying && !S.marks.length && S.spawnT > 1) S.spawnT = 1;
    if (S.spawnT <= 0) {
      if (flying + S.marks.length < D.cap) queueSpawn(D);
      S.spawnT = S.demo ? D.gap : D.gap * rnd(.8, 1.2);
    }
    for (const m of S.marks) if ((m.t -= dt) <= 0) {
      S.planes.push({id: ++S.id, k: m.k, x: m.x, y: m.y, a: m.a, path: [], lock: false, st: 'air', alt: 1, lt: 0, in: false, al: 1,
        ex: m.ex ? EXPRESS_T : 0, exMax: EXPRESS_T, fast: m.ex ? 1.12 : 1, ghost: 0});
      tone(m.ex ? 1175 : 880, .08, 'triangle', .03);
    }
    S.marks = S.marks.filter(m => m.t > 0);
  }

  for (const p of S.planes) {
    const ty = TYPES[p.k];
    if (p.st === 'air') {
      if (fz) continue;
      if (p.ghost > 0) p.ghost = Math.max(0, p.ghost - dt);
      if (p.ex > 0 && (p.ex -= dt) <= 0) { p.ex = 0; fx.push({k: 'text', x: p.x, y: p.y - 44, txt: 'Express missed', t: 0, life: 1.4, col: '#8a94a6'}); }
      const auto = S.demo || S.auto[ty.c] > 0;
      if (auto && !p.lock && drawing?.id !== p.id && p.x > V.x0 + 60 && p.x < V.x1 - 60 && p.y > V.y0 + 60 && p.y < V.y1 - 60) { autoPath(p); p.ap = true; }
      let rem = ty.sp * D.sp * p.fast * dt;
      // drop path points just behind the aircraft so it never loops back
      while (p.path.length > 1) {
        const q = p.path[0], vx = q.x - p.x, vy = q.y - p.y;
        if (Math.hypot(vx, vy) < 25 && vx * Math.sin(p.a) - vy * Math.cos(p.a) < 0) p.path.shift(); else break;
      }
      if (p.path.length) {
        while (rem > 0 && p.path.length) {
          const q = p.path[0], d = Math.hypot(q.x - p.x, q.y - p.y);
          if (d <= rem) { p.x = q.x; p.y = q.y; rem -= d; p.path.shift(); }
          else { p.x += (q.x - p.x) / d * rem; p.y += (q.y - p.y) / d * rem; rem = 0; }
        }
        if (p.path.length) p.a = lerpA(p.a, angTo(p.x, p.y, p.path[0].x, p.path[0].y), Math.min(1, dt * 8));
        else if (p.lock) land(p);
      } else {
        if (p.ghost > 0 && p.avoid != null) p.a = turnTo(p.a, p.avoid, 2.5 * dt); else p.avoid = null;
        p.x += Math.sin(p.a) * rem; p.y -= Math.cos(p.a) * rem;
        const m = 30, inside = p.x > V.x0 + m && p.x < V.x1 - m && p.y > V.y0 + m && p.y < V.y1 - m;
        if (inside) p.in = true;
        if (p.in && !inside) p.a = turnTo(p.a, angTo(p.x, p.y, (V.x0 + V.x1) / 2, (V.y0 + V.y1) / 2), 1.6 * dt);
      }
    } else if (p.st === 'land') {
      p.lt += dt;
      const tg = T[ty.c];
      if (tg.kind === 'rw') {
        p.a = lerpA(p.a, Math.atan2(tg.dx, -tg.dy), Math.min(1, dt * 6));
        const v = ty.sp * 1.1 * Math.max(0, 1 - p.lt / 2.4);
        p.x += Math.sin(p.a) * v * dt; p.y -= Math.cos(p.a) * v * dt;
        if (!p.puff && p.lt > .7) { p.puff = 1; fx.push({k: 'smoke', x: p.x, y: p.y, t: 0, life: .9}); }
      } else {
        const k = Math.min(1, dt * 3);
        p.x += (tg.cx - p.x) * k; p.y += (tg.cy - p.y) * k; p.a += dt * .6 * (1 - p.lt / 3);
      }
      p.alt = Math.max(0, 1 - p.lt / .7);
      p.al = p.lt > 2.2 ? Math.max(0, 1 - (p.lt - 2.2) / .8) : 1;
      if (p.lt > 3) p.st = 'gone';
    }
  }
  S.planes = S.planes.filter(p => p.st !== 'gone');
  if (S.demo || S.st !== 'play') return;

  // separation
  const air = S.planes.filter(p => p.st === 'air'), now = {};
  air.forEach(p => p.warn = false);
  for (let i = 0; i < air.length; i++) for (let j = i + 1; j < air.length; j++) {
    const a = air[i], b = air[j];
    // planes flown by the autopilot keep clear of each other
    if (a.ghost > 0 || b.ghost > 0 || (a.ap && b.ap)) continue;
    const d = Math.hypot(a.x - b.x, a.y - b.y), rr = radius(a) + radius(b);
    if (d < rr * 1.25 && prog.inv.shield > 0) { avoid(a, b); continue; }
    if (d < rr * .8) { crash(a, b); return; }
    if (d < rr * 2.1) {
      a.warn = b.warn = true;
      const key = a.id + '-' + b.id;
      now[key] = {x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 - 36};
      if (!S.warned[key]) { S.combo = 1; tone(520, .18, 'square', .03); setTimeout(() => tone(520, .18, 'square', .03), 220); buzz(60); }
    }
  }
  S.warned = now;
}

/* ---------- drawing ---------- */
function sprite(img, x, y, a, sc, al = 1) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.globalAlpha = al;
  ctx.drawImage(img, -img.width * sc / 2, -img.height * sc / 2, img.width * sc, img.height * sc);
  ctx.restore();
}
function silhouette(img) {
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const g = c.getContext('2d'); g.drawImage(img, 0, 0);
  g.globalCompositeOperation = 'source-in'; g.fillStyle = '#1d3b1a'; g.fillRect(0, 0, c.width, c.height);
  return c;
}
function pill(x, y, txt, size, col) {
  ctx.font = `700 ${size}px Fredoka, sans-serif`;
  const w = ctx.measureText(txt).width + size * 1.4, h = size * 1.8;
  ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x - w / 2, y - h / 2, w, h, h / 2) : ctx.rect(x - w / 2, y - h / 2, w, h);
  ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = col; ctx.stroke();
  ctx.fillStyle = col; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(txt, x, y + 1);
}
function coinDot(x, y, r) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = '#ffc928'; ctx.fill();
  ctx.lineWidth = r * .28; ctx.strokeStyle = '#e09400'; ctx.stroke();
  ctx.beginPath(); ctx.arc(x - r * .25, y - r * .25, r * .3, 0, 7); ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.fill();
}

// Runway and helipad lights for dark weather, drawn once per map.
function glow(g, x, y, rgb, r) {
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, `rgba(${rgb},1)`); gr.addColorStop(.35, `rgba(${rgb},.55)`); gr.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r);
}
function lightsFor(id, TT) {
  if (LIGHTS[id]) return LIGHTS[id];
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  for (const k in TT) {
    const tg = TT[k];
    if (tg.kind === 'rw') {
      const nx = -tg.dy, ny = tg.dx;
      for (let s = -tg.L; s <= tg.L + 1; s += 26) for (const side of [-1, 1])
        glow(g, tg.cx + tg.dx * s + nx * side * (tg.w + 4), tg.cy + tg.dy * s + ny * side * (tg.w + 4), '255,226,150', 9);
      for (let u = -tg.w; u <= tg.w; u += 9) {
        glow(g, tg.cx - tg.dx * (tg.L + 4) + nx * u, tg.cy - tg.dy * (tg.L + 4) + ny * u, '120,255,140', 8);
        glow(g, tg.cx + tg.dx * (tg.L + 4) + nx * u, tg.cy + tg.dy * (tg.L + 4) + ny * u, '255,90,80', 8);
      }
      glow(g, tg.tx, tg.ty, '255,255,255', 30);
    } else {
      for (let i = 0; i < 14; i++) glow(g, tg.cx + Math.cos(i / 14 * 6.283) * (tg.r + 6), tg.cy + Math.sin(i / 14 * 6.283) * (tg.r + 6), '110,190,255', 9);
      glow(g, tg.cx, tg.cy, '200,230,255', 40);
    }
  }
  return LIGHTS[id] = c;
}

function drawTarget(c, now) {
  const tg = T[c], col = COL[c], pulse = .22 + .14 * Math.sin(now / 160);
  ctx.save();
  ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineWidth = 5;
  if (tg.kind === 'rw') {
    ctx.translate(tg.cx, tg.cy); ctx.rotate(Math.atan2(tg.dy, tg.dx));
    ctx.globalAlpha = pulse; ctx.fillRect(-tg.L - 6, -tg.w - 6, 2 * tg.L + 12, 2 * tg.w + 12);
    ctx.globalAlpha = .9; ctx.strokeRect(-tg.L - 6, -tg.w - 6, 2 * tg.L + 12, 2 * tg.w + 12);
  } else {
    ctx.globalAlpha = pulse; ctx.beginPath(); ctx.arc(tg.cx, tg.cy, tg.r + 10, 0, 7); ctx.fill();
    ctx.globalAlpha = .9; ctx.stroke();
  }
  ctx.restore();
  ctx.save(); ctx.globalAlpha = .8 + .2 * Math.sin(now / 160);
  ctx.beginPath(); ctx.arc(tg.tx, tg.ty, 12 + 4 * Math.sin(now / 160), 0, 7);
  ctx.lineWidth = 4; ctx.strokeStyle = '#fff'; ctx.stroke(); ctx.restore();
}

function drawPath(p) {
  const col = COL[TYPES[p.k].c], pts = [{x: p.x, y: p.y}, ...p.path];
  // dots are placed from the end of the path backwards, so they stay put on the ground
  let carry = 0;
  for (let i = pts.length - 1; i > 0; i--) {
    const a = pts[i], b = pts[i - 1], len = Math.hypot(a.x - b.x, a.y - b.y);
    let s = carry;
    while (s < len) {
      const k = s / len, x = a.x + (b.x - a.x) * k, y = a.y + (b.y - a.y) * k;
      if (Math.hypot(x - p.x, y - p.y) > 22) {
        ctx.beginPath(); ctx.arc(x, y, 5, 0, 7); ctx.fillStyle = '#fff'; ctx.fill();
        ctx.beginPath(); ctx.arc(x, y, 3.4, 0, 7); ctx.fillStyle = col; ctx.fill();
      }
      s += 14;
    }
    carry = s - len;
  }
  if (p.lock) {
    const e = pts[pts.length - 1];
    ctx.beginPath(); ctx.arc(e.x, e.y, 9, 0, 7); ctx.fillStyle = col; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#fff'; ctx.stroke();
  }
}

function drawPlane(p, now) {
  const ty = TYPES[p.k], img = IMG[p.k], sc = ty.sc * (.8 + .2 * p.alt), off = 3 + 16 * p.alt;
  const al = p.al * (p.ghost > 0 ? .55 + .25 * Math.sin(now / 70) : 1);
  sprite(SH[p.k], p.x + off, p.y + off, p.a, sc, (dark() ? .12 : .22) * p.al);
  sprite(img, p.x, p.y, p.a, sc, al);
  if (dark() && p.st === 'air') {
    // navigation lights: red on the left wingtip, green on the right, white strobe on the tail
    const r = radius(p) * 1.05, c = Math.cos(p.a), s = Math.sin(p.a);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    glow(ctx, p.x - c * r, p.y - s * r, '255,70,60', 8);
    glow(ctx, p.x + c * r, p.y + s * r, '80,255,110', 8);
    if (Math.sin(now / 140 + p.id) > .7) glow(ctx, p.x - s * r * .9, p.y + c * r * .9, '255,255,255', 12);
    ctx.restore();
  }
}
// Rings and badges drawn above fog, so the player can always see them.
function drawBadges(p, now) {
  if (p.warn) {
    const r = radius(p) * 2.3;
    sprite(IMG.ring_warn, p.x, p.y, now / 900, r / IMG.ring_warn.width * 2 * (1 + .05 * Math.sin(now / 90)));
  }
  if (p.ex > 0) {
    const r = radius(p) * 1.75, late = p.ex < 8;
    ctx.save(); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.stroke();
    ctx.beginPath(); ctx.arc(p.x, p.y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p.ex / p.exMax);
    ctx.lineWidth = 4.5; ctx.strokeStyle = late && Math.sin(now / 90) > 0 ? '#ff5a4a' : '#ffb400'; ctx.stroke();
    ctx.restore();
    coinDot(p.x + r * .72, p.y - r * .72, 8);
  }
  if (p.ghost > 0) {
    ctx.save(); ctx.globalAlpha = Math.min(1, p.ghost);
    ctx.beginPath(); ctx.arc(p.x, p.y, radius(p) * 1.55, 0, 7);
    ctx.fillStyle = 'rgba(58,160,255,.16)'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(58,160,255,.85)'; ctx.stroke();
    ctx.restore();
  }
}

function drawFog(rgb = '236,241,246', veil = 'rgba(232,238,244,.2)') {
  for (const f of FOG) {
    const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r);
    g.addColorStop(0, `rgba(${rgb},.94)`); g.addColorStop(.55, `rgba(${rgb},.75)`); g.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = g; ctx.fillRect(f.x - f.r, f.y - f.r, f.r * 2, f.r * 2);
  }
  ctx.fillStyle = veil; ctx.fillRect(0, 0, W, H);
}
function drawSand() {
  ctx.save(); ctx.strokeStyle = 'rgba(255,236,196,.55)'; ctx.lineWidth = 1.4; ctx.beginPath();
  for (const d of RAIN) { ctx.moveTo(d.x, d.y); ctx.lineTo(d.x + 26, d.y + 3); }
  ctx.stroke(); ctx.restore();
}
function drawRain() {
  ctx.save(); ctx.strokeStyle = 'rgba(225,238,255,.5)'; ctx.lineWidth = 1.6; ctx.beginPath();
  for (const d of RAIN) { ctx.moveTo(d.x, d.y); ctx.lineTo(d.x - 5, d.y + 18); }
  ctx.stroke(); ctx.restore();
}
function drawSnow(now) {
  ctx.save(); ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.beginPath();
  for (const f of SNOW) { const x = f.x + Math.sin(now / 900 + f.ph) * 12; ctx.moveTo(x + f.r, f.y); ctx.arc(x, f.y, f.r, 0, 7); }
  ctx.fill(); ctx.restore();
}
function stepWeather(dt) {
  const k = S.wx === 'blizzard' ? 2.4 : 1;
  for (const f of SNOW) {
    f.y += 38 * f.v * k * dt; f.x += (S.wx === 'blizzard' ? -70 : -8) * f.v * dt;
    if (f.y > V.y1 + 10) { f.y = V.y0 - 10; f.x = rnd(V.x0, V.x1 + 150); }
    if (f.x < V.x0 - 20) f.x = V.x1 + 10;
  }
  const fv = S.wx === 'sand' ? 4 : 1;
  for (const f of FOG) { f.x += f.v * fv * dt; if (f.x - f.r > W) { f.x = -f.r; f.y = rnd(0, H); } }
  if (S.wx === 'sand') for (const d of RAIN) {
    d.x += 560 * d.v * dt; d.y += 50 * d.v * dt;
    if (d.x > V.x1 + 30 || d.y > V.y1 + 10) { d.x = V.x0 - 40 - rnd(0, 120); d.y = rnd(V.y0 - 20, V.y1); }
  } else for (const d of RAIN) {
    d.y += 640 * d.v * dt; d.x -= 170 * d.v * dt;
    if (d.y > V.y1 + 20) { d.y = V.y0 - 20 - rnd(0, 40); d.x = rnd(V.x0, V.x1 + 200); }
  }
  S.flash = Math.max(0, S.flash - dt * 2.5);
}

function render(now) {
  const sx = shake > 0 ? rnd(-1, 1) * shake * 14 : 0, sy = shake > 0 ? rnd(-1, 1) * shake * 14 : 0;
  const k = scale * dpr, wx = S.wx;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = '#7cc95a'; ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.setTransform(k, 0, 0, k, (ox + sx * scale) * dpr, (oy + sy * scale) * dpr);
  ctx.drawImage(MAP, 0, 0, W, H);
  // weather tint over the ground
  if (wx === 'dusk') { ctx.fillStyle = 'rgba(255,105,40,.2)'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = 'rgba(70,20,90,.14)'; ctx.fillRect(0, 0, W, H); }
  if (wx === 'rain') { ctx.fillStyle = 'rgba(40,62,96,.26)'; ctx.fillRect(0, 0, W, H); }
  if (wx === 'snow') { ctx.fillStyle = 'rgba(235,242,255,.14)'; ctx.fillRect(0, 0, W, H); }
  if (wx === 'sand') { ctx.fillStyle = 'rgba(200,130,50,.2)'; ctx.fillRect(0, 0, W, H); }
  if (dark()) {
    ctx.fillStyle = wx === 'night' ? 'rgba(8,16,50,.64)' : wx === 'blizzard' ? 'rgba(20,30,62,.55)' : 'rgba(16,24,48,.58)'; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .85 + .15 * Math.sin(now / 400);
    ctx.drawImage(lightsFor(lk, T), 0, 0); ctx.restore();
  }
  const dp = drawing && S.planes.find(p => p.id === drawing.id);
  if (dp) drawTarget(TYPES[dp.k].c, now);
  for (const c of S.clouds) sprite(SH[c.k], c.x + 90, c.y + 110, 0, 1, dark() ? .05 : .1);
  S.planes.filter(p => p.st === 'land').forEach(p => drawPlane(p, now));
  const air = S.planes.filter(p => p.st === 'air');
  air.forEach(p => drawPlane(p, now));
  for (const c of S.clouds) sprite(IMG[c.k], c.x, c.y, 0, 1, dark() ? .35 : .9);
  if (wx === 'fog') drawFog();
  if (wx === 'sand') drawFog('226,180,112', 'rgba(214,160,86,.22)');
  if (!S.demo) air.filter(p => p.path.length || p.lock).forEach(drawPath);
  air.forEach(p => drawBadges(p, now));
  for (const w of Object.values(S.warned)) sprite(IMG.warning, w.x, w.y - 10, 0, .42 + .04 * Math.sin(now / 90));
  if (wx === 'rain' || wx === 'storm') drawRain();
  if (snowy()) drawSnow(now);
  if (wx === 'sand') drawSand();
  if (drawing?.last && dp) {
    const q = drawing.last;
    ctx.save(); ctx.globalAlpha = .45; ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(q.x, q.y, 20, 0, 7); ctx.fill();
    ctx.globalAlpha = .7; ctx.lineWidth = 3; ctx.strokeStyle = '#fff'; ctx.beginPath(); ctx.arc(q.x, q.y, 28, 0, 7); ctx.stroke(); ctx.restore();
  }
  for (const m of S.marks) {
    const x = clamp(m.x, V.x0 + 40, V.x1 - 40), y = clamp(m.y, V.y0 + 40, V.y1 - 40), col = COL[TYPES[m.k].c], s = 1 + .08 * Math.sin(now / 120);
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.beginPath(); ctx.arc(0, 0, 27, 0, 7); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = col; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 33, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (m.t / 2.2)); ctx.strokeStyle = m.ex ? '#ffb400' : col; ctx.lineWidth = m.ex ? 5 : 3; ctx.stroke();
    ctx.restore();
    sprite(IMG[m.k], x, y, m.a, 34 / IMG[m.k].height);
    if (m.ex) coinDot(x + 22, y - 22, 8);
  }
  for (const f of fx) {
    const k = f.t / f.life;
    if (f.k === 'text') {
      ctx.save(); ctx.globalAlpha = k > .75 ? (1 - k) * 4 : 1;
      pill(f.x, f.y - k * 30, f.txt, (f.big ? 34 : 22) * settings.fs, f.col || (f.big ? '#59b84a' : '#ff8a3d')); ctx.restore();
    } else if (f.k === 'coin') {
      ctx.save(); ctx.globalAlpha = k > .75 ? (1 - k) * 4 : 1;
      const y = f.y - k * 24;
      const z = settings.fs;
      pill(f.x + 10 * z, y, f.txt, 18 * z, '#d48a00'); coinDot(f.x - 22 * z, y, 10 * z); ctx.restore();
    } else if (f.k === 'sparkle') sprite(IMG.sparkle, f.x, f.y, k, .4 + k * .5, 1 - k);
    else if (f.k === 'confetti') sprite(IMG.confetti, f.x, f.y - k * 20, 0, .6 + k * .5, 1 - k * k);
    else if (f.k === 'smoke') sprite(IMG[k < .33 ? 'smoke_1' : k < .66 ? 'smoke_2' : 'smoke_3'], f.x, f.y, 0, .45 + k * .2, 1 - k);
    else if (f.k === 'boom') {
      ctx.save(); ctx.globalAlpha = Math.max(0, .9 - k * 2); ctx.fillStyle = '#fff7d6';
      ctx.beginPath(); ctx.arc(f.x, f.y, 40 + k * 160, 0, 7); ctx.fill(); ctx.restore();
      sprite(IMG.smoke_3, f.x, f.y, k, 1 + k * 1.4, 1 - k * .8);
      sprite(IMG.confetti, f.x, f.y, 0, 1 + k, 1 - k);
    }
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (S.freeze > 0) { ctx.fillStyle = `rgba(160,225,255,${.22 * Math.min(1, S.freeze)})`; ctx.fillRect(0, 0, cv.width, cv.height); }
  if (S.flash > 0) { ctx.fillStyle = `rgba(235,240,255,${S.flash * .55})`; ctx.fillRect(0, 0, cv.width, cv.height); }
}

/* ---------- screens ---------- */
const PANELS = ['menu', 'help', 'levels', 'brief', 'shop', 'settings', 'records', 'paused', 'over', 'done', 'bye'];
let back = 'menu', shopBack = 'menu', briefLv = 0;
function panel(id) {
  for (const p of PANELS) $(p).hidden = p !== id;
  $('autopick').hidden = true;
  stage.dataset.mode = S.st;
  for (const w of document.querySelectorAll('.wv')) w.textContent = prog.coins;
  if (id === 'settings') renderSettings();
  if (id === 'records') renderRecords();
  if (id === 'levels') renderLevels();
  if (id === 'shop') renderShop();
  const first = id && $(id).querySelector('button:not(:disabled)');
  if (first && matchMedia('(hover: hover)').matches) first.focus({preventScroll: true});
}
const starsHtml = (n, of = 3) => Array.from({length: of}, (_, i) => `<span class="${i < n ? 'on' : ''}">★</span>`).join('');
function hud() {
  const L = level();
  $('landed').textContent = L ? `${S.landed}/${L.goal}` : S.landed;
  $('combo').textContent = `Combo ×${S.combo} · ${S.score} pts`;
  $('combo').classList.toggle('hot', S.combo >= 3);
  $('coins').textContent = prog.coins;
  $('lvname').textContent = L ? `${S.lv + 1} · ${L.name}` : `Endless · stage ${S.stage}`;
  $('prog').style.width = Math.min(100, L ? S.landed / L.goal * 100 : S.landed / STARS[2] * 100) + '%';
  const st = L ? starsHtml((S.landed >= L.goal) + (S.score >= L.s2) + (S.score >= L.s3)) : starsHtml(starCount(S.landed));
  if ($('stars').innerHTML !== st) $('stars').innerHTML = st;
  $('spd').textContent = spdLabel(S.spd);
  $('spd').classList.toggle('on', S.spd !== 1);
  $('spd').setAttribute('aria-label', `Game speed ${spdLabel(S.spd)}. Tap to change.`);
  const ef = [];
  if (S.freeze > 0) ef.push(`Frozen ${Math.ceil(S.freeze)}s`);
  for (const c in S.auto) ef.push(`${CNAME[c]} autopilot ${Math.ceil(S.auto[c])}s`);
  if (S.coin2 > 0) ef.push(`Double coins ${Math.ceil(S.coin2)}s`);
  const et = ef.join(' · ');
  $('effects').hidden = !et;
  if ($('effects').textContent !== et) $('effects').textContent = et;
  renderItems();
}
function showOver(newBest) {
  const L = level();
  $('ot').textContent = newBest ? 'New best score!' : 'Mid-air collision!';
  $('ostars').innerHTML = L ? '' : starsHtml(starCount(S.landed));
  $('os').innerHTML = (L ? `Level ${S.lv + 1} ended after ${S.landed} of ${L.goal} landings.` : `You landed ${S.landed} aircraft and scored ${S.score} points.`) +
    (S.coins ? ` You keep the <i class="coin"></i> ${S.coins} coins you earned.` : '');
  $('again').textContent = L ? 'Retry' : 'Play again';
  $('omenu').textContent = L ? 'Levels' : 'Main menu';
  panel('over');
}
function toMenu() {
  S = fresh('menu'); fx = []; drawing = null;
  panel('menu');
}
async function startLevel(lv) {
  audio();
  const id = LEVELS[lv]?.map || 'sunny';
  if (!MAPIMG[id]) {
    $('bgo').textContent = 'Loading airport…';
    try { await loadMap(id); } catch (e) { $('bgo').textContent = 'Could not load. Tap to retry'; return; }
    $('bgo').textContent = 'Start';
  }
  S = fresh('play', lv); fx = []; drawing = null;
  panel(null);
  tryLandscape();
  const L = level();
  say(L ? `Level ${lv + 1}: ${L.name}` : 'Endless', '#3aa0ff', 1);
  if (L) { const run = S; setTimeout(() => { if (S === run) say(`Land ${L.goal} aircraft`, '#ff8a3d'); }, 900); }
}
function pause(on) {
  if (!S) return;
  if (on && S.st === 'play') { S.st = 'pause'; drawing = null; panel('paused'); resize(); }
  else if (!on && S.st === 'pause' && !rotateNeeded()) { S.st = 'play'; panel(null); }
}

/* levels */
function renderLevels() {
  let html = '', i = 0;
  while (i < LEVELS.length) {
    const id = LEVELS[i].map, first = i;
    let tiles = '', got = 0, n = 0;
    for (; i < LEVELS.length && LEVELS[i].map === id; i++, n++) {
      const L = LEVELS[i], open = i < prog.unlocked, st = prog.stars[i] || 0;
      got += st;
      tiles += `<button class="tile${open ? '' : ' locked'}${prog.cleared[i] ? ' clear' : ''}" data-lv="${i}" ${open ? '' : 'disabled'} aria-label="Level ${i + 1}, ${L.name}${open ? `, ${st} stars` : ', locked'}">
        <b>${open ? i + 1 : ICON.lock}</b><span>${L.name}</span><em>${WXNAME[L.wx]}</em><i class="stars">${starsHtml(st)}</i></button>`;
    }
    const open = first < prog.unlocked;
    html += `<div class="ahead${open ? '' : ' locked'}"><b>${MAPS[id].name}</b><span>${open ? `<span class="stars"><span class="on">★</span></span> ${got} / ${n * 3}` : `Unlocks after level ${first}`}</span></div>${tiles}`;
  }
  const total = prog.stars.reduce((a, b) => a + (b || 0), 0);
  $('lvgrid').innerHTML = html + `<button class="tile endless" data-lv="-1"><b>∞</b><span>Endless</span><em>Sunny Isle · best ${rec.best} pts · ${rec.mostLanded} landed</em></button>`;
  $('lvstars').textContent = `${total} / ${LEVELS.length * 3}`;
}
$('lvgrid').addEventListener('click', e => { const b = e.target.closest('.tile'); if (b && !b.disabled) openBrief(+b.dataset.lv); });
function openBrief(lv) {
  briefLv = lv;
  const L = LEVELS[lv];
  $('bk').textContent = L ? `${MAPS[L.map].name} · Level ${lv + 1} of ${LEVELS.length}` : 'Sunny Isle · Endless mode';
  $('bt').textContent = L ? L.name : 'Endless';
  $('btip').textContent = L ? L.tip : 'Traffic keeps growing and the weather changes every 10 landings. How long can you last?';
  const cols = [...new Set((L ? L.types : R3).map(k => TYPES[k].c))];
  $('bchips').innerHTML = (L ? [WXNAME[L.wx], `Up to ${L.cap + 2} planes at once`, L.ex ? 'Express flights' : '']
    : ['All weather', 'Stars at 20, 40 and 60 landings']).filter(Boolean).map(t => `<span>${t}</span>`).join('') +
    cols.map(c => `<span class="dot" style="--c:${COL[c]}">${CNAME[c]}</span>`).join('');
  $('bgoals').innerHTML = L ? `<div><i class="stars">${starsHtml(1)}</i>Land ${L.goal}</div><div><i class="stars">${starsHtml(2)}</i>${L.s2} pts</div><div><i class="stars">${starsHtml(3)}</i>${L.s3} pts</div>` : '';
  $('bgoals').hidden = !L;
  const inv = Object.keys(ITEMS).filter(k => prog.inv[k] > 0);
  $('binv').innerHTML = inv.length ? '<span>Your bonuses</span>' + inv.map(k => `<span class="mini" style="--c:${ITEMS[k].col}" title="${ITEMS[k].name}">${ICON[k]}${prog.inv[k]}</span>`).join('')
    : '<span>No bonuses yet. Buy some in the shop.</span>';
  panel('brief');
}

/* shop */
function renderShop() {
  $('shoplist').innerHTML = Object.entries(ITEMS).map(([k, it]) => `<div class="shopitem">
    <i class="ico" style="--c:${it.col}">${ICON[k]}</i>
    <span><b>${it.name}</b><small>${it.desc}</small><em>You have ${prog.inv[k]}</em></span>
    <button class="btn sm go buy" data-k="${k}" ${prog.coins < it.price ? 'disabled' : ''} aria-label="Buy ${it.name} for ${it.price} coins"><i class="coin"></i>${it.price}</button></div>`).join('');
}
$('shoplist').addEventListener('click', e => {
  const b = e.target.closest('.buy'); if (!b || b.disabled) return;
  const k = b.dataset.k, it = ITEMS[k];
  if (prog.coins < it.price) return;
  prog.coins -= it.price; prog.inv[k]++; saveProg();
  audio(); tone(988, .08, 'triangle', .04); setTimeout(() => tone(1319, .12, 'triangle', .04), 80);
  panel('shop');
  $('shopnote').textContent = `Bought ${it.name}. You now have ${prog.inv[k]}.`;
});
function openShop(from) { shopBack = from; $('shopnote').textContent = ''; panel('shop'); }

/* bonuses during play */
let itemSig = '';
function renderItems() {
  const sig = JSON.stringify(prog.inv);
  if (sig === itemSig) return;
  itemSig = sig;
  $('items').innerHTML = Object.entries(ITEMS).map(([k, it]) => {
    const n = prog.inv[k], label = k === 'shield' ? (n ? `${it.name}, ${n} left, works by itself` : `${it.name}, none left`) : `${it.name}, ${n} left`;
    return `<button class="item" data-k="${k}" style="--c:${it.col}" ${n ? '' : 'disabled'} aria-label="${label}" title="${it.name}">${ICON[k]}<b>${n}</b>${k === 'shield' && n ? '<em>auto</em>' : ''}</button>`;
  }).join('');
}
$('items').addEventListener('click', e => { const b = e.target.closest('.item'); if (b && !b.disabled) useItem(b.dataset.k); });
function useItem(k, c) {
  if (!S || S.st !== 'play' || prog.inv[k] <= 0) return;
  audio();
  if (k === 'shield') { say('Auto-avoid is ready. It works by itself.', ITEMS.shield.col); return; }
  if (k === 'auto' && !c) {
    const cols = [...new Set(diff().types.map(t => TYPES[t].c))];
    $('autopick').innerHTML = '<span>Autopilot for</span>' + cols.map(q => `<button data-c="${q}" style="--c:${COL[q]}">${CNAME[q]}</button>`).join('');
    $('autopick').hidden = !$('autopick').hidden;
    return;
  }
  prog.inv[k]--; saveProg();
  if (k === 'auto') { S.auto[c] = 20; $('autopick').hidden = true; say(`${CNAME[c]} planes on autopilot`, COL[c]); }
  if (k === 'freeze') { S.freeze = 6; say('Time freeze!', ITEMS.freeze.col); }
  if (k === 'coin2') { S.coin2 = 30; say('Double coins!', ITEMS.coin2.col); }
  tone(880, .1, 'triangle', .05, 1760); buzz(30);
  hud();
}
$('autopick').addEventListener('click', e => { const b = e.target.closest('button'); if (b) useItem('auto', b.dataset.c); });

/* speed */
$('spd').onclick = () => {
  if (!S || S.demo) return;
  S.spd = SPEEDS[(SPEEDS.indexOf(S.spd) + 1) % SPEEDS.length];
  settings.spd = S.spd; store.set('runwayRush.settings', settings);
  say(`Speed ${spdLabel(S.spd)} · points and coins ×${SPDMUL[S.spd]}`, '#26324a');
  hud();
};

/* settings */
function renderSettings() {
  for (const k of ['sound', 'vibrate', 'full']) $('set-' + k).setAttribute('aria-pressed', settings[k]);
  for (const b of document.querySelectorAll('#fontsize button')) b.setAttribute('aria-pressed', +b.dataset.f === settings.fs);
  for (const b of document.querySelectorAll('#btnsize button')) b.setAttribute('aria-pressed', +b.dataset.v === settings.bs);
  for (const b of document.querySelectorAll('#btnopac button')) b.setAttribute('aria-pressed', +b.dataset.v === settings.bo);
  $('fullnote').textContent = canFull() ? 'Hides the browser bars so swipes stay in the game' : standalone() ? 'The installed app already runs full screen' : 'Not supported in this browser. Install the app to play full screen';
  $('ver').textContent = VERSION;
  renderInstall();
}
function saveSettings() { store.set('runwayRush.settings', settings); renderSettings(); }
$('set-sound').onclick = () => { settings.sound = !settings.sound; saveSettings(); audio(); tone(880, .1); };
$('set-vibrate').onclick = () => { settings.vibrate = !settings.vibrate; saveSettings(); buzz(40); };
for (const b of document.querySelectorAll('#fontsize button')) b.onclick = () => { settings.fs = +b.dataset.f; stage.style.setProperty('--fs', settings.fs); saveSettings(); };
for (const b of document.querySelectorAll('#btnsize button')) b.onclick = () => { settings.bs = +b.dataset.v; applyButtons(); saveSettings(); };
for (const b of document.querySelectorAll('#btnopac button')) b.onclick = () => { settings.bo = +b.dataset.v; applyButtons(); saveSettings(); };
$('set-full').onclick = () => { settings.full = !settings.full; saveSettings(); if (settings.full) goFull(); else leaveFull(); };

/* ---------- full screen and exit ---------- */
const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
const canFull = () => !standalone() && !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen);
let exited = false;
function goFull() {
  if (!settings.full || exited || fsEl() || !canFull()) return;
  const d = document.documentElement;
  try {
    const r = d.requestFullscreen ? d.requestFullscreen({navigationUI: 'hide'}) : d.webkitRequestFullscreen();
    r?.then?.(tryLandscape).catch(() => {});
  } catch (e) {}
}
function leaveFull() {
  try { if (fsEl()) (document.exitFullscreen || document.webkitExitFullscreen).call(document)?.catch?.(() => {}); } catch (e) {}
}
// Full screen needs a tap, so ask on the first tap anywhere (and again if the player left it).
addEventListener('pointerup', goFull, true);
document.addEventListener('fullscreenchange', () => { if (!fsEl()) pause(true); else tryLandscape(); setTimeout(resize, 100); });
// Keep the screen awake while playing.
let wake = null;
async function keepAwake() {
  try { if (!wake && navigator.wakeLock && !document.hidden) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } } catch (e) {}
}
addEventListener('pointerup', keepAwake, true);
document.addEventListener('visibilitychange', () => { if (!document.hidden) keepAwake(); });
document.addEventListener('webkitfullscreenchange', () => setTimeout(resize, 100));
$('exitgame').onclick = () => {
  exited = true; drawing = null;
  if (S.st === 'play') S.st = 'pause';
  leaveFull();
  try { window.close(); } catch (e) {}
  setTimeout(() => panel('bye'), 250);
};
$('byeback').onclick = () => { exited = false; goFull(); toMenu(); };
$('reset').onclick = () => { $('reset').hidden = true; $('resetask').hidden = false; };
$('resetno').onclick = () => { $('reset').hidden = false; $('resetask').hidden = true; };
$('resetyes').onclick = () => {
  Object.assign(rec, blankRec()); store.set('runwayRush.records', rec); store.set('runwayRush.best', 0);
  Object.assign(prog, blankProg()); saveProg();
  $('reset').hidden = false; $('resetask').hidden = true; $('resetdone').hidden = false;
  setTimeout(() => $('resetdone').hidden = true, 2500);
};

/* records */
function renderRecords() {
  const lvStars = prog.stars.reduce((a, b) => a + (b || 0), 0), cleared = prog.cleared.filter(Boolean).length;
  const tiles = [['Level stars', `${lvStars} / ${LEVELS.length * 3}`], ['Levels cleared', `${cleared} / ${LEVELS.length}`], ['Coins earned', prog.earned],
    ['Endless best', rec.best], ['Endless landings', rec.mostLanded], ['Endless stars', `${rec.stars} / 3`],
    ['Best combo', '×' + rec.bestCombo], ['Total landings', rec.total], ['Games played', rec.games]];
  $('rtiles').innerHTML = tiles.map(([l, v]) => `<div><b>${v}</b><span>${l}</span></div>`).join('');
  $('rtop').innerHTML = rec.top.length
    ? rec.top.map((r, i) => `<li><i>${i + 1}</i><b>${r.s} pts</b><span>${r.l} landed</span><em>${r.d}</em></li>`).join('')
    : '<li class="none">No endless games yet. Your best five runs will show here.</li>';
}

/* ---------- install and updates ---------- */
let installEvt = null, swReg = null, latest = null;
const standalone = () => matchMedia('(display-mode: standalone)').matches || (matchMedia('(display-mode: fullscreen)').matches && !fsEl()) || navigator.standalone === true;
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; renderInstall(); });
addEventListener('appinstalled', () => { installEvt = null; renderInstall(true); });
function renderInstall(justInstalled) {
  const b = $('install'), note = $('installnote');
  if (justInstalled || standalone()) { b.disabled = true; b.textContent = 'Installed'; note.textContent = 'Runway Rush is installed on this device.'; }
  else if (installEvt) { b.disabled = false; b.textContent = 'Install app'; note.textContent = 'Play full screen and offline, from your home screen.'; }
  else if (isIOS) { b.disabled = true; b.textContent = 'Install app'; note.textContent = 'On iPhone and iPad: tap Share, then Add to Home Screen.'; }
  else { b.disabled = true; b.textContent = 'Install app'; note.textContent = 'Not available here. Open the game in Chrome or Edge, or use your browser menu to install it.'; }
}
$('install').onclick = async () => {
  if (!installEvt) return;
  installEvt.prompt();
  const r = await installEvt.userChoice.catch(() => null);
  if (r?.outcome === 'accepted') installEvt = null;
  renderInstall(r?.outcome === 'accepted');
};
const newer = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
async function checkUpdates(quiet) {
  if (!quiet) { $('upnote').textContent = 'Checking for updates…'; $('upgo').hidden = true; }
  try {
    const txt = await (await fetch('version.js?check=' + Date.now(), {cache: 'no-store'})).text();
    latest = (txt.match(/RR_VERSION\s*=\s*'([^']+)'/) || [])[1] || null;
    await swReg?.update().catch(() => {});
    // Only the version number decides: a waiting worker alone can be a leftover of the first install.
    const avail = !!(latest && newer(latest, VERSION));
    $('badge').hidden = !avail;
    $('upgo').hidden = !avail;
    if (avail) $('upnote').textContent = `Version ${latest} is available.`;
    else if (!quiet) $('upnote').textContent = `You have the latest version.`;
  } catch (e) {
    if (!quiet) $('upnote').textContent = "Couldn't check for updates. Are you online?";
  }
}
$('upcheck').onclick = () => checkUpdates(false);
$('upgo').onclick = async () => {
  $('upnote').textContent = 'Updating…';
  const w = swReg?.waiting;
  if (w) { navigator.serviceWorker.addEventListener('controllerchange', () => location.reload()); w.postMessage('skip'); return; }
  try { for (const k of await caches.keys()) if (k.startsWith('runway-rush-')) await caches.delete(k); } catch (e) {}
  await swReg?.unregister().catch(() => {});
  location.reload();
};
try { if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js', {updateViaCache: 'none'}).then(r => {
    swReg = r;
    r.addEventListener('updatefound', () => r.installing?.addEventListener('statechange', () => { if (r.waiting && navigator.serviceWorker.controller) checkUpdates(true); }));
    checkUpdates(true);
  }).catch(() => {});
} } catch (e) {}

/* ---------- orientation ---------- */
const rotateNeeded = () => innerHeight > innerWidth && matchMedia('(pointer: coarse)').matches;
function checkRotate() {
  const need = rotateNeeded();
  $('rotate').hidden = !need;
  if (need && S) pause(true);
}
function tryLandscape() { try { screen.orientation?.lock?.('landscape').catch(() => {}); } catch (e) {} }

/* ---------- input ---------- */
function toMap(e) {
  const r = cv.getBoundingClientRect();
  return {x: (e.clientX - r.left - ox) / scale, y: (e.clientY - r.top - oy) / scale};
}
cv.addEventListener('pointerdown', e => {
  $('autopick').hidden = true;
  if (S.st !== 'play') return;
  audio();
  const q = toMap(e), reach = Math.max(42, 30 / scale);
  let bestP = null, bd = reach;
  for (const p of S.planes) if (p.st === 'air') {
    const d = Math.hypot(p.x - q.x, p.y - q.y);
    if (d < bd) { bd = d; bestP = p; }
  }
  if (!bestP) return;
  cv.setPointerCapture(e.pointerId);
  bestP.path = []; bestP.lock = false; bestP.ap = false;
  drawing = {id: bestP.id, o: q, last: null};
  tone(1100, .05, 'square', .02);
});
function addPoint(q) {
  const p = S.planes.find(p => p.id === drawing.id);
  if (!p || p.st !== 'air') { drawing = null; return; }
  if (!drawing.last) { if (Math.hypot(q.x - drawing.o.x, q.y - drawing.o.y) < 14) return; }
  else if (Math.hypot(q.x - drawing.last.x, q.y - drawing.last.y) < 7) return;
  drawing.last = q; p.path.push(q);
  const tg = T[TYPES[p.k].c];
  if (tg.kind === 'rw') {
    if (Math.hypot(q.x - tg.tx, q.y - tg.ty) < 36) {
      const from = p.path.length > 1 ? p.path[Math.max(0, p.path.length - 5)] : {x: p.x, y: p.y};
      const vx = q.x - from.x, vy = q.y - from.y, len = Math.hypot(vx, vy) || 1;
      if ((vx * tg.dx + vy * tg.dy) / len > .35) lock(p, tg);
    }
  } else if (Math.hypot(q.x - tg.cx, q.y - tg.cy) < tg.r) lock(p, tg);
}
function lock(p, tg) {
  p.path.push({x: tg.tx, y: tg.ty}); p.lock = true; drawing = null;
  tone(880, .08, 'sine', .04); setTimeout(() => tone(1320, .1, 'sine', .04), 70);
}
cv.addEventListener('pointermove', e => {
  if (!drawing || S.st !== 'play') return;
  for (const ev of e.getCoalescedEvents?.() || [e]) { if (drawing) addPoint(toMap(ev)); }
});
const end = () => { drawing = null; };
stage.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('pointerup', end);
cv.addEventListener('pointercancel', end);

const on = (id, f) => $(id).addEventListener('click', f);
on('newgame', () => {
  if (!started) return;
  audio();
  if (!store.get('runwayRush.seenHelp', false)) { back = 'start'; panel('help'); } else panel('levels');
});
on('openshop', () => openShop('menu'));
on('opensettings', () => { back = 'menu'; panel('settings'); });
on('openrecords', () => { back = 'menu'; panel('records'); });
on('openhelp', () => { back = 'menu'; panel('help'); });
on('helpgo', () => { store.set('runwayRush.seenHelp', true); if (back === 'start') { back = 'menu'; panel('levels'); } else panel(back); });
for (const b of document.querySelectorAll('[data-back]')) b.addEventListener('click', () => panel(back));
on('lvback', () => panel('menu'));
on('bgo', () => startLevel(briefLv));
on('bshop', () => openShop('brief'));
on('bback', () => panel('levels'));
on('shopback', () => { if (shopBack === 'brief') openBrief(briefLv); else panel(shopBack); });
on('pause', () => pause(true));
on('resume', () => pause(false));
on('restart', () => startLevel(S.lv));
on('pmenu', toMenu);
on('psettings', () => { back = 'paused'; panel('settings'); });
on('again', () => startLevel(S.lv));
on('oshop', () => openShop('over'));
on('omenu', () => { const lv = S.lv; toMenu(); if (lv >= 0) panel('levels'); });
on('dnext', () => openBrief(S.lv + 1 < LEVELS.length ? S.lv + 1 : -1));
on('dretry', () => startLevel(S.lv));
on('dshop', () => openShop('done'));
on('dlevels', () => { toMenu(); panel('levels'); });
addEventListener('keydown', e => {
  if (!S) return;
  if (e.key === ' ' || e.key === 'p' || e.key === 'P') { if (S.st === 'play' || S.st === 'pause') { e.preventDefault(); pause(S.st === 'play'); } }
  if (S.st === 'play' && (e.key === 'f' || e.key === 'F')) $('spd').click();
  if (e.key === 'Escape') {
    if (S.st === 'play') pause(true);
    else if (!$('settings').hidden || !$('records').hidden || (!$('help').hidden && back !== 'start')) panel(back);
  }
});
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); });

/* ---------- loop ---------- */
// While a round is running, the game keeps its size when bars slide in or out on the same screen
// orientation, so the map never jumps. It adopts the new size on the menus, the pause screen and rotation.
let lockW = 0, lockH = 0;
function resize() {
  let w = innerWidth, h = innerHeight;
  const playing = S && S.st === 'play' && !S.demo;
  if (playing && lockW && (w > h) === (lockW > lockH) && Math.abs(w - lockW) < lockW * .3 && Math.abs(h - lockH) < lockH * .3) {
    w = lockW; h = lockH;
    if (cv.width === Math.round(w * dpr) && cv.height === Math.round(h * dpr)) { checkRotate(); return; }
  }
  lockW = w; lockH = h;
  const fit = Math.min(w / W, h / H);
  // Fill the screen and crop the map's edges, unless the window is so tall that too much would be lost.
  scale = w / h >= 1.2 ? Math.max(w / W, h / H) : fit;
  ox = (w - W * scale) / 2; oy = (h - H * scale) / 2;
  V.x0 = Math.max(0, -ox / scale); V.y0 = Math.max(0, -oy / scale);
  V.x1 = Math.min(W, (w - ox) / scale); V.y1 = Math.min(H, (h - oy) / scale);
  dpr = Math.min(2, devicePixelRatio || 1);
  stage.style.width = w + 'px'; stage.style.height = h + 'px';
  stage.style.setProperty('--s', fit);
  stage.style.setProperty('--fs', settings.fs);
  applyButtons();
  cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
  checkRotate();
}
addEventListener('resize', resize);
// Phones can report the old size for a moment after rotating, so measure again a little later.
const settle = () => { resize(); setTimeout(resize, 250); setTimeout(resize, 700); };
addEventListener('orientationchange', settle);
try { screen.orientation?.addEventListener('change', settle); } catch (e) {}
window.visualViewport?.addEventListener('resize', resize);

let last = performance.now();
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  const sp = S.demo ? 1 : S.spd;
  if (S.st === 'play' || S.st === 'menu' || S.st === 'done') update(dt * sp);
  if (S.st !== 'pause') {
    for (const c of S.clouds) { c.x += c.v * dt; if (c.x > W + 160) { c.x = -260; c.y = rnd(-20, H - 140); } }
    stepWeather(dt);
    fx = fx.filter(f => (f.t += dt) < f.life);
    shake = Math.max(0, shake - dt);
  }
  render(now);
  if ((uiT += dt) > .1) { uiT = 0; hud(); }
  requestAnimationFrame(frame);
}

if (location.search.includes('debug')) window.__rr = {get S() { return S; }, get view() { return {ox, oy, scale}; }, get T() { return T; }, W, H, rec, prog, settings, LEVELS, startLevel, panel, layoutOf, composeMap, MAPIMG, loadMap};
const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
let started = false;
function start(saved) {
  if (started) return;
  started = true;
  if (saved && saved.planes && 'coins' in saved && ['play', 'pause', 'over', 'done'].includes(saved.st)) {
    S = saved; useMap(S.lv);
    if (!MAP) { S = fresh('menu'); }
    if (S.st === 'play' || S.st === 'done') S.st = 'pause';
  } else S = fresh('menu');
  window.claude?.hot?.snapshot?.(() => S);
  panel(S.st === 'menu' ? 'menu' : S.st === 'pause' ? 'paused' : null);
  if (S.st === 'over') showOver(false);
  resize(); hud(); requestAnimationFrame(frame);
}
$('vermenu').textContent = 'v' + VERSION;
Promise.all([
  loadMap('sunny'), (LEVELS[prog.unlocked - 1]?.map ? loadMap(LEVELS[prog.unlocked - 1].map).catch(() => {}) : 0),
  ...SPRITES.map(n => load(`assets/sprites/${n}.png`).then(i => { IMG[n] = i; SH[n] = silhouette(i); })),
  Promise.race([document.fonts?.load('700 20px Fredoka').catch(() => {}), new Promise(r => setTimeout(r, 1500))])])
  .then(() => {
    if (MAPIMG[mapId]) MAP = composeMap(lk, mapId, T);
    $('loading').remove();
    setTimeout(() => Object.keys(MAPS).forEach(id => loadMap(id).catch(() => {})), 1500);
    const h = window.claude?.hot;
    if (h?.ready) { h.ready(start); setTimeout(() => start(), 1500); } else start(h?.data);
  })
  .catch(() => {
    $('loading').innerHTML = '<button class="btn go">Could not load the game. Tap to try again</button>';
    $('loading').style.pointerEvents = 'auto'; $('loading').onclick = () => location.reload();
  });
}
