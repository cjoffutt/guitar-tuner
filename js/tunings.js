// Port of main/tunings.c / tunings.h. Catalog copied verbatim.
//
// Grouped by how the guitar feels under the hands, not by a theory textbook.
// midi is equal temperament, A4 = 69. pitch[] is the spelling a player expects
// (Eb standard says Db, not C#; Open E says G#, not Ab).

export const TUNE_STRINGS = 6;

/** @type {{name:string, aka:string, blurb:string, open:string, pitch:string[], midi:number[]}[]} */
export const TUNES = [
  {
    name: "Standard", aka: "",
    blurb: "Every shape you already know.",
    open: "the usual six strings",
    pitch: ["E", "A", "D", "G", "B", "E"],
    midi: [40, 45, 50, 55, 59, 64],
  },
  {
    name: "Eb standard", aka: "",
    blurb: "Same hands, a little more air.",
    open: "standard, eased off a fret",
    pitch: ["Eb", "Ab", "Db", "Gb", "Bb", "Eb"],
    midi: [39, 44, 49, 54, 58, 63],
  },
  {
    name: "Drop D", aka: "",
    blurb: "One low step. Power chords fall under a finger.",
    open: "a low D under the usual shapes",
    pitch: ["D", "A", "D", "G", "B", "E"],
    midi: [38, 45, 50, 55, 59, 64],
  },
  {
    name: "Double drop D", aka: "",
    blurb: "Both outside strings agree on D.",
    open: "D on both outside strings",
    pitch: ["D", "A", "D", "G", "B", "D"],
    midi: [38, 45, 50, 55, 59, 62],
  },
  {
    name: "Open G", aka: "Spanish",
    blurb: "Roll a chord with one finger. Sun, and a little slack.",
    open: "open strum is G major",
    pitch: ["D", "G", "D", "G", "B", "D"],
    midi: [38, 43, 50, 55, 59, 62],
  },
  {
    name: "Open D", aka: "Vestapol",
    blurb: "Bright as a clear sky. The slide tuning.",
    open: "open strum is D major",
    pitch: ["D", "A", "D", "F#", "A", "D"],
    midi: [38, 45, 50, 54, 57, 62],
  },
  {
    name: "Open A", aka: "",
    blurb: "Open G pulled tighter. A little proud.",
    open: "open strum is A major",
    pitch: ["E", "A", "E", "A", "C#", "E"],
    midi: [40, 45, 52, 57, 61, 64],
  },
  {
    name: "Open E", aka: "",
    blurb: "Open D with the strings pulled up. Brilliant.",
    open: "open strum is E major",
    pitch: ["E", "B", "E", "G#", "B", "E"],
    midi: [40, 47, 52, 56, 59, 64],
  },
  {
    name: "Open C", aka: "",
    blurb: "A low C that blooms under the chord.",
    open: "open strum is C major",
    pitch: ["C", "G", "C", "G", "C", "E"],
    midi: [36, 43, 48, 55, 60, 64],
  },
  {
    name: "Crossnote D", aka: "Open Dm",
    blurb: "Open D with the third lowered. Delta.",
    open: "open strum is D minor",
    pitch: ["D", "A", "D", "F", "A", "D"],
    midi: [38, 45, 50, 53, 57, 62],
  },
  {
    name: "Crossnote G", aka: "Open Gm",
    blurb: "Spanish gone minor. Still loose.",
    open: "open strum is G minor",
    pitch: ["D", "G", "D", "G", "Bb", "D"],
    midi: [38, 43, 50, 55, 58, 62],
  },
  {
    name: "Open Em", aka: "",
    blurb: "Standard, but the G stays where it is.",
    open: "open strum is E minor",
    pitch: ["E", "B", "E", "G", "B", "E"],
    midi: [40, 47, 52, 55, 59, 64],
  },
  {
    name: "Open Am", aka: "",
    blurb: "Open A with the bite taken out.",
    open: "open strum is A minor",
    pitch: ["E", "A", "E", "A", "C", "E"],
    midi: [40, 45, 52, 57, 60, 64],
  },
  {
    name: "DADGAD", aka: "",
    blurb: "Suspended. The chord never quite lands.",
    open: "open strum is Dsus4",
    pitch: ["D", "A", "D", "G", "A", "D"],
    midi: [38, 45, 50, 55, 57, 62],
  },
  {
    name: "Sawmill", aka: "G modal",
    blurb: "A G that keeps a C in its pocket.",
    open: "open strum is Gsus4",
    pitch: ["D", "G", "D", "G", "C", "D"],
    midi: [38, 43, 50, 55, 60, 62],
  },
  {
    name: "D fifths", aka: "DADDAD",
    blurb: "Nothing in the middle but roots and fifths.",
    open: "roots and fifths only",
    pitch: ["D", "A", "D", "D", "A", "D"],
    midi: [38, 45, 50, 50, 57, 62],
  },
  {
    name: "Orkney", aka: "CGDGCD",
    blurb: "A low C under a D that hangs.",
    open: "Csus2, the D sits in the middle",
    pitch: ["C", "G", "D", "G", "C", "D"],
    midi: [36, 43, 50, 55, 60, 62],
  },
  {
    name: "C sus", aka: "CGCGCD",
    blurb: "Open C that lets the high E down to D.",
    open: "Open C, the top string let down",
    pitch: ["C", "G", "C", "G", "C", "D"],
    midi: [36, 43, 48, 55, 60, 62],
  },
  {
    name: "D standard", aka: "",
    blurb: "The whole guitar, down a step.",
    open: "standard, down a whole step",
    pitch: ["D", "G", "C", "F", "A", "D"],
    midi: [38, 43, 48, 53, 57, 62],
  },
  {
    name: "Drop C", aka: "",
    blurb: "Modern weight. The low C is the point.",
    open: "a low C under D-standard shapes",
    pitch: ["C", "G", "C", "F", "A", "D"],
    midi: [36, 43, 48, 53, 57, 62],
  },
  {
    name: "C standard", aka: "",
    blurb: "Down two whole steps. Slow and thick.",
    open: "standard, down two whole steps",
    pitch: ["C", "F", "Bb", "Eb", "G", "C"],
    midi: [36, 41, 46, 51, 55, 60],
  },
  {
    name: "Pink Moon", aka: "CGCFCE",
    blurb: "Nick Drake. Rain on the glass.",
    open: "C major with an F on the inside",
    pitch: ["C", "G", "C", "F", "C", "E"],
    midi: [36, 43, 48, 53, 60, 64],
  },
  {
    name: "Joni", aka: "FACGCE",
    blurb: "High, open, and a little bittersweet.",
    open: "open strum is Fmaj9",
    pitch: ["F", "A", "C", "G", "C", "E"],
    midi: [41, 45, 48, 55, 60, 64],
  },
  {
    name: "Cadd9", aka: "CGDGCE",
    blurb: "A C that keeps a D ringing inside it.",
    open: "C major with a D still in it",
    pitch: ["C", "G", "D", "G", "C", "E"],
    midi: [36, 43, 50, 55, 60, 64],
  },
];

