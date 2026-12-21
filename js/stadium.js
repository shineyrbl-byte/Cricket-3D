// Sky, light, turf, stands and crowd.
import * as THREE from 'three';
import { BOUNDARY, STUMPS_Z } from './engine.js';

const rand = (a, b) => a + Math.random() * (b - a);
export const mobile = matchMedia('(pointer:coarse)').matches;

export function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function speckle(g, w, h, n, colors, size = 2) { for (let i = 0; i < n; i++) { g.fillStyle = colors[i % colors.length]; g.fillRect(Math.random() * w, Math.random() * h, rand(1, size), rand(1, size)); } }

export const TIMES = {
  day:   { zenith: 0x2467b8, horizon: 0xb9d8ee, fog: 0xbcd6e6, sun: 0xfff3dc, sunI: 2.9, dir: [-24, 40, 16], hemiS: 0xcfe6ff, hemiG: 0x8a8f74, hemiI: 1.35, fill: .35, cloud: 1, stars: 0, bulbs: 0x9aa4aa, exposure: 1.08, seats: 1 },
  sunset:{ zenith: 0x34508a, horizon: 0xf6a869, fog: 0xd9a184, sun: 0xffb473, sunI: 3.7, dir: [-38, 19, 6], hemiS: 0xc3b4d6, hemiG: 0x8a7f6c, hemiI: 1.9, fill: 1, cloud: .9, stars: 0, bulbs: 0xfff6dc, exposure: 1.15, seats: .9 },
  night: { zenith: 0x040914, horizon: 0x152540, fog: 0x131f33, sun: 0xf3f8ff, sunI: 2.9, dir: [-22, 34, 18], hemiS: 0xa9c4e8, hemiG: 0x67705c, hemiI: 1, fill: 1.1, cloud: .12, stars: 1, bulbs: 0xffffff, exposure: 1.08, seats: .8 },
};
const BRANDS = [['NIGHT LEAGUE', '#101a16', '#d8ff42'], ['CHAI EXPRESS', '#8a2b12', '#ffe9c9'], ['BOLT BATS', '#f4c20d', '#1b1b1b'], ['MONSOON AIR', '#0b4a8f', '#ffffff'], ['MASALA COLA', '#c01f2e', '#ffffff'], ['LOTUS PAINTS', '#ffffff', '#b0186b'], ['TUKTUK CABS', '#1f7a3a', '#fff27a']];
const adStrip = t => canvasTexture(4096, 128, (g, w, h) => { const cw = w / BRANDS.length; BRANDS.forEach(([n, b, f], i) => { g.fillStyle = b; g.fillRect(i * cw, 0, cw + 1, h); g.fillStyle = f; g.font = "900 84px 'Barlow Condensed',Arial Narrow,Arial"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, (i + .5) * cw, h / 2 + 5, cw - 50); }); });

export function buildStadium(scene, renderer) {
  const U = { uT: { value: 0 }, uEx: { value: 0 }, uWave: { value: -10 } };

  // Sky dome with drifting clouds, sun glow and stars
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uT: U.uT, zen: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunC: { value: new THREE.Color() }, sunD: { value: new THREE.Vector3() }, cloud: { value: 1 }, stars: { value: 0 } },
    vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform float uT,cloud,stars;uniform vec3 zen,hor,sunC,sunD;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+7.1;a*=.5;}return s;}
