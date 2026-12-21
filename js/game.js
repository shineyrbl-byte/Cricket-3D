import * as THREE from 'three';
import { BOUNDARY, CONTACT_Z, STUMPS_Z, STEP, G, LEVELS, TIMING, FIELDS, makeDelivery, gradeSwing, launch, resolveShot, newInnings, applyBall, oversText, makeTarget, clamp } from './engine.js';
import { buildStadium, mobile } from './stadium.js';
import { person, crouch, spread, armsTo, runPose, ready, stand, celebrate, reach, SIGNALS } from './players.js';
import { initAudio, suspend, setMuted, setVoice, sfx, say } from './audio.js';

const $ = id => document.getElementById(id), rand = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)], lerp = THREE.MathUtils.lerp, ease = k => k * k * (3 - 2 * k), V = (x, y, z) => new THREE.Vector3(x, y, z);
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('cricket3d.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('cricket3d.' + k, JSON.stringify(v)); } catch { /* private mode */ } } };
const opt = { mode: 'score', overs: 1, level: 'medium', time: 'day', camera: 'tv', sound: true, voice: false, replays: false, ...store.get('options', {}) };

/* ---------- Renderer, stadium, players ---------- */
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, 1, .1, 900);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
let ratio = Math.min(devicePixelRatio, mobile ? 1.5 : 2); renderer.setPixelRatio(ratio); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; $('game').appendChild(renderer.domElement);
const ground = buildStadium(scene, renderer); ground.setTime(opt.time);
const HOME = '#1f5fc4', AWAY = '#cf2f38';
const mk = (o, x, z) => { const p = person(scene, o); p.home.set(x, 0, z); p.g.position.copy(p.home); return p; };
const BX = -.72;
const batter = mk({ shirt: HOME, trim: '#ffb35c', number: 18, kind: 'batter' }, BX, 1.45), runner = mk({ shirt: HOME, trim: '#ffb35c', number: 45, kind: 'batter' }, 1.55, -11.9);
const umpire = mk({ shirt: '#e9eef2', trim: '#33424f', trousers: '#1c2126', number: '', kind: 'umpire' }, .15, -15.4), legUmpire = mk({ shirt: '#e9eef2', trim: '#33424f', trousers: '#1c2126', number: '', kind: 'umpire' }, -15.5, 2.6);
const fielders = FIELDS.balanced.map(([x, z], i) => mk({ shirt: AWAY, number: [1, 99, 7, 10, 23, 33, 11, 4, 77, 8, 63][i], kind: i ? 'fielder' : 'keeper' }, x, z)), [keeper, bowler] = fielders;
const wood = new THREE.MeshStandardMaterial({ color: 0xd9b67c, roughness: .55 }), gripM = new THREE.MeshStandardMaterial({ color: 0x1f5fc4, roughness: .9 }), sticker = new THREE.MeshStandardMaterial({ color: 0xcf2f38, roughness: .6 });
function makeBat() { const b = new THREE.Group(), add = (g, m, y, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(0, y, z); o.castShadow = true; b.add(o); }; add(new THREE.CylinderGeometry(.018, .018, .3, 10), gripM, 0); add(new THREE.BoxGeometry(.108, .56, .032), wood, -.44); add(new THREE.CylinderGeometry(.035, .054, .5, 3), wood, -.45, .012); add(new THREE.BoxGeometry(.07, .16, .034), sticker, -.3); scene.add(b); return b; }
const bat = makeBat(), bat2 = makeBat();

const ball = new THREE.Group(); { const leather = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .38 }), seam = new THREE.MeshStandardMaterial({ color: 0x2c6e3f }); const b = new THREE.Mesh(new THREE.SphereGeometry(.075, 20, 14), leather); b.castShadow = true; ball.add(b); for (const x of [-.012, .012]) { const s = new THREE.Mesh(new THREE.TorusGeometry(.0745, .003, 4, 28), seam); s.position.z = x; ball.add(s); } scene.add(ball); }
const TR = 44, trail = new THREE.InstancedMesh(new THREE.SphereGeometry(.05, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .4, depthWrite: false }), TR); trail.frustumCulled = false; scene.add(trail); let trailPts = [];
const stumpM = new THREE.MeshStandardMaterial({ color: 0xf6d65a, roughness: .5 }), bailM = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xff2200, emissiveIntensity: 0 });
function stumps(z) { const out = [-.115, 0, .115].map(x => { const o = new THREE.Mesh(new THREE.CylinderGeometry(.024, .024, .74, 12), stumpM); o.position.set(x, .37, z); return o; }).concat([-.058, .058].map(x => { const o = new THREE.Mesh(new THREE.CapsuleGeometry(.014, .08, 3, 8), bailM); o.rotation.z = Math.PI / 2; o.position.set(x, .752, z); return o; })); out.forEach(o => { o.castShadow = true; scene.add(o); }); return out; }
stumps(-12.95); const wicket = stumps(STUMPS_Z).map(o => ({ o, home: o.position.clone(), rz: o.rotation.z, v: null, spin: 0 }));
function resetWicket() { bailM.emissiveIntensity = 0; wicket.forEach(w => { w.o.position.copy(w.home); w.o.rotation.set(0, 0, w.rz); w.v = null; }); }
function breakWicket() { bailM.emissiveIntensity = 3; sfx.stumps(); wicket.forEach((w, i) => { w.v = V(rand(-1.2, 1.2), rand(1.6, 4) + (i > 2 ? 1.5 : 0), rand(1.5, 4)); w.spin = rand(5, 12) * (i % 2 ? 1 : -1); }); }

