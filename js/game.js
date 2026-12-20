// Runway Rush: draw a path from each aircraft to the runway of its colour.
{
const VERSION = self.RR_VERSION || 'dev';
const W = 1344, H = 756;
const $ = id => document.getElementById(id);
const cv = $('cv'), ctx = cv.getContext('2d'), stage = $('stage');

// Landing targets, in map pixels (measured from assets/map.jpg).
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
const SPEEDS = {relaxed: .8, normal: 1, fast: 1.25};

const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const angTo = (x, y, tx, ty) => Math.atan2(tx - x, -(ty - y));
const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));
const lerpA = (a, b, k) => a + wrapA(b - a) * k;
const turnTo = (a, b, max) => a + clamp(wrapA(b - a), -max, max);
const starCount = n => STARS.filter(s => n >= s).length;

/* ---------- saved settings and records ---------- */
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
};
const settings = Object.assign({sound: true, vibrate: true, speed: 'normal', full: true}, store.get('runwayRush.settings', {}));
const blankRec = () => ({best: 0, mostLanded: 0, bestCombo: 0, total: 0, games: 0, stars: 0, top: []});
const rec = Object.assign(blankRec(), store.get('runwayRush.records', {}));
{ const old = store.get('runwayRush.best', 0); if (old > rec.best) rec.best = old; }

const IMG = {}, SH = {};
let MAP, S = null, fx = [], drawing = null, shake = 0, ac = null, scale = 1, dpr = 1, uiT = 0, ox = 0, oy = 0;
// The part of the map that is on screen (the map is cropped to fill the screen without bars).
const V = {x0: 0, y0: 0, x1: W, y1: H};

function fresh(st) {
  return {
    st, demo: st === 'menu', t: 0, planes: [], marks: [], landed: 0, score: 0, combo: 1, maxCombo: 1, lastLand: -99,
    spawnT: st === 'menu' ? .3 : 1, warned: {}, id: 0,
    clouds: [{x: 160, y: 90, k: 'cloud_l', v: 7}, {x: 820, y: 520, k: 'cloud_m', v: 9}, {x: 560, y: 10, k: 'cloud_s', v: 11}],
  };
}
const radius = p => IMG[p.k].width * TYPES[p.k].sc * .36;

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

/* ---------- game rules ---------- */
function queueSpawn() {
  const keys = Object.keys(TYPES), tot = keys.reduce((s, k) => s + TYPES[k].w, 0);
  let r = Math.random() * tot, k = keys[0];
  for (const q of keys) { r -= TYPES[q].w; if (r <= 0) { k = q; break; } }
  for (let i = 0; i < 12; i++) {
    const side = Math.floor(Math.random() * 4);
    const [x, y] = side === 0 ? [rnd(V.x0 + 120, V.x1 - 120), V.y0 - 50] : side === 1 ? [V.x1 + 50, rnd(V.y0 + 90, V.y1 - 90)]
      : side === 2 ? [rnd(V.x0 + 120, V.x1 - 120), V.y1 + 50] : [V.x0 - 50, rnd(V.y0 + 90, V.y1 - 90)];
    if ([...S.planes, ...S.marks].some(p => Math.hypot(p.x - x, p.y - y) < 240)) continue;
    S.marks.push({x, y, k, a: angTo(x, y, rnd(V.x0 + 280, V.x1 - 280), rnd(V.y0 + 150, V.y1 - 150)), t: S.demo ? .01 : 2.2});
    return;
  }
}

// Menu demo: give an aircraft a smooth path to its own runway.
function autoPath(p) {
  const tg = T[TYPES[p.k].c];
  const ax = tg.kind === 'rw' ? tg.tx - tg.dx * 170 : tg.cx, ay = tg.kind === 'rw' ? tg.ty - tg.dy * 170 : tg.cy;
  const cx = p.x + Math.sin(p.a) * 220, cy = p.y - Math.cos(p.a) * 220;
  for (let i = 1; i <= 28; i++) {
    const s = i / 28, u = 1 - s;
    p.path.push({x: u * u * p.x + 2 * u * s * cx + s * s * ax, y: u * u * p.y + 2 * u * s * cy + s * s * ay});
  }
  p.path.push({x: tg.tx, y: tg.ty});
  p.lock = true;
}

