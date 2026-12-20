// Runway Rush: draw a path from each aircraft to the runway of its colour.
{
const W = 1344, H = 756;
const $ = id => document.getElementById(id);
const cv = $('cv'), ctx = cv.getContext('2d'), stage = $('stage');

// Landing targets, in map pixels (measured from assets/src/map.jpg).
// Runways: centre, unit axis pointing in the landing direction, half length,
// half width and the touchdown point. The helipad is a circle.
const T = {
  red:    {kind: 'rw',  cx: 691,  cy: 364, dx: -0.857, dy: 0.516, L: 330, w: 29, tx: 936, ty: 216, col: '#ff5a4a'},
  yellow: {kind: 'rw',  cx: 402,  cy: 268, dx: 0.503,  dy: 0.864, L: 155, w: 21, tx: 343, ty: 165, col: '#ffc82e'},
  blue:   {kind: 'pad', cx: 1116, cy: 204, r: 46, tx: 1116, ty: 204, col: '#3aa0ff'},
};
// Aircraft: colour (which target), speed in map px/s, draw scale, spawn weight.
const TYPES = {
  jet_red:         {c: 'red',    sp: 45, sc: .5,  w: 30},
  heavy_red:       {c: 'red',    sp: 36, sc: .56, w: 14},
  prop_yellow:     {c: 'yellow', sp: 34, sc: .5,  w: 22},
  seaplane_yellow: {c: 'yellow', sp: 30, sc: .5,  w: 10},
  heli_blue:       {c: 'blue',   sp: 27, sc: .72, w: 24},
};
const SPRITES = [...Object.keys(TYPES), 'cloud_s', 'cloud_m', 'cloud_l', 'smoke_1', 'smoke_2', 'smoke_3',
  'ring_warn', 'warning', 'sparkle', 'confetti'];
const STARS = [20, 40, 60];

const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const angTo = (x, y, tx, ty) => Math.atan2(tx - x, -(ty - y));
const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));
const lerpA = (a, b, k) => a + wrapA(b - a) * k;
const turnTo = (a, b, max) => a + clamp(wrapA(b - a), -max, max);

const IMG = {}, SH = {};
let MAP, S, fx = [], drawing = null, shake = 0, ac = null, scale = 1, dpr = 1, uiT = 0;
let best = 0;
try { best = +localStorage.getItem('runwayRush.best') || 0; } catch (e) {}

function fresh() {
  return {
    st: 'start', t: 0, planes: [], marks: [], landed: 0, score: 0, combo: 1, lastLand: -99,
    spawnT: 1, warned: {}, id: 0,
    clouds: [{x: 160, y: 90, k: 'cloud_l', v: 7}, {x: 820, y: 520, k: 'cloud_m', v: 9}, {x: 560, y: 10, k: 'cloud_s', v: 11}],
  };
}
const radius = p => IMG[p.k].width * TYPES[p.k].sc * .36;

/* ---------- sound ---------- */
function audio() { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume?.(); } catch (e) {} }
function tone(f, d, type = 'sine', v = .05, f2) {
  if (!ac) return;
  try {
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d);
  } catch (e) {}
}

/* ---------- game rules ---------- */
function queueSpawn() {
  const keys = Object.keys(TYPES), tot = keys.reduce((s, k) => s + TYPES[k].w, 0);
  let r = Math.random() * tot, k = keys[0];
  for (const q of keys) { r -= TYPES[q].w; if (r <= 0) { k = q; break; } }
  for (let i = 0; i < 12; i++) {
    const side = Math.floor(Math.random() * 4);
    const [x, y] = side === 0 ? [rnd(120, W - 120), -50] : side === 1 ? [W + 50, rnd(90, H - 90)]
      : side === 2 ? [rnd(120, W - 120), H + 50] : [-50, rnd(90, H - 90)];
    const near = [...S.planes, ...S.marks].some(p => Math.hypot(p.x - x, p.y - y) < 240);
    if (near) continue;
    S.marks.push({x, y, k, a: angTo(x, y, rnd(320, W - 320), rnd(180, H - 180)), t: 2.2});
    return;
  }
}

