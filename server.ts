import express from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { apiNotFoundHandler, errorHandler } from './server/middleware/error.middleware';
import { supabaseApiRouter } from './server/routes/supabase-api.routes';

// Load local .env file into process.env if not already provided by the host runtime
function loadLocalEnv() {
  const envPath = path.resolve(process.cwd(), '.env');
  if (!fs.existsSync(envPath)) return;
  try {
    const raw = fs.readFileSync(envPath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq <= 0) continue;
      const key = trimmed.slice(0, eq).trim();
      const value = trimmed.slice(eq + 1).trim().replace(/^['"]|['"]$/g, '');
      if (key && !(key in process.env)) {
        process.env[key] = value;
      }
    }
  } catch {
    // Non-fatal; rely on process.env
  }
}

loadLocalEnv();

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

async function startServer() {
  // Local SQLite (better-sqlite3) and local private_uploads/ are switched off.
  // All persistent data and private KYC files use shared Supabase PostgreSQL v2 + Supabase Storage (nurse-kyc-docs).

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  const allowedOrigins = new Set(
    String(process.env.ALLOWED_ORIGINS || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
  );

  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(self), microphone=(self), geolocation=(), payment=()');

    const origin = req.headers.origin;
    if (origin) {
      const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
      let isSameHost = false;
      try {
        const parsed = new URL(origin);
        isSameHost = Boolean(host && parsed.host === host);
      } catch {
        isSameHost = false;
      }

      if (isSameHost || allowedOrigins.has(origin)) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Vary', 'Origin');
        res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
      } else if (req.path.startsWith('/api')) {
        if (req.method === 'OPTIONS') {
          res.status(403).end();
          return;
        }
      }
    }

    if (req.method === 'OPTIONS' && req.path.startsWith('/api')) {
      res.status(204).end();
      return;
    }

    next();
  });

  // Never allow browser/proxy/SW caching of API payloads containing PII, auth tokens, or patient data
  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'private, no-store, no-cache, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    next();
  });

  app.use(express.json({ limit: '4mb' }));
  app.use(express.urlencoded({ extended: true, limit: '4mb' }));

  // Stateless API routes (metadata, health, legal config, and JWT-verified AI helpers)
  app.use('/api', supabaseApiRouter);

  // Consistent 404 & error formatting for /api/*
  app.use('/api', apiNotFoundHandler);
  app.use(errorHandler);

  // Vite dev middleware or production dist static serving
  if (!IS_PROD) {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(503).send('Build output missing. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Maruti Dreamkits Nurse Portal server (Supabase PostgreSQL v2 mode) running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Maruti Dreamkits server:', err);
  process.exit(1);
});
