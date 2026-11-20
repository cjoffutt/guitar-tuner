// AudioWorklet: turn the device's mic stream (usually 44.1 or 48 kHz) into
// the badge's 16 kHz int16 mono, and post 512-sample chunks (k_chunk in
// audio.cpp) to the main thread. Self-contained on purpose: no imports, so
// it loads in every Safari that has AudioWorklet.

class Resampler16k {
  constructor(inRate, gain) {
    this.inRate = inRate;
    this.step = inRate / 16000; // input samples per output sample
    this.gain = gain;
    this.pos = 0; // fractional read position into the current block (+history)
    this.prev = 0; // last filtered input sample (for interpolation across blocks)
    // Two cascaded RBJ low-pass biquads (Butterworth Q) at 6.5 kHz:
    // anti-alias before dropping to 16 kHz. Guitar pitch lives under 1.4 kHz.
    const fc = Math.min(6500, inRate * 0.45);
    const w = (2 * Math.PI * fc) / inRate;
    const qs = [0.5412, 1.3066];
    this.stages = qs.map((q) => {
      const alpha = Math.sin(w) / (2 * q);
      const cw = Math.cos(w);
      const a0 = 1 + alpha;
      return {
        b0: (1 - cw) / 2 / a0,
        b1: (1 - cw) / a0,
        b2: (1 - cw) / 2 / a0,
        a1: (-2 * cw) / a0,
        a2: (1 - alpha) / a0,
        z1: 0,
        z2: 0,
      };
    });
    this.out = new Int16Array(512);
    this.outN = 0;
    this.filtered = new Float32Array(0);
  }

  /** Feed float samples; calls emit(Int16Array(512)) for each full chunk. */
  push(input, emit) {
    const n = input.length;
    if (this.filtered.length !== n) this.filtered = new Float32Array(n);
    const f = this.filtered;
    for (let i = 0; i < n; i++) {
      let x = input[i];
      for (const s of this.stages) {
        const y = s.b0 * x + s.z1;
        s.z1 = s.b1 * x - s.a1 * y + s.z2;
        s.z2 = s.b2 * x - s.a2 * y;
        x = y;
      }
      f[i] = x;
    }
    if (this.step === 1) {
      for (let i = 0; i < n; i++) this.put(f[i], emit);
      return;
    }
    // Linear interpolation; index -1 is the previous block's last sample.
    let pos = this.pos;
    while (pos < n - 1 + 1e-9) {
      const i0 = Math.floor(pos);
      const frac = pos - i0;
      const a = i0 < 0 ? this.prev : f[i0];
      const b = f[i0 + 1];
      this.put(a + (b - a) * frac, emit);
      pos += this.step;
    }
    this.pos = pos - n;
    this.prev = f[n - 1];
  }

  put(v, emit) {
    let s = Math.round(v * this.gain * 32767);
    if (s > 32767) s = 32767;
    if (s < -32768) s = -32768;
    this.out[this.outN++] = s;
    if (this.outN === this.out.length) {
      emit(this.out);
      this.out = new Int16Array(512);
      this.outN = 0;
    }
  }
}

globalThis.Resampler16k = Resampler16k;

if (typeof AudioWorkletProcessor !== "undefined") {
  class MicTo16k extends AudioWorkletProcessor {
    constructor(options) {
      super();
      const gain = (options && options.processorOptions && options.processorOptions.gain) || 1;
      this.rs = new Resampler16k(sampleRate, gain);
      this.mono = new Float32Array(128);
    }

    process(inputs) {
      const input = inputs[0];
      if (input && input.length) {
        let src = input[0];
        if (input.length > 1) {
          // mix(): average the channels, like the badge's two mics.
          if (this.mono.length !== src.length) this.mono = new Float32Array(src.length);
          for (let i = 0; i < src.length; i++) {
            let m = 0;
            for (let c = 0; c < input.length; c++) m += input[c][i];
            this.mono[i] = m / input.length;
          }
          src = this.mono;
        }
        this.rs.push(src, (chunk) => this.port.postMessage(chunk, [chunk.buffer]));
      }
      return true;
    }
  }
  registerProcessor("mic-to-16k", MicTo16k);
}
