import { readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { parseProjectName, slugify } from '../src/utils/project-names.mjs';

const FILE = 'app-project.json';
const text = (value, max) => (typeof value === 'string' ? value.slice(0, max) : '');
const finite = (value, fallback) => (Number.isFinite(value) ? value : fallback);
const describe = v => ({ projectId: v.projectId, episodeId: v.episodeId, versionId: v.versionId, projectTitle: v.projectTitle, episodeTitle: v.episodeTitle });
const key = v => `${v.projectId}/${v.episodeId}/${v.versionId}`;

export function cleanProject(input) {
  if (!input || typeof input !== 'object') throw new Error('Invalid project');
  const id = text(input.id, 100).trim();
  const name = text(input.name, 200).trim();
  if (!id || !name) throw new Error('A project needs an id and a name');
  const data = input.data;
  if (!data || typeof data.transcript !== 'string') throw new Error(`Project "${name}" has no transcript`);
  if (data.transcript.length > 500000) throw new Error(`Project "${name}" is too long`);
  if (!Array.isArray(data.speakers) || data.speakers.length > 3) throw new Error(`Project "${name}" has invalid speakers`);
  const finishing = data.finishing ?? {};
  const now = Date.now();
  return {
    id,
    name,
    createdAt: finite(input.createdAt, now),
    updatedAt: finite(input.updatedAt, now),
    data: {
      transcript: data.transcript,
      speakers: data.speakers.map(speaker => ({ speaker: text(speaker?.speaker, 20), voiceName: text(speaker?.voiceName, 200), defaultStyle: text(speaker?.defaultStyle, 500) })),
      speed: finite(data.speed, 1),
      finishing: { normalize: Boolean(finishing.normalize), trimSilence: Boolean(finishing.trimSilence), fade: Boolean(finishing.fade) },
    },
  };
}

async function atomicWrite(folder, name, data) {
  const temp = join(folder, `${name}.${randomUUID()}.tmp`);
  await writeFile(temp, data, { flag: 'wx' });
  await rename(temp, join(folder, name));
}

async function readAppProject(store, version) {
  try {
    const folder = await store.folderFor(version.projectId, version.episodeId, version.versionId);
    const data = JSON.parse(await readFile(join(folder, FILE), 'utf8'));
    if (typeof data?.project?.id !== 'string') return null;
    return { folder, data };
  } catch (error) {
    if (error.code === 'ENOENT' || error instanceof SyntaxError) return null;
    throw error;
  }
}

async function writeAppProject(folder, project) {
  await atomicWrite(folder, FILE, JSON.stringify({ schemaVersion: 1, project }, null, 2) + '\n');
  await atomicWrite(folder, 'dialogue.md', project.data.transcript.replace(/\r\n?/g, '\n'));
}

export async function listAppProjects(store) {
  const items = [];
  for (const version of await store.listVersions()) {
    const found = await readAppProject(store, version);
    if (found && !found.data.deletedAt) items.push({ location: describe(version), project: found.data.project });
  }
  return items;
}

export async function saveAppProjects(store, rawProjects, allowDelete) {
  if (!Array.isArray(rawProjects) || rawProjects.length > 500) throw new Error('Invalid project list');
  const projects = rawProjects.map(cleanProject);
  const versions = await store.listVersions();
  const taken = new Set(versions.map(key));
  const existing = new Map();
  for (const version of versions) {
    const found = await readAppProject(store, version);
    if (found) existing.set(found.data.project.id, { version, ...found });
  }
  const locations = {};
  const seen = new Set();
  for (const project of projects) {
    seen.add(project.id);
    const known = existing.get(project.id);
    if (known) {
      await writeAppProject(known.folder, project);
      locations[project.id] = describe(known.version);
      continue;
    }
    const parsed = parseProjectName(project.name);
    const projectId = slugify(parsed.projectTitle, 'project');
    const episodeId = slugify(parsed.episodeTitle, 'episode');
    const projectTitle = versions.find(v => v.projectId === projectId)?.projectTitle ?? parsed.projectTitle;
    const episodeTitle = versions.find(v => v.projectId === projectId && v.episodeId === episodeId)?.episodeTitle ?? parsed.episodeTitle;
    let versionId = parsed.versionId;
    if (!versionId || taken.has(`${projectId}/${episodeId}/${versionId}`)) {
      const latest = versions
        .filter(v => v.projectId === projectId && v.episodeId === episodeId && /^v\d{1,14}$/.test(v.versionId))
        .reduce((max, v) => Math.max(max, Number(v.versionId.slice(1))), 0);
      versionId = `v${String(latest + 1).padStart(3, '0')}`;
    }
    const created = await store.createVersion({ projectId, episodeId, versionId, projectTitle, episodeTitle });
    versions.push(created);
    taken.add(key(created));
    const folder = await store.folderFor(projectId, episodeId, versionId);
    await writeAppProject(folder, project);
    existing.set(project.id, { version: created, folder, data: { schemaVersion: 1, project } });
    locations[project.id] = describe(created);
  }
  if (allowDelete === true && projects.length > 0) {
    for (const [id, known] of existing) {
      if (seen.has(id) || known.data.deletedAt) continue;
      await atomicWrite(known.folder, FILE, JSON.stringify({ ...known.data, deletedAt: new Date().toISOString() }, null, 2) + '\n');
    }
  }
  return { locations };
}
