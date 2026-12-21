import test from 'node:test';
import assert from 'node:assert/strict';
import { makeDelivery, gradeSwing, launch, resolveShot, newInnings, applyBall, FIELDS, LEVELS, CONTACT_Z } from '../js/engine.js';

const legal = { wide: false, noball: false, free: false };
export function simulate(n, errFn, { level = 'medium', loft = () => Math.random() < .5 } = {}) {
  const c = { runs: 0, W: 0, 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 6: 0 }, fields = Object.values(FIELDS);
  for (let i = 0; i < n; i++) {
    const d = makeDelivery({ level }), err = errFn(), g = err == null ? null : gradeSwing(err, level);
    if (!g) { d.hitsStumps ? c.W++ : c[0]++; continue; }
    const aim = Math.random() * 2 - 1;
    const s = resolveShot(d.pos(d.T + Math.max(0, err)), launch(g, err, { aim, loft: loft(), line: d.line }), { field: fields[i % 3], catchChance: g === 'PERFECT' ? 0 : LEVELS[level].catches });
    if (s.wicket) c.W++; else { c[s.runs]++; c.runs += s.runs; }
  }
  return c;
}
test('ball reaches the bat at T and its path has no jumps', () => {
  for (let i = 0; i < 2000; i++) {
    const d = makeDelivery(); assert.ok(Math.abs(d.pos(d.T).z - CONTACT_Z) < 1e-6);
    for (let t = 0; t < d.T + .3; t += .005) { const a = d.pos(t), b = d.pos(t + .005); assert.ok(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < .2, d.name + ' jumps'); }
  }
});
test('perfect timing is rewarded: lofted goes for six, and it is never out', () => {
  const c = simulate(3000, () => 0, { loft: () => true });
  assert.ok(c[6] / 3000 > .85, JSON.stringify(c)); assert.equal(c.W, 0);
});
test('ground shots never go for six and find the rope when timed', () => {
  const c = simulate(3000, () => 0, { loft: () => false });
  assert.equal(c[6], 0); assert.ok(c[4] / 3000 > .3, JSON.stringify(c));
});
test('never swinging scores nothing and loses wickets', () => {
  const c = simulate(3000, () => null); assert.equal(c.runs, 0); assert.ok(c.W > 600);
});
test('a dot on the last ball still ends the innings', () => {
  const I = newInnings({ overs: 1 }); for (let i = 0; i < 6; i++) applyBall(I, legal); assert.ok(I.done); assert.equal(I.over.length, 6);
});
test('wides and no-balls add a run and do not use up a ball', () => {
  const I = newInnings(); applyBall(I, { ...legal, wide: true }); assert.deepEqual([I.runs, I.legal], [1, 0]);
  applyBall(I, { ...legal, noball: true }, { runs: 4, hit: true }); assert.deepEqual([I.runs, I.legal, I.free], [6, 0, true]);
  const r = applyBall(I, { ...legal, free: true }, { out: true }); assert.ok(r.saved); assert.equal(I.wickets, 0); assert.equal(I.free, false);
});
test('strike rotates on odd runs and at the end of the over', () => {
  const I = newInnings({ overs: 2 }); applyBall(I, legal, { runs: 1, hit: true }); assert.equal(I.strike, 1);
  for (let i = 0; i < 5; i++) applyBall(I, legal); assert.equal(I.strike, 0);
  applyBall(I, legal); assert.equal(I.over.length, 1);
});
test('passing the target wins at once; losing every wicket ends it', () => {
  const I = newInnings({ overs: 5, target: 6 }); applyBall(I, legal, { runs: 6, hit: true }); assert.ok(I.won && I.done);
  const J = newInnings({ overs: 1 }); for (let i = 0; i < 3; i++) applyBall(J, legal, { out: true }); assert.ok(J.done && !J.won);
});
if (process.env.BALANCE) {
  const gauss = s => () => s * Math.sqrt(-2 * Math.log(Math.random())) * Math.cos(6.283 * Math.random());
  for (const level of Object.keys(LEVELS)) for (const sd of [.04, .07, .11]) { const c = simulate(20000, gauss(sd), { level }); console.log(level, sd, 'runs/over', (c.runs * 6 / 20000).toFixed(1), 'wkts/over', (c.W * 6 / 20000).toFixed(2), JSON.stringify(c)); }
}
