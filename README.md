# Tuner (web)

The badge tuner (`~/badge-tuner`, Waveshare ESP32-S3 Touch AMOLED 1.75") as a
static web app. Same pitch detector, same 24 tunings grouped by feel, same
round screen, running on a phone or laptop microphone.

Plain HTML/CSS/ES modules. No build step, no dependencies, works offline
after the first load, and can be added to the iPhone home screen.

## Run it locally

```sh
cd site
python3 -m http.server 8000
# open http://localhost:8000
```

Browsers only allow the microphone on `https://` or `http://localhost`.
To try it on a phone, host it somewhere with HTTPS (GitHub Pages, Netlify,
Cloudflare Pages), or tunnel localhost over HTTPS.

On iPhone: open the page in Safari, tap a tuning (that tap starts the mic),
allow microphone access, then Share > Add to Home Screen.

## Tests

```sh
cd site
node test/pitch_test.js   # port of test/pitch_test.c
node test/synth_test.js   # 44.1/48 kHz guitar-like signals through the real browser pipeline
```

## How it maps to the firmware

| Firmware (`main/`)     | Web (`site/`)          | Notes |
|------------------------|------------------------|-------|
| `pitch.c`, `pitch.h`   | `js/pitch.js`          | Line-for-line YIN port: same thresholds (0.15 / 0.28), same 2x/3x/4x longer-lag correction, parabolic interpolation, Float32 buffers. Matches the C build to within 0.002 cents on 400 test windows. |
| `tunings.c`, `tunings.h` | `js/tunings.js`      | All 24 tunings and 6 feels copied verbatim (names, alt names, blurbs, "open strum" lines, spellings, MIDI). `tune_match` (string follow, unison and hysteresis rules, octave detection), `tune_hear_midi`, `tune_title`, `tune_spell`. |
| `audio.cpp` (listening) | `js/tracker.js`       | 16 kHz, 1600-sample window, a pass every 512 samples, gate: confidence >= 0.85, rms >= 280, two hops within 35 cents. |
| `audio.cpp` (codec, mic mix) | `js/mic-worklet.js`, `js/audio.js` | AudioWorklet low-passes and resamples the device rate (44.1/48 kHz) to 16 kHz int16 and posts 512-sample chunks. Echo cancellation, noise suppression, and auto gain are turned off. ScriptProcessor fallback for older Safari. |
| `audio.cpp` `play_tone` | `js/audio.js` `audioPlayTone` | "Hear" plays the same 650 ms sine with the same fades and octave shift, and the mic is ignored for 140 ms after it. |
| `ui.cpp`               | `index.html`, `style.css`, `js/ui.js` | The same pages (Pick a feel > tunings > tuner), laid out in the same 466x466 coordinates and scaled to fit. Same colors, needle arc, string pills, Hold/Release, tap a string to lock it, smoothing (0.45), In tune/Close/Flat/Sharp/Octave thresholds, and a 40 ms refresh. |
| NVS `ok`/`tune`        | `localStorage`         | Opens on the last tuning you used. |
| `battery.cpp`, `wifi.cpp` | (dropped)           | No web equivalent needed. The Wi-Fi button's spot on the first page now opens an A4 reference setting (415-466 Hz, default 440). The badge itself was fixed at 440. |

Deep links: `?tune=N` opens tuning N (0-23); `?feel=N` opens a feel's list.

Font: Montserrat (SIL OFL 1.1, `fonts/OFL.txt`), the same family LVGL uses on the badge.
