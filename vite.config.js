import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { handleApi } from './backend/api.js';

// Make .env values (provider, tokens, etc.) visible to the backend middleware.
// They stay server-side: only VITE_-prefixed variables ever reach the browser.
for (const [key, value] of Object.entries(loadEnv(process.env.NODE_ENV || 'development', process.cwd(), ''))) {
  if (process.env[key] === undefined) process.env[key] = value;
}

function denyPrivateFiles(req, res, next) {
  let path;
  try {
    path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname).replaceAll('\\', '/');
  } catch {
    res.writeHead(400);
    res.end();
    return;
  }
  if (/(^|\/)\.data(\/|$)/i.test(path)) {
    res.writeHead(404);
    res.end();
    return;
  }
  next();
}

export default defineConfig({
  server: { fs: { deny: ['**/.data/**'] } },
  plugins: [
    react(),
    {
      name: 'owli-demo-api',
      configureServer(server) {
        server.middlewares.use(denyPrivateFiles);
        server.middlewares.use((req, res, next) => {
          Promise.resolve(handleApi(req, res)).then(handled => {
            if (!handled) next();
          }).catch(next);
        });
      },
      configurePreviewServer(server) {
        server.middlewares.use(denyPrivateFiles);
        server.middlewares.use((req, res, next) => {
          Promise.resolve(handleApi(req, res)).then(handled => {
            if (!handled) next();
          }).catch(next);
        });
      },
    },
  ],
});