void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(hor,zen,pow(y,.55));
float s=max(dot(v,normalize(sunD)),0.);if(stars<.5)c+=sunC*(pow(s,900.)*2.+pow(s,24.)*.28+pow(s,4.)*.08);
if(stars>.5){vec2 q=v.xz/(y+.25)*70.;float st=step(.985,h(floor(q)))*smoothstep(.45,.0,length(fract(q)-.5));c+=st*.8*smoothstep(.05,.4,y);}
vec2 p=v.xz/(y+.12)*1.5+uT*.006;float k=smoothstep(.5,.82,fbm(p))*smoothstep(.02,.2,y)*cloud;
vec3 lit=mix(hor*.95,vec3(1.)*mix(vec3(1.),sunC,.35),smoothstep(.35,.9,fbm(p+.15)));c=mix(c,lit,k*.85);
gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` }));
  sky.material.toneMapped = false; sky.renderOrder = -1; scene.add(sky);

  const hemi = new THREE.HemisphereLight(), sun = new THREE.DirectionalLight(), fill = new THREE.DirectionalLight(0xdfeaff);
  sun.castShadow = true; sun.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048); Object.assign(sun.shadow.camera, { left: -27, right: 27, top: 27, bottom: -27, near: 1, far: 110 }); sun.shadow.normalBias = .03;
  sun.target.position.set(0, 0, -3); fill.position.set(22, 26, -20); scene.add(hemi, sun, sun.target, fill);

  // Outfield: mown stripes crossed by a faint ring cut, with blade-level noise
  const turf = canvasTexture(2048, 2048, (g, w) => {
    const px = w / 58, bands = 18;
    for (let i = 0; i < bands; i++) { g.fillStyle = i % 2 ? '#567f3a' : '#476e2f'; g.fillRect(0, i * w / bands, w, w / bands + 1); }
    g.globalAlpha = .1; for (let r = 29; r > 0; r -= 3.2) { g.beginPath(); g.arc(w / 2, w / 2, r * px, 0, 7); g.fillStyle = Math.round(r / 3.2) % 2 ? '#86ab5c' : '#2f5420'; g.fill(); }
    g.globalAlpha = .2; speckle(g, w, w, 260000, ['#33561f', '#77994c', '#8ba65a', '#43692b'], 3);
    // the square: older strips either side of the match pitch
    for (let k = -3; k <= 3; k++) { if (!k) continue; g.globalAlpha = .3; g.fillStyle = k % 2 ? '#a19a62' : '#8a9152'; g.fillRect(w / 2 + (k * 3.3 - 1.6) * px, w / 2 + (-14.3) * px, 3.1 * px, 19.4 * px); }
    g.globalAlpha = 1; // 30-yard circle, dashed white
    g.setLineDash([.55 * px, 1 * px]); g.lineWidth = .12 * px; g.strokeStyle = '#f5f7ee'; g.beginPath(); g.ellipse(w / 2, w / 2 - 4.6 * px, 16.5 * px, 18.5 * px, 0, 0, 7); g.stroke();
  });
  const ground = new THREE.Mesh(new THREE.CircleGeometry(29.2, 96), new THREE.MeshStandardMaterial({ map: turf, roughness: 1 })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

  const strip = canvasTexture(512, 2048, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#c4a271'); gr.addColorStop(.25, '#d4b785'); gr.addColorStop(.75, '#d2b481'); gr.addColorStop(1, '#bf9d6c'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.globalAlpha = .22; speckle(g, w, h, 42000, ['#a98a5a', '#e6cf9f', '#8f7448', '#b9c07a'], 4);
    g.globalAlpha = .28; for (const [x, y, r] of [[170, 380, 120], [330, 430, 100], [190, 1620, 130], [320, 1560, 110], [256, 1830, 120]]) { const q = g.createRadialGradient(x, y, 5, x, y, r); q.addColorStop(0, '#7d6238'); q.addColorStop(1, 'rgba(125,98,56,0)'); g.fillStyle = q; g.fillRect(0, 0, w, h); }
    g.globalAlpha = .35; g.strokeStyle = '#7a6040'; g.lineWidth = 1.5; for (let i = 0; i < 46; i++) { let x = Math.random() * w, y = Math.random() * h; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5; k++) g.lineTo(x += rand(-22, 22), y += rand(-34, 34)); g.stroke(); }
  });
  const pitch = new THREE.Mesh(new THREE.PlaneGeometry(3.05, 19.6), new THREE.MeshStandardMaterial({ map: strip, roughness: 1 })); pitch.rotation.x = -Math.PI / 2; pitch.position.set(0, .012, -4.6); pitch.receiveShadow = true; scene.add(pitch);
  const chalk = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 });
  const line = (w, d, x, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), chalk); m.rotation.x = -Math.PI / 2; m.position.set(x, .02, z); m.receiveShadow = true; scene.add(m); };
  for (const [s, dir] of [[STUMPS_Z, -1], [-12.95, 1]]) { line(2.6, .06, 0, s); line(3.6, .06, 0, s + dir * 1.25); for (const x of [-1.3, 1.3]) line(.06, 2.1, x, s + dir * .25); }

  // Triangular boundary cushions
  const rope = new THREE.Mesh(new THREE.TorusGeometry(BOUNDARY, .2, 3, 180), new THREE.MeshStandardMaterial({ color: 0xf4f6f2, roughness: .7 })); rope.rotation.x = Math.PI / 2; rope.position.y = .1; rope.receiveShadow = true; scene.add(rope);

  // LED boards at the fence and round the upper tier
  const ads = adStrip(), ads2 = ads.clone(); ads.wrapS = ads2.wrapS = THREE.RepeatWrapping; ads.repeat.x = -5; ads2.repeat.x = -8;
  const ledM = map => new THREE.MeshBasicMaterial({ map, side: THREE.BackSide });
  const led = (r, h, y, map) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 128, 1, true), ledM(map)); m.position.y = y; scene.add(m); return m; };
  const boards = [led(28.7, .95, .5, ads), led(36.7, 1.1, 7.1, ads2)];

  // Stands
  const concrete = new THREE.MeshStandardMaterial({ color: 0x8b9298, roughness: .95, side: THREE.DoubleSide });
  const ring = (r0, y0, r1, y1, m) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, y1 - y0, 128, 1, true), m); o.position.y = (y0 + y1) / 2; scene.add(o); return o; };
  const seatTex = rows => { const t = canvasTexture(256, 256, (g) => { g.fillStyle = '#7f878d'; g.fillRect(0, 0, 256, 256); for (let r = 0; r < 4; r++) for (let c = 0; c < 8; c++) { g.fillStyle = '#23507f'; g.fillRect(c * 32 + 4, r * 64 + 8, 24, 40); g.fillStyle = '#183c62'; g.fillRect(c * 32 + 4, r * 64 + 36, 24, 12); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(48, rows / 4); return t; };
  const seatM = rows => new THREE.MeshStandardMaterial({ map: seatTex(rows), roughness: .8, side: THREE.DoubleSide });
  ring(29.3, 0, 29.3, 1.7, concrete); ring(29.3, 1.7, 36.8, 6.2, seatM(10)); ring(36.8, 6.2, 36.8, 8.6, concrete); ring(36.8, 8.6, 46, 16, seatM(12)); ring(46, 16, 46, 17, concrete);
  // The roof covers the two sides; the ends are open to the sky
  const ARC = 1.75, arc = (r0, y0, r1, y1, m) => { for (const mid of [Math.PI / 2, Math.PI * 1.5]) { const o = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, y1 - y0, 48, 1, true, mid - ARC / 2, ARC), m); o.position.y = (y0 + y1) / 2; scene.add(o); } };
  arc(46, 17, 46, 22.5, new THREE.MeshStandardMaterial({ color: 0x7d8a95, roughness: .9, side: THREE.DoubleSide }));
  const roofM = new THREE.MeshStandardMaterial({ color: 0xf1f3f2, roughness: .6, side: THREE.DoubleSide }); arc(46.5, 22.3, 37.5, 23.6, roofM); arc(37.5, 23.1, 37.5, 23.9, roofM);
  const steel = new THREE.MeshStandardMaterial({ color: 0xdfe4e6, roughness: .5, metalness: .4 }), beam = new THREE.CylinderGeometry(.1, .1, 11.5, 6);
  const beams = new THREE.InstancedMesh(beam, steel, 32), dm = new THREE.Object3D();
  for (let i = 0; i < 32; i++) { const a = (i < 16 ? 0 : Math.PI) + ((i % 16) / 15 - .5) * ARC; dm.position.set(Math.cos(a) * 42, 19.4, Math.sin(a) * 42); dm.rotation.set(0, -a, 0); dm.rotateZ(.88); dm.updateMatrix(); beams.setMatrixAt(i, dm.matrix); } scene.add(beams);

  // Crowd: seated, dressed in team colours, animated on the GPU
  const seats = []; const tier = (r0, y0, r1, y1, rows) => { for (let k = 0; k < rows; k++) { const f = (k + .5) / rows, r = r0 + (r1 - r0) * f, y = y0 + (y1 - y0) * f, n = Math.floor(Math.PI * 2 * r / (mobile ? 1.05 : .66)); for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; if (i % Math.floor(n / 16) < 2 || Math.random() < .07) continue; seats.push([a + rand(-.002, .002), r, y]); } } };
  tier(29.6, 1.75, 36.6, 6, 10); tier(37.2, 8.8, 45.6, 15.6, 12);
  const N = seats.length, phase = new Float32Array(N), ang = new Float32Array(N), hype = new Float32Array(N);
  seats.forEach(([a], i) => { phase[i] = Math.random() * 6.28; ang[i] = a; hype[i] = Math.random(); });
  const crowdMat = (kind) => { const m = new THREE.MeshStandardMaterial({ roughness: .95 }); m.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = 'attribute float aP,aA,aH;uniform float uT,uEx,uWave;\n' + s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed=position;
float wv=smoothstep(.45,0.,abs(aA-uWave));float ex=max(uEx*smoothstep(aH-.25,aH,uEx+.05),wv);
${kind === 'arms' ? 'float th=mix(.75+.12*sin(uT*1.3+aP),2.75+.35*sin(uT*9.+aP),ex);float yy=position.y,zz=position.z;transformed.y=yy*cos(th)-zz*sin(th);transformed.z=-(yy*sin(th)+zz*cos(th));transformed.y+=.56;' : ''}
transformed.y+=ex*(.22+.16*abs(sin(uT*7.+aP)));transformed.x+=.02*sin(uT*.9+aP);`); }; return m; };
  const torso = new THREE.CylinderGeometry(.15, .2, .62, 7).translate(0, .33, 0), head = new THREE.SphereGeometry(.125, 8, 6).translate(0, .8, 0), hair = new THREE.SphereGeometry(.137, 8, 4, 0, 6.3, 0, 1.45).translate(0, .82, 0);
  const armL = new THREE.BoxGeometry(.075, .5, .075).translate(-.2, -.25, 0).toNonIndexed(), armR = new THREE.BoxGeometry(.075, .5, .075).translate(.2, -.25, 0).toNonIndexed(), arms = new THREE.BufferGeometry();
  for (const k of ['position', 'normal']) arms.setAttribute(k, new THREE.BufferAttribute(new Float32Array([...armL.attributes[k].array, ...armR.attributes[k].array]), 3));
  const parts = [[torso, 'body'], [head, 'skin'], [hair, 'hair'], [arms, 'arms']].map(([g, k]) => { g.setAttribute('aP', new THREE.InstancedBufferAttribute(phase, 1)); g.setAttribute('aA', new THREE.InstancedBufferAttribute(ang, 1)); g.setAttribute('aH', new THREE.InstancedBufferAttribute(hype, 1)); const m = new THREE.InstancedMesh(g, crowdMat(k), N); m.frustumCulled = false; scene.add(m); return m; });
  const HOME = [0x1f5fc4, 0x2a6fd8, 0x174a9c, 0xf08a24], AWAY = [0xd63a3a, 0xb82630, 0xf2c230], MIX = [0xf4f4f0, 0xffffff, 0x2b2f38, 0x6d7a85, 0x3f8f5f, 0xe8b7c4, 0xd9c7a0, 0x7a4fa0, 0xf2a03d], SKIN = [0x5a3825, 0x74492f, 0x8d5c3c, 0xa8734d, 0xc48f68, 0xe0b18c], HAIR = [0x14100e, 0x1d1713, 0x2c211a, 0x1f5fc4, 0xd63a3a, 0xf4f4f0], c = new THREE.Color();
  seats.forEach(([a, r, y], i) => {
    dm.position.set(Math.cos(a) * r, y, Math.sin(a) * r); dm.rotation.set(0, Math.atan2(-Math.cos(a), -Math.sin(a)), 0); dm.scale.setScalar(rand(.88, 1.1)); dm.updateMatrix();
    const block = Math.sin(a * 5 + (r > 37 ? 1.7 : 0)), pal = Math.random() < .3 ? MIX : block > -.35 ? HOME : AWAY, body = pal[Math.floor(Math.random() * pal.length)], sk = SKIN[Math.floor(Math.random() * SKIN.length)];
    [body, sk, HAIR[Math.random() < .72 ? Math.floor(Math.random() * 3) : 3 + Math.floor(Math.random() * 3)], sk].forEach((h, k) => { parts[k].setMatrixAt(i, dm.matrix); parts[k].setColorAt(i, c.setHex(h).multiplyScalar(rand(.82, 1.08))); });
  });

  // Waving flags among the crowd
  const flagTex = canvasTexture(256, 128, (g) => { g.fillStyle = '#1f5fc4'; g.fillRect(0, 0, 256, 128); g.fillStyle = '#f08a24'; g.fillRect(0, 88, 256, 40); g.fillStyle = '#fff'; g.font = '900 64px Arial Narrow,Arial'; g.textAlign = 'center'; g.fillText('COMETS', 128, 66); });
  const fm = new THREE.MeshStandardMaterial({ map: flagTex, side: THREE.DoubleSide, roughness: .9 }); fm.onBeforeCompile = s => { s.uniforms.uT = U.uT; s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=position;transformed.z+=sin(position.x*3.5-uT*6.+instanceMatrix[3].x)*.22*(position.x+1.);'); };
  const flags = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 1.1, 12, 1), fm, 26), poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(.025, .025, 2.2, 5), steel, 26);
  for (let i = 0; i < 26; i++) { const s = seats[Math.floor(i / 26 * N + rand(0, N / 30)) % N], a = s[0], y = s[2] + 2; dm.scale.setScalar(1); dm.position.set(Math.cos(a) * s[1], y, Math.sin(a) * s[1]); dm.rotation.set(0, Math.atan2(-Math.cos(a), -Math.sin(a)), 0); dm.updateMatrix(); poles.setMatrixAt(i, dm.matrix); dm.translateX(1.02); dm.translateY(.5); dm.updateMatrix(); flags.setMatrixAt(i, dm.matrix); } flags.frustumCulled = poles.frustumCulled = false; scene.add(flags, poles);

  // Floodlights
  const bulbM = new THREE.MeshBasicMaterial({ fog: false }), dark = new THREE.MeshStandardMaterial({ color: 0x3a444a, roughness: .7 });
  const glowM = new THREE.SpriteMaterial({ map: canvasTexture(128, 128, g => { const q = g.createRadialGradient(64, 64, 2, 64, 64, 64); q.addColorStop(0, 'rgba(255,255,255,.9)'); q.addColorStop(.25, 'rgba(225,238,255,.35)'); q.addColorStop(1, 'rgba(200,220,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); }), blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const glows = []; const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(.34, 10, 8), bulbM, 6 * 18); let bi = 0;
  for (let i = 0; i < 6; i++) { const a = (i + .5) / 6 * Math.PI * 2, x = Math.cos(a) * 49, z = Math.sin(a) * 49, mast = new THREE.Mesh(new THREE.CylinderGeometry(.3, .5, 36, 8), dark); mast.position.set(x, 18, z); scene.add(mast); const h = new THREE.Group(); h.position.set(x, 36, z); h.lookAt(0, 6, 0); const p = new THREE.Mesh(new THREE.BoxGeometry(6.2, 3.4, .4), dark); h.add(p); scene.add(h); h.updateMatrixWorld(); for (let k = 0; k < 18; k++) { dm.position.set(-2.5 + k % 6, 1 - Math.floor(k / 6), .3); dm.rotation.set(0, 0, 0); dm.scale.setScalar(1); dm.updateMatrix(); bulbs.setMatrixAt(bi++, dm.matrix.premultiply(h.matrixWorld)); } const s = new THREE.Sprite(glowM); s.position.set(x * .985, 35.8, z * .985); s.scale.setScalar(24); scene.add(s); glows.push(s); } bulbs.frustumCulled = false; scene.add(bulbs);

  // Sight screens and giant scoreboard
  const screen = new THREE.MeshStandardMaterial({ color: 0xf7f8f6, roughness: .9, emissive: 0xffffff, emissiveIntensity: .28 }); const screens = [-28.35, 28.35].map(z => { const m = new THREE.Mesh(new THREE.BoxGeometry(6.5, 3.6, .15), screen); m.position.set(0, 1.8, z); scene.add(m); return m; });
  const board = document.createElement('canvas'); board.width = 1024; board.height = 384; const boardT = new THREE.CanvasTexture(board); boardT.colorSpace = THREE.SRGBColorSpace;
  for (const z of [-1, 1]) { const g = new THREE.Group(); g.position.set(z * 15, 20.4, z * 45); g.lookAt(0, 6, 0); g.scale.setScalar(1.3); for (const x of [-4.5, 4.5]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(.18, .18, 6, 8), dark); l.position.set(x, -4.5, -.3); g.add(l); } const f = new THREE.Mesh(new THREE.BoxGeometry(13, 5.4, .5), dark), s = new THREE.Mesh(new THREE.PlaneGeometry(12.4, 4.65), new THREE.MeshBasicMaterial({ map: boardT, fog: false })); s.position.z = .27; g.add(f, s); scene.add(g); }

  let excite = 0, wave = -10;
  return {
    screens, board: board.getContext('2d'), refreshBoard: () => { boardT.needsUpdate = true; },
    cheer(v) { excite = Math.max(excite, v); }, wave() { if (wave < -5) wave = -.6; },
    setTime(name) {
      const t = TIMES[name], u = sky.material.uniforms, d = new THREE.Vector3(...t.dir);
      u.zen.value.set(t.zenith); u.hor.value.set(t.horizon); u.sunC.value.set(t.sun); u.sunD.value.copy(d); u.cloud.value = t.cloud; u.stars.value = t.stars;
      hemi.color.set(t.hemiS); hemi.groundColor.set(t.hemiG); hemi.intensity = t.hemiI; sun.color.set(t.sun); sun.intensity = t.sunI; sun.position.copy(d); fill.intensity = t.fill;
      scene.fog = new THREE.Fog(t.fog, 60, 420); bulbM.color.set(t.bulbs); bulbM.toneMapped = name === 'day'; bulbM.needsUpdate = true; glows.forEach(g => { g.visible = name !== 'day'; }); boards.forEach(b => b.material.color.setScalar(name === 'day' ? .95 : 1.05)); renderer.toneMappingExposure = t.exposure;
    },
    update(dt, t) { U.uT.value = t; excite = Math.max(0, excite - dt * .3); U.uEx.value += (Math.min(1, excite) - U.uEx.value) * Math.min(1, dt * 5); if (wave > -5) { wave += dt * 1.1; if (wave > 6.9) wave = -10; } U.uWave.value = wave; ads.offset.x = Math.floor(t / 7) / 7 + Math.min(1, (t % 7) / .8) / 7; ads2.offset.x = -t * .012; },
  };
}
