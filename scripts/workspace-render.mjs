import { spawn } from 'node:child_process';
import { readFile, realpath, rename, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, extname, join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { buildFilterGraph } from '../src/utils/render-graph.mjs';
import { readCues } from './workspace-cues.mjs';

const trackName = /^[A-Za-z0-9][A-Za-z0-9._ -]{0,120}$/;
const extensions = new Set(['.wav', '.mp3', '.flac', '.ogg', '.m4a']);
const ffmpeg = () => process.env.FFMPEG_PATH?.trim() || 'ffmpeg';

async function resolveTrack(musicDir, trackId) {
  if (!trackId) return { reason: 'no track chosen' };
  if (!trackName.test(trackId) || trackId.includes('..') || !extensions.has(extname(trackId).toLowerCase())) return { reason: 'unsupported track name' };
  try {
    const real = await realpath(join(musicDir, trackId));
    if (dirname(real) !== musicDir) return { reason: 'track is outside the music folder' };
    return { file: real };
  } catch { return { reason: 'track file not found in the music folder' }; }
}

function runFfmpeg(args) {
  return new Promise((resolve, reject) => {
    const child = spawn(ffmpeg(), args, { stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true });
    let tail = '';
    const timer = setTimeout(() => child.kill(), 15 * 60 * 1000);
    child.stderr.on('data', chunk => { tail = (tail + chunk).slice(-4000); });
    child.on('error', error => {
      clearTimeout(timer);
      reject(new Error(error.code === 'ENOENT' ? 'FFmpeg was not found. Install it or set FFMPEG_PATH.' : 'Could not start FFmpeg'));
    });
    child.on('close', code => {
      clearTimeout(timer);
      if (code === 0) resolve();
      else reject(new Error(`FFmpeg failed (exit ${code}): ${tail.trim().split('\n').slice(-3).join(' ').slice(-400)}`));
    });
  });
}

export async function renderEpisode(store, ids) {
  const folder = await store.folderFor(...ids);
  const dialogue = join(folder, 'dialogue.wav');
  try { await stat(dialogue); } catch { throw new Error('Attach the dialogue WAV before rendering'); }
  const musicDir = await store.musicFolder();
  const used = [];
  const skipped = [];
  for (const cue of await readCues(store, ids)) {
    const result = await resolveTrack(musicDir, cue.trackId);
    if (result.file) used.push({ cue, file: result.file });
    else skipped.push({ id: cue.id, label: cue.label, reason: result.reason });
  }
  const graph = buildFilterGraph(used.map(item => item.cue));
  const temp = join(folder, `final.${randomUUID()}.tmp.wav`);
  const args = ['-hide_banner', '-nostdin', '-y', '-i', dialogue];
  for (const item of used) args.push('-stream_loop', '-1', '-i', item.file);
  args.push('-filter_complex', graph, '-map', '[out]', '-c:a', 'pcm_s16le', '-ar', '48000', temp);
  try { await runFfmpeg(args); }
  catch (error) { await rm(temp, { force: true }); throw error; }
  const final = join(folder, 'final.wav');
  await rename(temp, final);
  const info = {
    schemaVersion: 1,
    renderedAt: new Date().toISOString(),
    bytes: (await stat(final)).size,
    used: used.map(item => ({ id: item.cue.id, label: item.cue.label, trackId: item.cue.trackId })),
    skipped,
  };
  await writeFile(join(folder, 'render.json'), JSON.stringify(info, null, 2) + '\n');
  return info;
}

export async function readRender(store, ids) {
  const folder = await store.folderFor(...ids);
  try {
    const [wav, info] = await Promise.all([readFile(join(folder, 'final.wav')), readFile(join(folder, 'render.json'), 'utf8')]);
    return { audioBase64: wav.toString('base64'), info: JSON.parse(info) };
  } catch (error) {
    if (error.code === 'ENOENT') return { audioBase64: null, info: null };
    throw error;
  }
}
