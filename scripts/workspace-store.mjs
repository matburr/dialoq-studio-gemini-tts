import { mkdir, realpath, readFile, readdir, writeFile, rename } from 'node:fs/promises';
import { join, resolve, dirname } from 'node:path';
import { randomUUID } from 'node:crypto';
import { normaliseDialogue, normaliseSources } from '../src/utils/sources.mjs';

const validId = /^[a-z0-9][a-z0-9-]{0,62}$/;

export async function openWorkspace(root) {
  if (typeof root !== 'string' || !root.trim()) throw new Error('Workspace path is required');
  await mkdir(resolve(root), { recursive: true });
  const base = await realpath(resolve(root));

  async function child(parent, name, create) {
    const path = join(parent, name);
    if (create) await mkdir(path).catch(error => { if (error.code !== 'EEXIST') throw error; });
    const actual = await realpath(path);
    if (actual !== path || dirname(actual) !== parent) throw new Error('Unsafe workspace path');
    return actual;
  }

  async function location(ids, create) {
    if (ids.some(id => typeof id !== 'string' || !validId.test(id))) throw new Error('Invalid workspace ID');
    let folder = await child(base, 'projects', create);
    for (const id of ids) folder = await child(folder, id, create);
    return folder;
  }

  async function readVersion(projectId, episodeId, versionId) {
    const folder = await location([projectId, episodeId, versionId], false);
    const file = await child(folder, 'manifest.json', false);
    const data = JSON.parse(await readFile(file, 'utf8'));
    if (data.schemaVersion !== 1 || data.projectId !== projectId || data.episodeId !== episodeId || data.versionId !== versionId) throw new Error('Invalid manifest');
    return data;
  }

  async function readOptional(folder, name, fallback) {
    try { return await readFile(await child(folder, name, false), 'utf8'); }
    catch (error) { if (error.code === 'ENOENT') return fallback; throw error; }
  }

  async function readContent(projectId, episodeId, versionId) {
    await readVersion(projectId, episodeId, versionId);
    const folder = await location([projectId, episodeId, versionId], false);
    return {
      dialogue: await readOptional(folder, 'dialogue.md', ''),
      sources: normaliseSources(JSON.parse(await readOptional(folder, 'sources.json', '[]'))),
    };
  }

  async function writeContent(projectId, episodeId, versionId, content) {
    await readVersion(projectId, episodeId, versionId);
    const folder = await location([projectId, episodeId, versionId], false);
    const dialogue = normaliseDialogue(content?.dialogue);
    const sources = normaliseSources(content?.sources);
    const save = async (name, data) => {
      const temp = join(folder, `${name}.${randomUUID()}.tmp`);
      await writeFile(temp, data, { flag: 'wx' });
      await rename(temp, join(folder, name));
    };
    await save('dialogue.md', dialogue);
    await save('sources.json', JSON.stringify(sources, null, 2) + '\n');
    return { dialogue, sources };
  }

  async function folderFor(projectId, episodeId, versionId) {
    await readVersion(projectId, episodeId, versionId);
    return location([projectId, episodeId, versionId], false);
  }

  return {
    async createVersion({ projectId = randomUUID(), episodeId = randomUUID(), versionId = 'v001', projectTitle, episodeTitle }) {
      if ([projectTitle, episodeTitle].some(title => typeof title !== 'string' || !title.trim())) throw new Error('Titles are required');
      const folder = await location([projectId, episodeId, versionId], true);
      const data = { schemaVersion: 1, projectId, episodeId, versionId, projectTitle: projectTitle.trim(), episodeTitle: episodeTitle.trim(), createdAt: new Date().toISOString() };
      await writeFile(join(folder, 'manifest.json'), JSON.stringify(data, null, 2) + '\n', { flag: 'wx' });
      return data;
    },
    readVersion,
    readContent,
    writeContent,
    folderFor,
    musicFolder: () => child(base, 'music', true),
    async listVersions() {
      const versions = [];
      async function walk(ids) {
        if (ids.length === 3) {
          try { versions.push(await readVersion(...ids)); } catch (error) { if (error.code !== 'ENOENT') throw error; }
          return;
        }
        const folder = await location(ids, true);
        for (const entry of await readdir(folder, { withFileTypes: true })) {
          if (entry.isDirectory() && validId.test(entry.name)) await walk([...ids, entry.name]);
        }
      }
      await walk([]);
      return versions;
    },
  };
}
