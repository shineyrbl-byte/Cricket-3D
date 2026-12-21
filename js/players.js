// Jointed cricketers: hips, knees, shoulders and elbows, with poses for batting, bowling, fielding and umpiring.
import * as THREE from 'three';
import { canvasTexture } from './stadium.js';

const M = (color, roughness = .85, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const SKINS = [0x8a5a3a, 0xa8734d, 0xc08a60, 0x9a6643].map(c => M(c, .7));
const white = M(0xf5f5f0), black = M(0x15181b), hairM = M(0x17110d, .95), steel = M(0xb8c0c6, .35, .7), sole = M(0xe9ecee);
const geo = {
  torso: new THREE.CapsuleGeometry(.165, .3, 6, 14), hip: new THREE.SphereGeometry(.165, 14, 10), head: new THREE.SphereGeometry(.118, 18, 14), hair: new THREE.SphereGeometry(.127, 16, 10, 0, 6.3, 0, 1.45), neck: new THREE.CylinderGeometry(.052, .06, .12, 10),
  uarm: new THREE.CapsuleGeometry(.056, .22, 4, 10), farm: new THREE.CapsuleGeometry(.041, .2, 4, 10), hand: new THREE.SphereGeometry(.05, 10, 8), glove: new THREE.SphereGeometry(.075, 12, 8), thigh: new THREE.CapsuleGeometry(.088, .3, 4, 10), shin: new THREE.CapsuleGeometry(.062, .32, 4, 10), shoe: new THREE.CapsuleGeometry(.05, .15, 4, 8), pad: new THREE.CapsuleGeometry(.1, .4, 4, 12), cap: new THREE.SphereGeometry(.133, 16, 10, 0, 6.3, 0, 1.4), peak: new THREE.CylinderGeometry(.1, .1, .015, 16, 1, false, -1.57, 3.14), helmet: new THREE.SphereGeometry(.148, 18, 12, 0, 6.3, 0, 1.5), bar: new THREE.TorusGeometry(.125, .006, 5, 14, 2.4),
};
function part(g, m, p, x = 0, y = 0, z = 0) { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; p.add(o); return o; }
const shirtBack = (hex, number, trim) => canvasTexture(256, 256, g => { g.fillStyle = hex; g.fillRect(0, 0, 256, 256); g.fillStyle = trim; g.fillRect(0, 226, 256, 30); g.font = "900 104px 'Barlow Condensed',Arial Narrow,Arial"; g.textAlign = 'center'; g.fillText(number, 128, 165); g.font = "800 26px 'Barlow Condensed',Arial Narrow,Arial"; for (const x of [0, 256]) g.fillText('NIGHT', x, 110); });
const UARM = .3, FARM = .27, THIGH = .45, SHIN = .43, DOWN = new THREE.Vector3(0, -1, 0);
let count = 0;

export function person(scene, { shirt = '#c8313a', trim = '#ffd24a', trousers = shirt, number = 7, kind = 'fielder' } = {}) {
  const skin = SKINS[count++ % SKINS.length], cloth = M(shirt), pants = M(trousers), g = new THREE.Group(); scene.add(g);
  const body = new THREE.Group(); body.position.y = .95; g.add(body);
  const torso = new THREE.Group(); body.add(torso);
  // Capsule UVs start at the chest and run round the body, so the number at u = .5 sits on the back.
  const jersey = new THREE.MeshStandardMaterial({ map: shirtBack(shirt, number, trim), roughness: .85 });
  const t = part(geo.torso, jersey, torso, 0, .3, 0); t.scale.set(1.18, 1, .78); part(geo.hip, pants, body, 0, .02, 0).scale.set(1.05, .8, .8);
  part(geo.neck, skin, torso, 0, .59, 0); const head = new THREE.Group(); head.position.y = .73; torso.add(head); part(geo.head, skin, head).scale.set(.92, 1.12, 1); part(geo.hand, skin, head, 0, -.02, .11).scale.set(.32, .4, .4);
  for (const s of [-1, 1]) part(geo.hand, black, head, s * .042, .02, .103).scale.set(.15, .13, .15);
  if (kind === 'batter') { part(geo.helmet, cloth, head, 0, .025, 0); part(geo.peak, cloth, head, 0, .045, .1).scale.set(1.1, 1, .9); for (let i = 0; i < 4; i++) { const b = part(geo.bar, steel, head, 0, -.0 - i * .032, .03); b.rotation.set(Math.PI / 2, 0, .37); } }
  else if (kind === 'umpire') { part(geo.cap, white, head, 0, .03, 0); const br = part(geo.peak, white, head, 0, .05, 0); br.geometry = new THREE.CylinderGeometry(.24, .24, .012, 24); }
  else { part(geo.hair, hairM, head, 0, .0, -.02).rotation.x = -.45; part(geo.cap, cloth, head, 0, .025, 0); part(geo.peak, cloth, head, 0, .045, .09); }
  const legs = [-1, 1].map(s => { const h = new THREE.Group(); h.position.x = s * .098; body.add(h); part(geo.thigh, pants, h, 0, -.22, 0); const k = new THREE.Group(); k.position.y = -THIGH; h.add(k); part(geo.shin, pants, k, 0, -.2, 0); const f = part(geo.shoe, sole, k, 0, -SHIN - .02, .06); f.rotation.x = Math.PI / 2; if (kind !== 'fielder' && kind !== 'umpire') { const p = part(geo.pad, white, k, 0, -.13, .035); p.scale.set(1, 1, .6); } return { h, k }; });
  const arms = [-1, 1].map(s => { const h = new THREE.Group(); h.position.set(s * .225, .47, 0); torso.add(h); part(geo.uarm, cloth, h, 0, -.13, 0); const k = new THREE.Group(); k.position.y = -UARM; h.add(k); part(geo.farm, kind === 'batter' ? cloth : skin, k, 0, -.12, 0); const pad = kind === 'batter' || kind === 'keeper'; const hand = part(pad ? geo.glove : geo.hand, pad ? (kind === 'keeper' ? M(0xf0a12a) : white) : skin, k, 0, -FARM - .01, 0); if (kind === 'keeper') hand.scale.setScalar(1.35); return { h, k, hand }; });
  return { g, body, torso, head, legs, arms, home: new THREE.Vector3(), run: 0 };
}
export function crouch(p, c, lean = c * .7) { const d = (THIGH + SHIN) * (1 - Math.cos(c)); p.body.position.y = .95 - d; p.torso.rotation.set(lean, 0, 0); p.head.rotation.set(-lean * .7, 0, 0); for (const l of p.legs) { l.h.rotation.set(-c, 0, 0); l.k.rotation.x = c * 2; } }
export function spread(p, a) { p.legs[0].h.rotation.z = -a; p.legs[1].h.rotation.z = a; }
export function armsTo(p, sx, elbow, sz = .08) { p.arms.forEach((a, i) => { a.h.rotation.set(sx, 0, i ? sz : -sz); a.k.rotation.x = elbow; }); }
export function runPose(p, phase, amt = 1) {
  crouch(p, 0, .16 * amt); p.body.position.y = .93 + Math.abs(Math.sin(phase)) * .05 * amt;
  p.legs.forEach((l, i) => { const s = Math.sin(phase + i * Math.PI); l.h.rotation.set(-s * .85 * amt - .1 * amt, 0, 0); l.k.rotation.x = (.35 + .95 * Math.max(0, Math.cos(phase + i * Math.PI + .5) * -1)) * amt; });
  p.arms.forEach((a, i) => { a.h.rotation.set(Math.sin(phase + i * Math.PI) * .85 * amt, 0, i ? .1 : -.1); a.k.rotation.x = -1.45 * amt; });
}
export function ready(p, t) { const s = Math.sin(t * 1.4 + p.home.x) * .03; crouch(p, .5 + s, .55); spread(p, .16); armsTo(p, -.75, -.55, .1); }
export function stand(p, t) { crouch(p, 0, .02 + Math.sin(t * 1.2 + p.home.x) * .01); spread(p, .05); armsTo(p, .05, -.18, .12); }
export function celebrate(p, t) { crouch(p, .1 + .12 * Math.abs(Math.sin(t * 7)), 0); p.body.position.y += Math.abs(Math.sin(t * 7)) * .28; p.arms.forEach((a, i) => { a.h.rotation.set(-2.8 + Math.sin(t * 9 + i) * .2, 0, i ? .3 : -.3); a.k.rotation.x = -.3; }); }

// Two-bone reach: put hand i on a world-space point, elbow bending outwards and back.
const v = new THREE.Vector3(), q = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0);
export function reach(p, i, target) {
  const a = p.arms[i]; v.copy(target); p.torso.worldToLocal(v).sub(a.h.position); const d = THREE.MathUtils.clamp(v.length(), .12, UARM + FARM - .005); v.normalize();
  const A = Math.acos((UARM ** 2 + d * d - FARM ** 2) / (2 * UARM * d)), E = Math.PI - Math.acos(THREE.MathUtils.clamp((UARM ** 2 + FARM ** 2 - d * d) / (2 * UARM * FARM), -1, 1));
  a.h.quaternion.setFromUnitVectors(DOWN, v).multiply(q.setFromAxisAngle(X, A)); a.k.rotation.set(-E, 0, 0);
}
export const SIGNALS = { // umpire arm poses as [right, left] of [x, z, elbow]
  6: () => [[-3.05, -.12, 0], [-3.05, .12, 0]], 4: t => [[-1.35, Math.sin(t * 7) * .7, -.15], [.05, .12, -.15]], W: () => [[-2.9, -.05, -.05], [.05, .12, -.15]],
  wd: () => [[0, -1.57, 0], [0, 1.57, 0]], nb: () => [[0, -1.57, 0], [.05, .12, -.15]], FH: t => [[-2.8 + Math.sin(t * 8) * .3, Math.cos(t * 8) * .3, 0], [.05, .12, -.15]],
};
