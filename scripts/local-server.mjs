import { createServer } from 'node:http';
import { openWorkspace } from './workspace-store.mjs';
import { workspaceRoutes } from './workspace-routes.mjs';

const host = '127.0.0.1';
const port = Number(process.env.PODCASTMAKER_PORT ?? 3001);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  console.error('PODCASTMAKER_PORT must be an integer from 1 to 65535.');
  process.exit(1);
}

const workspace = process.env.PODCASTMAKER_WORKSPACE?.trim();
const googleApiKey = process.env.GOOGLE_API_KEY?.trim();

let handleWorkspace;
if (workspace) {
  try { handleWorkspace = workspaceRoutes(await openWorkspace(workspace)); }
  catch { console.error('Could not open the configured workspace.'); process.exit(1); }
}

const server = createServer(async (req, res) => {
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'GET' && req.url === '/health') {
    res.end(JSON.stringify({ ok: true, workspaceConfigured: Boolean(workspace), googleConfigured: Boolean(googleApiKey) }));
    return;
  }
  if (req.url?.startsWith('/api/workspace/')) {
    if (!handleWorkspace) {
      res.writeHead(503).end(JSON.stringify({ error: 'Workspace is not configured' }));
      return;
    }
    if (await handleWorkspace(req, res)) return;
  }
  res.writeHead(404).end(JSON.stringify({ error: 'Not found' }));
});

server.on('error', (error) => {
  console.error(error.code === 'EADDRINUSE' ? `Port ${port} is already in use.` : 'Could not start PodcastMaker server.');
  process.exitCode = 1;
});
server.listen(port, host, () => console.log(`PodcastMaker server: http://${host}:${port}`));
