import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { config } from './config';

let client: SupabaseClient | null = null;

function isPlaceholder(val: string): boolean {
  return (
    !val ||
    val.includes('YOUR_') ||
    val.includes('MY_') ||
    val === 'https://your-project.supabase.co'
  );
}

export function isSupabaseConfigured(): boolean {
  return !isPlaceholder(config.supabaseUrl) && !isPlaceholder(config.supabaseKey);
}

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) {
    return null;
  }
  if (!client) {
    client = createClient(config.supabaseUrl, config.supabaseKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  }
  return client;
}

export class ServiceUnavailableError extends Error {
  statusCode = 503;
  constructor(message: string) {
    super(message);
    this.name = 'ServiceUnavailableError';
  }
}

export function requireSupabase(): SupabaseClient {
  const sb = getSupabaseClient();
  if (!sb) {
    throw new ServiceUnavailableError(
      'Supabase 尚未配置：请在 .env 文件中填写 SUPABASE_URL 与 SUPABASE_SERVICE_ROLE_KEY（或 SUPABASE_ANON_KEY），并在 Supabase SQL Editor 中执行 supabase/schema.sql'
    );
  }
  return sb;
}
