export function workspaceClient(fetcher = globalThis.fetch) {
  async function request(path, data) {
    const response = await fetcher(`/api/workspace/${path}`, data === undefined ? undefined : {
      method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(data),
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok) throw new Error(payload?.error ?? `Workspace request failed (${response.status})`);
    if (payload === null) throw new Error('Workspace server returned an invalid response');
    return payload;
  }
  return {
    list: () => request('versions'),
    create: (projectTitle, episodeTitle) => request('versions', {projectTitle, episodeTitle}),
    duplicate: ({projectId, episodeId, versionId}) => request('duplicate', {projectId, episodeId, versionId}),
  };
}