function land(p) {
  p.st = 'land'; p.lt = 0; p.lock = false; p.path = [];
  if (S.demo) return;
  S.landed++;
  S.combo = S.t - S.lastLand < 8 ? S.combo + 1 : 1;
  S.maxCombo = Math.max(S.maxCombo, S.combo);
  S.lastLand = S.t;
  const pts = 10 * S.combo;
  S.score += pts;
  const word = S.combo >= 5 ? 'Amazing!' : S.combo >= 3 ? 'Combo!' : pick(['Smooth!', 'Nice!', 'Touchdown!']);
  fx.push({k: 'text', x: p.x, y: p.y - 44, txt: `+${pts} ${word}`, t: 0, life: 1.6});
  fx.push({k: 'sparkle', x: p.x, y: p.y, t: 0, life: .7});
  if (S.combo >= 3) fx.push({k: 'confetti', x: p.x, y: p.y, t: 0, life: 1.3});
  if (STARS.includes(S.landed)) fx.push({k: 'text', x: (V.x0 + V.x1) / 2, y: (V.y0 + V.y1) / 2, txt: `Star ${STARS.indexOf(S.landed) + 1} earned!`, t: 0, life: 2.2, big: 1});
  tone(660, .14); setTimeout(() => tone(990, .22), 110); buzz(20);
}

function crash(a, b) {
  S.st = 'over';
  drawing = null;
  fx.push({k: 'boom', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, t: 0, life: 1.6});
  shake = .6;
  tone(180, .8, 'sawtooth', .08, 40); buzz([120, 60, 220]);
  const newBest = saveRun();
  setTimeout(() => showOver(newBest), 1300);
}

