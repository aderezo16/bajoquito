/** All the sounds are made here, with no files: a card that turns, a stamp, coins, a train, the street. */
let ctx: AudioContext | null = null, out: GainNode, calle: GainNode | null = null, ruido: AudioBuffer;
let activo = (() => { try { return localStorage.getItem('metro-sonido') !== 'no'; } catch { return true; } })();
const arranca = () => {
  if (ctx || !activo) { if (ctx?.state === 'suspended') void ctx.resume(); return ctx; }
  try { ctx = new AudioContext(); } catch { return null; }
  out = ctx.createGain(); out.gain.value = .55; const c = ctx.createDynamicsCompressor(); out.connect(c).connect(ctx.destination);
  ruido = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  // the street: wind and far traffic, very low
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), l = ctx.createOscillator(), lg = ctx.createGain(); s.buffer = ruido; s.loop = true; f.type = 'lowpass'; f.frequency.value = 340; l.frequency.value = .07; lg.gain.value = 120; l.connect(lg).connect(f.frequency); l.start(); calle = ctx.createGain(); calle.gain.value = .05; s.connect(f).connect(calle).connect(out); s.start();
  return ctx;
};
addEventListener('pointerdown', () => arranca(), { capture: true }); addEventListener('keydown', () => arranca(), { capture: true });
const nota = (f: number, t0 = 0, dur = .18, vol = .16, tipo: OscillatorType = 'triangle', fin = f) => { const c = ctx!, o = c.createOscillator(), g = c.createGain(), t = c.currentTime + t0; o.type = tipo; o.frequency.setValueAtTime(f, t); if (fin !== f) o.frequency.exponentialRampToValueAtTime(fin, t + dur); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(.0008, t + dur); o.connect(g).connect(out); o.start(t); o.stop(t + dur + .02); };
const soplo = (t0: number, dur: number, vol: number, f0: number, f1 = f0, q = 1, tipo: BiquadFilterType = 'bandpass') => { const c = ctx!, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime + t0; s.buffer = ruido; s.loop = true; f.type = tipo; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(.02, dur * .2)); g.gain.exponentialRampToValueAtTime(.0008, t + dur); s.connect(f).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + dur + .02); };
let ultimo = 0;
const S = {
  tarjeta() { const n = performance.now(); if (n - ultimo < 28) return; ultimo = n; soplo(0, .035, .22, 2600, 1500, 1.4); nota(190, 0, .03, .05, 'square'); },
  boton() { soplo(0, .03, .12, 1800, 1200, 1); },
  abre() { soplo(0, .16, .09, 500, 1500, .8); },
  sello() { nota(120, 0, .2, .5, 'sine', 46); soplo(0, .09, .5, 900, 240, .7, 'lowpass'); },
  moneda() { nota(1240, 0, .16, .07); nota(1860, .05, .24, .06); },
  bien() { [523, 659, 784].forEach((f, i) => nota(f, i * .075, .34, .1)); },
  mal() { nota(233, 0, .3, .13); nota(185, .14, .42, .13); },
  color() { [392, 523, 659, 784, 1047].forEach((f, i) => nota(f, i * .1, .7, .09)); soplo(0, 1.5, .1, 300, 3200, .6); },
  martillo() { soplo(0, .05, .2, 3200, 1800, 3); nota(880, 0, .05, .05, 'square'); },
  tren() { soplo(0, 2.2, .2, 130, 420, .9); nota(98, 0, 2, .09, 'sawtooth', 164); },
  mes() { nota(784, 0, .5, .1, 'sine'); nota(622, .26, .8, .1, 'sine'); },          // the chime of the platform
  papel() { soplo(0, .5, .26, 700, 3000, .7); soplo(.42, .12, .4, 500, 200, .7, 'lowpass'); },
  gente() { for (let i = 0; i < 14; i++) soplo(Math.random() * .7, .1, .09, 900 + Math.random() * 900, 800, 3); },
  aviso() { nota(660, 0, .14, .08); nota(660, .17, .2, .08); },
  final() { [392, 494, 587, 784, 988, 1175].forEach((f, i) => nota(f, i * .13, 1.1, .1)); },
};
export type Sonido = keyof typeof S;
export const suena = (k: Sonido) => { if (activo && ctx && ctx.state === 'running' && !document.hidden) S[k](); };
export const conSonido = () => activo;
export function ponSonido(v: boolean) { activo = v; try { localStorage.setItem('metro-sonido', v ? 'si' : 'no'); } catch { /* without storage it is remembered only today */ } if (v) { arranca(); void ctx?.resume(); setTimeout(() => suena('moneda'), 60); } else void ctx?.suspend(); }
export function ambiente(v: number) { if (ctx && calle) calle.gain.setTargetAtTime(v, ctx.currentTime, .4); }
