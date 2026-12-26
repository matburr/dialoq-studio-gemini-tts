# PodcastMaker implementation tracker

Test each task independently; batch up to two tested tasks per commit. Retry failures up to twice. Record test scope and keep README for user-facing changes.

| Step | Status | Scope |
|---|---|---|
| 01 | Done | README: 8228e1b. |
| 02 | Done | Loopback server and health: 28ca483; Node smoke tests passed. |
| 03 | Skipped | Windows launcher not changed or tested. |
| 04 | Done | Workspace manifests: ea3ccb9; create, list, reopen and path checks passed. |
| 05 | Pushed, untested | Header mounted via Workspace.tsx; Duplicate Version copies dialogue, sources and cues. |
| 06 | Pushed, untested | Dialogue editor with autosave, paste and TXT/MD import; content-read and content-write endpoints. |
| 06a | Pushed, untested | Per-version Sources list (sources.json) with an In show notes flag. |
| dev | Pushed, untested | Workspace API served by the Vite dev server (no second process, no proxy). Files go to PODCASTMAKER_WORKSPACE or ./podcastmaker-workspace. |
| 07 | Partial, untested | Dialogue WAV saved per version (dialogue.wav) and played back. Attach the WAV exported from the existing Dialoq panel. |
| 07b | Skipped | One-click save from the generator needs App.tsx changes. |
| 08 | Partial, untested | Whole-file duration, sample rate, channels and size saved to timing.json when audio is attached. |
| 08b | Skipped | Per-turn timing needs per-turn generation wired into the workspace. |
| 09 | Open | Full episode test; needs a local run. |
| 10 | Pushed, untested | Editable music cues (cues.json): label, mood, track file, start/end, volume dB, fades, note. |
| 14 | Pushed, untested | Render final.wav with FFmpeg: each cue trimmed, looped if the track is short, faded, delayed to its start, then ducked under the dialogue (sidechain compression). Needs FFmpeg 4.4 or later on PATH, or FFMPEG_PATH. Track files come from the workspace music folder (name set on the cue); step 12 will replace this with a library. 48 kHz stereo 16-bit output. |

## Remaining tasks

- [ ] 11 Suggest selective cues with Gemini.
- [ ] 12 Import and reuse tagged music.
- [ ] 13 Generate approved clips with Lyria.
- [ ] 15 Import human recordings and offer opt-in transcription.
- [ ] 16 Edit and export show notes.
- [ ] 17 Draft summaries and audio-aligned chapters.
- [ ] 18 Import and verify references.
- [ ] 19 Import or generate a thumbnail.
- [ ] 20 Export a self-contained episode bundle.
- [ ] 21 Browse and rescan local episodes, music and SFX.
- [ ] 22 Search and filter; reuse clips in cues.
- [ ] 23 Report missing files and stale outputs; verify rebuild from disk.

## Pending tests (run locally)

- Run `npm run dev` only; no separate server is needed. Open the app and check the workspace header loads without errors.
- Create an episode, type dialogue, add a source, reload: both persist.
- Import a TXT and an MD file; an empty or non-text file shows an error.
- Duplicate Version: the new version has the same dialogue, sources and cues.
- Attach an exported WAV: duration and player appear, and survive a reload. A non-WAV file shows an error.
- Add two cues, set an end before the start: the panel shows an error and the last valid cues stay on disk. Reload keeps valid cues.
- Run `ffmpeg -version`: it must be 4.4 or later. Put an MP3 in podcastmaker-workspace/music, set a cue's track to its file name, click Render final mix: music fades in, drops under speech and rises in pauses.
- Render with no dialogue WAV, with a missing track and with FFmpeg off PATH: each shows a clear message.
- `npm test` includes wav-info.test.mjs, cues.test.mjs and render-graph.test.mjs.
