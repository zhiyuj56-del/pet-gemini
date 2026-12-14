import express, { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { authContextMiddleware } from './auth';
import { config } from './config';
import { adoptionRouter } from './routes/adoptionRoutes';
import { authRouter } from './routes/authRoutes';
import { messageRouter } from './routes/messageRoutes';
import { petRouter } from './routes/petRoutes';
import { HttpError } from './services/adoptionService';
import { getSupabaseClient, isSupabaseConfigured, ServiceUnavailableError } from './supabase';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();

app.use(express.json({ limit: '1mb' }));

// Serve local image assets directly as well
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
              '当前 .env 配置的是 Publishable/Anon Key（仅只读），请在 Supabase -> Project Settings -> API Keys 中改填 Secret Key（sb_secret_... 或 service_role key）以启用读写与自动初始化。',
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

// Central error handler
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

// Serve built Vite frontend in production, or show a helpful status page in development
const distCandidates = [
  path.resolve(__dirname, 'dist'),
  path.resolve(__dirname, '..', 'dist'),
  path.resolve(process.cwd(), 'dist'),
];
const distDir = distCandidates.find((dir) => fs.existsSync(path.join(dir, 'index.html')));
if (config.nodeEnv === 'production' && distDir) {
  app.use(express.static(distDir));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
} else {
  app.get('/', (_req, res) => {
    res.type('html').send(`<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>暖爪领养 · 后端 API 服务</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif; background: #f8faf9; color: #1c2420; margin: 0; padding: 40px 20px; }
    .card { max-width: 640px; margin: 0 auto; background: #fff; border: 1px solid #e2e8e4; border-radius: 16px; padding: 28px; box-shadow: 0 4px 20px rgba(0,0,0,0.04); }
    h1 { margin: 0 0 8px; font-size: 22px; color: #2b6e4f; }
    p { line-height: 1.7; color: #4a5550; }
    .badge { display: inline-block; padding: 4px 10px; border-radius: 999px; font-size: 12px; font-weight: 600; background: #e6f4ec; color: #1e6b47; margin-bottom: 16px; }
    .box { background: #f3f7f5; border-radius: 10px; padding: 14px 16px; margin: 16px 0; font-size: 14px; }
    code { background: #e8eeea; padding: 2px 6px; border-radius: 5px; font-family: Consolas, monospace; }
    a { color: #2b6e4f; font-weight: 600; text-decoration: none; }
    a:hover { text-decoration: underline; }
    ul { padding-left: 20px; line-height: 1.9; }
  </style>
</head>
<body>
  <div class="card">
    <span class="badge">后端服务运行中 · 端口 ${config.port}</span>
    <h1>暖爪领养（WarmPaw）后端 API 服务已启动</h1>
    <p>当前访问的是 <strong>Express 后端 API 端口（${config.port}）</strong>，该端口仅提供 <code>/api/*</code> 接口，不包含前端界面。</p>
    <div class="box">
      <div><strong>如何打开应用界面：</strong></div>
      <div>1. 请使用 <code>npm.cmd run dev:all</code> 同时启动前后端（或另开终端运行 <code>npm.cmd run dev</code>）。</div>
      <div>2. 启动后访问前端地址：<a href="http://localhost:3000" target="_blank">http://localhost:3000</a></div>
    </div>
    <div><strong>常用后端接口测试：</strong></div>
    <ul>
      <li><a href="/api/health">/api/health</a> — 查看服务与 Supabase 数据库连通状态</li>
      <li><a href="/api/bootstrap">/api/bootstrap</a> — 初始化并获取首页全量数据</li>
      <li><a href="/api/pets">/api/pets</a> — 获取待领养宠物列表</li>
      <li><a href="/api/shelters">/api/shelters</a> — 获取认证救助站列表</li>
    </ul>
  </div>
</body>
</html>`);
  });
}

app.listen(config.port, '0.0.0.0', () => {
  console.log(
    `[WarmPaw API] 服务已启动: http://localhost:${config.port} | Supabase配置=${
      isSupabaseConfigured() ? '已就绪' : '未配置'
    }`
  );
});
