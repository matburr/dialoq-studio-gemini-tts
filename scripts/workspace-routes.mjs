import { duplicateVersion } from './duplicate-version.mjs';
import { listAppProjects, saveAppProjects } from './workspace-app-projects.mjs';
import { readAudio, writeAudio } from './workspace-audio.mjs';
import { readCues, writeCues } from './workspace-cues.mjs';
import { readRender, renderEpisode } from './workspace-render.mjs';

const paths = new Set(['/api/workspace/versions', '/api/workspace/duplicate', '/api/workspace/content-read', '/api/workspace/content-write', '/api/workspace/audio-read', '/api/workspace/audio-write', '/api/workspace/cues-read', '/api/workspace/cues-write', '/api/workspace/render', '/api/workspace/render-read', '/api/workspace/app-projects-list', '/api/workspace/app-projects-save']);
const validId = value => typeof value === 'string' && /^[a-z0-9][a-z0-9-]{0,62}$/.test(value);
const limits = {'/api/workspace/content-write': 2_000_000, '/api/workspace/cues-write': 1_000_000, '/api/workspace/audio-write': 250_000_000, '/api/workspace/app-projects-save': 10_000_000};
const noIds = new Set(['versions', 'app-projects-list', 'app-projects-save']);

export function workspaceRoutes(store) {
  return async (req, res) => {
    const path = req.url;
    if (!paths.has(path)) return false;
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
    const limit = limits[path] ?? 8192;
    let body;
    try {
      let size = 0;
      const chunks = [];
      for await (const chunk of req.iterator({destroyOnReturn: false})) {
        size += chunk.length;
        if (size > limit) { req.resume(); return send(413, {error: 'Request too large'}); }
        chunks.push(chunk);
      }
      body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error();
    } catch { return send(400, {error: 'Invalid JSON object'}); }
    const {projectId, episodeId, versionId, projectTitle, episodeTitle} = body;
    const action = path.split('/').pop();
    const ids = [projectId, episodeId, versionId];
    if (!noIds.has(action) && !ids.every(validId)) return send(400, {error: 'Invalid version identifiers'});
    if (action === 'versions' && [projectTitle, episodeTitle].some(value => typeof value !== 'string' || !value.trim())) return send(400, {error: 'Project and episode titles are required'});
    const checked = async work => {
      try { return send(200, await work()); }
      catch (error) { if (error.code) throw error; return send(400, {error: error.message}); }
    };
    try {
      if (action === 'app-projects-list') return send(200, await listAppProjects(store));
      if (action === 'app-projects-save') return await checked(() => saveAppProjects(store, body.projects, body.allowDelete));
      if (action === 'content-read') return send(200, await store.readContent(...ids));
      if (action === 'audio-read') return send(200, await readAudio(store, ids));
      if (action === 'cues-read') return send(200, await readCues(store, ids));
      if (action === 'render-read') return send(200, await readRender(store, ids));
      if (action === 'content-write') {
        return await checked(async () => {
          const dialogue = body.dialogue === undefined ? (await store.readContent(...ids)).dialogue : body.dialogue;
          return store.writeContent(...ids, {dialogue, sources: body.sources});
        });
      }
      if (action === 'audio-write') return await checked(() => writeAudio(store, ids, body.audioBase64));
      if (action === 'cues-write') return await checked(() => writeCues(store, ids, body.cues));
      if (action === 'render') return await checked(() => renderEpisode(store, ids));
      const data = action === 'duplicate' ? await duplicateVersion(store, {projectId, episodeId, versionId}) : await store.createVersion({projectTitle, episodeTitle});
      return send(201, data);
    } catch (error) {
      if (error.code === 'ENOENT') return send(404, {error: 'Version not found'});
      if (error.code === 'EEXIST') return send(409, {error: 'Version already exists; refresh and retry'});
      return send(500, {error: 'Could not save version'});
    }
  };
}
