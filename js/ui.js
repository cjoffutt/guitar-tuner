// Port of main/ui.cpp: the same pages (feel -> list -> tuner), layout in the
// badge's 466x466 coordinates, colors, needle arc, string pills, Hold/Hear,
// auto string detection with hysteresis, smoothing, and the 40 ms refresh.

import {
  TUNE_STRINGS, feelCount, feelGet, tuneGet, tuneFeelOf, tuneMatch,
  tuneMidiHz, tuneHearMidi, tuneTitle, tuneSpell, getA4, setA4,
} from "./tunings.js";
import {
  audioStart, audioReady, audioState, audioSetListen, audioPitch, audioPlayTone,
} from "./audio.js";

const K = {
  ink: "#F6F1E8", muted: "#A39B90", green: "#9BE7B8", flat: "#9EC4E6",
  sharp: "#F0C36A", octave: "#F0A090", card: "#221F1B", pillOn: "#2C2823",
  idle: "#4A433C",
};

const $ = (id) => document.getElementById(id);

const PAGES = { feel: $("page-feel"), list: $("page-list"), tune: $("page-tune"), a4: $("page-a4") };
let page = null;
let sFeel = 0;
let sTune = 0;
let sLock = -1;
let sPrev = -1;
let sSmooth = 0;
let sSmoothStr = -2;
let sSmoothOn = false;
let tick = null;

// ---- nvs stand-in ---------------------------------------------------------
const store = {
  get(key, fallback) {
    try {
      const v = localStorage.getItem("tuner." + key);
      return v === null ? fallback : Number(v);
    } catch { return fallback; }
  },
  put(key, value) {
    try { localStorage.setItem("tuner." + key, String(value)); } catch {}
  },
};

// ---- responsive orb -------------------------------------------------------
function fit() {
  const vw = window.visualViewport ? window.visualViewport.width : innerWidth;
  const vh = window.visualViewport ? window.visualViewport.height : innerHeight;
  const size = Math.floor(Math.min(vw * 0.92, vh * 0.86, 640));
  document.documentElement.style.setProperty("--orb", size + "px");
  document.documentElement.style.setProperty("--scale", String(size / 466));
}
addEventListener("resize", fit);
if (window.visualViewport) visualViewport.addEventListener("resize", fit);
fit();

// ---- pages ----------------------------------------------------------------
function show(next) {
  if (page === "tune" && next !== "tune") audioSetListen(false);
  if (next === "tune") audioSetListen(true);
  page = next;
  for (const [name, el] of Object.entries(PAGES)) el.hidden = name !== next;
  if (tick) { clearInterval(tick); tick = null; }
  if (next === "tune") {
    refreshTuner();
    tick = setInterval(refreshTuner, 40); // lv_timer_create(on_tick, 40)
  }
}

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

function setGlow(color) {
  document.documentElement.style.setProperty("--glow", color);
}

// ---- PAGE_FEEL ------------------------------------------------------------
function buildFeelPage() {
  const list = $("feel-list");
  for (let i = 0; i < feelCount(); i++) {
    const feel = feelGet(i);
    const card = el("button", "card feel-card");
    const t = el("span", "t f20", feel.name);
    t.style.color = feel.color;
    card.append(t, el("span", "b f14 muted", feel.blurb));
    card.addEventListener("click", () => {
      sFeel = i;
      rebuildList();
      show("list");
    });
    list.append(card);
  }
  $("btn-a4").addEventListener("click", () => { paintA4(); show("a4"); });
}

// ---- PAGE_LIST ------------------------------------------------------------
function rebuildList() {
  const feel = feelGet(sFeel);
  if (!feel) return;
  setGlow(feel.color);
  $("list-title").textContent = feel.name;
  $("list-title").style.color = feel.color;
  $("list-blurb").textContent = feel.blurb;
  const list = $("tune-list");
  list.replaceChildren();
  list.scrollTop = 0;
  for (let j = 0; j < feel.count; j++) {
    const index = feel.first + j;
    const t = tuneGet(index);
    if (!t) continue;
    const card = el("button", "card tune-card");
    const spell = el("span", "s f14", tuneSpell(t));
    spell.style.color = feel.color;
    card.append(el("span", "t f20 ink", tuneTitle(t)), spell, el("span", "b f14 muted", t.blurb));
    card.addEventListener("click", () => {
      presentTune(index);
      audioStart(); // the tap that opens the tuner also wakes the mic (iOS needs a gesture)
    });
    list.append(card);
  }
}

// ---- PAGE_TUNE ------------------------------------------------------------
const pills = [];
const pillNotes = [];

