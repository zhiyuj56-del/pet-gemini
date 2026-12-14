import dotenv from 'dotenv';

dotenv.config();

const DEFAULT_PORT = 3001;

function normalizeSupabaseUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    // If user copied the REST endpoint (e.g. https://xxx.supabase.co/rest/v1/), strip path to origin
    if (parsed.pathname && parsed.pathname !== '/') {
      return parsed.origin;
    }
    return trimmed.replace(/\/+$/, '');
  } catch {
    return trimmed;
  }
}

function detectSupabaseKeyType(key: string): 'service_role' | 'anon_or_publishable' | 'unknown' | 'none' {
  if (!key) return 'none';
  if (key.startsWith('sb_secret_')) return 'service_role';
  if (key.startsWith('sb_publishable_')) return 'anon_or_publishable';
  const parts = key.split('.');
  if (parts.length === 3) {
    try {
      const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')) as {
        role?: string;
      };
      if (payload.role === 'service_role') return 'service_role';
      if (payload.role === 'anon' || payload.role === 'authenticated') return 'anon_or_publishable';
    } catch {
      return 'unknown';
    }
  }
  return 'unknown';
}

const resolvedSupabaseKey = (
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  ''
).trim();

export const config = {
  port: Number(process.env.PORT) || DEFAULT_PORT,
  nodeEnv: process.env.NODE_ENV || 'development',
  supabaseUrl: normalizeSupabaseUrl(process.env.SUPABASE_URL || ''),
  supabaseKey: resolvedSupabaseKey,
  supabaseKeyType: detectSupabaseKeyType(resolvedSupabaseKey),
  authSecret: (process.env.AUTH_SECRET || 'warmpaw-dev-secret-change-in-prod').trim(),
  allowDemoOtp: process.env.ALLOW_DEMO_OTP !== 'false',
  geminiApiKey: (process.env.GEMINI_API_KEY || '').trim(),
};

export const DEMO_USER_ID = '00000000-0000-0000-0000-000000000001';

export const BEIJING_DISTRICTS = [
  '北京 · 朝阳区',
  '北京 · 海淀区',
  '北京 · 东城区',
  '北京 · 西城区',
  '北京 · 顺义区',
  '北京 · 通州区',
];
