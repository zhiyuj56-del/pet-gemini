-- 暖爪领养 (WarmPaw Adoption) Supabase 数据库表结构
-- 请在 Supabase Dashboard -> SQL Editor 中执行本脚本，然后再执行 seed.sql

create extension if not exists pgcrypto;

-- 1. 领养人用户表
create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text not null unique,
  city text not null default '北京',
  district text not null default '朝阳区',
  selected_district text not null default '北京 · 朝阳区',
  verified boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. 短信验证码表
create table if not exists public.otp_codes (
  id uuid primary key default gen_random_uuid(),
  phone text not null,
  code text not null,
  expires_at timestamptz not null,
  used boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_otp_codes_phone_created on public.otp_codes (phone, created_at desc);

-- 3. 认证救助站表
create table if not exists public.shelters (
  id text primary key,
  name text not null,
  avatar_url text not null,
  district text not null,
  adopted_count integer not null default 0,
  verified boolean not null default true,
  response_time text not null,
  address text not null,
  phone text not null,
  created_at timestamptz not null default now()
);

-- 4. 待领养宠物档案表
create table if not exists public.pets (
  id text primary key,
  shelter_id text not null references public.shelters(id) on delete cascade,
  name text not null,
  species text not null check (species in ('cat', 'dog')),
  breed text not null,
  age text not null,
  gender text not null,
  short_gender text not null,
  weight text not null,
  distance text not null,
  distance_km double precision not null,
  image_url text not null,
  gallery jsonb not null default '[]'::jsonb,
  urgent boolean not null default false,
  urgent_label text,
  health_badge text not null,
  neutered boolean not null default false,
  vaccinated boolean not null default false,
  dewormed boolean not null default false,
  summary text not null,
  story text not null,
  district text not null,
  is_spotlight boolean not null default false,
  health_attributes jsonb not null default '[]'::jsonb,
  requirements jsonb not null default '[]'::jsonb,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_pets_species on public.pets (species);
create index if not exists idx_pets_district on public.pets (district);
create index if not exists idx_pets_urgent on public.pets (urgent);

-- 5. 收藏表
create table if not exists public.favorites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  pet_id text not null references public.pets(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, pet_id)
);

create index if not exists idx_favorites_user_created on public.favorites (user_id, created_at desc);

-- 6. 领养申请与见面预约表
create table if not exists public.applications (
  id text primary key,
  user_id uuid not null references public.users(id) on delete cascade,
  pet_id text not null references public.pets(id) on delete cascade,
  code text not null,
  status_label text not null,
  status_tone text not null check (status_tone in ('warning', 'neutral', 'success')),
  current_step integer not null check (current_step between 1 and 4),
  status_description text not null,
  housing text not null,
  experience text not null,
  submitted_at text not null,
  meeting_slot text,
  action_type text not null check (action_type in ('confirm-meeting', 'view-detail', 'completed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_applications_user_created on public.applications (user_id, created_at desc);

-- 7. 消息会话表
create table if not exists public.message_threads (
  id text primary key,
  user_id uuid not null references public.users(id) on delete cascade,
  shelter_id text not null references public.shelters(id) on delete cascade,
  pet_id text not null references public.pets(id) on delete cascade,
  unread_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, pet_id)
);

create index if not exists idx_threads_user_updated on public.message_threads (user_id, updated_at desc);

-- 8. 聊天消息明细表
create table if not exists public.chat_messages (
  id text primary key,
  thread_id text not null references public.message_threads(id) on delete cascade,
  sender text not null check (sender in ('staff', 'user')),
  sender_name text not null,
  content text not null,
  timestamp_label text not null,
  confirmation_card jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_chat_messages_thread_created on public.chat_messages (thread_id, created_at asc);

-- 自动更新 updated_at 触发器
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_users_updated_at on public.users;
create trigger trg_users_updated_at
  before update on public.users
  for each row execute function public.set_updated_at();

drop trigger if exists trg_applications_updated_at on public.applications;
create trigger trg_applications_updated_at
  before update on public.applications
  for each row execute function public.set_updated_at();

drop trigger if exists trg_threads_updated_at on public.message_threads;
create trigger trg_threads_updated_at
  before update on public.message_threads
  for each row execute function public.set_updated_at();

-- 权限说明：
-- 服务端 Express 建议使用 SUPABASE_SERVICE_ROLE_KEY 访问数据库（自动绕过 RLS，并由后端接口校验用户会话）。
-- 为防止未配置 Service Role Key 时 Anon Key 无法读写或公开表报错，以下保留显式授权；
-- 生产环境建议开启 RLS 并仅在后端使用 SUPABASE_SERVICE_ROLE_KEY。
grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to service_role;
grant select on public.shelters, public.pets to anon, authenticated;
