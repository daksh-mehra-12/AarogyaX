import express from 'express';
import http from 'http';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawn, spawnSync, type ChildProcess } from 'child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = __dirname;

const PORT = Number(process.env.PORT || 3000);
const FASTAPI_PORT = Number(process.env.BACKEND_PORT || 5000);

function resolvePythonBinary(): string {
  const candidates = [
    process.env.PYTHON_BIN,
    process.platform === 'win32' ? 'python' : 'python3',
    process.platform === 'win32' ? 'py' : 'python',
    'python3',
    'python',
  ].filter(Boolean) as string[];

  for (const bin of candidates) {
    try {
      const check = spawnSync(bin, ['--version'], { stdio: 'ignore' });
      if (check.status === 0) return bin;
    } catch {
      // try next candidate
    }
  }
  return process.platform === 'win32' ? 'python' : 'python3';
}

const py = resolvePythonBinary();
const pythonPath = [
  path.join(os.tmpdir(), 'aarogya_python_packages'),
  path.join(rootDir, 'backend'),
  rootDir,
  process.env.PYTHONPATH || '',
]
  .filter(Boolean)
  .join(path.delimiter);

let backend: ChildProcess | null = null;
let isShuttingDown = false;

function startBackend() {
  if (isShuttingDown) return;
  spawnFastAPI();
}

function spawnFastAPI() {
  if (isShuttingDown) return;
  backend = spawn(py, [path.join(rootDir, 'backend', 'main.py')], {
    cwd: rootDir,
    env: {
      ...process.env,
      PYTHONPATH: pythonPath,
      PYTHONUNBUFFERED: '1',
      PYTHONDONTWRITEBYTECODE: '1',
      BACKEND_PORT: String(FASTAPI_PORT),
    },
    stdio: 'inherit',
  });

  backend.on('error', (err) => {
    console.error('[FastAPI Spawn Error]:', err);
  });

  backend.on('exit', (code) => {
    if (!isShuttingDown && code !== 0) {
      console.warn(`[FastAPI exited with code ${code}], restarting in 2s...`);
      setTimeout(spawnFastAPI, 2000);
    }
  });
}

startBackend();

const cleanExit = () => {
  if (isShuttingDown) return;
  isShuttingDown = true;
  try {
    backend?.kill('SIGTERM');
  } catch (_) {}
};

process.on('SIGINT', () => {
  cleanExit();
  process.exit(0);
});
process.on('SIGTERM', () => {
  cleanExit();
  process.exit(0);
});
process.on('exit', cleanExit);

async function startServer() {
  const app = express();

  // Reverse proxy helper to FastAPI on 127.0.0.1:5000 with startup retry backoff
  const proxyToFastAPI = (req: express.Request, res: express.Response) => {
    const bodyChunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => {
      bodyChunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    });

    req.on('end', () => {
      const bodyBuffer = Buffer.concat(bodyChunks);
      const maxRetries = 25;
      const retryDelayMs = 400;

      const attemptProxy = (attempt: number) => {
        const options: http.RequestOptions = {
          hostname: '127.0.0.1',
          port: FASTAPI_PORT,
          path: req.originalUrl,
          method: req.method,
          headers: {
            ...req.headers,
            host: `127.0.0.1:${FASTAPI_PORT}`,
            ...(bodyBuffer.length > 0
              ? { 'content-length': String(bodyBuffer.length) }
              : {}),
          },
        };

        const proxyReq = http.request(options, (proxyRes) => {
          if (!res.headersSent) {
            res.writeHead(proxyRes.statusCode || 500, proxyRes.headers);
          }
          proxyRes.pipe(res);
        });

        proxyReq.on('error', (err: NodeJS.ErrnoException) => {
          if (
            (err.code === 'ECONNREFUSED' || err.code === 'ECONNRESET') &&
            attempt < maxRetries &&
            !res.headersSent
          ) {
            setTimeout(() => attemptProxy(attempt + 1), retryDelayMs);
            return;
          }
          console.error('[Proxy Error to FastAPI]:', err.message);
          if (!res.headersSent) {
            res.status(502).json({
              error: 'FastAPI backend unavailable',
              message:
                'The Aarogya X FastAPI service is starting up, please retry shortly.',
            });
          }
        });

        if (bodyBuffer.length > 0) {
          proxyReq.write(bodyBuffer);
        }
        proxyReq.end();
      };

      attemptProxy(0);
    });
  };

  // Forward all /api routes and OpenAPI docs to FastAPI
  app.use('/api', proxyToFastAPI);
  app.use('/docs', proxyToFastAPI);
  app.use('/openapi.json', proxyToFastAPI);
  app.use('/redoc', proxyToFastAPI);

  // In development, mount Vite dev middlewares
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false, allowedHosts: true },
      appType: 'spa',
    });

    // Vite 8 still injects /@vite/client even when hmr/ws are false, which
    // triggers a top-level transport.connect(...) WebSocket rejection on
    // environments without an exposed HMR port. Serve Vite's native client
    // module with only the WebSocket auto-connect neutralized so CSS
    // updateStyle/removeStyle and createHotContext continue working cleanly.
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result?.code) {
          next();
          return;
        }
        const patchedCode = result.code.replace(
          /transport\.connect\s*\(\s*createHMRHandler\s*\(\s*handleMessage\s*\)\s*\)\s*;?/g,
          '/* HMR WebSocket disabled */'
        );
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache');
        res.status(200).send(patchedCode);
      } catch (err) {
        next(err);
      }
    });

    app.use(vite.middlewares);
  } else {
    // In production, serve dist static files
    app.use(express.static(path.join(rootDir, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(rootDir, 'dist', 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[Aarogya-X] Server running on http://0.0.0.0:${PORT}`);
    console.log(`[Aarogya-X] FastAPI backend proxied at http://127.0.0.1:${FASTAPI_PORT}`);
  });
}

startServer().catch((err) => {
  console.error('[Aarogya-X] Failed to start server:', err);
  process.exit(1);
});
