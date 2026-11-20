// Guitar-like test signals (float, -1..1) and a WAV writer.

/**
 * Additive pluck: partials with pluck-position comb, faster decay up high,
 * optional string inharmonicity, and an optional boosted 2nd harmonic
 * (a low string close to the mic often puts more energy in the octave).
 */
export function pluck({ f0, rate, seconds = 2, partials = 24, pos = 0.18, inharm = 0.00008, damp = 1,
                        h2boost = 1, noise = 0.002, gain = 0.5, seed = 1 }) {
  const n = Math.round(rate * seconds);
  const out = new Float32Array(n);
  let rnd = seed;
  const rand = () => ((rnd = (rnd * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1;
  const parts = [];
  for (let k = 1; k <= partials; k++) {
    const fk = k * f0 * Math.sqrt(1 + inharm * k * k);
    if (fk > rate * 0.45) break;
    let a = Math.abs(Math.sin(Math.PI * k * pos)) / k;
    if (k === 2) a *= h2boost;
    parts.push({ w: (2 * Math.PI * fk) / rate, a, d: (1.2 + 0.9 * k) * damp, ph: rand() * Math.PI });
  }
  const norm = parts.reduce((s, p) => s + p.a, 0);
  for (let i = 0; i < n; i++) {
    const t = i / rate;
    const att = Math.min(1, t / 0.004);
    let s = 0;
    for (const p of parts) s += p.a * Math.exp(-p.d * t) * Math.sin(p.w * i + p.ph);
    out[i] = (gain * att * s) / norm + noise * rand();
  }
  return out;
}

/** Karplus-Strong with an allpass for the fractional part of the delay. */
export function karplus({ f0, rate, seconds = 2, gain = 0.6, seed = 7, decay = 0.996 }) {
  const n = Math.round(rate * seconds);
  const out = new Float32Array(n);
  const total = rate / f0 - 0.5; // averaging filter adds half a sample
  const N = Math.floor(total);
  const frac = total - N;
  const c = (1 - frac) / (1 + frac);
  const buf = new Float32Array(N);
  let rnd = seed;
  for (let i = 0; i < N; i++) buf[i] = ((rnd = (rnd * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1;
  let idx = 0, prev = 0, apX = 0, apY = 0;
  for (let i = 0; i < n; i++) {
    const cur = buf[idx];
    const avg = decay * 0.5 * (cur + prev);
    prev = cur;
    const y = c * avg + apX - c * apY; // first-order allpass
    apX = avg;
    apY = y;
    buf[idx] = y;
    idx = (idx + 1) % N;
    out[i] = gain * cur;
  }
  return out;
}

export function concat(...parts) {
  const len = parts.reduce((s, p) => s + p.length, 0);
  const out = new Float32Array(len);
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

export function silence(rate, seconds) {
  return new Float32Array(Math.round(rate * seconds));
}

/** 16-bit PCM mono WAV. */
export function wav(samples, rate) {
  const n = samples.length;
  const buf = Buffer.alloc(44 + n * 2);
  buf.write("RIFF", 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write("WAVE", 8);
  buf.write("fmt ", 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(rate, 24); buf.writeUInt32LE(rate * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34);
  buf.write("data", 36); buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) {
    const v = Math.max(-1, Math.min(1, samples[i]));
    buf.writeInt16LE(Math.round(v * 32767), 44 + i * 2);
  }
  return buf;
}
