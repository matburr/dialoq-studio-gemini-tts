import { readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { parseWav } from '../src/utils/wav-info.mjs';

async function save(folder, name, data) {
  const temp = join(folder, `${name}.${randomUUID()}.tmp`);
  await writeFile(temp, data, { flag: 'wx' });
  await rename(temp, join(folder, name));
}

export async function writeAudio(store, ids, audioBase64) {
  if (typeof audioBase64 !== 'string' || !audioBase64) throw new Error('Audio is required');
  const buffer = Buffer.from(audioBase64, 'base64');
  const info = parseWav(buffer);
  const folder = await store.folderFor(...ids);
  const timing = { schemaVersion: 1, file: 'dialogue.wav', bytes: buffer.length, ...info, measuredAt: new Date().toISOString() };
  await save(folder, 'dialogue.wav', buffer);
  await save(folder, 'timing.json', JSON.stringify(timing, null, 2) + '\n');
  return timing;
}

export async function readAudio(store, ids) {
  const folder = await store.folderFor(...ids);
  try {
    const [wav, timing] = await Promise.all([readFile(join(folder, 'dialogue.wav')), readFile(join(folder, 'timing.json'), 'utf8')]);
    return { audioBase64: wav.toString('base64'), timing: JSON.parse(timing) };
  } catch (error) {
    if (error.code === 'ENOENT') return { audioBase64: null, timing: null };
    throw error;
  }
}
