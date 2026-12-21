// Cricket rules and ball physics. Pure logic: no DOM and no Three.js, so it runs under `node --test`.
export const BOUNDARY = 26.8, G = 9.8, STEP = 1 / 60;
export const CONTACT_Z = 1.3, RELEASE_Z = -12, STUMPS_Z = 3.75;

export const LEVELS = {
  easy:   { window: 1.4,  pace: 1.18, catches: .55, rate: 9 },
  medium: { window: 1,    pace: 1,    catches: .75, rate: 13 },
  hard:   { window: .75,  pace: .9,   catches: .9,  rate: 15 },
};
// Seconds either side of ideal contact, before the difficulty multiplier.
export const TIMING = { perfect: .045, good: .095, ok: .15, early: .22, late: .13 };
export const WICKETS = { 1: 3, 2: 4, 5: 6 };

// Off side is +x, leg side is -x, the bowler is at -z. Slots 0 and 1 are always keeper and bowler.
const KEEPER = [.75, 7.2], BOWLER = [-.6, -11.6];
export const FIELDS = {
  attacking: [KEEPER, BOWLER, [2.4, 6.8], [4, 6], [13, 4], [12, -5], [6, -13], [-6, -13], [-12, -4], [-13, 5], [-9, 19]],
  balanced:  [KEEPER, BOWLER, [2.4, 6.8], [15, 5], [14, -6], [8, -22], [-6, -13], [-9, -22], [-13, -4], [-23, 3], [-10, 18]],
  spread:    [KEEPER, BOWLER, [12, 20], [23, 5], [23, -8], [10, -22], [11, -7], [-10, -22], [-22, -8], [-23, 6], [-12, 3]],
};

const rand = (a, b, r) => a + r() * (b - a);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

const TYPES = [ // name, weight, seconds to the bat, km/h
  ['Fast ball', 24, .98, 1.12, 136, 151], ['Outswinger', 13, 1.06, 1.2, 128, 142], ['Inswinger', 13, 1.06, 1.2, 128, 142],
  ['Yorker', 11, 1, 1.14, 134, 149], ['Bouncer', 9, 1, 1.12, 136, 150], ['Slower ball', 10, 1.4, 1.6, 102, 116],
  ['Off break', 10, 1.5, 1.75, 80, 92], ['Leg break', 10, 1.5, 1.75, 78, 90],
];

/** One delivery. `pos(t)` gives the ball's position; it reaches the bat at t = T. */
export function makeDelivery({ level = 'medium', free = false, rng = Math.random } = {}) {
  let pick = rng() * 100, type = TYPES[0];
  for (const t of TYPES) { if ((pick -= t[1]) < 0) { type = t; break; } }
  const name = type[0], spin = name.endsWith('break'), q = rng();
  const T = (type[3] - q * (type[3] - type[2])) * LEVELS[level].pace, kmh = Math.round(type[4] + q * (type[5] - type[4]));
  const extra = rng(), noball = extra < .03, wide = !noball && extra < .08 && name !== 'Yorker';
  const straight = !wide && name !== 'Bouncer' && rng() < .45;
  const line = wide ? rand(1.45, 1.7, rng) : straight ? rand(-.2, .22, rng) : rand(.36, .85, rng);
  const turn = name === 'Off break' ? -rand(.3, .6, rng) : name === 'Leg break' ? rand(.3, .6, rng) : 0;
  const swing = name === 'Outswinger' ? -rand(.2, .38, rng) : name === 'Inswinger' ? rand(.2, .38, rng) : 0;
  const tb = T * (name === 'Yorker' ? rand(.93, .97, rng) : name === 'Bouncer' ? rand(.42, .5, rng) : rand(.64, .82, rng));
  const h = name === 'Yorker' ? .2 : name === 'Bouncer' ? rand(1.3, 1.65, rng) : straight ? rand(.3, .55, rng) : rand(.35, .9, rng);
  const x0 = -.78, y0 = 2.15, r = .1, dt = T - tb, xb = line - turn;
  const v0 = (r - y0 + G / 2 * tb * tb) / tb, v1 = (h - r + G / 2 * dt * dt) / dt, vz = (CONTACT_Z - RELEASE_Z) / T;
  const pos = t => ({
    x: t < tb ? x0 + (xb - x0) * t / tb + swing * Math.sin(Math.PI * Math.max(0, t / tb)) : xb + turn * (t - tb) / dt + (turn ? 0 : (xb - x0) / tb * .1 * (t - T)),
    y: t < tb ? y0 + v0 * t - G / 2 * t * t : Math.max(r, r + v1 * (t - tb) - G / 2 * (t - tb) ** 2),
    z: RELEASE_Z + vz * t,
  });
  // Seam deliveries straighten off the pitch: keep x continuous where the ball lands.
  const jump = turn ? 0 : pos(tb).x - xb;
  const at = t => { const p = pos(t); if (t >= tb) p.x -= jump * (1 - Math.min(1, (t - tb) / dt)); return p; };
  const tStumps = (STUMPS_Z - RELEASE_Z) / vz, s = at(tStumps);
  return { name, spin, kmh, T, tb, pos: at, tStumps, line, wide, noball, free, hitsStumps: Math.abs(s.x) < .3 && s.y < .84 };
}

