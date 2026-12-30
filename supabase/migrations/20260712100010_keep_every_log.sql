-- Hero Fuel — nothing in the diary disappears by accident.
--
-- 1. The client roles get exactly the rights the app uses, also on a project
--    that hands out everything to new tables by itself.
-- 2. Removing an account keeps the logs that person made.
-- 3. A device diary that went to another team before can still be brought along,
--    and the answer says whether every log is there.

-- 1. Rights ------------------------------------------------------------------

-- "Automatically expose new tables" gives both roles everything, TRUNCATE
-- included, and that one does not look at row level security.
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;

grant select on public.families to authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.food_entries to authenticated;
grant select, insert, update, delete on public.custom_foods to authenticated;
grant select on public.foods to authenticated;
grant select, insert on public.badges to authenticated;
grant select, insert, update on public.weekly_challenges to authenticated;
grant select, insert, update on public.story_progress to authenticated;

-- Runs as the trigger behind a new account; nobody has to call it.
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- 2. Logs outlive the account ---------------------------------------------------

-- Empty means: logged by somebody who left. Clients cannot write that, the insert
-- policy wants their own id.
alter table public.food_entries alter column logged_by drop not null;
alter table public.food_entries drop constraint food_entries_logged_by_fkey;
alter table public.food_entries
  add constraint food_entries_logged_by_fkey
  foreign key (logged_by) references public.profiles (id) on delete set null;

-- 3. Bringing earlier logs along --------------------------------------------------

-- As before, but a plate that is already used in another family gets ids of its own
-- here instead of being skipped. The products of one plate share everything but the
-- last two characters of their id (`plateKey` in the app), so those stay and the rest
-- follows from the family and the old id: a second try finds the same logs again.
-- Answers how many of `rows` the family has now, so the app knows when one is missing.
create or replace function public.import_entries(rows jsonb)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  caller uuid := auth.uid();
  mine uuid := public.current_family_id();
  hero uuid;
  parent uuid;
  present int;
begin
  if mine is null then
    raise exception 'no_family';
  end if;

  select id into hero from public.profiles
  where family_id = mine and role = 'hero' order by created_at limit 1;
  select id into parent from public.profiles
  where family_id = mine and role = 'sidekick'
  order by (id = caller) desc, created_at limit 1;

  with sent as (
    select r.*,
           (left(md5(mine::text || left(r.id::text, 34))::uuid::text, 34) || right(r.id::text, 2))::uuid as new_id
    from jsonb_to_recordset(rows) as r (
      id uuid, by text, food_name text, protein_grams numeric, meal_type public.meal_type,
      source public.entry_source, photo_url text, date date, created_at timestamptz
    )
  ),
  given as (
    select s.*,
           case when bool_or(
             exists (select 1 from public.food_entries f where (f.id = s.id or f.client_id = s.id) and f.family_id <> mine)
             or exists (select 1 from public.food_entries f where f.id = s.new_id and f.family_id = mine)
           ) over (partition by left(s.id::text, 34))
           then s.new_id else s.id end as own_id
    from sent s
  ),
  added as (
    insert into public.food_entries
      (id, client_id, family_id, logged_by, food_name, protein_grams, meal_type, source, photo_url, date, created_at)
    select g.own_id, g.own_id, mine,
           case when g.by = 'hero' then coalesce(hero, caller) else coalesce(parent, caller) end,
           left(g.food_name, 120), g.protein_grams, g.meal_type, g.source, g.photo_url, g.date, g.created_at
    from given g
    on conflict do nothing
    returning id
  )
  select count(*) into present
  from given g
  where g.own_id in (select id from added)
     or exists (
       select 1 from public.food_entries f
       where (f.id = g.own_id or f.client_id = g.own_id) and f.family_id = mine
     );

  return present;
end;
$$;