function presentTune(which) {
  const tuning = tuneGet(which);
  if (!tuning) return;
  sTune = which;
  sFeel = tuneFeelOf(which);
  sLock = -1;
  sPrev = -1;
  sSmoothOn = false;
  store.put("ok", 1);
  store.put("tune", which);
  const owner = feelGet(sFeel);
  setGlow(owner.color);
  $("feel-lbl").textContent = owner.name;
  $("feel-lbl").style.color = owner.color;
  $("name-lbl").textContent = tuning.name;
  $("open-lbl").textContent = tuning.open;
  for (let s = 0; s < TUNE_STRINGS; s++) pillNotes[s].textContent = tuning.pitch[s];
  show("tune");
}

function wake() {
  if (audioState() !== "ready") audioStart();
}

function onString(i) {
  wake();
  if (sLock === i) {
    sLock = -1;
  } else {
    sLock = i;
    sPrev = i;
    sSmoothOn = false;
  }
}

function onHold() {
  wake();
  if (sLock >= 0) {
    sLock = -1;
    return;
  }
  sLock = sPrev >= 0 ? sPrev : 0;
  sPrev = sLock;
  sSmoothOn = false;
}

function onHear() {
  const t = tuneGet(sTune);
  if (!t) return;
  const str = sLock >= 0 ? sLock : sPrev >= 0 ? sPrev : 0;
  const { midi } = tuneHearMidi(t.midi[str]);
  audioPlayTone(tuneMidiHz(midi));
  wake();
}

