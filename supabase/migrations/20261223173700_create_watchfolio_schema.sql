create type public.media_type as enum ('movie', 'tv');
create type public.title_status as enum ('watchlist', 'watching', 'watched', 'completed');

create table public.titles (
  id uuid primary key default gen_random_uuid(),
  tmdb_id integer not null,
  media_type public.media_type not null,
  slug text not null unique
    check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null,
  original_title text,
  overview text,
  poster_path text,
  backdrop_path text,
  release_date date,
  genres text[] not null default '{}',
  original_language text,
  tmdb_vote_average numeric(3, 1)
    check (tmdb_vote_average is null or tmdb_vote_average between 0 and 10),
  status public.title_status not null default 'watchlist',
  rating numeric(3, 1)
    check (rating is null or rating between 0 and 10),
  notes text,
  runtime_minutes integer
    check (runtime_minutes is null or runtime_minutes > 0),
  number_of_seasons integer
    check (number_of_seasons is null or number_of_seasons >= 0),
  number_of_episodes integer
    check (number_of_episodes is null or number_of_episodes >= 0),
  tmdb_status text,
  last_tmdb_checked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  unique (media_type, tmdb_id),

  check (
    status = 'watchlist'
    or (media_type = 'movie' and status = 'watched')
    or (media_type = 'tv' and status in ('watching', 'completed'))
  )
);

create table public.watch_events (
  id uuid primary key default gen_random_uuid(),
  title_id uuid not null references public.titles (id) on delete cascade,
  watched_on date not null default current_date,
  rating numeric(3, 1)
    check (rating is null or rating between 0 and 10),
  notes text,
  created_at timestamptz not null default now()
);

create table public.episode_watches (
  id uuid primary key default gen_random_uuid(),
  title_id uuid not null references public.titles (id) on delete cascade,
  season_number integer not null check (season_number >= 0),
  episode_number integer not null check (episode_number > 0),
  episode_name text,
  air_date date,
  watched_on date not null default current_date,
  rating numeric(3, 1)
    check (rating is null or rating between 0 and 10),
  notes text,
  created_at timestamptz not null default now(),

  unique (title_id, season_number, episode_number)
);

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  endpoint text not null unique,
  p256dh text not null,
  auth_key text not null,
  user_agent text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.season_notifications (
  id uuid primary key default gen_random_uuid(),
  title_id uuid not null references public.titles (id) on delete cascade,
  season_number integer not null check (season_number > 0),
  trailer_url text,
  notified_at timestamptz not null default now(),

  unique (title_id, season_number)
);

create index titles_status_idx on public.titles (status);
create index titles_release_date_idx on public.titles (release_date desc);
create index titles_genres_idx on public.titles using gin (genres);
create index watch_events_title_watched_idx
  on public.watch_events (title_id, watched_on desc);
create index episode_watches_title_idx
  on public.episode_watches (title_id, season_number, episode_number);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger titles_set_updated_at
before update on public.titles
for each row execute function public.set_updated_at();

create trigger push_subscriptions_set_updated_at
before update on public.push_subscriptions
for each row execute function public.set_updated_at();

alter table public.titles enable row level security;
alter table public.watch_events enable row level security;
alter table public.episode_watches enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.season_notifications enable row level security;

revoke all on table
  public.titles,
  public.watch_events,
  public.episode_watches,
  public.push_subscriptions,
  public.season_notifications
from public, anon, authenticated;

grant select on table
  public.titles,
  public.watch_events,
  public.episode_watches
to anon, authenticated;

grant all on table
  public.titles,
  public.watch_events,
  public.episode_watches,
  public.push_subscriptions,
  public.season_notifications
to service_role;

grant execute on function public.set_updated_at() to service_role;

create policy "Public can read titles"
on public.titles
for select
to anon, authenticated
using (true);

create policy "Public can read watch events"
on public.watch_events
for select
to anon, authenticated
using (true);

create policy "Public can read episode watches"
on public.episode_watches
for select
to anon, authenticated
using (true);