/** err < 0 is early, err > 0 is late. Null means a swing and a miss. */
export function gradeSwing(err, level = 'medium') {
  const k = LEVELS[level].window, a = Math.abs(err) / k;
  if (err < -TIMING.early * k || err > TIMING.late * k) return null;
  return a < TIMING.perfect ? 'PERFECT' : a < TIMING.good ? 'GOOD' : a < TIMING.ok ? 'MISTIMED' : 'EDGED';
}

/** aim: -1 (leg side) to 1 (off side). Early swings drag to leg, late ones slice to off. */
export function launch(grade, err, { aim = 0, loft = false, line = 0, rng = Math.random } = {}) {
  let v, el, az = aim * 1.35 + err * 5 + rand(-.12, .12, rng);
  if (grade === 'PERFECT') { v = loft ? rand(21, 24.5, rng) : rand(23, 27, rng); el = loft ? rand(.55, .75, rng) : rand(.02, .09, rng); }
  else if (grade === 'GOOD') { v = loft ? rand(16.5, 20.5, rng) : rand(17, 22, rng); el = loft ? rand(.5, .75, rng) : rand(.02, .1, rng); }
  else if (grade === 'MISTIMED') { v = rand(9, 15, rng); el = loft ? rand(.6, 1, rng) : rand(0, .18, rng); }
  else { v = rand(7, 13, rng); el = rand(.05, .55, rng); az = err > 0 ? rand(2.2, 3.05, rng) : -rand(1.2, 2.6, rng); }
  if (Math.abs(aim * .8 - line) > 1.1) v *= .84; // hitting right across the line costs power
  return { x: Math.sin(az) * Math.cos(el) * v, y: Math.sin(el) * v, z: -Math.cos(az) * Math.cos(el) * v };
}