// Aim marker on the turf in front of the batter
const aimM = new THREE.MeshBasicMaterial({ color: 0xd8ff42, transparent: true, opacity: .6, depthWrite: false }), arrow = new THREE.Group(); { const s = new THREE.Shape(); s.moveTo(-.09, 0); s.lineTo(-.09, 2.2); s.lineTo(-.3, 2.2); s.lineTo(0, 2.9); s.lineTo(.3, 2.2); s.lineTo(.09, 2.2); s.lineTo(.09, 0); const m = new THREE.Mesh(new THREE.ShapeGeometry(s), aimM); m.rotation.x = -Math.PI / 2; m.position.set(0, .05, -.7); arrow.add(m); arrow.position.set(0, 0, CONTACT_Z); scene.add(arrow); }

// Particles: fireworks, confetti, dust
const PN = 1600, pPos = new Float32Array(PN * 3).fill(-99), pCol = new Float32Array(PN * 3), pv = Array.from({ length: PN }, () => ({ x: 0, y: 0, z: 0, life: 0, max: 1, g: 0, r: 1, gr: 1, b: 1 })), pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pPos, 3)); pg.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
const points = new THREE.Points(pg, new THREE.PointsMaterial({ size: .3, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); points.frustumCulled = false; scene.add(points); let pi = 0; const pc = new THREE.Color();
function emit(x, y, z, vx, vy, vz, life, g, color) { const p = pv[pi]; pc.set(color); Object.assign(p, { x: vx, y: vy, z: vz, life, max: life, g, r: pc.r, gr: pc.g, b: pc.b }); pPos.set([x, y, z], pi * 3); pi = (pi + 1) % PN; }
function firework() { const a = Math.random() * 6.28, x = Math.cos(a) * 40, z = Math.sin(a) * 40, y = rand(28, 38), c = pick(['#ffd24a', '#ff5b5b', '#6fd3ff', '#b6ff6a', '#ff8af0']); for (let i = 0; i < 90; i++) { const u = rand(-1, 1), t = rand(0, 6.28), s = rand(6, 9), q = Math.sqrt(1 - u * u); emit(x, y, z, Math.cos(t) * q * s, u * s, Math.sin(t) * q * s, rand(.9, 1.7), 4, c); } sfx.firework(); }
function dust(p, n = 10) { for (let i = 0; i < n; i++) emit(p.x, .06, p.z, rand(-.7, .7), rand(.3, 1.2), rand(-.2, 1), rand(.25, .5), 3, '#5e4c30'); }
let shows = 0, showT = 0;

/* ---------- Game state ---------- */
// menu -> wait -> runup -> ball -> (shot) -> wait ... -> over. 'replay' returns to where it came from.
let state = 'menu', st = 0, paused = false, I = newInnings(), del = null, sw = null, shot = null, settled = false, lastHit = null, back = null, waitFor = 1, toastT = 0, field = FIELDS.balanced, fieldName = 'balanced', signal = null, signalT = 0, party = 0, wheel = [], aim = 0, loft = false, bounced = false, keys = {}, autoReplay = false;
const RUNUP = 1.5, PRE = .5;
const live = () => !['menu', 'over'].includes(state) && !(state === 'replay' && back.state === 'over');
// Left and right on the controls always match left and right on the screen.
const side = () => opt.camera === 'tv' ? -1 : 1;
function set(s) { state = s; st = 0; document.body.classList.toggle('playing', live()); document.body.dataset.state = s; }

const LINES = {
  6: ['Into the crowd! That is massive!', 'High, handsome, and gone for six!', 'That has gone miles. Six!', 'Clean as a whistle. Maximum!'],
  4: ['Cracked away to the rope. Four!', 'Finds the gap, and nobody is catching that.', 'Beautiful timing. Four runs.'],
  1: ['Pushed away for a single.', 'Quick single taken.'], 2: ['Good running, they come back for two.', 'Placed into space for a couple.'], 3: ['Great running! Three taken.'],
  dot: ['Straight to the fielder.', 'No run there.'], leave: ['Left alone, safely through to the keeper.', 'Lets that one go.'], miss: ['Beaten! Swing and a miss.', 'Past the bat. So close.'],
  bowled: ['Bowled! The stumps are lit up!', 'Through the gate! Bowled!'], caught: ['In the air... and taken!', 'Straight down the throat. Out!'], drop: ['Put down! A huge let-off.'],
};
function toast(t, cls = '') { $('toast').textContent = t; $('toast').className = 'toast show ' + cls; toastT = 1.6; }
function message(h, s) { $('headline').textContent = h; $('sub').textContent = s; }
function comment(s) { $('commentary').textContent = s; say(s); }
function need() { return I.target ? { runs: Math.max(0, I.target - I.runs), balls: I.overs * 6 - I.legal } : null; }

function hud() {
  const b = I.batters, n = need(); $('score').innerHTML = `${I.runs}<em>/</em>${I.wickets}`; $('overs').textContent = `${oversText(I.legal)} / ${I.overs}`;
  $('bat').innerHTML = [0, 1].map(i => `<span class="${i === I.strike ? 'on' : ''}">Batter ${b[i].n} <b>${b[i].runs}</b> <small>(${b[i].balls})</small></span>`).join('');
  const left = Math.max(0, 6 - (I.over.legal ?? 0)); $('ballrow').innerHTML = [...I.over.map(x => `<i class="dot ${x === 'W' ? 'wicket' : x === '4' || x === '6' ? 'big' : /[wn]/.test(x) ? 'extra' : 'done'}">${x === '0' ? '•' : x}</i>`), ...Array(left).fill('<i class="dot"></i>')].join('');
  $('ctxlabel').textContent = n ? 'TO WIN' : 'RUN RATE'; $('ctx').textContent = n ? (I.done ? (I.won ? 'WON' : 'LOST') : `${n.runs} off ${n.balls}`) : I.legal ? (I.runs / I.legal * 6).toFixed(1) : '0.0';
  $('replay').disabled = !lastHit; drawBoard(); radar();
}
function drawBoard() {
  const g = ground.board, n = need(); g.fillStyle = '#050b10'; g.fillRect(0, 0, 1024, 384); g.textBaseline = 'alphabetic'; const F = "'Barlow Condensed',Arial Narrow,Arial";
  g.textAlign = 'left'; g.fillStyle = '#6db3ff'; g.font = `800 64px ${F}`; g.fillText('COMETS', 44, 82); g.fillStyle = '#ff7d7d'; g.textAlign = 'right'; g.fillText('v BLAZERS', 980, 82);
  g.textAlign = 'center'; g.fillStyle = '#d8ff42'; g.font = `900 200px ${F}`; g.fillText(`${I.runs}/${I.wickets}`, 512, 258); g.fillStyle = '#fff'; g.font = `700 60px ${F}`; g.fillText(n ? `OVERS ${oversText(I.legal)}   TARGET ${I.target}` : `OVERS ${oversText(I.legal)} OF ${I.overs}`, 512, 342); ground.refreshBoard();
}
const rc = $('radar').getContext('2d');
function radar() {
  const g = rc, s = 150, k = 68 / BOUNDARY, f = side(); g.setTransform(2, 0, 0, 2, 0, 0); g.clearRect(0, 0, s, s); g.save(); g.translate(75, 75); if (f < 0) g.rotate(Math.PI);
  g.fillStyle = '#3f7d2fd9'; g.beginPath(); g.arc(0, 0, 70, 0, 7); g.fill(); g.strokeStyle = '#ffffffcc'; g.lineWidth = 1.5; g.stroke(); g.fillStyle = '#d8bb88'; g.fillRect(-3, -13 * k, 6, 17 * k);
  const a = aim * 1.35; g.fillStyle = loft ? '#ffb02e66' : '#d8ff4266'; g.beginPath(); g.moveTo(0, CONTACT_Z * k); g.arc(0, CONTACT_Z * k, 66, -Math.PI / 2 + a - .16, -Math.PI / 2 + a + .16); g.fill();
  field.forEach(([x, z], i) => { g.fillStyle = i ? '#ff4e57' : '#ffa62b'; g.beginPath(); g.arc(x * k, z * k, 3.4, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = .8; g.stroke(); }); g.fillStyle = '#4aa3ff'; g.beginPath(); g.arc(0, CONTACT_Z * k, 3.8, 0, 7); g.fill(); g.restore();
}
function setShot(l) { loft = l; $('loft').textContent = l ? 'LOFTED' : 'GROUND'; $('loft').classList.toggle('on', l); aimM.color.set(l ? 0xffb02e : 0xd8ff42); radar(); }

function startGame() {
  initAudio(); Object.assign(opt, Object.fromEntries(new FormData($('menuform')))); opt.overs = +opt.overs; opt.replays = $('o-replays').checked; opt.voice = $('o-voice').checked; store.set('options', opt); setVoice(opt.voice); setMuted(!opt.sound); ground.setTime(opt.time);
  I = newInnings({ overs: opt.overs, target: opt.mode === 'chase' ? makeTarget(opt.overs, opt.level) : null }); clearPlay(); lastHit = back = null; wheel = []; aim = 0; party = shows = 0; pause(false); setShot(false); $('menu').hidden = $('end').hidden = true; $('toast').className = 'toast'; toastT = 0; signal = null;
  message(I.target ? `CHASE ${I.target}.` : 'OWN THE INNINGS.', `${I.overs} over${I.overs > 1 ? 's' : ''}, ${I.wicketLimit} wickets in hand.`); comment(I.target ? `The Comets need ${I.target} to win.` : 'The Comets are ready to bat.'); sfx.horn(); ground.wave(); pickField(); hud(); waitFor = 2.4; set('wait'); snapCam = true;
}
function toMenu() { clearPlay(); lastHit = null; pause(false); $('end').hidden = true; $('menu').hidden = false; set('menu'); }
function pickField() { fieldName = pick(Object.keys(FIELDS)); field = FIELDS[fieldName].map(p => [...p]); }
function clearPlay() { del = sw = shot = null; settled = bounced = false; trailPts = []; ball.visible = false; resetWicket(); $('timing').classList.remove('show'); $('speed').classList.remove('show'); }
function prepare() {
  clearPlay(); if (I.legal % 6 === 0 && I.over.legal >= 6) { I.over = []; hud(); } if (Math.random() < .4) pickField();
  del = makeDelivery({ level: opt.level, free: I.free }); field[0] = del.spin ? [.45, 5.1] : [.75, 7.2]; fielders.forEach((p, i) => p.home.set(field[i][0], 0, field[i][1])); radar(); bowler.g.position.set(-.62, 0, del.spin ? -17 : -22); set('runup');
}
function swing() {
  if (paused || state !== 'ball' || sw || settled) return;
  const err = st - del.T, grade = gradeSwing(err, opt.level), contact = grade ? Math.max(del.T, st + .03) : st + .12;
  sw = { from: st, contact, grade, err, x: del.pos(contact).x, y: del.pos(contact).y, aim, loft };
  $('timingword').textContent = (grade ?? 'MISSED') + (grade === 'PERFECT' ? '' : err < 0 ? ' · EARLY' : ' · LATE');
}
function connect() {
  const from = del.pos(sw.contact); from.y = Math.max(.25, from.y); const vel = launch(sw.grade, sw.err, { aim: sw.aim, loft: sw.loft, line: del.line });
  shot = resolveShot(from, vel, { field, catchChance: sw.grade === 'PERFECT' ? 0 : LEVELS[opt.level].catches }); Object.assign(shot, { del, sw, field, back: vel.z > 0 }); settled = false;
  sfx.bat(sw.grade); if (navigator.vibrate) navigator.vibrate(sw.grade === 'PERFECT' ? 60 : 30); $('timing').classList.remove('show'); trailPts = []; set('shot');
}
/** Put one finished ball into the scorebook and tell everybody about it. */
function settle({ runs = 0, out = false, hit = false, how = '' }) {
  settled = true; const r = applyBall(I, del, { runs, out, hit }), bonus = r.noball ? ' No-ball, plus one.' : '';
  let sig = null, line;
  if (r.out) { toast(how === 'bowled' ? 'BOWLED!' : 'CAUGHT!', 'wicket'); line = pick(LINES[how]); sig = 'W'; party = 2.6; sfx.crowd(.55, 1.6); ground.cheer(.5); message('WICKET!', `${I.wicketLimit - I.wickets} left in hand.`); }
  else if (runs === 6) { toast('SIX!', 'six'); line = pick(LINES[6]) + ` ${Math.round(shot.distance * 2.3)} metres.`; sig = '6'; sfx.crowd(1, 3.2); sfx.horn(); ground.cheer(1.7); ground.wave(); shows = 6; message('MAXIMUM!', `${Math.round(shot.distance * 2.3)} m`); }
  else if (runs === 4) { toast('FOUR!', 'four'); line = pick(LINES[4]); sig = '4'; sfx.crowd(.8, 2.4); ground.cheer(1.2); message('FOUR!', 'Races to the rope.'); }
  else if (r.wide) { toast('WIDE'); line = 'Too wide. Extra run.'; sig = 'wd'; message('WIDE BALL.', 'One extra, and it has to be bowled again.'); }
  else if (r.saved) { toast('NOT OUT!'); line = del.free ? 'Not out, it is a free hit!' : 'Not out, it is a no-ball!'; message('SAVED.', 'You cannot be out off that ball.'); }
  else if (runs) { toast(runs + (runs > 1 ? ' RUNS' : ' RUN')); line = shot.dropped ? pick(LINES.drop) : pick(LINES[runs]); sfx.crowd(.3, .8); message(shot.dropped ? 'DROPPED!' : 'WELL RUN.', `${sw.grade} contact.`); }
  else { toast(r.noball ? 'NO-BALL' : 'DOT BALL'); line = shot?.dropped ? pick(LINES.drop) : pick(LINES[hit ? 'dot' : sw ? 'miss' : 'leave']); if (sw && !hit) sfx.groan(); message(hit ? 'FIELDED.' : sw ? 'BEATEN.' : 'LEFT ALONE.', 'Pick your gap for the next one.'); }
  if (r.noball) { sig = I.free ? 'FH' : 'nb'; }
  if (hit) { wheel.push({ x: shot.path[Math.min(shot.path.length - 1, Math.round(shot.at / STEP))].x, z: shot.path[Math.min(shot.path.length - 1, Math.round(shot.at / STEP))].z, runs, out: r.out }); if (runs >= 4) { lastHit = shot; autoReplay = opt.replays; } }
  signal = sig; signalT = 2.6; comment(line + bonus + (I.free ? ' Free hit next ball!' : '')); hud();
}
function nextBall() {
  if (autoReplay) { autoReplay = false; waitFor = 1; set('wait'); replay(); return; }
  if (I.done) return finish();
  waitFor = I.over.legal >= 6 ? 1.9 : 1.1; if (I.over.legal >= 6) message('END OF THE OVER.', `Comets ${I.runs}/${I.wickets}.`); set('wait');
}
function finish() {
  set('over'); $('speed').classList.remove('show'); const key = `best.${I.overs}.${opt.level}`, best = store.get(key, 0), record = I.runs > best && I.runs > 0; if (record) store.set(key, I.runs);
  const title = I.target ? (I.won ? 'YOU WIN!' : I.runs === I.target - 1 ? 'MATCH TIED' : 'SO CLOSE.') : 'INNINGS COMPLETE', sub = I.target ? (I.won ? `Won with ${plural(I.overs * 6 - I.legal, 'ball')} and ${plural(I.wicketLimit - I.wickets, 'wicket')} to spare.` : I.runs === I.target - 1 ? 'Scores level.' : `Lost by ${plural(I.target - 1 - I.runs, 'run')}.`) : record ? 'A new personal best!' : `Personal best: ${best}`;
  $('endtitle').textContent = title; $('endsub').textContent = sub; $('endstats').innerHTML = [['Score', `${I.runs}/${I.wickets}`], ['Overs', oversText(I.legal)], ['Sixes', I.sixes], ['Fours', I.fours], ['Extras', I.extras], ['Run rate', I.legal ? (I.runs / I.legal * 6).toFixed(1) : '0.0']].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
  drawWheel(); $('end').hidden = false; $('again').focus({ preventScroll: true }); hud(); if (I.won || record) { shows = 14; ground.cheer(3); ground.wave(); sfx.crowd(1, 5); sfx.horn(); } comment(title.replace('.', '') + '. ' + sub);
}
function drawWheel() { const g = $('wheel').getContext('2d'), k = 105 / BOUNDARY; g.setTransform(2, 0, 0, 2, 0, 0); g.clearRect(0, 0, 230, 230); g.save(); g.translate(115, 115); g.fillStyle = '#3f7d2f'; g.beginPath(); g.arc(0, 0, 108, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); g.fillStyle = '#d8bb88'; g.fillRect(-4, -13 * k, 8, 17 * k); g.lineCap = 'round'; for (const s of wheel) { g.strokeStyle = s.out ? '#ff4e57' : s.runs === 6 ? '#ffd24a' : s.runs === 4 ? '#6fd3ff' : '#ffffffb0'; g.lineWidth = s.runs >= 4 ? 2.6 : 1.6; g.beginPath(); g.moveTo(0, CONTACT_Z * k); g.lineTo(clamp(s.x * k, -106, 106), clamp(s.z * k, -106, 106)); g.stroke(); } g.restore(); }
function replay() { if (!lastHit || paused || !['wait', 'over'].includes(state)) return; back = { state, h: $('headline').textContent, s: $('sub').textContent }; toastT = 0; $('toast').className = 'toast'; $('end').hidden = true; trailPts = []; bounced = false; resetWicket(); set('replay'); snapCam = true; }
function endReplay() { if (state !== 'replay') return; const b = back; back = null; ball.visible = false; trailPts = []; message(b.h, b.s); set(b.state); if (b.state === 'over') $('end').hidden = false; waitFor = .9; snapCam = true; if (b.state === 'wait' && I.done) finish(); }
function pause(p) { if (p && !live()) return; paused = p; $('paused').hidden = !p; suspend(p); if (!p) clock.getDelta(); }
function cycleCamera() { opt.camera = { tv: 'batter', batter: 'side', side: 'tv' }[opt.camera] ?? 'tv'; store.set('options', opt); $('cam').title = 'Camera: ' + opt.camera; comment({ tv: 'Camera: broadcast', batter: 'Camera: behind the batter', side: 'Camera: side on' }[opt.camera]); snapCam = true; radar(); }
function sound() { opt.sound = !opt.sound; store.set('options', opt); setMuted(!opt.sound); $('snd').textContent = opt.sound ? '🔊' : '🔇'; $('snd').setAttribute('aria-pressed', String(!opt.sound)); }

/* ---------- Controls ---------- */
for (const [id, f] of Object.entries({ again: startGame, tomenu: toMenu, quit: toMenu, restart: startGame, resume: () => pause(false), replay, cam: cycleCamera, snd: sound, pausebtn: () => pause(!paused), loft: () => setShot(!loft), endreplay: replay })) $(id).addEventListener('click', e => { e.currentTarget.blur(); f(); });
$('menuform').addEventListener('submit', e => { e.preventDefault(); startGame(); }); $('menuform').addEventListener('change', e => { if (e.target.name === 'time') { opt.time = e.target.value; ground.setTime(opt.time); } });
$('swing').addEventListener('pointerdown', e => { e.preventDefault(); swing(); });
let drag = null; $('game').addEventListener('pointerdown', e => { if (state === 'replay') return endReplay(); if (e.pointerType === 'mouse') swing(); else drag = { x: e.clientX, aim }; }); addEventListener('pointermove', e => { if (drag && e.pointerType !== 'mouse') { aim = clamp(drag.aim + (e.clientX - drag.x) / 130 * side(), -1, 1); radar(); } }); for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => { drag = null; });
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return; const k = e.code; if (state === 'menu' || (state === 'over' && k !== 'KeyR')) return; // let forms and buttons work normally
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(k)) e.preventDefault(); if (e.repeat) return; keys[k] = true;
  if (k === 'Escape' || k === 'KeyP') { state === 'replay' ? endReplay() : pause(!paused); } else if (paused) return;
  else if (k === 'Space') state === 'replay' ? endReplay() : swing(); else if (k === 'ArrowUp' || k === 'KeyW') setShot(true); else if (k === 'ArrowDown' || k === 'KeyS') setShot(false); else if (k === 'KeyR') replay(); else if (k === 'KeyC') cycleCamera(); else if (k === 'KeyM') sound();
});
addEventListener('keyup', e => { keys[e.code] = false; }); addEventListener('blur', () => { keys = {}; }); document.addEventListener('visibilitychange', () => { if (document.hidden && live()) pause(true); });

