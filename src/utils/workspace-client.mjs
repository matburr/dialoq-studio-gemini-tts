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
  const ids = ({projectId, episodeId, versionId}) => ({projectId, episodeId, versionId});
  return {
    list: () => request('versions'),
    create: (projectTitle, episodeTitle) => request('versions', {projectTitle, episodeTitle}),
    duplicate: version => request('duplicate', ids(version)),
    readContent: version => request('content-read', ids(version)),
    writeContent: (version, {dialogue, sources}) => request('content-write', {...ids(version), dialogue, sources}),
    readAudio: version => request('audio-read', ids(version)),
    writeAudio: (version, audioBase64) => request('audio-write', {...ids(version), audioBase64}),
    readCues: version => request('cues-read', ids(version)),
    writeCues: (version, cues) => request('cues-write', {...ids(version), cues}),
    render: version => request('render', ids(version)),
    readRender: version => request('render-read', ids(version)),
  };
}
