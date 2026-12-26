# PodcastMaker implementation tracker

Test each task independently; batch up to two tested tasks per commit. Retry failures up to twice. Record test scope and keep README for user-facing changes.

| Step | Status | Scope |
|---|---|---|
| 01 | Done | README: 8228e1b. |
| 02 | Done | Loopback server and health: 28ca483; Node smoke tests passed. |
| 03 | Skipped | Windows launcher not changed or tested. |
| 04 | Done | Workspace manifests: ea3ccb9; create, list, reopen and path checks passed. |
| 05 | Pushed, untested | Header mounted via Workspace.tsx; Duplicate Version copies dialogue and sources; dev proxy for /api/workspace. |
| 06 | Pushed, untested | Dialogue editor with autosave, paste and TXT/MD import; content-read and content-write endpoints. |
| 06a | Pushed, untested | Per-version Sources list (sources.json) with an In show notes flag. |

## Remaining tasks

- [ ] 07 Port TTS and export dialogue WAV.
- [ ] 08 Save measured dialogue timing.
- [ ] 09 Run a full episode test before removing the old cloud path.
- [ ] 10 Add editable music cues.
- [ ] 11 Suggest selective cues with Gemini.
- [ ] 12 Import and reuse tagged music.
- [ ] 13 Generate approved clips with Lyria.
- [ ] 14 Render fades, ducking and final WAV with FFmpeg.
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

- Start `node scripts/local-server.mjs` with PODCASTMAKER_WORKSPACE set, then `npm run dev`.
- Create an episode, type dialogue, add a source, reload: both persist.
- Import a TXT and an MD file; an empty or non-text file shows an error.
- Duplicate Version: the new version has the same dialogue and sources.