/* ---------- Animation ---------- */
const HANDS = V(-.27, .98, 1.33), t1 = V(0, 0, 0), t2 = V(0, 0, 0), t3 = V(0, 0, 0);
function poseBat(theta, phi, rx, ry) { bat.position.set(HANDS.x + rx, HANDS.y + ry + Math.max(0, Math.abs(theta) - .6) * .22, HANDS.z - Math.sin(theta) * .22); bat.rotation.set(theta, 0, phi); }
function holdBat() { bat.updateMatrixWorld(); batter.g.updateMatrixWorld(true); reach(batter, 1, bat.localToWorld(t1.set(0, .08, 0))); reach(batter, 0, bat.localToWorld(t1.set(0, -.06, 0))); }
function batPose(t, s, now) { // t is the delivery clock, s the swing (or null)
  const g = batter.g; g.position.set(BX, 0, 1.45); g.rotation.y = Math.PI / 2 + .3; crouch(batter, .32, .3); spread(batter, .17); batter.head.rotation.set(0, .9, 0);
  if (!s) { const k = ease(clamp((t + .4) / .6, 0, 1)), tap = t < -.4 ? Math.max(0, Math.sin(now * 5)) * .08 : 0; poseBat(lerp(-.12 - tap, -1.75, k), lerp(.28, .1, k), 0, lerp(-.12, .08, k)); return holdBat(); }
  const shift = clamp(s.x - .25, -.15, .6), high = Math.max(0, s.y - .6) * .85, hx = shift * .85, phi = clamp(Math.atan2(s.x - HANDS.x - hx, .62) * .9, -.4, 1), aimR = -(s.aim ?? 0) * .7;
  const pre = clamp((t - s.from) / Math.max(.02, s.contact - s.from), 0, 1), post = 1 - (1 - clamp((t - s.contact) / .38, 0, 1)) ** 2, k = ease(pre);
  g.position.x += shift * .8 * k; g.position.z -= .3 * k; batter.legs[1].h.rotation.x -= .35 * k; batter.legs[1].h.rotation.z += .4 * k; batter.torso.rotation.y = aimR * post + .5 * post;
  if (t < s.contact) poseBat(lerp(-1.75, .1, pre * pre), phi * k, hx * k, high * k); else poseBat(lerp(.1, s.loft ? 2.75 : 1.9, post), lerp(phi, aimR * .8, post), lerp(hx, hx * .5, post), lerp(high, .35, post)); holdBat();
}
const pathAt = (s, t, out) => { const f = clamp(t / STEP, 0, s.path.length - 1), i = Math.floor(f), a = s.path[i], b = s.path[Math.min(i + 1, s.path.length - 1)], k = f - i; return out.set(lerp(a.x, b.x, k), lerp(a.y, b.y, k), lerp(a.z, b.z, k)); };
function carry(b, p, phase) { b.position.copy(p.g.position).add(t2.set(Math.cos(p.g.rotation.y) * -.3, .92 + Math.sin(phase) * .06, -Math.sin(p.g.rotation.y) * -.3)); b.rotation.set(0, p.g.rotation.y, 0); b.rotateX(-.9 + Math.sin(phase) * .2); }
function runBetween(s, t) { // batters cross for each run taken
  if (!s.runs || s.runs > 3 || t < .45) return false; const total = s.at - .1, leg = clamp((t - .45) / (total - .45), 0, 1) * s.runs, n = Math.min(s.runs - 1, Math.floor(leg)), f = leg - n, odd = n % 2, done = leg >= s.runs;
  for (const [p, b, x, a, z] of [[batter, bat, -1.35, 1.45, -11.4], [runner, bat2, 1.55, -11.9, 1.9]]) { const from = odd ? z : a, to = odd ? a : z; p.g.position.set(lerp(p.g.position.x, x, .2), 0, lerp(from, to, f)); p.g.rotation.y = to > from ? 0 : Math.PI; if (done) stand(p, t); else runPose(p, t * 15 + x); carry(b, p, t * 15); } return true;
}
function chase(s, t) { // everybody moves; the chosen fielder gets there
  fielders.forEach((p, i) => { const h = t3.set(s.field[i][0], 0, s.field[i][1]);
    if (i === s.fielder) { const e = s.path[Math.round(s.at / STEP)], k = clamp((t - .3) / Math.max(.15, s.at - .3), 0, 1), dx = e.x - h.x, dz = e.z - h.z, d = Math.hypot(dx, dz), stop = d > .35 ? (d - .35) / d : 0; p.g.position.set(h.x + dx * k * stop, 0, h.z + dz * k * stop); if (d > .5 && k < 1) { p.g.rotation.y = Math.atan2(dx, dz); runPose(p, t * 15); } else { faceTo(p, ball.position); if (t >= s.at - .05) { if (s.wicket) { crouch(p, .25, 0); reach(p, 0, ball.position); reach(p, 1, ball.position); } else { crouch(p, .8, .9); armsTo(p, -1, -.2); } } else ready(p, t); } }
    else { p.g.position.copy(h); if (i !== 1 || t > .5) { faceTo(p, ball.position); stand(p, t); } } });
}
function faceTo(p, v) { p.g.rotation.y = Math.atan2(v.x - p.g.position.x, v.z - p.g.position.z); }
const STRIKER = V(0, 0, CONTACT_Z);
function idleField(dt, now) {
  fielders.forEach((p, i) => { if (p === bowler && ['runup', 'ball'].includes(state)) return; const target = party > 0 ? t3.set(bowler.home.x + Math.cos(i * .6) * 1.5, 0, bowler.home.z + 1.4 + Math.sin(i * .6) * 1.5) : t3.copy(p.home); if (p === bowler && state === 'wait' && party <= 0) target.z = -20;
    const d = p.g.position.distanceTo(target); if (d > .25) { const step = Math.min(d, dt * (d > 6 ? 9 : 4.5)); p.g.rotation.y = Math.atan2(target.x - p.g.position.x, target.z - p.g.position.z); p.g.position.lerp(target, step / d); runPose(p, now * 13 + i, .8); } else if (party > 0) celebrate(p, now + i * .3); else { faceTo(p, STRIKER); p === keeper && state !== 'menu' ? (crouch(p, .95, .6), spread(p, .3), armsTo(p, -.6, -.5, -.05)) : state === 'runup' || state === 'ball' ? ready(p, now) : stand(p, now); } });
}
function bowlerPose(t) { // t = 0 is the moment of release
  const len = del?.spin ? 5 : 9.7, k = clamp((t + RUNUP) / RUNUP, 0, 1), after = clamp(t / .8, 0, 1), end = -12.3; bowler.g.rotation.y = 0; bowler.g.position.set(-.62, 0, lerp(end - len, end, k) + ease(after) * 1.5); runPose(bowler, k * (del?.spin ? 13 : 21) + after * 4, 1 - after);
  if (t > -.32) { const a = clamp((t + .32) / .55, 0, 1), jump = Math.sin(clamp((t + .32) / .3, 0, 1) * Math.PI) * .22; bowler.body.position.y += jump; const r = bowler.arms[0], l = bowler.arms[1]; r.h.rotation.set(-.2 + a * 5.4, 0, -.06); r.k.rotation.x = 0; l.h.rotation.set(lerp(-2.8, .5, a), 0, .15); l.k.rotation.x = -.3; bowler.torso.rotation.x = lerp(-.18, .75, a); if (after >= 1) stand(bowler, t); }
}
function umpirePose(now) { faceTo(umpire, STRIKER); stand(umpire, now); if (signal && signalT > 0) { crouch(umpire, 0, 0); SIGNALS[signal](now).forEach(([x, z, e], i) => { umpire.arms[i].h.rotation.set(x, 0, z); umpire.arms[i].k.rotation.x = e; }); } }

