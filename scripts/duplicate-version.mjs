import { readCues, writeCues } from './workspace-cues.mjs';

export async function duplicateVersion(store, { projectId, episodeId, versionId }) {
  const source = await store.readVersion(projectId, episodeId, versionId);
  const content = await store.readContent(projectId, episodeId, versionId);
  const cues = await readCues(store, [projectId, episodeId, versionId]);
  const versions = await store.listVersions();
  const latest = versions
    .filter(row => row.projectId === projectId && row.episodeId === episodeId)
    .reduce((max, row) => /^v[0-9]{1,14}$/.test(row.versionId) ? Math.max(max, Number(row.versionId.slice(1))) : max, 0);
  const nextId = `v${String(latest + 1).padStart(3, '0')}`;
  const created = await store.createVersion({ projectId, episodeId, versionId: nextId, projectTitle: source.projectTitle, episodeTitle: source.episodeTitle });
  await store.writeContent(projectId, episodeId, nextId, content);
  if (cues.length) await writeCues(store, [projectId, episodeId, nextId], cues);
  return created;
}
