# PodcastMaker implementation tracker

Test each task independently; batch up to two tested tasks per commit. Retry failures up to twice. Record test scope and keep README for user-facing changes.

| Step | Status | Scope |
|---|---|---|
| 01 | Done | README: 8228e1b. |
| 02 | Done | Loopback server and health: 28ca483; Node smoke tests passed. |
| 03 | Skipped | Windows launcher not changed or tested. |
| 04 | Done | Workspace manifests: ea3ccb9; create, list, reopen and path checks passed. |
| 05 | Superseded | The separate project/episode/version header was replaced by disk-backed projects (see projects row). |
| 06 | Reworked, untested | Writing the script now happens in the original transcript editor; its text is saved to dialogue.md. The drawer no longer has its own script box. |
| 06a | Pushed, untested | Per-version Sources list (sources.json) with an In show notes flag, in the drawer. |
| projects | Pushed, untested | The original project list is the only project list. Every save is mirrored to disk under projects/<show>/<episode>/<version>/ (app-project.json plus dialogue.md). On start-up the disk copy is loaded first. Name a project "Show / Episode" to file it; a repeat of the same show and episode becomes the next version. Deleting hides the project (soft delete); the folder stays. Projects found only in the browser are uploaded once. The app files (App.tsx, projects.ts) are unchanged; src/utils/disk-projects.mjs wraps localStorage writes for the projects key. |
| dev | Pushed, untested | Workspace API served by the Vite dev server (no second process, no proxy). Files go to PODCASTMAKER_WORKSPACE or ./podcastmaker-workspace. |
| 07 | Partial, untested | Dialogue WAV saved per version (dialogue.wav) and played back. Attach the WAV exported from the existing Dialoq panel. |
| 07b | Skipped | One-click save from the generator needs App.tsx changes. |
| 08 | Partial, untested | Whole-file duration, sample rate, channels and size saved to timing.json when audio is attached. |
| 08b | Skipped | Per-turn timing needs per-turn generation wired into the workspace. |
| 09 | Open | Full episode test; needs a local run. |
| 10 | Pushed, untested | Editable music cues (cues.json). |
| 14 | Pushed, untested | Render final.wav with FFmpeg: fades, looping, ducking under the dialogue. Needs FFmpeg 4.4 or later. Tracks come from the workspace music folder. |
| style | Pushed, untested | Drawer uses the app's dark theme tokens and fonts. |

## Known leftovers

- src/components/DialogueEditor.tsx and src/utils/dialogue-import.mjs are no longer used and can be deleted.
- src/components/Workspace.tsx no longer offers Create Episode or Duplicate Version; use New project and Duplicate in the original project list.
- Renaming a project updates its name on disk but does not move its folder.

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

- Run `npm run dev`. The app should look exactly as before. The amber Episode workspace button opens the drawer.
- Create a project, rename it "MyTest / The First Step", type a transcript, wait two seconds. The drawer header should show MyTest / The First Step / v001, and podcastmaker-workspace/projects/mytest/the-first-step/v001/ should hold app-project.json and dialogue.md.
- Reload the page: the project and transcript come back from disk. Stop the dev server, reload: the app still opens (browser copy), and the drawer says the server is not reachable.
- Duplicate the project, rename the copy "MyTest / The First Step": it should be filed as v002.
- Delete a project: it disappears from the list and does not return after a reload; its folder is still on disk.
- Add a source in the drawer, edit the transcript afterwards: the source is still there.
- Attach a WAV, add a cue with a track from the music folder, render the final mix.
- `npm test` includes wav-info, cues, render-graph and project-names tests.
