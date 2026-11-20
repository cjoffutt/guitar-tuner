// Port of main/pitch.c / pitch.h.
//
// YIN (de Cheveigné & Kawahara), with one extra step for guitar:
// a strong harmonic can dip before the fundamental. If a longer lag
// is clearly deeper, that longer lag is the string, not the harmonic.
// Open tunings stack octaves, so locking an octave high lands on the
// wrong string.
//
// Samples are int16-scaled numbers (-32768..32767) at 16 kHz, same as the
// badge, so the rms gates (120 here, 280 in the tracker) mean the same thing.

/** Samples at 16 kHz. One window covers low C with room for a flat attack. */
export const PITCH_WINDOW = 1600;

// Float32 buffers, like the firmware's static float arrays.
// Not reentrant: the difference function uses these shared buffers.
const s_x = new Float32Array(PITCH_WINDOW);
const s_cmnd = new Float32Array(PITCH_WINDOW / 2);

function localMin(tau, lo, hi) {
  if (tau < lo) tau = lo;
  if (tau > hi) tau = hi;
  for (let n = 0; n < 8; n++) {
    if (tau > lo && s_cmnd[tau - 1] < s_cmnd[tau]) {
      tau--;
    } else if (tau < hi && s_cmnd[tau + 1] < s_cmnd[tau]) {
      tau++;
    } else {
      break;
    }
  }
  return tau;
}

/**
 * @param {ArrayLike<number>} samples int16-range samples
 * @param {number} n number of samples to use (64..PITCH_WINDOW)
 * @param {number} sampleRate
 * @returns {{hz:number, confidence:number, rms:number}}
 *   confidence: 1 is a clean period, 0 is noise.
 */
export function pitchEstimate(samples, n, sampleRate) {
  const out = { hz: 0, confidence: 0, rms: 0 };
  if (!samples || n < 64 || n > PITCH_WINDOW || sampleRate < 1000) {
    return out;
  }

  let acc = 0;
  let sum = 0;
  for (let i = 0; i < n; i++) {
    sum += samples[i];
    acc += samples[i] * samples[i];
  }
  out.rms = Math.trunc(Math.sqrt(acc / n));
  // A quiet window has no period worth trusting. Callers can still
  // see rms and decide how hungry the gate should be.
  if (out.rms < 120) {
    return out;
  }

  const mean = sum / n;
  const scale = 1 / 32768;
  for (let i = 0; i < n; i++) {
    s_x[i] = (samples[i] - mean) * scale;
  }

  let tauMin = Math.trunc(sampleRate / 500);
  if (tauMin < 2) tauMin = 2;
  let tauMax = Math.trunc(sampleRate / 55);
  if (tauMax > Math.trunc(n / 2) - 2) tauMax = Math.trunc(n / 2) - 2;
  if (tauMax <= tauMin + 2) {
    return out;
  }

  // Difference function.
  for (let tau = 1; tau <= tauMax; tau++) {
    const lim = n - tau;
    let diff = 0;
    for (let j = 0; j < lim; j++) {
      const d = s_x[j] - s_x[j + tau];
      diff += d * d;
    }
    s_cmnd[tau] = diff;
  }

  // Cumulative mean normalized difference.
  let run = 0;
  s_cmnd[0] = 1;
  for (let tau = 1; tau <= tauMax; tau++) {
    run += s_cmnd[tau];
    s_cmnd[tau] = run > 0 ? (s_cmnd[tau] * tau) / run : 1;
  }

  // First dip under the absolute threshold, walked to its bottom.
  let pick = -1;
  for (let tau = tauMin; tau <= tauMax; tau++) {
    if (s_cmnd[tau] < 0.15) {
      while (tau < tauMax && s_cmnd[tau + 1] < s_cmnd[tau]) tau++;
      pick = tau;
      break;
    }
  }
  if (pick < 0) {
    let best = 1e9;
    for (let tau = tauMin; tau <= tauMax; tau++) {
      if (s_cmnd[tau] < best) {
        best = s_cmnd[tau];
        pick = tau;
      }
    }
    if (pick < 0 || best > 0.28) {
      out.confidence = pick > 0 ? 1 - s_cmnd[pick] : 0;
      return out;
    }
  }

  // Prefer a clearly deeper dip at 2x, 3x, or 4x the lag.
  for (let k = 4; k >= 2; k--) {
    const longer = pick * k;
    if (longer > tauMax) continue;
    if (s_cmnd[longer] + 0.04 < s_cmnd[pick] && s_cmnd[longer] < 0.22) {
      pick = localMin(longer, tauMin, tauMax);
      break;
    }
  }

  const dip = s_cmnd[pick];
  out.confidence = 1 - dip;
  if (dip > 0.28) {
    return out;
  }

  // Parabolic interpolation around the dip.
  let period = pick;
  if (pick > tauMin && pick < tauMax) {
    const y0 = s_cmnd[pick - 1];
    const y1 = s_cmnd[pick];
    const y2 = s_cmnd[pick + 1];
    const curve = y0 - 2 * y1 + y2;
    if (curve > 1e-6) {
      let delta = (y0 - y2) / (2 * curve);
      if (delta > 1) delta = 1;
      if (delta < -1) delta = -1;
      period = pick + delta;
    }
  }
  if (period < 1) {
    return out;
  }
  out.hz = sampleRate / period;
  return out;
}
