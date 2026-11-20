// Port of test/pitch_test.c. Run: node test/pitch_test.js
import { PITCH_WINDOW, pitchEstimate } from "../js/pitch.js";
import {
  TUNE_STRINGS, feelCount, feelGet, tuneCount, tuneGet, tuneFeelOf,
  tuneMatch, tuneMidiHz, tuneHearMidi,
} from "../js/tunings.js";

let gFail = 0;
let checks = 0;
function expect(cond, msg) {
  checks++;
  if (!cond) {
    console.error("FAIL " + msg);
    gFail++;
  }
}

const PC = { C: 0, "C#": 1, Db: 1, D: 2, Eb: 3, "D#": 3, E: 4, F: 5, "F#": 6, Gb: 6, G: 7, "G#": 8, Ab: 8, A: 9, Bb: 10, "A#": 10, B: 11 };
const pitchClass = (n) => (n in PC ? PC[n] : -1);

const f32 = Math.fround;
function fillTone(x, n, hz, harmonics) {
  for (let i = 0; i < n; i++) {
    const t = f32(i / 16000);
    let s = 0;
    let amp = 1;
    for (let h = 1; h <= harmonics; h++) {
      s += amp * Math.sin(2 * Math.PI * hz * h * t);
      amp = f32(amp * 0.55);
    }
    s *= Math.exp(-2 * t);
    let v = s * 0.42;
    if (v > 1) v = 1;
    if (v < -1) v = -1;
    x[i] = Math.trunc(v * 28000); // (int16_t) truncates toward zero
  }
}

const centsErr = (got, want) => 1200 * Math.log2(got / want);

function checkHz(label, target, detune, harmonics, tol) {
  checks++;
  const x = new Int16Array(PITCH_WINDOW);
  const hz = target * Math.pow(2, detune / 1200);
  fillTone(x, PITCH_WINDOW, hz, harmonics);
  const e = pitchEstimate(x, PITCH_WINDOW, 16000);
  const err = e.hz > 1 ? centsErr(e.hz, hz) : 9999;
  if (!(e.hz > 1) || Math.abs(err) > tol || e.confidence < 0.8) {
    console.error(
      `FAIL ${label} target ${target.toFixed(2)} detune ${detune >= 0 ? "+" : ""}${detune} got ${e.hz.toFixed(2)} err ${err.toFixed(2)} cent conf ${e.confidence.toFixed(2)}`
    );
    gFail++;
  }
}

function checkCatalog() {
  const seen = new Array(64).fill(0);
  let total = 0;
  for (let f = 0; f < feelCount(); f++) {
    const feel = feelGet(f);
    expect(feel !== null, "feel");
    for (let j = 0; j < feel.count; j++) {
      const index = feel.first + j;
      const t = tuneGet(index);
      expect(t !== null, "tuning in feel");
      if (!t) continue;
      expect(tuneFeelOf(index) === f, t.name);
      if (index < 64) seen[index]++;
      total++;
      let prev = -1;
      for (let s = 0; s < TUNE_STRINGS; s++) {
        const pc = pitchClass(t.pitch[s]);
        checks++;
        if (pc < 0 || pc !== t.midi[s] % 12) {
          console.error(`FAIL spell ${t.name} string ${s} ${t.pitch[s]} midi ${t.midi[s]}`);
          gFail++;
        }
        expect(t.midi[s] >= 36 && t.midi[s] <= 64, t.name);
        checks++;
        if (prev >= 0 && t.midi[s] < prev) {
          console.error(`FAIL order ${t.name}`);
          gFail++;
        }
        prev = t.midi[s];
      }
    }
  }
  expect(total === tuneCount(), "feel ranges cover the catalog");
  for (let i = 0; i < tuneCount(); i++) expect(seen[i] === 1, "tuning in exactly one feel");
}

