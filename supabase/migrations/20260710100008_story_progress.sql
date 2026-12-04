-- Milestone M1: Story progression for Season 1 ("Flits en de Stroom van Bliksemstad")
-- Family-scoped with strict RLS and Supabase Realtime enabled.

create table public.story_progress (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  season_id text not null default 's1',
  chapter_id text not null,
  level_id text not null,
  completed_at timestamptz,
  stars_earned int not null default 0 check (stars_earned >= 0),
  bolts_found int[] not null default '{}',
  attempts int not null default 0 check (attempts >= 0),
  best_time_ms int,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (profile_id, season_id, chapter_id, level_id)
);

create index story_progress_family_idx on public.story_progress (family_id);
create index story_progress_profile_idx on public.story_progress (profile_id);

create trigger story_progress_updated_at
  before update on public.story_progress
  for each row execute function public.set_updated_at();

alter table public.story_progress enable row level security;

create policy "story_progress_select_family"
  on public.story_progress for select
  using (family_id = public.current_family_id());

create policy "story_progress_insert_family"
  on public.story_progress for insert
  with check (family_id = public.current_family_id());

create policy "story_progress_update_family"
  on public.story_progress for update
  using (family_id = public.current_family_id())
  with check (family_id = public.current_family_id());

alter table public.story_progress replica identity full;
alter publication supabase_realtime add table public.story_progress;
