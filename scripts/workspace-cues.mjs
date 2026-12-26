import { readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { normaliseCues } from '../src/utils/cues.mjs';

export async function readCues(store, ids) {
  const folder = await store.folderFor(...ids);
  try {
    return normaliseCues(JSON.parse(await readFile(join(folder, 'cues.json'), 'utf8')));
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
}

export async function writeCues(store, ids, input) {
  const cues = normaliseCues(input);
  const folder = await store.folderFor(...ids);
  const temp = join(folder, `cues.json.${randomUUID()}.tmp`);
  await writeFile(temp, JSON.stringify(cues, null, 2) + '\n', { flag: 'wx' });
  await rename(temp, join(folder, 'cues.json'));
  return cues;
}
