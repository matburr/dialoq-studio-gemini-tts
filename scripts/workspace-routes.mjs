import { duplicateVersion } from './duplicate-version.mjs';

export function workspaceRoutes(store) {
  return async (req, res) => {
    const path = req.url;
    if (!['/api/workspace/versions', '/api/workspace/duplicate'].includes(path)) return false;
    const send = (status, data) => {
      res.writeHead(status, {'Content-Type': 'application/json', 'Cache-Control': 'no-store'});
      res.end(JSON.stringify(data));
      return true;
    };
    if (path === '/api/workspace/versions' && req.method === 'GET') {
      try { return send(200, await store.listVersions()); }
      catch { return send(500, {error: 'Could not list episode versions'}); }
    }
    if (req.method !== 'POST') return send(405, {error: 'Method not allowed'});
    if (req.headers['content-type']?.split(';')[0].trim() !== 'application/json') return send(415, {error: 'Expected JSON'});
    let body;
    try {
      let size = 0;
      const chunks = [];
      for await (const chunk of req.iterator({destroyOnReturn: false})) {
        size += chunk.length;
        if (size > 8192) { req.resume(); return send(413, {error: 'Request too large'}); }
        chunks.push(chunk);
      }
      body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error();
    } catch { return send(400, {error: 'Invalid JSON object'}); }
    const {projectId, episodeId, versionId, projectTitle, episodeTitle} = body;
    const id = value => typeof value === 'string' && /^[a-z0-9][a-z0-9-]{0,62}$/.test(value);
    const duplicating = path.endsWith('/duplicate');
    if (duplicating && ![projectId, episodeId, versionId].every(id)) return send(400, {error: 'Invalid version identifiers'});
    if (!duplicating && [projectTitle, episodeTitle].some(value => typeof value !== 'string' || !value.trim())) return send(400, {error: 'Project and episode titles are required'});
    try {
      const data = duplicating ? await duplicateVersion(store, {projectId, episodeId, versionId}) : await store.createVersion({projectTitle, episodeTitle});
      return send(201, data);
    } catch (error) {
      if (error.code === 'ENOENT') return send(404, {error: 'Version not found'});
      if (error.code === 'EEXIST') return send(409, {error: 'Version already exists; refresh and retry'});
      return send(500, {error: 'Could not save version'});
    }
  };
}