/** Feels own a contiguous range of TUNES: [first, first + count). */
export const FEELS = [
  { name: "Familiar", blurb: "Shapes you already know", color: "#E0C49A", first: 0, count: 4 },
  { name: "Sunny", blurb: "Strum once and a major chord rings", color: "#F0C36A", first: 4, count: 5 },
  { name: "Blue", blurb: "The open strings are a minor chord", color: "#9EBFDC", first: 9, count: 4 },
  { name: "Drone", blurb: "Fifths and suspensions that hang", color: "#8ED0C4", first: 13, count: 5 },
  { name: "Heavy", blurb: "Slack strings, weight in the chest", color: "#E09A7C", first: 18, count: 3 },
  { name: "Close", blurb: "Quiet chords, close to the hands", color: "#CDB6DC", first: 21, count: 3 },
];

export const tuneCount = () => TUNES.length;
export const feelCount = () => FEELS.length;
export const tuneGet = (i) => (i >= 0 && i < TUNES.length ? TUNES[i] : null);
export const feelGet = (i) => (i >= 0 && i < FEELS.length ? FEELS[i] : null);

export function tuneFeelOf(tuneIndex) {
  for (let i = 0; i < FEELS.length; i++) {
    const f = FEELS[i];
    if (tuneIndex >= f.first && tuneIndex < f.first + f.count) return i;
  }
  return 0;
}