/* ---------- Cameras ---------- */
const cp = V(0, 9, 30), cl = V(0, 1, 0), look = V(0, 1, 0); let fov = 40, cf = 40, snapCam = true, cutKey = '';
function cameraFor(now) {
  const wide = camera.aspect < .8; let key = opt.camera;
  if (state === 'menu') { const a = now * .07 + 2.2; cp.set(Math.sin(a) * 21, 6.5 + Math.sin(now * .11) * 1.5, Math.cos(a) * 21); cl.set(0, 4.6, 0); fov = wide ? 68 : 52; key = 'menu'; }
  else if (state === 'over') { cp.set(17, 5, 17); cl.set(-3, 5, -6); fov = wide ? 66 : 50; key = 'over'; }
  else if (state === 'replay') { const b = ball.position; if (st < PRE + .5) { cp.set(3.6, 1.15, -2.6); cl.set(-.1, .85, 1.3); fov = wide ? 52 : 34; key = 'r1'; } else { cp.set(b.x * .3 + (b.x > 0 ? -5 : 5), 3.2, lastHit.back ? -9 : 11); cl.copy(b); fov = wide ? 58 : 40; key = 'r2'; } }
  else if (state === 'shot' && st > .28) { const b = ball.position; if (shot.back) { cp.set(b.x * .1, 9.5, -25.5); fov = 30; key = 'sB'; } else { cp.set(b.x * .1, 9.5, 25.5); fov = 32; key = 'sF'; } if (wide) fov += 14; cl.set(b.x * .92, Math.max(.8, b.y * .85), b.z * .92); }
  else if (state === 'shot' && opt.camera !== 'batter') return; // hold the shot until the cut
  else if (opt.camera === 'tv') { cp.set(.5, 6.3, -27.8); cl.set(.05, wide ? -.3 : 1.35, -.6); fov = wide ? 31 : 23; }
  else if (opt.camera === 'batter') { cp.set(.25, 3.5, 10.6); cl.set(0, .9, -5); fov = wide ? 56 : 42; }
  else { cp.set(17, 3.4, -3); cl.set(0, 1, -4.4); fov = wide ? 76 : 50; }
  if (key !== cutKey) { snapCam = true; cutKey = key; }
}

