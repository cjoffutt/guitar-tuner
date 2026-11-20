// Port of the listening half of main/audio.cpp: a 1600-sample window at
// 16 kHz, a YIN pass every 512 new samples (32 ms), and the same gate:
// a pitch only "sounds" once two hops in a row agree within 35 cents with
// confidence >= 0.85 and rms >= 280.

import { PITCH_WINDOW, pitchEstimate } from "./pitch.js";

export const K_RATE = 16000;
export const K_HOP = 512;

export class Tracker {
  constructor() {
    this.ring = new Int16Array(PITCH_WINDOW);
    this.reset();
  }

  /** reset_track(): drop the window and the published pitch. */
  reset() {
    this.filled = 0;
    this.since = 0;
    this.lastHz = 0;
    this.stable = 0;
    this.pub = { hz: 0, confidence: 0, rms: 0, sounding: false };
  }

  /** note_pitch(): stability gate over consecutive estimates. */
  notePitch(est) {
    const candidate = est.hz > 40 && est.confidence >= 0.85 && est.rms >= 280;
    if (candidate && this.lastHz > 1) {
      const jump = 1200 * Math.log2(est.hz / this.lastHz);
      this.stable = Math.abs(jump) < 35 ? this.stable + 1 : 0;
    } else {
      this.stable = 0;
    }
    this.lastHz = candidate ? est.hz : 0;
    const sounding = candidate && this.stable >= 1;
    this.pub = {
      hz: sounding ? est.hz : 0,
      confidence: est.confidence,
      rms: est.rms,
      sounding,
    };
  }

  /**
   * consume(): append 16 kHz int16 mono samples. Returns true when a new
   * estimate was published.
   */
  consume(mono) {
    const frames = mono.length;
    const ring = this.ring;
    if (this.filled + frames <= PITCH_WINDOW) {
      ring.set(mono, this.filled);
      this.filled += frames;
    } else {
      const shift = this.filled + frames - PITCH_WINDOW;
      if (shift >= this.filled) {
        ring.set(mono.subarray(frames - PITCH_WINDOW));
        this.filled = PITCH_WINDOW;
      } else {
        ring.copyWithin(0, shift, this.filled);
        this.filled -= shift;
        ring.set(mono, this.filled);
        this.filled += frames;
      }
    }
    this.since += frames;
    if (this.filled < PITCH_WINDOW || this.since < K_HOP) return false;
    this.since = 0;
    this.notePitch(pitchEstimate(ring, PITCH_WINDOW, K_RATE));
    return true;
  }
}
