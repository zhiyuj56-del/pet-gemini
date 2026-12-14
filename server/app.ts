import express, { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { authContextMiddleware } from './auth';
import { config } from './config';
import { adoptionRouter } from './routes/adoptionRoutes';
import { authRouter } from './routes/authRoutes';
import { messageRouter } from './routes/messageRoutes';
import { petRouter } from './routes/petRoutes';
import { HttpError } from './services/adoptionService';
import { getSupabaseClient, isSupabaseConfigured, ServiceUnavailableError } from './supabase';

export function createApp() {
  const app = express();

  app.use(express.json({ limit: '1mb' }));

  // Serve local image assets directly when available
  const localAssetsDir = path.resolve(process.cwd(), 'src', 'assets');
  if (fs.existsSync(localAssetsDir)) {
    app.use('/src/assets', express.static(localAssetsDir));
  }

  // CORS headers for decoupled dev / local frontend requests
  app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', req.headers.origin || '*');
    res.header('Access-Control-Allow-Methods', 'GET,POST,PATCH,PUT,DELETE,OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    if (req.method === 'OPTIONS') {
      res.sendStatus(204);
      return;
    }
    next();
  });

  // Disable HTTP/CDN caching on dynamic API responses so mobile polling always sees fresh state
  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    next();
  });

  // Attach user auth context (JWT token or demo user fallback)
  app.use('/api', authContextMiddleware);

  // Health check & Supabase connectivity check
  app.get('/api/health', async (_req, res) => {
    const configured = isSupabaseConfigured();
    if (!configured) {
      res.json({
        ok: false,
        database: 'supabase',
        configured: false,
        connected: false,
        message: '未配置 SUPABASE_URL 或 SUPABASE_SERVICE_ROLE_KEY / SUPABASE_ANON_KEY',
      });
      return;
    }

    try {
      const sb = getSupabaseClient()!;
      const { count, error } = await sb.from('pets').select('id', { count: 'exact', head: true });
      if (error) {
        res.status(503).json({
          ok: false,
          database: 'supabase',
          configured: true,
          connected: false,
          keyType: config.supabaseKeyType,
          message: `Supabase 连接成功但数据表查询失败：${error.message}（请先在 Supabase SQL Editor 执行 supabase/schema.sql）`,
        });
        return;
      }

      res.json({
        ok: config.supabaseKeyType === 'service_role',
        database: 'supabase',
        configured: true,
        connected: true,
        keyType: config.supabaseKeyType,
        petsCount: count ?? 0,
        ...(config.supabaseKeyType === 'anon_or_publishable'
          ? {
              warning:
                '当前配置的是 Publishable/Anon Key（仅只读），请在环境变量中改填 Secret Key（sb_secret_... 或 service_role key）以启用读写与自动初始化。',
            }
          : {}),
      });
    } catch (err) {
      res.status(503).json({
        ok: false,
        database: 'supabase',
        configured: true,
        connected: false,
        message: err instanceof Error ? err.message : 'Supabase 连接异常',
      });
    }
  });

  // API routers
  app.use('/api', authRouter);
  app.use('/api', petRouter);
  app.use('/api', adoptionRouter);
  app.use('/api', messageRouter);

  // API 404 fallback
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: '接口不存在' });
  });

  return app;
}

export function attachErrorHandler(app: express.Express): void {
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof ServiceUnavailableError || err instanceof HttpError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }

    let message = '服务器内部错误';
    if (err instanceof Error) {
      message = err.message;
    } else if (typeof err === 'object' && err !== null && 'message' in err) {
      const pgErr = err as { message?: string; code?: string; hint?: string };
      message = pgErr.code ? `[${pgErr.code}] ${pgErr.message || message}` : pgErr.message || message;
    }
    console.error('[Server Error]', err);
    res.status(500).json({ error: message });
  });
}