/** Fly the ball, let the fielders chase it, and work out the runs. */
export function resolveShot(from, vel, { field = FIELDS.balanced, catchChance = .75, rng = Math.random } = {}) {
  const path = [{ ...from }], p = { ...from }, v = { ...vel };
  let bounce = -1, cross = -1;
  for (let i = 1; i < 600; i++) {
    v.y -= G * STEP; p.x += v.x * STEP; p.y += v.y * STEP; p.z += v.z * STEP;
    if (p.y < .08 && v.y < 0) {
      p.y = .08; if (bounce < 0) bounce = i;
      if (v.y < -1.2) { v.y *= -.42; v.x *= .86; v.z *= .86; }
      else { v.y = 0; const s = Math.hypot(v.x, v.z), k = s > 0 ? Math.max(0, s - 3.2 * STEP) / s : 0; v.x *= k; v.z *= k; }
    }
    path.push({ ...p });
    if (cross < 0 && Math.hypot(p.x, p.z) >= BOUNDARY) cross = i;
    if (cross >= 0 && (i > cross + 70 || Math.hypot(p.x, p.z) > 33)) break;
  }
  const airborne = i => bounce < 0 || i < bounce, limit = cross < 0 ? path.length : cross;
  let best = null, drops = 0;
  field.forEach(([fx, fz], f) => {
    let dropped = false;
    for (let i = 20; i < limit && (!best || i < best.i); i++) {
      const q = path[i], t = i * STEP;
      if (q.y > 2.3 || Math.hypot(q.x - fx, q.z - fz) > 6 * Math.max(0, t - .4) + (i < 30 ? .4 : .6)) continue;
      const caught = airborne(i);
      if (caught) { if (dropped) continue; if (rng() >= catchChance) { dropped = true; drops++; continue; } }
      best = { i, f, caught }; break;
    }
  });
  const far = Math.max(...path.map(q => Math.hypot(q.x - from.x, q.z - from.z)));
  if (best) {
    const t = best.i * STEP;
    return { path, fielder: best.f, at: t, end: t + .7, wicket: best.caught, dropped: drops > 0, distance: far, runs: best.caught || t < .95 ? 0 : t < 1.95 ? 1 : t < 3.1 ? 2 : 3 };
  }
  if (cross < 0) return { path, fielder: -1, at: 4, end: 4.5, wicket: false, dropped: drops > 0, distance: far, runs: 3 };
  const six = airborne(cross);
  let distance = far;
  if (six) { const q = path[cross], h = Math.hypot(vel.x, vel.z), fall = (vel.y + Math.sqrt(vel.y ** 2 + 2 * G * from.y)) / G; distance = Math.max(Math.hypot(q.x, q.z), h * fall); }
  return { path, fielder: -1, at: cross * STEP, end: (path.length - 1) * STEP + .35, wicket: false, dropped: drops > 0, distance, runs: six ? 6 : 4 };
}

/** Scorebook for one innings, including extras, free hits and strike rotation. */
export function newInnings({ overs = 1, target = null } = {}) {
  return { overs, target, wicketLimit: WICKETS[overs] ?? 6, runs: 0, wickets: 0, legal: 0, extras: 0, free: false, over: [],
    batters: [{ n: 1, runs: 0, balls: 0 }, { n: 2, runs: 0, balls: 0 }], strike: 0, next: 3, fours: 0, sixes: 0, best: 0, done: false, won: false };
}
/** Apply one ball. Returns { runs, out, extra, saved } as actually awarded. */
export function applyBall(I, del, { runs = 0, out = false, hit = false } = {}) {
  if (I.legal % 6 === 0 && I.over.legal >= 6) I.over = [];
  const isWide = del.wide && !hit, extra = isWide || del.noball ? 1 : 0, saved = out && (del.noball || del.free || isWide);
  if (saved) out = false;
  const b = I.batters[I.strike];
  I.runs += runs + extra; I.extras += extra; b.runs += runs; if (!isWide) b.balls++;
  if (runs === 4) I.fours++; if (runs === 6) I.sixes++;
  I.over.push(out ? 'W' : isWide ? 'wd' : del.noball ? (runs ? 'n' + runs : 'nb') : String(runs));
  I.over.legal = (I.over.legal ?? 0) + (extra ? 0 : 1);
  if (!extra) I.legal++;
  I.free = del.noball || (del.free && extra > 0);
  if (out) { I.wickets++; I.batters[I.strike] = { n: I.next++, runs: 0, balls: 0 }; }
  if (runs % 2) I.strike ^= 1;
  if (!extra && I.legal % 6 === 0) I.strike ^= 1;
  if (I.target && I.runs >= I.target) I.done = I.won = true;
  else if (I.legal >= I.overs * 6 || I.wickets >= I.wicketLimit) I.done = true;
  return { runs, out, extra, wide: isWide, noball: del.noball, saved };
}
export const oversText = n => Math.floor(n / 6) + '.' + n % 6;
export const makeTarget = (overs, level, rng = Math.random) => Math.round(overs * LEVELS[level].rate * rand(.85, 1.15, rng)) + 1;
export { clamp, rand };