// Arc: LVGL bg angles 210..330 (clockwise from 3 o'clock), symmetrical
// mode, range -50..50. Box 260x260, 12px stroke, 20px knob.
const ARC = { cx: 130, cy: 130, r: 124 };
function arcPoint(deg) {
  const a = (deg * Math.PI) / 180;
  return [ARC.cx + ARC.r * Math.cos(a), ARC.cy + ARC.r * Math.sin(a)];
}
function arcPath(from, to) {
  if (to < from) [from, to] = [to, from];
  const [x0, y0] = arcPoint(from);
  const [x1, y1] = arcPoint(to + (to - from < 0.01 ? 0.01 : 0));
  return `M ${x0.toFixed(2)} ${y0.toFixed(2)} A ${ARC.r} ${ARC.r} 0 0 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
}
const valueAngle = (v) => 210 + ((v + 50) / 100) * 120;

function setNeedle(cents, color) {
  cents = Math.max(-50, Math.min(50, cents));
  const a = valueAngle(cents);
  $("arc-ind").setAttribute("d", arcPath(270, a));
  $("arc-ind").setAttribute("stroke", color);
  const [kx, ky] = arcPoint(a);
  $("arc-knob").setAttribute("cx", kx.toFixed(2));
  $("arc-knob").setAttribute("cy", ky.toFixed(2));
  $("arc-knob").setAttribute("fill", color);
}

function buildTunePage() {
  $("arc-bg").setAttribute("d", arcPath(210, 330));
  setNeedle(0, K.idle);
  const nums = ["6", "5", "4", "3", "2", "1"];
  const box = $("pills");
  for (let i = 0; i < TUNE_STRINGS; i++) {
    const pill = el("button", "card pill");
    pill.style.left = 63 + i * 58 + "px";
    pill.setAttribute("aria-label", "String " + nums[i]);
    const note = el("span", "pn f20 ink", "-");
    pill.append(el("span", "num f14", nums[i]), note);
    pill.addEventListener("click", () => onString(i));
    box.append(pill);
    pills.push(pill);
    pillNotes.push(note);
  }
  $("btn-hear").addEventListener("click", onHear);
  $("btn-hold").addEventListener("click", onHold);
  $("note-lbl").addEventListener("click", wake);
}

function paintPills(active, sounding, inTune, feelColor) {
  for (let i = 0; i < TUNE_STRINGS; i++) {
    const on = i === active;
    pills[i].style.background = on ? K.pillOn : "";
    let border = feelColor;
    if (on && inTune) border = K.green;
    else if (on && sLock === i) border = K.ink;
    pills[i].style.borderColor = on ? border : "transparent";
    let ink = K.muted;
    if (on && inTune) ink = K.green;
    else if (on) ink = K.ink;
    pillNotes[i].style.color = ink;
  }
}

function setText(id, text, color) {
  const e = $(id);
  if (e.textContent !== text) e.textContent = text;
  if (color) e.style.color = color;
}

function idleStatus() {
  switch (audioState()) {
    case "ready": return "Pluck a string";
    case "starting": return "Waking the microphone";
    case "denied": return "Microphone not allowed";
    case "insecure": return "Needs https for the microphone";
    case "error": return "Microphone not ready";
    default: return "Tap to listen";
  }
}

function refreshTuner() {
  if (window.__tunerFreeze) return; // test hook: hold the frame for a screenshot
  const t = tuneGet(sTune);
  const feel = feelGet(sFeel);
  if (!t || !feel) return;
  const p = audioPitch();
  const m = tuneMatch(p.sounding ? p.hz : 0, t.midi, sLock, sPrev);
  if (p.sounding && m.valid) sPrev = m.stringI;
  const active = sLock >= 0 ? sLock : p.sounding ? m.stringI : sPrev;

  let rmsOpa = Math.trunc(p.rms / 16);
  rmsOpa = Math.max(40, Math.min(255, rmsOpa));
  $("dot").style.opacity = (rmsOpa / 255).toFixed(3);

  const { up } = tuneHearMidi(t.midi[active >= 0 ? active : 0]);
  setText("hear-lbl", up > 0 ? `Hear +${up}` : "Hear");
  setText("hold-lbl", sLock >= 0 ? "Release" : "Hold");

  if (!p.sounding || active < 0) {
    sSmoothOn = false;
    setText("note-lbl", active >= 0 ? t.pitch[active] : "-", K.muted);
    setText("cents-lbl", "");
    setText("status-lbl", audioReady() ? "Pluck a string" : idleStatus(), K.muted);
    setNeedle(0, K.idle);
    paintPills(active, false, false, feel.color);
    document.body.dataset.state = "idle";
    return;
  }

  setText("note-lbl", t.pitch[active]);
  if (m.octave !== 0) {
    sSmoothOn = false;
    setText("cents-lbl", "");
    setText("status-lbl", m.octave > 0 ? "Octave high" : "Octave low", K.octave);
    $("note-lbl").style.color = K.octave;
    setNeedle(m.cents > 0 ? 50 : -50, K.octave);
    paintPills(active, true, false, feel.color);
    document.body.dataset.state = "octave";
    return;
  }

  if (!sSmoothOn || sSmoothStr !== active) {
    sSmooth = m.cents;
    sSmoothStr = active;
    sSmoothOn = true;
  } else {
    sSmooth += (m.cents - sSmooth) * 0.45;
  }
  // round_to_int(): half away from zero
  let shown = sSmooth >= 0 ? Math.floor(sSmooth + 0.5) : Math.ceil(sSmooth - 0.5);
  shown = Math.max(-99, Math.min(99, shown));
  const inTune = shown >= -4 && shown <= 4;
  const close = shown >= -12 && shown <= 12;
  let word = "Sharp";
  let color = K.sharp;
  if (inTune) { word = "In tune"; color = K.green; }
  else if (shown < 0 && close) { word = "Close"; color = K.flat; }
  else if (shown > 0 && close) { word = "Close"; color = K.sharp; }
  else if (shown < 0) { word = "Flat"; color = K.flat; }
  setText("cents-lbl", (shown >= 0 ? "+" : "") + shown, color);
  $("note-lbl").style.color = inTune ? K.green : K.ink;
  setText("status-lbl", word, color);
  setNeedle(shown, color);
  paintPills(active, true, inTune, feel.color);
  document.body.dataset.state = inTune ? "in-tune" : word.toLowerCase();
}

// ---- PAGE_A4 (web addition; the badge was fixed at A4 = 440) ---------------
function paintA4() {
  const a4 = getA4();
  $("a4-big").textContent = String(a4);
  $("a4-home").textContent = `A4 ${a4}`;
}
function nudgeA4(d) {
  setA4(d === 0 ? 440 : getA4() + d);
  store.put("a4", getA4());
  paintA4();
}
$("a4-down").addEventListener("click", () => nudgeA4(-1));
$("a4-up").addEventListener("click", () => nudgeA4(+1));
$("a4-reset").addEventListener("click", () => nudgeA4(0));

// ---- back buttons ---------------------------------------------------------
document.querySelectorAll("[data-back]").forEach((b) =>
  b.addEventListener("click", () => {
    const to = b.dataset.back;
    if (to === "list") rebuildList();
    if (to === "feel") setGlow("#E0C49A");
    show(to);
  })
);

// ---- ui_build() -----------------------------------------------------------
function build() {
  buildFeelPage();
  buildTunePage();
  setA4(store.get("a4", 440));
  paintA4();
  const saved = store.get("ok", 0);
  const which = store.get("tune", 0);
  const params = new URLSearchParams(location.search);
  if (params.has("feel")) {
    // Deep link for screenshots/sharing: ?feel=N opens that feel's list.
    sFeel = Math.max(0, Math.min(feelCount() - 1, Number(params.get("feel")) || 0));
    rebuildList();
    show("list");
  } else if (params.has("tune") && tuneGet(Number(params.get("tune")))) {
    presentTune(Number(params.get("tune")));
  } else if (saved && tuneGet(which)) {
    sFeel = tuneFeelOf(which);
    rebuildList();
    presentTune(which);
  } else {
    show("feel");
  }
  // Any first tap anywhere on the tuner wakes the mic.
  $("orb").addEventListener("pointerup", () => { if (page === "tune") wake(); });
}

build();

if ("serviceWorker" in navigator && location.protocol !== "file:") {
  addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
}