/** Reference pitch. The badge is fixed at 440; the web app lets you move it. */
let a4 = 440;
export const getA4 = () => a4;
export function setA4(hz) {
  if (hz >= 415 && hz <= 466) a4 = hz;
}

export function tuneMidiHz(midi) {
  return a4 * Math.pow(2, (midi - 69) / 12);
}

/**
 * Shift a low open string into a range a small speaker can actually say.
 * (On the badge this was its speaker; phone and laptop speakers have the
 * same problem with a low E.) Returns {midi, up}.
 */
export function tuneHearMidi(midi) {
  let up = 0;
  while (midi < 55 && up < 3) {
    midi += 12;
    up++;
  }
  return { midi, up };
}

export function tuneTitle(t) {
  if (!t) return "";
  if (t.aka) {
    const both = `${t.name} / ${t.aka}`;
    return both.length > 22 ? t.name : both;
  }
  return t.name;
}

export function tuneSpell(t) {
  return t ? t.pitch.join("  ") : "";
}

/**
 * locked < 0 follows the pitch. previous is the last string we stayed on,
 * so a unison pair (two Ds at the same pitch) does not flicker, and a
 * string you are still close to does not get stolen by a neighbor.
 *
 * Returns {stringI, cents, octave, valid}:
 *   stringI 0 is the lowest string, -1 if nothing is chosen.
 *   cents   heard pitch against that string. Positive is sharp.
 *   octave  +-1 or more when the pitch is this note in the wrong octave.
 */
export function tuneMatch(hz, midi, locked, previous) {
  const m = { stringI: -1, cents: 0, octave: 0, valid: false };
  if (locked >= 0 && locked < TUNE_STRINGS) {
    m.stringI = locked;
  } else if (previous >= 0 && previous < TUNE_STRINGS) {
    m.stringI = previous;
  }
  if (!(hz > 1) || !midi) return m;

  const cents = new Array(TUNE_STRINGS);
  let best = 0;
  for (let i = 0; i < TUNE_STRINGS; i++) {
    cents[i] = 1200 * Math.log2(hz / tuneMidiHz(midi[i]));
    if (Math.abs(cents[i]) < Math.abs(cents[best])) best = i;
  }

  let chosen = best;
  if (locked >= 0 && locked < TUNE_STRINGS) {
    chosen = locked;
  } else if (previous >= 0 && previous < TUNE_STRINGS) {
    const prevAbs = Math.abs(cents[previous]);
    const bestAbs = Math.abs(cents[best]);
    // Unison strings (D fifths has two D3s) stay on the one you held.
    // Otherwise keep the previous string until another one is clearly it.
    if (prevAbs <= bestAbs + 4) {
      chosen = previous;
    } else if (prevAbs <= 40 && bestAbs > 15) {
      chosen = previous;
    } else {
      chosen = best;
    }
  }

  m.stringI = chosen;
  m.cents = cents[chosen];
  m.valid = true;
  let folded = m.cents;
  let oct = 0;
  while (folded > 600) {
    folded -= 1200;
    oct++;
  }
  while (folded < -600) {
    folded += 1200;
    oct--;
  }
  if (oct !== 0 && Math.abs(folded) <= 35) m.octave = oct;
  return m;
}
