// Browser stand-in for main/audio.cpp: microphone in, 16 kHz chunks into the
// Tracker, plus the "Hear" reference tone out.

import { Tracker } from "./tracker.js";

// The badge ran its mics at +30 dB codec gain. Browser mic samples with AGC
// off tend to sit low, so give them a modest lift before the int16 gates.
const INPUT_GAIN = 2.0;

const tracker = new Tracker();
let ctx = null;
let stream = null;
let source = null;
let node = null;
let ready = false;
let listen = false;
let toneUntil = 0; // performance.now() ms; mic is ignored until then
let state = "idle"; // idle | starting | ready | denied | insecure | error

export const audioState = () => state;
export const audioReady = () => ready;
export const audioPitch = () => tracker.pub;

export function audioSetListen(on) {
  if (listen && !on) tracker.reset();
  listen = on;
}

function onChunk(chunk) {
  if (!listen || performance.now() < toneUntil) return;
  tracker.consume(chunk);
}

/** Must be called from a user gesture (tap) the first time, for iOS. */
export async function audioStart() {
  if (state === "ready" || state === "starting") {
    if (ctx && ctx.state !== "running") ctx.resume().catch(() => {});
    return state === "ready";
  }
  if (!window.isSecureContext || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    state = "insecure";
    return false;
  }
  state = "starting";
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    // Create and resume inside the tap, before any await, or iOS keeps it suspended.
    if (!ctx) ctx = new AC({ latencyHint: "interactive" });
    const resumed = ctx.resume();
    stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
        channelCount: 1,
      },
      video: false,
    });
    await resumed.catch(() => {});
    source = ctx.createMediaStreamSource(stream);
    if (ctx.audioWorklet && window.AudioWorkletNode) {
      await ctx.audioWorklet.addModule(new URL("./mic-worklet.js", import.meta.url));
      node = new AudioWorkletNode(ctx, "mic-to-16k", {
        numberOfInputs: 1,
        numberOfOutputs: 1,
        outputChannelCount: [1],
        processorOptions: { gain: INPUT_GAIN },
      });
      node.port.onmessage = (e) => onChunk(e.data);
    } else {
      // Old Safari: ScriptProcessor, same resampler run on the main thread.
      await import("./mic-worklet.js");
      const rs = new globalThis.Resampler16k(ctx.sampleRate, INPUT_GAIN);
      node = ctx.createScriptProcessor(2048, 1, 1);
      node.onaudioprocess = (e) => rs.push(e.inputBuffer.getChannelData(0), (c) => onChunk(c));
    }
    // Pull the graph through a muted gain so it keeps running; nothing is heard.
    const mute = ctx.createGain();
    mute.gain.value = 0;
    source.connect(node);
    node.connect(mute);
    mute.connect(ctx.destination);
    stream.getAudioTracks().forEach((t) =>
      t.addEventListener("ended", () => {
        ready = false;
        state = "error";
      })
    );
    ready = true;
    state = "ready";
    return true;
  } catch (err) {
    console.warn("mic start failed", err);
    state = err && (err.name === "NotAllowedError" || err.name === "SecurityError") ? "denied" : "error";
    return false;
  }
}

// iOS suspends the context when the page is backgrounded or a call comes in.
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && ctx && ctx.state !== "running") ctx.resume().catch(() => {});
  if (document.hidden) tracker.reset();
});

/**
 * play_tone(): 650 ms sine, 15 ms fade in, 37.5 ms fade out, then the mic
 * is ignored for another 140 ms so the tail is not tuned against.
 */
export function audioPlayTone(hz) {
  if (hz < 40 || hz > 2000) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!ctx) ctx = new AC({ latencyHint: "interactive" });
  if (ctx.state !== "running") ctx.resume().catch(() => {});
  const t0 = ctx.currentTime + 0.02;
  const dur = 0.65;
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = "sine";
  osc.frequency.value = hz;
  const peak = 14000 / 32768;
  env.gain.setValueAtTime(0, t0);
  env.gain.linearRampToValueAtTime(peak, t0 + 0.015);
  env.gain.setValueAtTime(peak, t0 + dur - 0.0375);
  env.gain.linearRampToValueAtTime(0, t0 + dur);
  osc.connect(env);
  env.connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.01);
  toneUntil = performance.now() + (dur + 0.02 + 0.14) * 1000;
  tracker.reset();
}