function saveRun() {
  const newBest = S.score > rec.best && S.score > 0;
  rec.games++; rec.total += S.landed;
  rec.best = Math.max(rec.best, S.score);
  rec.mostLanded = Math.max(rec.mostLanded, S.landed);
  rec.bestCombo = Math.max(rec.bestCombo, S.landed ? S.maxCombo : 0);
  rec.stars = Math.max(rec.stars, starCount(S.landed));
  const d = new Date();
  rec.top.push({s: S.score, l: S.landed, d: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`});
  rec.top.sort((x, y) => y.s - x.s || y.l - x.l);
  rec.top = rec.top.slice(0, 5);
  store.set('runwayRush.records', rec);
  return newBest;
}

function update(dt) {
  S.t += dt;
  const flying = S.planes.filter(p => p.st === 'air').length;
  S.spawnT -= dt;
  if (!flying && !S.marks.length && S.spawnT > 1) S.spawnT = 1;
  if (S.spawnT <= 0) {
    const cap = S.demo ? 3 : 3 + Math.floor(S.landed / 6);
    if (flying + S.marks.length < cap) queueSpawn();
    S.spawnT = S.demo ? rnd(2.5, 4) : Math.max(2.4, 6.5 - S.landed * .12) * rnd(.8, 1.2);
  }
  for (const m of S.marks) if ((m.t -= dt) <= 0) {
    S.planes.push({id: ++S.id, k: m.k, x: m.x, y: m.y, a: m.a, path: [], lock: false, st: 'air', alt: 1, lt: 0, in: false, al: 1});
    tone(880, .08, 'triangle', .03);
  }
  S.marks = S.marks.filter(m => m.t > 0);

  for (const p of S.planes) {
    const ty = TYPES[p.k];
    if (p.st === 'air') {
      if (S.demo && !p.lock && p.x > V.x0 + 60 && p.x < V.x1 - 60 && p.y > V.y0 + 60 && p.y < V.y1 - 60) autoPath(p);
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
  if (S.demo) return;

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

function drawTarget(c, now) {
  const tg = T[c], pulse = .22 + .14 * Math.sin(now / 160);
  ctx.save();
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
  ctx.save(); ctx.globalAlpha = .8 + .2 * Math.sin(now / 160);
  ctx.beginPath(); ctx.arc(tg.tx, tg.ty, 12 + 4 * Math.sin(now / 160), 0, 7);
  ctx.lineWidth = 4; ctx.strokeStyle = '#fff'; ctx.stroke(); ctx.restore();
}

function drawPath(p) {
  const col = T[TYPES[p.k].c].col, pts = [{x: p.x, y: p.y}, ...p.path];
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
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = '#7cc95a'; ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.setTransform(k, 0, 0, k, (ox + sx * scale) * dpr, (oy + sy * scale) * dpr);
  ctx.drawImage(MAP, 0, 0, W, H);
  const dp = drawing && S.planes.find(p => p.id === drawing.id);
  if (dp) drawTarget(TYPES[dp.k].c, now);
  for (const c of S.clouds) sprite(SH[c.k], c.x + 90, c.y + 110, 0, 1, .1);
  S.planes.filter(p => p.st === 'land').forEach(p => drawPlane(p, now));
  S.planes.filter(p => p.st === 'air' && (p.path.length || p.lock) && !S.demo).forEach(drawPath);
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
    const x = clamp(m.x, V.x0 + 40, V.x1 - 40), y = clamp(m.y, V.y0 + 40, V.y1 - 40), col = T[TYPES[m.k].c].col, s = 1 + .08 * Math.sin(now / 120);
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

/* ---------- screens ---------- */
const PANELS = ['menu', 'help', 'settings', 'records', 'paused', 'over', 'bye'];
let back = 'menu';
function panel(id) {
  for (const p of PANELS) $(p).hidden = p !== id;
  stage.dataset.mode = S.st;
  if (id === 'settings') renderSettings();
  if (id === 'records') renderRecords();
  const first = id && $(id).querySelector('button');
  if (first && matchMedia('(hover: hover)').matches) first.focus({preventScroll: true});
}
function stars(n) { return STARS.map(s => `<span class="${n >= s ? 'on' : ''}">★</span>`).join(''); }
function hud() {
  $('landed').textContent = S.landed;
  $('combo').textContent = `Combo ×${S.combo} · ${S.score} pts`;
  $('combo').classList.toggle('hot', S.combo >= 3);
  $('best').textContent = Math.max(rec.best, S.score);
  $('prog').style.width = Math.min(100, S.landed / STARS[2] * 100) + '%';
  const st = stars(S.landed);
  if ($('stars').innerHTML !== st) $('stars').innerHTML = st;
}
function showOver(newBest) {
  $('ot').textContent = newBest ? 'New best score!' : 'Mid-air collision!';
  $('os').textContent = `You landed ${S.landed} aircraft and scored ${S.score} points.`;
  $('ostars').innerHTML = stars(S.landed);
  panel('over');
}
function toMenu() {
  S = fresh('menu'); fx = []; drawing = null;
  panel('menu');
}
function newGame() {
  audio();
  if (rec.games === 0 && !store.get('runwayRush.seenHelp', false)) { back = 'start'; panel('help'); return; }
  S = fresh('play'); fx = []; drawing = null;
  panel(null);
  tryLandscape();
}
function pause(on) {
  if (!S) return;
  if (on && S.st === 'play') { S.st = 'pause'; drawing = null; panel('paused'); }
  else if (!on && S.st === 'pause' && !rotateNeeded()) { S.st = 'play'; panel(null); }
}

/* settings */
function renderSettings() {
  for (const k of ['sound', 'vibrate', 'full']) $('set-' + k).setAttribute('aria-pressed', settings[k]);
  $('fullnote').textContent = canFull() ? 'Hides the browser bars so swipes stay in the game' : standalone() ? 'The installed app already runs full screen' : 'Not supported in this browser. Install the app to play full screen';
  for (const b of document.querySelectorAll('#speed button')) b.setAttribute('aria-pressed', b.dataset.v === settings.speed);
  $('ver').textContent = VERSION;
  renderInstall();
}
function saveSettings() { store.set('runwayRush.settings', settings); renderSettings(); }
$('set-sound').onclick = () => { settings.sound = !settings.sound; saveSettings(); audio(); tone(880, .1); };
$('set-vibrate').onclick = () => { settings.vibrate = !settings.vibrate; saveSettings(); buzz(40); };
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
document.addEventListener('fullscreenchange', () => { if (!fsEl()) pause(true); setTimeout(resize, 100); });
document.addEventListener('webkitfullscreenchange', () => setTimeout(resize, 100));
$('exitgame').onclick = () => {
  exited = true; drawing = null;
  if (S.st === 'play') S.st = 'pause';
  leaveFull();
  try { window.close(); } catch (e) {}
  setTimeout(() => panel('bye'), 250);
};
$('byeback').onclick = () => { exited = false; goFull(); toMenu(); };
for (const b of document.querySelectorAll('#speed button')) b.onclick = () => { settings.speed = b.dataset.v; saveSettings(); };
$('reset').onclick = () => { $('reset').hidden = true; $('resetask').hidden = false; };
$('resetno').onclick = () => { $('reset').hidden = false; $('resetask').hidden = true; };
$('resetyes').onclick = () => {
  Object.assign(rec, blankRec()); store.set('runwayRush.records', rec); store.set('runwayRush.best', 0);
  $('reset').hidden = false; $('resetask').hidden = true; $('resetdone').hidden = false;
  setTimeout(() => $('resetdone').hidden = true, 2500);
};

/* records */
function renderRecords() {
  const tiles = [['Best score', rec.best], ['Most landings', rec.mostLanded], ['Best combo', '×' + rec.bestCombo],
    ['Stars', `${rec.stars} / 3`], ['Total landings', rec.total], ['Games played', rec.games]];
  $('rtiles').innerHTML = tiles.map(([l, v]) => `<div><b>${v}</b><span>${l}</span></div>`).join('');
  $('rtop').innerHTML = rec.top.length
    ? rec.top.map((r, i) => `<li><i>${i + 1}</i><b>${r.s} pts</b><span>${r.l} landed</span><em>${r.d}</em></li>`).join('')
    : '<li class="none">No games yet. Your best five runs will show here.</li>';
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
    const avail = (latest && newer(latest, VERSION)) || !!(swReg?.waiting && navigator.serviceWorker.controller);
    $('badge').hidden = !avail;
    $('upgo').hidden = !avail;
    if (avail) $('upnote').textContent = `Version ${latest && newer(latest, VERSION) ? latest : 'update'} is available.`;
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
on('newgame', () => { if (started) newGame(); });
on('opensettings', () => { back = 'menu'; panel('settings'); });
on('openrecords', () => { back = 'menu'; panel('records'); });
on('openhelp', () => { back = 'menu'; panel('help'); });
on('helpgo', () => { store.set('runwayRush.seenHelp', true); if (back === 'start') { back = 'menu'; newGame(); } else panel(back); });
for (const b of document.querySelectorAll('[data-back]')) b.addEventListener('click', () => panel(back));
on('pause', () => pause(true));
on('resume', () => pause(false));
on('restart', () => { S = fresh('play'); fx = []; panel(null); });
on('pmenu', toMenu);
on('psettings', () => { back = 'paused'; panel('settings'); });
on('again', () => { S = fresh('play'); fx = []; panel(null); });
on('omenu', toMenu);
addEventListener('keydown', e => {
  if (!S) return;
  if (e.key === ' ' || e.key === 'p' || e.key === 'P') { if (S.st === 'play' || S.st === 'pause') { e.preventDefault(); pause(S.st === 'play'); } }
  if (e.key === 'Escape') {
    if (S.st === 'play') pause(true);
    else if (!$('settings').hidden || !$('records').hidden || (!$('help').hidden && back !== 'start')) panel(back);
  }
});
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); });

/* ---------- loop ---------- */
function resize() {
  const w = innerWidth, h = innerHeight, fit = Math.min(w / W, h / H);
  // Fill the screen and crop the map's edges, unless the window is so tall that too much would be lost.
  scale = w / h >= 1.2 ? Math.max(w / W, h / H) : fit;
  ox = (w - W * scale) / 2; oy = (h - H * scale) / 2;
  V.x0 = Math.max(0, -ox / scale); V.y0 = Math.max(0, -oy / scale);
  V.x1 = Math.min(W, (w - ox) / scale); V.y1 = Math.min(H, (h - oy) / scale);
  dpr = Math.min(2, devicePixelRatio || 1);
  stage.style.width = w + 'px'; stage.style.height = h + 'px';
  stage.style.setProperty('--s', fit);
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
  const sp = S.demo ? 1 : SPEEDS[settings.speed] || 1;
  if (S.st === 'play' || S.st === 'menu') update(dt * sp);
  if (S.st !== 'pause') {
    for (const c of S.clouds) { c.x += c.v * dt; if (c.x > W + 160) { c.x = -260; c.y = rnd(-20, H - 140); } }
    fx = fx.filter(f => (f.t += dt) < f.life);
    shake = Math.max(0, shake - dt);
  }
  render(now);
  if ((uiT += dt) > .1) { uiT = 0; hud(); }
  requestAnimationFrame(frame);
}

if (location.search.includes('debug')) window.__rr = {get S() { return S; }, get view() { return {ox, oy, scale}; }, T, W, H, rec, settings};
const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
let started = false;
function start(saved) {
  if (started) return;
  started = true;
  if (saved && saved.planes && 'maxCombo' in saved && ['play', 'pause', 'over'].includes(saved.st)) { S = saved; if (S.st === 'play') S.st = 'pause'; }
  else S = fresh('menu');
  window.claude?.hot?.snapshot?.(() => S);
  panel(S.st === 'menu' ? 'menu' : S.st === 'pause' ? 'paused' : null);
  if (S.st === 'over') showOver(false);
  resize(); hud(); requestAnimationFrame(frame);
}
$('vermenu').textContent = 'v' + VERSION;
Promise.all([load('assets/map.jpg').then(i => MAP = i),
  ...SPRITES.map(n => load(`assets/sprites/${n}.png`).then(i => { IMG[n] = i; SH[n] = silhouette(i); })),
  Promise.race([document.fonts?.load('700 20px Fredoka').catch(() => {}), new Promise(r => setTimeout(r, 1500))])])
  .then(() => {
    $('loading').remove();
    const h = window.claude?.hot;
    if (h?.ready) { h.ready(start); setTimeout(() => start(), 1500); } else start(h?.data);
  })
  .catch(() => {
    $('loading').innerHTML = '<button class="btn go">Could not load the game. Tap to try again</button>';
    $('loading').style.pointerEvents = 'auto'; $('loading').onclick = () => location.reload();
  });
}
