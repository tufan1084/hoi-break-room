# Smoke Break — ASMR audio files

Drop **real recorded** `.mp3` files here with these exact names. The audio engine
(`app/smoke-break/audio.ts`, `SmokeAudio`) loads them on first light-up and falls
back to synthesised sound for any file that is missing — so add as many or as few
as you like.

| File          | What it is                                   | How it's used                          |
|---------------|----------------------------------------------|----------------------------------------|
| `ambient.mp3` | Quiet outdoor room tone / soft city air      | Loops the whole break (low volume)     |
| `burn.mp3`    | Cigarette **burning / crackle**              | Loops; gets louder while you hold/drag |
| `exhale.mp3`  | Breathy **exhale**                           | One-shot on release + on each vent     |
| `lighter.mp3` | Flint flick + flame **whoosh**               | One-shot when you light up             |
| `ring.mp3`    | Soft rounded **"poot"**                      | One-shot when you blow a smoke ring 🍩 |

## Requirements
- **Format:** `.mp3` (broad browser support). `ambient.mp3` and `burn.mp3` must
  loop cleanly (trim silence at the ends so there's no gap).
- **Keep them small:** short clips, mono is fine. `burn` ~3–8 s, `ambient` ~5–15 s,
  the one-shots < 1.5 s.
- **Levels:** the engine sets its own gains, but roughly-normalised files help.

## Where to get royalty-free (CC0 / no-attribution) clips
- **Pixabay Sound Effects** — https://pixabay.com/sound-effects/ (search: "cigarette",
  "lighter", "exhale smoke", "fire crackle", "ambience")
- **Freesound** — https://freesound.org/ (filter license = "Creative Commons 0")
- **Mixkit** — https://mixkit.co/free-sound-effects/

⚠️ Do **not** use damta.world's audio files — those are their copyrighted assets.
Use your own or properly-licensed royalty-free clips.

## To change names/paths
Edit the `SAMPLES` map at the top of `app/smoke-break/audio.ts`.
