import { createServer } from 'node:http';

const host = '127.0.0.1';
const port = Number(process.env.PODCASTMAKER_PORT ?? 3001);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  console.error('PODCASTMAKER_PORT must be an integer from 1 to 65535.');
  process.exit(1);
}

const workspace = process.env.PODCASTMAKER_WORKSPACE?.trim();
const googleApiKey = process.env.GOOGLE_API_KEY?.trim();

const server = createServer((req, res) => {
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'GET' && req.url === '/health') {
    res.end(JSON.stringify({ ok: true, workspaceConfigured: Boolean(workspace), googleConfigured: Boolean(googleApiKey) }));
    return;
  }
  res.writeHead(404).end(JSON.stringify({ error: 'Not found' }));
});

server.on('error', (error) => {
  console.error(error.code === 'EADDRINUSE' ? `Port ${port} is already in use.` : 'Could not start PodcastMaker server.');
  process.exitCode = 1;
});
server.listen(port, host, () => console.log(`PodcastMaker server: http://${host}:${port}`));
