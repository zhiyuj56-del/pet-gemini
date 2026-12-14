# 暖爪领养（WarmPaw Adoption）前后端全栈应用

基于 React + Vite + Express + Supabase 构建的宠物领养平台，包含：
- **前端**：React 19 + Tailwind CSS v4 + TypeScript（`src/`）
- **后端**：Node.js + Express + TypeScript（`server/`）
- **数据库**：Supabase PostgreSQL（`supabase/schema.sql`、`supabase/seed.sql`）

## 快速开始

### 1. 初始化 Supabase 数据库
1. 登录 [Supabase Dashboard](https://supabase.com/dashboard) 创建项目。
2. 打开 **SQL Editor**，依次执行：
   - [`supabase/schema.sql`](supabase/schema.sql)（创建表结构、索引与触发器）
   - [`supabase/seed.sql`](supabase/seed.sql)（可选，后端首次启动时也会在空库情况下自动写入初始示例数据）
3. 在 **Project Settings -> API** 复制 `Project URL` 和 `service_role` key。

### 2. 配置环境变量
复制 `.env.example` 为 `.env`，并填入您的 Supabase 信息：
```bash
cp .env.example .env
```

### 3. 安装依赖并启动
```bash
npm install
npm run dev:all
```
- 前端地址：`http://localhost:3000`
- 后端 API 地址：`http://localhost:3001`（Vite 已配置 `/api` 代理至 `http://localhost:3001`）
- 健康检查：`http://localhost:3001/api/health`

### 4. 生产构建与启动
```bash
npm run build
NODE_ENV=production PORT=3000 npm start
```
