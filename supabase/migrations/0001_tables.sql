-- =====================================================================
-- RIDER MONTRÉAL — 0001 : types, tables et index
-- Base de données PostgreSQL (Supabase). À exécuter dans le SQL Editor
-- du projet Supabase, ou via `supabase db push` (dossier supabase/).
-- =====================================================================

create extension if not exists "pgcrypto";

-- ------------------------- Types énumérés ---------------------------
do $$ begin
  create type public.user_role as enum ('rider', 'moderateur', 'admin');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.media_type as enum ('image', 'video');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.vehicle_type as enum ('trottinette', 'moto', 'velo', 'autre');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.group_role as enum ('proprietaire', 'moderateur', 'membre');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.report_status as enum ('ouvert', 'en_revision', 'resolu', 'rejete');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.report_target as enum ('publication', 'commentaire', 'profil', 'groupe', 'message');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.notification_type as enum (
    'message', 'commentaire', 'abonne', 'invitation_groupe',
    'nouvelle_sortie', 'participation_sortie', 'moderation', 'systeme'
  );
exception when duplicate_object then null; end $$;

-- --------------------------- Profils --------------------------------
create table if not exists public.profiles (
  id                  uuid primary key references auth.users (id) on delete cascade,
  username            text not null,
  display_name        text,
  bio                 text not null default '',
  city                text not null default 'Montréal',
  avatar_url          text,
  role                public.user_role not null default 'rider',
  is_suspended        boolean not null default false,
  suspended_reason    text,
  gps_sharing_enabled boolean not null default false,
  deleted_at          timestamptz,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create unique index if not exists profiles_username_unique
  on public.profiles (lower(username));
create index if not exists profiles_city_idx on public.profiles (city);

-- --------------------------- Abonnements ----------------------------
create table if not exists public.follows (
  follower_id uuid not null references public.profiles (id) on delete cascade,
  following_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  constraint follows_no_self check (follower_id <> following_id)
);
create index if not exists follows_following_idx on public.follows (following_id);

-- --------------------------- Groupes --------------------------------
create table if not exists public.groups (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null references public.profiles (id) on delete cascade,
  name        text not null,
  description text not null default '',
  city        text not null default 'Montréal',
  cover_url   text,
  is_private  boolean not null default false,
  member_count integer not null default 0,
  created_at  timestamptz not null default now()
);
create index if not exists groups_owner_idx on public.groups (owner_id);

create table if not exists public.group_members (
  group_id  uuid not null references public.groups (id) on delete cascade,
  user_id   uuid not null references public.profiles (id) on delete cascade,
  role      public.group_role not null default 'membre',
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
create index if not exists group_members_user_idx on public.group_members (user_id);

create table if not exists public.group_messages (
  id         uuid primary key default gen_random_uuid(),
  group_id   uuid not null references public.groups (id) on delete cascade,
  sender_id  uuid not null references public.profiles (id) on delete cascade,
  content    text not null default '',
  media_url  text,
  created_at timestamptz not null default now()
);
create index if not exists group_messages_group_idx
  on public.group_messages (group_id, created_at desc);

-- --------------------------- Publications ---------------------------
create table if not exists public.posts (
  id            uuid primary key default gen_random_uuid(),
  author_id     uuid not null references public.profiles (id) on delete cascade,
  content       text not null default '',
  media_url     text,
  media_type    public.media_type,
  group_id      uuid references public.groups (id) on delete set null,
  ride_id       uuid,
  like_count    integer not null default 0,
  comment_count integer not null default 0,
  is_hidden     boolean not null default false,
  created_at    timestamptz not null default now()
);
create index if not exists posts_created_idx on public.posts (created_at desc);
create index if not exists posts_author_idx on public.posts (author_id);

create table if not exists public.post_likes (
  post_id    uuid not null references public.posts (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table if not exists public.comments (
  id         uuid primary key default gen_random_uuid(),
  post_id    uuid not null references public.posts (id) on delete cascade,
  author_id  uuid not null references public.profiles (id) on delete cascade,
  content    text not null,
  is_hidden  boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists comments_post_idx on public.comments (post_id, created_at);

-- --------------------------- Messagerie -----------------------------
create table if not exists public.conversations (
  id              uuid primary key default gen_random_uuid(),
  created_by      uuid references public.profiles (id) on delete set null,
  last_message_at timestamptz not null default now(),
  created_at      timestamptz not null default now()
);

create table if not exists public.conversation_members (
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  user_id         uuid not null references public.profiles (id) on delete cascade,
  last_read_at    timestamptz not null default now(),
  primary key (conversation_id, user_id)
);
create index if not exists conversation_members_user_idx
  on public.conversation_members (user_id);

create table if not exists public.messages (
  id              uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id       uuid not null references public.profiles (id) on delete cascade,
  content         text not null default '',
  media_url       text,
  created_at      timestamptz not null default now()
);
create index if not exists messages_conversation_idx
  on public.messages (conversation_id, created_at desc);

-- ---------------------- Sorties / événements ------------------------
create table if not exists public.rides (
  id                 uuid primary key default gen_random_uuid(),
  created_by         uuid not null references public.profiles (id) on delete cascade,
  group_id           uuid references public.groups (id) on delete set null,
  title              text not null,
  description        text not null default '',
  starts_at          timestamptz not null,
  meeting_point      text not null,
  latitude           double precision,
  longitude          double precision,
  cover_url          text,
  participant_count  integer not null default 0,
  created_at         timestamptz not null default now()
);
create index if not exists rides_starts_idx on public.rides (starts_at);

create table if not exists public.ride_participants (
  ride_id   uuid not null references public.rides (id) on delete cascade,
  user_id   uuid not null references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (ride_id, user_id)
);

-- ----------------------------- Garage -------------------------------
create table if not exists public.vehicles (
  id             uuid primary key default gen_random_uuid(),
  owner_id       uuid not null references public.profiles (id) on delete cascade,
  type           public.vehicle_type not null default 'trottinette',
  brand          text not null,
  model          text not null,
  year           integer,
  power          text not null default '',
  max_speed_kmh  integer,
  range_km       integer,
  description    text not null default '',
  photos         text[] not null default '{}',
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index if not exists vehicles_owner_idx on public.vehicles (owner_id);

-- -------------------- Position GPS en direct ------------------------
-- Une seule ligne par membre. La ligne n'existe que si le membre a
-- explicitement activé le partage ; expires_at limite le partage
-- temporaire. Rien n'est partagé sans cette activation.
create table if not exists public.live_locations (
  user_id    uuid primary key references public.profiles (id) on delete cascade,
  latitude   double precision not null,
  longitude  double precision not null,
  heading    double precision,
  speed_kmh  double precision,
  accuracy_m double precision,
  is_visible boolean not null default true,
  expires_at timestamptz,
  updated_at timestamptz not null default now()
);
create index if not exists live_locations_updated_idx
  on public.live_locations (updated_at desc);

-- -------------------------- Notifications ---------------------------
create table if not exists public.notifications (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  actor_id    uuid references public.profiles (id) on delete set null,
  type        public.notification_type not null,
  title       text not null,
  body        text not null default '',
  entity_type text,
  entity_id   uuid,
  is_read     boolean not null default false,
  created_at  timestamptz not null default now()
);
create index if not exists notifications_user_idx
  on public.notifications (user_id, created_at desc);

-- --------------------------- Signalements ---------------------------
create table if not exists public.reports (
  id           uuid primary key default gen_random_uuid(),
  reporter_id  uuid not null references public.profiles (id) on delete cascade,
  target_type  public.report_target not null,
  target_id    uuid not null,
  reason       text not null,
  details      text not null default '',
  status       public.report_status not null default 'ouvert',
  resolved_by  uuid references public.profiles (id) on delete set null,
  resolved_at  timestamptz,
  created_at   timestamptz not null default now()
);
create index if not exists reports_status_idx on public.reports (status, created_at desc);
