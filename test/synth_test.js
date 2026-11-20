// End-to-end check of the browser pipeline without a browser:
// 44.1/48 kHz guitar-like signal -> mic-worklet.js resampler (in 128-frame
// render quanta, like AudioWorklet) -> Tracker (audio.cpp gate) -> tuneMatch
// with the UI's string-follow logic. Run: node test/synth_test.js
import "../js/mic-worklet.js";
import { Tracker } from "../js/tracker.js";
import { TUNES, tuneMatch, tuneMidiHz } from "../js/tunings.js";
import { pluck, karplus } from "./synth.js";

const Resampler16k = globalThis.Resampler16k;
const INPUT_GAIN = 2.0;
let fails = 0;
let cases = 0;

function run(signal, rate, tuning, { lock = -1 } = {}) {
  const rs = new Resampler16k(rate, INPUT_GAIN);
  const tr = new Tracker();
  let prev = -1;
  const hops = [];
  for (let i = 0; i < signal.length; i += 128) {
    rs.push(signal.subarray(i, Math.min(signal.length, i + 128)), (chunk) => {
      if (!tr.consume(chunk)) return;
      const p = tr.pub;
      const m = tuneMatch(p.sounding ? p.hz : 0, tuning.midi, lock, prev);
      if (p.sounding && m.valid) prev = m.stringI;
      hops.push({ t: i / rate, ...p, m: p.sounding ? m : null });
    });
  }
  return hops;
}

function check(label, signal, rate, tuning, wantString, wantCents, opts = {}) {
  cases++;
  const target = tuneMidiHz(tuning.midi[wantString]);
  const hops = run(signal, rate, tuning, opts);
  const sounding = hops.filter((h) => h.sounding);
  const wrongOct = sounding.filter((h) => Math.abs(1200 * Math.log2(h.hz / target) - wantCents) > 50);
  const settled = sounding.filter((h) => h.t > 0.25);
  const cents = settled.map((h) => h.m.cents).sort((a, b) => a - b);
  const med = cents.length ? cents[cents.length >> 1] : NaN;
  const strings = new Set(settled.map((h) => h.m.stringI));
  const firstT = sounding.length ? sounding[0].t : NaN;
  const ok = sounding.length >= 10 && wrongOct.length === 0 && Math.abs(med - wantCents) < 2.5 &&
    strings.size === 1 && strings.has(wantString) && settled.every((h) => h.m.octave === 0);
  const line = `${ok ? "ok  " : "FAIL"} ${label.padEnd(44)} ${String(rate).padStart(5)} Hz  ` +
    `sounding ${String(sounding.length).padStart(3)}/${hops.length}  first ${(firstT * 1000).toFixed(0).padStart(4)} ms  ` +
    `median ${med >= 0 ? "+" : ""}${med.toFixed(2)}c (want ${wantCents >= 0 ? "+" : ""}${wantCents.toFixed(1)})  ` +
    `string ${[...strings].map((s) => 6 - s).join(",") || "-"}  octave-errors ${wrongOct.length}`;
  console.log(line);
  if (!ok) fails++;
}

const byName = (n) => TUNES.find((t) => t.name === n);
const detune = (hz, c) => hz * Math.pow(2, c / 1200);

for (const rate of [48000, 44100]) {
  const std = byName("Standard");
  // Low E with a dominant 2nd harmonic (the classic octave trap).
  check("Standard low E, 2nd harmonic x3", pluck({ f0: 82.41, rate, h2boost: 3 }), rate, std, 0, 1200 * Math.log2(82.41 / tuneMidiHz(40)));
  check("Standard low E, 2nd harmonic x3, -18c", pluck({ f0: detune(tuneMidiHz(40), -18), rate, h2boost: 3 }), rate, std, 0, -18);
  for (let s = 0; s < 6; s++) {
    check(`Standard string ${6 - s} (${std.pitch[s]}) pluck`, pluck({ f0: tuneMidiHz(std.midi[s]), rate, seed: s + 3 }), rate, std, s, 0);
    check(`Standard string ${6 - s} (${std.pitch[s]}) karplus +7c`, karplus({ f0: detune(tuneMidiHz(std.midi[s]), 7), rate, seed: s + 9 }), rate, std, s, 7);
  }
  // Open tunings: the low D2 with octaves stacked above it.
  for (const name of ["Open D", "Open G", "DADGAD", "Drop D", "Crossnote D"]) {
    const t = byName(name);
    check(`${name} low D2, 2nd harmonic x2.5`, pluck({ f0: tuneMidiHz(38), rate, h2boost: 2.5 }), rate, t, 0, 0);
    check(`${name} low D2 karplus -25c`, karplus({ f0: detune(tuneMidiHz(38), -25), rate }), rate, t, 0, -25);
  }
  for (const name of ["Open C", "Drop C", "C standard"]) {
    const t = byName(name);
    check(`${name} low C2, 2nd harmonic x2.5`, pluck({ f0: tuneMidiHz(36), rate, h2boost: 2.5 }), rate, t, 0, 0);
  }
  // Weak fundamental, octave nearly 8-10x louder: this is where the
  // longer-lag correction in pitch.js earns its keep (without it these
  // read an octave high on most hops).
  check("Standard low E, 2nd harmonic x8", pluck({ f0: tuneMidiHz(40), rate, h2boost: 8 }), rate, std, 0, 0);
  check("Open D low D2, 2nd harmonic x8", pluck({ f0: tuneMidiHz(38), rate, h2boost: 8 }), rate, byName("Open D"), 0, 0);
  check("Open C low C2, 2nd harmonic x10", pluck({ f0: tuneMidiHz(36), rate, h2boost: 10 }), rate, byName("Open C"), 0, 0);
  // Open D's middle D3 must not be read as the low D2 or the high D4.
  const od = byName("Open D");
  check("Open D middle D3", pluck({ f0: tuneMidiHz(50), rate, h2boost: 2 }), rate, od, 2, 0);
  check("Open D high D4 +12c", pluck({ f0: detune(tuneMidiHz(62), 12), rate }), rate, od, 5, 12);
}

// Locked low D while the high D4 rings: the UI should say octave, not retune.
{
  cases++;
  const og = byName("Open G");
  const hops = run(pluck({ f0: tuneMidiHz(62), rate: 48000 }), 48000, og, { lock: 0 });
  const s = hops.filter((h) => h.sounding);
  const ok = s.length > 10 && s.every((h) => h.m.stringI === 0 && h.m.octave === 2);
  console.log(`${ok ? "ok  " : "FAIL"} Open G locked on low D hears D4 as "Octave high" (${s.length} hops)`);
  if (!ok) fails++;
}

// Quiet room noise never sounds.
{
  cases++;
  const rate = 48000;
  const n = new Float32Array(rate * 2);
  let r = 3;
  for (let i = 0; i < n.length; i++) n[i] = 0.003 * (((r = (r * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1);
  const s = run(n, rate, byName("Standard")).filter((h) => h.sounding);
  console.log(`${s.length === 0 ? "ok  " : "FAIL"} background noise stays silent (${s.length} sounding hops)`);
  if (s.length) fails++;
}

if (fails) {
  console.error(`${fails} of ${cases} synth cases failed`);
  process.exit(1);
}
console.log(`all ${cases} synth cases passed`);
