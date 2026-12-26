import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {openWorkspace} from './scripts/workspace-store.mjs';
import {workspaceRoutes} from './scripts/workspace-routes.mjs';

const FUNCTION_ROUTES = [
  {route: '/api/generate', module: '/functions/api/generate.ts', methods: ['POST']},
  {route: '/api/generate-custom', module: '/functions/api/generate-custom.ts', methods: ['POST']},
  {route: '/api/voices', module: '/functions/api/voices.ts', methods: ['GET', 'POST']},
];

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        // Serves /api/workspace/* from the dev server itself, so no second process or proxy is needed.
        // Files go to PODCASTMAKER_WORKSPACE, or ./podcastmaker-workspace when unset.
        name: 'podcastmaker-workspace-dev',
        apply: 'serve',
        async configureServer(server) {
          const root = process.env.PODCASTMAKER_WORKSPACE?.trim() || path.resolve(__dirname, 'podcastmaker-workspace');
          const handle = workspaceRoutes(await openWorkspace(root));
          server.middlewares.use(async (req, res, next) => {
            if (!req.url?.startsWith('/api/workspace/')) {
              next();
              return;
            }
            try {
              if (!(await handle(req, res))) next();
            } catch (err) {
              next(err);
            }
          });
        },
      },
      {
        name: 'cloudflare-pages-functions-dev',
        apply: 'serve',
        configureServer(server) {
          for (const {route, module, methods} of FUNCTION_ROUTES) {
            server.middlewares.use(route, async (req, res, next) => {
              const method = req.method ?? 'GET';
              if (!methods.includes(method)) {
                next();
                return;
              }
              try {
                const chunks: Buffer[] = [];
                for await (const chunk of req) {
                  chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
                }
                const rawBody = Buffer.concat(chunks);
                const origin = `http://${req.headers.host || 'localhost:3000'}`;
                const headers = new Headers();
                for (const [key, value] of Object.entries(req.headers)) {
                  if (typeof value === 'string') {
                    headers.set(key, value);
                  } else if (Array.isArray(value)) {
                    for (const item of value) {
                      headers.append(key, item);
                    }
                  }
                }

                const queryIndex = req.url ? req.url.indexOf('?') : -1;
                const query = queryIndex >= 0 && req.url ? req.url.slice(queryIndex) : '';
                const hasBody = method !== 'GET' && method !== 'HEAD';
                const webRequest = new Request(new URL(route + query, origin), {
                  method,
                  headers,
                  body: hasBody ? rawBody : undefined,
                });

                const mod = await server.ssrLoadModule(module);
                const handler = mod[`onRequest${method.charAt(0)}${method.slice(1).toLowerCase()}`];
                const webResponse: Response = await handler({
                  request: webRequest,
                  functionPath: route,
                  waitUntil: () => {},
                  passThroughOnException: () => {},
                  next: async () => new Response('Not Found', { status: 404 }),
                  env: {},
                  params: {},
                  data: {},
                });

                res.statusCode = webResponse.status;
                webResponse.headers.forEach((value, key) => {
                  res.setHeader(key, value);
                });
                const arrayBuffer = await webResponse.arrayBuffer();
                res.end(Buffer.from(arrayBuffer));
              } catch (err) {
                next(err);
              }
            });
          }
        },
      },
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
