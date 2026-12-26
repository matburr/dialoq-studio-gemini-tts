# PodcastMaker

A personal podcast studio for Windows, based on Dialoq Studio. The goal is to take a written episode from script to finished audio and show notes in one local browser interface.

## Run the current app

1. Install Node.js 22 or later.
2. Open `start-dialoq.bat` from the repository folder. It installs dependencies on first run and opens `http://localhost:3000`.
3. Use the existing dialogue editor and voice controls to generate and export a WAV. Gemini generation requires a Google API key.

The launcher already runs the UI locally. The dedicated local server, server-only credentials and workspace storage described below are planned, not current features.

## Planned workflow

- **Script & Voices:** Start with a blank script or paste/import an existing one. Choose voices and export dialogue WAV, or import a human recording. An always-available Sources section holds links, citations and working notes.
- **Music & Mix:** Suggest a few timed cues from the dialogue, including the option for no music. Review the suggestions, reuse a tagged clip or generate one with Lyria, then render a separate final mix.
- **Show Notes:** Edit summaries and chapters, select references from saved Sources, add credits and import or generate a thumbnail. Export the episode bundle locally.
- **Library:** Reopen episodes and find tagged music and sound effects inside one configured workspace. Keep project, episode and version visible across tabs.

## Local files and Google services

The target design keeps scripts, sources, recordings, generated assets and exports in a configured folder on the laptop. Local editing, browsing and mixing should not require Google access. Explicit generation and analysis actions send the inputs needed for that action to Google; optional speech-to-text sends the recording. The dedicated local server will hold credentials server-side. Do not commit credentials or personal episode files.

## Upstream and licence

Based on Dialoq Studio by kurokichi-dev. The upstream copyright notice and MIT terms are retained in [LICENSE](LICENSE).