function land(p) {
  p.st = 'land'; p.lt = 0; p.lock = false; p.path = [];
  S.landed++;
  S.combo = S.t - S.lastLand < 8 ? S.combo + 1 : 1;
  S.lastLand = S.t;
  const pts = 10 * S.combo;
  S.score += pts;
  const word = S.combo >= 5 ? 'Amazing!' : S.combo >= 3 ? 'Combo!' : pick(['Smooth!', 'Nice!', 'Touchdown!']);
  fx.push({k: 'text', x: p.x, y: p.y - 44, txt: `+${pts} ${word}`, t: 0, life: 1.6});
  fx.push({k: 'sparkle', x: p.x, y: p.y, t: 0, life: .7});
  if (S.combo >= 3) fx.push({k: 'confetti', x: p.x, y: p.y, t: 0, life: 1.3});
  if (STARS.includes(S.landed)) fx.push({k: 'text', x: W / 2, y: H / 2, txt: `Star ${STARS.indexOf(S.landed) + 1} earned!`, t: 0, life: 2.2, big: 1});
  tone(660, .14); setTimeout(() => tone(990, .22), 110);
}

function crash(a, b) {
  S.st = 'over';
  drawing = null;
  const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2;
  fx.push({k: 'boom', x, y, t: 0, life: 1.6});
  shake = .6;
  tone(180, .8, 'sawtooth', .08, 40);
  if (S.score > best) { best = S.score; try { localStorage.setItem('runwayRush.best', best); } catch (e) {} }
  setTimeout(showOver, 1300);
}