/* ---------- Main loop ---------- */
const clock = new THREE.Clock(); let now = 0, slow = 0, frames = 0; const hand = V(0, 0, 0), dummy = new THREE.Object3D();
function frame() {
  requestAnimationFrame(frame); const raw = clock.getDelta(); if (paused) { renderer.render(scene, camera); return; } const dt = Math.min(raw, .1); now += dt; st += dt * (state === 'replay' ? .4 : 1);
  // Drop the resolution if this device cannot keep up
  if (++frames > 90) { slow = lerp(slow, raw > .024 ? 1 : 0, .03); if (slow > .7 && ratio > .8) { ratio = Math.max(.75, ratio * .8); renderer.setPixelRatio(ratio); slow = 0; frames = 0; } }
  const turn = (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0); if (turn && live()) { aim = clamp(aim + turn * side() * dt * 1.9, -1, 1); radar(); }
  arrow.visible = ['wait', 'runup', 'ball'].includes(state); arrow.rotation.y = -aim * 1.35;

  if (state === 'wait' && st >= waitFor) prepare();
  else if (state === 'runup') { ball.visible = true; if (st >= RUNUP) { const o = st - RUNUP; set('ball'); st = o; $('fill').style.width = '0%'; $('timing').classList.add('show'); $('speed').innerHTML = `<b>${del.kmh}</b> km/h<small>${del.free ? 'FREE HIT · ' : ''}${del.name}</small>`; $('speed').classList.add('show'); } }
  if (state === 'ball') {
    ball.position.copy(del.pos(st)); if (!bounced && st >= del.tb) { bounced = true; sfx.bounce(); dust(ball.position, 14); }
    $('fill').style.width = clamp(st / del.T * 50, 0, 100) + '%'; if (!sw) { const e = st - del.T; $('timingword').textContent = Math.abs(e) <= TIMING.good * LEVELS[opt.level].window ? 'NOW!' : e > 0 ? 'TOO LATE' : 'WATCH THE BALL'; }
    if (sw?.grade && st >= sw.contact) connect();
    else if (!settled && st >= del.tStumps && !sw?.grade) { $('timing').classList.remove('show'); if (del.hitsStumps) breakWicket(); settle({ out: del.hitsStumps, how: 'bowled' }); }
    if (state === 'ball' && settled) { const b = ball.position, stop = del.hitsStumps ? STUMPS_Z + .5 : keeper.g.position.z - .3; if (b.z > stop) { b.z = stop; if (del.hitsStumps) b.y = .08; } if (st > del.T + 1.7) nextBall(); }
  }
  const showing = state === 'shot' || state === 'replay';
  if (showing) {
    const s = state === 'replay' ? lastHit : shot, t = state === 'replay' ? st - PRE : st; if (t < 0) ball.position.copy(s.del.pos(s.sw.contact + t)); else pathAt(s, s.fielder < 0 ? t : Math.min(t, s.at), ball.position); ball.visible = true;
    batPose(s.sw.contact + t, t < s.sw.from - s.sw.contact ? null : s.sw, now); if (!runBetween(s, t)) stand(runner, now); chase(s, Math.max(0, t)); if (!(s.fielder === 1 && t > .3) && t < .5) bowlerPose(s.sw.contact + t);
    if (state === 'shot') { if (!settled && t >= s.at) { if (s.wicket) sfx.catch(); settle({ runs: s.runs, out: s.wicket, hit: true, how: 'caught' }); } if (settled && t >= Math.max(s.end, s.at + (s.runs >= 4 || s.wicket ? 1.5 : .9))) nextBall(); }
    else if (t >= s.end) endReplay();
  } else {
    idleField(dt, now); batPose(state === 'ball' ? st : state === 'runup' ? st - RUNUP : -2, state === 'ball' ? sw : null, now); runner.g.position.copy(runner.home); runner.g.rotation.y = 0; if (state === 'ball') { runPose(runner, 1, .4); runner.g.position.z += Math.min(.9, st); } else stand(runner, now); carry(bat2, runner, 0);
    if (state === 'runup' || state === 'ball') bowlerPose(state === 'runup' ? st - RUNUP : st);
    if (state === 'runup') { bowler.g.updateMatrixWorld(true); bowler.arms[0].hand.getWorldPosition(hand); ball.position.copy(hand); }
  }
  if (state === 'shot' || state === 'replay') carryRunner(); party = Math.max(0, party - dt); signalT -= dt; umpirePose(now); faceTo(legUmpire, STRIKER); stand(legUmpire, now);
  screens();

  // Ball trail
  if ((state === 'ball' && !settled) || showing) { trailPts.unshift(ball.position.clone()); if (trailPts.length > TR) trailPts.pop(); } else if (trailPts.length) trailPts.pop();
  for (let i = 0; i < TR; i++) { const p = trailPts[i], z = p ? (1 - i / TR) * (showing ? 1.3 : .85) : 0; if (p) dummy.position.copy(p); dummy.scale.setScalar(z || .0001); dummy.updateMatrix(); trail.setMatrixAt(i, dummy.matrix); } trail.instanceMatrix.needsUpdate = true;
  ball.scale.setScalar(clamp(camera.position.distanceTo(ball.position) * camera.fov / 700, 1, 2.6)); ball.rotation.x -= dt * 16;
  wicket.forEach(w => { if (!w.v) return; w.v.y -= G * dt; w.o.position.addScaledVector(w.v, dt); if (w.o.position.y < .04) { w.o.position.y = .04; w.v.set(0, 0, 0); w.spin = 0; } w.o.rotation.x += w.spin * dt; });
  if (shows > 0 && (showT -= dt) < 0) { showT = rand(.18, .45); shows--; firework(); }
  for (let i = 0; i < PN; i++) { const p = pv[i]; if (p.life <= 0) continue; p.life -= dt; if (p.life <= 0) { pPos[i * 3 + 1] = -99; continue; } p.y -= p.g * dt; pPos[i * 3] += p.x * dt; pPos[i * 3 + 1] += p.y * dt; pPos[i * 3 + 2] += p.z * dt; const k = p.life / p.max; pCol[i * 3] = p.r * k; pCol[i * 3 + 1] = p.gr * k; pCol[i * 3 + 2] = p.b * k; } pg.attributes.position.needsUpdate = pg.attributes.color.needsUpdate = true;
  if (toastT > 0 && (toastT -= dt) <= 0) $('toast').classList.remove('show');
  $('center').classList.toggle('hide', state !== 'wait' || toastT > 0); $('replaytag').classList.toggle('show', state === 'replay');
  cameraFor(now); const k = snapCam ? 1 : 1 - Math.exp(-dt * 6); snapCam = false; camera.position.lerp(cp, k); look.lerp(cl, k); cf = lerp(cf, fov, k); if (Math.abs(camera.fov - cf) > .01) { camera.fov = cf; camera.updateProjectionMatrix(); } camera.lookAt(look); ground.update(dt, now); renderer.render(scene, camera);
}
function carryRunner() { const s = state === 'replay' ? lastHit : shot, t = state === 'replay' ? st - PRE : st; if (s && (!s.runs || s.runs > 3 || t < .45)) carry(bat2, runner, 0); }
function screens() { ground.screens[0].visible = camera.position.z > -20; ground.screens[1].visible = camera.position.z < 20; }
function resize() { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); snapCam = true; } addEventListener('resize', resize); resize();

for (const n of ['mode', 'overs', 'level', 'time']) { const r = $('menuform').querySelector(`[name=${n}][value="${opt[n]}"]`); if (r) r.checked = true; } $('o-replays').checked = opt.replays; $('o-voice').checked = opt.voice; $('snd').textContent = opt.sound ? '🔊' : '🔇';
set('menu'); hud(); document.fonts?.ready.then(drawBoard); $('loading').remove(); frame();
