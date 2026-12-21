// All sound is synthesised with Web Audio, so there is nothing to download.
let ctx, master, crowdGain, noise, muted = false, voice = false;
export function initAudio() {
  if (ctx) { ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ctx = new AC(); master = ctx.createGain(); master.gain.value = muted ? 0 : .8; const comp = ctx.createDynamicsCompressor(); master.connect(comp).connect(ctx.destination);
  noise = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  crowdGain = ctx.createGain(); crowdGain.gain.value = .05; crowdGain.connect(master);
  for (const [f, q, g] of [[420, .7, 1], [900, .9, .6], [1900, 1.2, .18]]) { const s = ctx.createBufferSource(); s.buffer = noise; s.loop = true; s.playbackRate.value = .8 + Math.random() * .4; const b = ctx.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; const a = ctx.createGain(); a.gain.value = g; const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = .13 + Math.random() * .3; lg.gain.value = g * .35; lfo.connect(lg).connect(a.gain); lfo.start(); s.connect(b).connect(a).connect(crowdGain); s.start(); }
}
export function suspend(on) { if (ctx) on ? ctx.suspend() : ctx.resume(); if (on && 'speechSynthesis' in window) speechSynthesis.cancel(); }
export function setMuted(m) { muted = m; if (master) master.gain.setTargetAtTime(m ? 0 : .8, ctx.currentTime, .03); if (m && 'speechSynthesis' in window) speechSynthesis.cancel(); }
export function setVoice(v) { voice = v; if (!v && 'speechSynthesis' in window) speechSynthesis.cancel(); }
function burst(freq, q, gain, dur, type = 'bandpass', at = 0) { if (!ctx) return; const t = ctx.currentTime + at, s = ctx.createBufferSource(); s.buffer = noise; const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; const g = ctx.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(f).connect(g).connect(master); s.start(t, Math.random() * 3, dur + .05); }
function tone(f0, f1, gain, dur, type = 'sine', at = 0) { if (!ctx) return; const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g).connect(master); o.start(t); o.stop(t + dur + .05); }
export const sfx = {
  bat(grade) { const k = { PERFECT: 1, GOOD: .8, MISTIMED: .5, EDGED: .3 }[grade]; burst(grade === 'EDGED' ? 3200 : 1500, 1.2, 1.4 * k, .07); tone(grade === 'EDGED' ? 900 : 420, 160, .9 * k, .09, 'triangle'); },
  bounce() { burst(260, .8, .5, .06, 'lowpass'); }, stumps() { [0, .05, .11, .19].forEach((d, i) => { tone(900 - i * 130, 420, .5, .09, 'square', d); burst(2400, 2, .7, .06, 'bandpass', d); }); }, catch() { burst(700, 1, .7, .07); },
  crowd(level, secs = 2.5) { if (!ctx) return; const g = crowdGain.gain, t = ctx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(.05 + level * .55, t, .12); g.setTargetAtTime(.05, t + secs, 1.1); if (level > .7) for (let i = 0; i < 5; i++) tone(1900 + Math.random() * 900, 2500 + Math.random() * 700, .035, .4, 'sine', .3 + Math.random() * 1.8); },
  groan() { if (!ctx) return; const g = crowdGain.gain, t = ctx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(.28, t, .08); g.setTargetAtTime(.04, t + .7, .5); },
  horn() { [392, 523, 659, 784, 659, 784].forEach((f, i) => tone(f, f, .09, i === 5 ? .5 : .15, 'sawtooth', .35 + i * .15)); }, firework() { burst(500, .5, .5, .5, 'lowpass', Math.random() * .3); },
};
export function say(text) { if (!voice || muted || !('speechSynthesis' in window)) return; speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.rate = 1.12; const v = speechSynthesis.getVoices().find(v => /en[-_]IN/i.test(v.lang)) || speechSynthesis.getVoices().find(v => /en[-_]GB/i.test(v.lang)); if (v) u.voice = v; speechSynthesis.speak(u); }
