# Audio Credits — GEOSIM

## Procedural Audio (No Sample Files Required)

All ambient and event sounds in GEOSIM use the **Web Audio API** exclusively, with fully procedural synthesis (oscillators, filtered noise buffers, Biquad filters). No external audio sample files are loaded or distributed.

This means:
- The application runs fully offline without any audio assets
- There are no licensing encumbrances from sample packs
- All procedural fallback code is in `audio/engine.ts`

## Sample Pack Integration (Optional Future Work)

If sample packs are integrated in future milestones, they will be sourced exclusively from:
- **Freesound.org** — CC0 (Creative Commons Zero / Public Domain) licensed files
- **Sonniss GDC Audio Bundles** — royalty-free, cleared for game use

All files integrated will be logged here with:
| File | Source | License | Used For |
|---|---|---|---|
| *(none yet)* | — | — | — |

## Audio Engine Architecture

The procedural system in `audio/engine.ts` provides:
- **Ambient layers**: ocean, coast, port, airport, desert, jungle, mountains, polar, urban, industrial
- **Crossfades**: 300–800 ms linear gain ramping between zones
- **Event sounds**: missile_launch, impact, closure_alarm, sonar_ping, radio_chatter, diplomatic_tone
- **Mix bus**: master, ambient, events, narration gains with ducking support
- **Mute toggle**: hard-mutes master gain via Web Audio API (no JavaScript polling)