function update(dt) {
  S.t += dt;
  // spawning
  S.spawnT -= dt;
  const flying = S.planes.filter(p => p.st === 'air').length;
  if (!flying && !S.marks.length && S.spawnT > 1) S.spawnT = 1;
  if (S.spawnT <= 0) {
    if (flying + S.marks.length < 3 + Math.floor(S.landed / 6)) queueSpawn();
    S.spawnT = Math.max(2.4, 6.5 - S.landed * .12) * rnd(.8, 1.2);
  }
  for (const m of S.marks) if ((m.t -= dt) <= 0) {
    S.planes.push({id: ++S.id, k: m.k, x: m.x, y: m.y, a: m.a, path: [], lock: false, st: 'air', alt: 1, lt: 0, in: false, al: 1});
    tone(880, .08, 'triangle', .03);
  }
  S.marks = S.marks.filter(m => m.t > 0);

  for (const p of S.planes) {
    const ty = TYPES[p.k];
    if (p.st === 'air') {
      let rem = ty.sp * dt;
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
        p.x += Math.sin(p.a) * rem; p.y -= Math.cos(p.a) * rem;
        const m = 30, inside = p.x > m && p.x < W - m && p.y > m && p.y < H - m;
        if (inside) p.in = true;
        if (p.in && !inside) p.a = turnTo(p.a, angTo(p.x, p.y, W / 2, H / 2), 1.6 * dt);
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

  // separation
  const air = S.planes.filter(p => p.st === 'air'), now = {};
  air.forEach(p => p.warn = false);
  for (let i = 0; i < air.length; i++) for (let j = i + 1; j < air.length; j++) {
    const a = air[i], b = air[j], d = Math.hypot(a.x - b.x, a.y - b.y), rr = radius(a) + radius(b);
    if (d < rr * .8) { crash(a, b); return; }
    if (d < rr * 2.1) {
      a.warn = b.warn = true;
      const key = a.id + '-' + b.id;
      now[key] = {x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 - 36};
      if (!S.warned[key]) { S.combo = 1; tone(520, .18, 'square', .03); setTimeout(() => tone(520, .18, 'square', .03), 220); }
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

function drawTarget(c, now) {
  const tg = T[c], pulse = .22 + .14 * Math.sin(now / 160);
  ctx.save(); ctx.globalAlpha = 1;
  ctx.fillStyle = tg.col; ctx.strokeStyle = tg.col; ctx.lineWidth = 5;
  if (tg.kind === 'rw') {
    ctx.translate(tg.cx, tg.cy); ctx.rotate(Math.atan2(tg.dy, tg.dx));
    ctx.globalAlpha = pulse; ctx.fillRect(-tg.L - 6, -tg.w - 6, 2 * tg.L + 12, 2 * tg.w + 12);
    ctx.globalAlpha = .9; ctx.strokeRect(-tg.L - 6, -tg.w - 6, 2 * tg.L + 12, 2 * tg.w + 12);
  } else {
    ctx.globalAlpha = pulse; ctx.beginPath(); ctx.arc(tg.cx, tg.cy, tg.r + 10, 0, 7); ctx.fill();
    ctx.globalAlpha = .9; ctx.stroke();
  }
  ctx.restore();
  // touchdown marker
  ctx.save(); ctx.globalAlpha = .8 + .2 * Math.sin(now / 160);
  ctx.beginPath(); ctx.arc(tg.tx, tg.ty, 12 + 4 * Math.sin(now / 160), 0, 7);
  ctx.lineWidth = 4; ctx.strokeStyle = '#fff'; ctx.stroke(); ctx.restore();
}

function drawPath(p) {
  const col = T[TYPES[p.k].c].col, pts = [{x: p.x, y: p.y}, ...p.path];
  // place dots from the end of the path backwards, so they stay put on the ground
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
  sprite(SH[p.k], p.x + off, p.y + off, p.a, sc, .22 * p.al);
  sprite(img, p.x, p.y, p.a, sc, p.al);
  if (p.warn) {
    const r = radius(p) * 2.3;
    sprite(IMG.ring_warn, p.x, p.y, now / 900, r / IMG.ring_warn.width * 2 * (1 + .05 * Math.sin(now / 90)));
  }
}

function render(now) {
  const sx = shake > 0 ? rnd(-1, 1) * shake * 14 : 0, sy = shake > 0 ? rnd(-1, 1) * shake * 14 : 0;
  const k = scale * dpr;
  ctx.setTransform(k, 0, 0, k, sx * k, sy * k);
  ctx.drawImage(MAP, 0, 0, W, H);
  const dp = drawing && S.planes.find(p => p.id === drawing.id);
  if (dp) drawTarget(TYPES[dp.k].c, now);
  for (const c of S.clouds) sprite(SH[c.k], c.x + 90, c.y + 110, 0, 1, .1);
  S.planes.filter(p => p.st === 'land').forEach(p => drawPlane(p, now));
  S.planes.filter(p => p.st === 'air' && (p.path.length || p.lock)).forEach(drawPath);
  S.planes.filter(p => p.st === 'air').forEach(p => drawPlane(p, now));
  for (const w of Object.values(S.warned)) sprite(IMG.warning, w.x, w.y - 10, 0, .42 + .04 * Math.sin(now / 90));
  for (const c of S.clouds) sprite(IMG[c.k], c.x, c.y, 0, 1, .9);
  if (drawing?.last && dp) {
    const q = drawing.last;
    ctx.save(); ctx.globalAlpha = .45; ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(q.x, q.y, 20, 0, 7); ctx.fill();
    ctx.globalAlpha = .7; ctx.lineWidth = 3; ctx.strokeStyle = '#fff'; ctx.beginPath(); ctx.arc(q.x, q.y, 28, 0, 7); ctx.stroke(); ctx.restore();
  }
  for (const m of S.marks) {
    const x = clamp(m.x, 34, W - 34), y = clamp(m.y, 34, H - 34), col = T[TYPES[m.k].c].col, s = 1 + .08 * Math.sin(now / 120);
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.beginPath(); ctx.arc(0, 0, 27, 0, 7); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = col; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 33, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (m.t / 2.2)); ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.stroke();
    ctx.restore();
    sprite(IMG[m.k], x, y, m.a, 34 / IMG[m.k].height);
  }
  for (const f of fx) {
    const k = f.t / f.life;
    if (f.k === 'text') {
      ctx.save(); ctx.globalAlpha = k > .75 ? (1 - k) * 4 : 1;
      pill(f.x, f.y - k * 30, f.txt, f.big ? 34 : 22, f.big ? '#59b84a' : '#ff8a3d'); ctx.restore();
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
}

/* ---------- HUD and screens ---------- */
function stars(n) { return STARS.map(s => `<span class="${n >= s ? 'on' : ''}">★</span>`).join(''); }
function hud() {
  $('landed').textContent = S.landed;
  $('combo').textContent = `Combo ×${S.combo} · ${S.score} pts`;
  $('combo').classList.toggle('hot', S.combo >= 3);
  $('best').textContent = best;
  $('prog').style.width = Math.min(100, S.landed / STARS[2] * 100) + '%';
  $('stars').innerHTML = stars(S.landed);
}
function show(id, on) { $(id).hidden = !on; }
function showOver() {
  $('os').textContent = `You landed ${S.landed} aircraft and scored ${S.score} points.` + (S.score >= best && S.score ? ' New best!' : '');
  $('ostars').innerHTML = stars(S.landed);
  show('over', true);
}
function play() {
  audio();
  S = fresh(); S.st = 'play'; fx = [];
  show('start', false); show('over', false); show('paused', false);
}
function pause(on) {
  if (S.st !== 'play' && S.st !== 'pause') return;
  S.st = on ? 'pause' : 'play'; drawing = null; show('paused', on);
}

/* ---------- input ---------- */
function toMap(e) {
  const r = cv.getBoundingClientRect();
  return {x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H};
}
cv.addEventListener('pointerdown', e => {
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
  bestP.path = []; bestP.lock = false;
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
      const back = p.path[Math.max(0, p.path.length - 5)], from = p.path.length > 1 ? back : {x: p.x, y: p.y};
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
cv.addEventListener('pointerup', end);
cv.addEventListener('pointercancel', end);
$('play').onclick = play;
$('again').onclick = play;
$('pause').onclick = () => pause(S.st === 'play');
$('resume').onclick = () => pause(false);
addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Escape' || e.key === 'p') { e.preventDefault(); pause(S.st === 'play'); } });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); });

/* ---------- loop ---------- */
function resize() {
  scale = Math.min(innerWidth / W, innerHeight / H);
  dpr = Math.min(2, devicePixelRatio || 1);
  stage.style.width = W * scale + 'px'; stage.style.height = H * scale + 'px';
  stage.style.setProperty('--s', scale);
  cv.width = Math.round(W * scale * dpr); cv.height = Math.round(H * scale * dpr);
}
addEventListener('resize', resize);

let last = performance.now();
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  if (S.st === 'play') update(dt);
  if (S.st !== 'pause') {
    for (const c of S.clouds) { c.x += c.v * dt; if (c.x > W + 160) { c.x = -260; c.y = rnd(-20, H - 140); } }
    fx = fx.filter(f => (f.t += dt) < f.life);
    shake = Math.max(0, shake - dt);
  }
  render(now);
  if ((uiT += dt) > .1) { uiT = 0; hud(); }
  requestAnimationFrame(frame);
}

if (location.search.includes('debug')) window.__rr = {get S() { return S; }, T, W, H};
const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
function start(saved) {
  S = saved && saved.planes ? saved : fresh();
  if (S.st === 'play') S.st = 'pause';
  window.claude?.hot?.snapshot?.(() => S);
  show('start', S.st === 'start'); show('paused', S.st === 'pause'); if (S.st === 'over') showOver();
  resize(); hud(); requestAnimationFrame(frame);
}
Promise.all([load('assets/map.jpg').then(i => MAP = i),
  ...SPRITES.map(n => load(`assets/sprites/${n}.png`).then(i => { IMG[n] = i; SH[n] = silhouette(i); })),
  document.fonts?.load('700 20px Fredoka').catch(() => {})])
  .then(() => {
    $('loading').remove();
    const h = window.claude?.hot;
    h?.ready ? h.ready(start) : start(h?.data);
  })
  .catch(() => { $('loading').textContent = 'Could not load the game images.'; });
}