function checkMatch() {
  // Open G: D2 G2 D3 G3 B3 D4. A clean D3 belongs to the middle D.
  let openG = null;
  let fifths = null;
  for (let i = 0; i < tuneCount(); i++) {
    const t = tuneGet(i);
    if (t.name === "Open G") openG = t;
    if (t.name === "D fifths") fifths = t;
  }
  expect(openG && fifths, "found open G and D fifths");
  if (!openG || !fifths) return;

  const d3 = tuneMidiHz(50);
  let m = tuneMatch(d3, openG.midi, -1, -1);
  expect(m.valid && m.stringI === 2 && Math.abs(m.cents) < 0.1, "D3 is the middle D");

  const d2 = tuneMidiHz(38) * Math.pow(2, 10 / 1200);
  m = tuneMatch(d2, openG.midi, -1, 0);
  expect(m.stringI === 0 && Math.abs(m.cents - 10) < 0.2, "stay on low D when it is the note");

  // Was on the low D, now the high D is clearly in tune. Switch.
  const d4 = tuneMidiHz(62);
  m = tuneMatch(d4, openG.midi, -1, 0);
  expect(m.stringI === 5 && Math.abs(m.cents) < 0.1, "jump to the high D on a clear hit");

  // Locked on the low D while the high D rings: say octave, do not retune the wrong string.
  m = tuneMatch(d4, openG.midi, 0, 0);
  expect(m.stringI === 0 && m.octave === 2, "locked low D hears the high D as an octave");

  // Two identical D3s. Stay on the higher of the pair once you are there.
  m = tuneMatch(d3, fifths.midi, -1, 3);
  expect(m.stringI === 3 && Math.abs(m.cents) < 0.1, "unison stays on the string you held");

  // Neighbor is not allowed to steal a string you are still 25 cents from.
  const gFlat = tuneMidiHz(55) * Math.pow(2, -25 / 1200);
  m = tuneMatch(gFlat, openG.midi, -1, 3);
  expect(m.stringI === 3, "hysteresis holds the G you are tuning");
}

checkCatalog();
checkMatch();

const silence = new Int16Array(PITCH_WINDOW);
const quiet = pitchEstimate(silence, PITCH_WINDOW, 16000);
expect(quiet.hz === 0, "silence has no pitch");

const spots = [65.41, 82.41, 110.0, 146.83, 196.0, 246.94, 329.63];
const names = ["C2", "E2", "A2", "D3", "G3", "B3", "E4"];
const detunes = [0, -20, 15, 40, -40];
for (let i = 0; i < spots.length; i++) {
  checkHz(names[i], spots[i], 0, 1, 1.0);
  for (const d of detunes) {
    checkHz(`${names[i]} guitar ${d >= 0 ? "+" : ""}${d}`, spots[i], d, 7, 2.0);
  }
}

for (let i = 0; i < tuneCount(); i++) {
  const t = tuneGet(i);
  for (let s = 0; s < TUNE_STRINGS; s++) {
    checkHz(`${t.name} string ${6 - s}`, tuneMidiHz(t.midi[s]), 0, 7, 2.0);
  }
}

// A strong second harmonic must not be reported as the note.
{
  checks++;
  const x = new Int16Array(PITCH_WINDOW);
  const f0 = 82.41;
  for (let i = 0; i < PITCH_WINDOW; i++) {
    const t = i / 16000;
    let s = 0.35 * Math.sin(2 * Math.PI * f0 * t) + Math.sin(2 * Math.PI * f0 * 2 * t);
    s += 0.4 * Math.sin(2 * Math.PI * f0 * 3 * t);
    x[i] = Math.trunc(s * 12000);
  }
  const e = pitchEstimate(x, PITCH_WINDOW, 16000);
  const err = e.hz > 1 ? centsErr(e.hz, f0) : 9999;
  if (Math.abs(err) > 15) {
    console.error(`FAIL harmonic dominance got ${e.hz.toFixed(2)} err ${err.toFixed(1)}`);
    gFail++;
  }
}

let r = tuneHearMidi(36);
expect(r.midi === 60 && r.up === 2, "low C is spoken two octaves up");
r = tuneHearMidi(64);
expect(r.midi === 64 && r.up === 0, "high E is spoken where it is");

if (gFail) {
  console.error(`${gFail} failed`);
  process.exit(1);
}
console.log(`pitch and tuning checks passed (${tuneCount()} tunings, ${checks} checks)`);
