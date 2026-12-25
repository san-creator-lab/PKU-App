-- Hero Fuel — ready for a family with several devices on a new project.
--
-- 1. Explicit grants. Supabase projects made after May 2026 no longer give the
--    client roles access to new tables by themselves; without these every read
--    and write is refused with 42501. RLS still decides which rows.
-- 2. The team code opens a child's diary, so it works for two days, a parent
--    can make a new one, and guessing is slowed down.
-- 3. A signed-in user cannot move themselves to another family or role.
-- 4. Logs kept on a device from before the family shared a database can be
--    brought along, with who logged them.

-- 1. Grants ----------------------------------------------------------------

grant usage on schema public to authenticated;

grant select on public.families to authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.food_entries to authenticated;
grant select, insert, update, delete on public.custom_foods to authenticated;
grant select on public.foods to authenticated;
grant select, insert on public.badges to authenticated;
grant select, insert, update on public.weekly_challenges to authenticated;
grant select, insert, update on public.story_progress to authenticated;

-- Older projects still hand everything to visitors without an account. RLS
-- already shows them nothing; now they cannot even ask.
revoke all on public.families, public.profiles, public.food_entries,
  public.custom_foods, public.foods, public.badges, public.weekly_challenges,
  public.story_progress from anon;

-- 2. Team code ---------------------------------------------------------------

alter table public.families
  add column code_expires_at timestamptz default now() + interval '2 days';

-- Wrong codes, to slow down guessing. Only the functions below touch it.
create table public.join_attempts (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  tried_at timestamptz not null default now()
);
create index join_attempts_tried_idx on public.join_attempts (tried_at);
alter table public.join_attempts enable row level security;
revoke all on public.join_attempts from anon, authenticated;

-- Six digits from the cryptographic generator instead of random().
create or replace function public.new_family_code()
returns varchar(6)
language sql
volatile
set search_path = public
as $$
  select lpad((100000 + ('x' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))::bit(32)::bigint % 900000)::text, 6, '0');
$$;
revoke execute on function public.new_family_code() from public, anon, authenticated;

create or replace function public.create_family()
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  new_code varchar(6);
  new_family_id uuid;
  caller uuid := auth.uid();
begin
  if caller is null then
    raise exception 'not_authenticated';
  end if;

  if (select family_id from public.profiles where id = caller) is not null then
    raise exception 'already_in_family';
  end if;

  loop
    new_code := public.new_family_code();
    begin
      insert into public.families (family_code)
      values (new_code)
      returning id into new_family_id;
      exit;
    exception when unique_violation then
      -- extremely unlikely collision: try another code
    end;
  end loop;

  update public.profiles set family_id = new_family_id where id = caller;

  return json_build_object('family_id', new_family_id, 'family_code', new_code);
end;
$$;

-- A wrong code answers null instead of raising: an exception would roll back
-- the note that somebody guessed.
create or replace function public.join_family(code text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  target_family uuid;
  caller uuid := auth.uid();
begin
  if caller is null then
    raise exception 'not_authenticated';
  end if;

  if (select family_id from public.profiles where id = caller) is not null then
    raise exception 'already_in_family';
  end if;

  delete from public.join_attempts where tried_at < now() - interval '1 hour';
  if (select count(*) from public.join_attempts where user_id = caller) >= 8
     or (select count(*) from public.join_attempts) >= 40 then
    raise exception 'too_many_attempts';
  end if;

  select id into target_family
  from public.families
  where family_code = trim(code)
    and (code_expires_at is null or code_expires_at > now());

  if target_family is null then
    insert into public.join_attempts (user_id) values (caller);
    return null;
  end if;

  update public.profiles set family_id = target_family where id = caller;
  delete from public.join_attempts where user_id = caller;

  return target_family;
end;
$$;

-- A parent opens the team for two more days, with a fresh code.
create or replace function public.renew_family_code()
returns public.families
language plpgsql
security definer
set search_path = public
as $$
declare
  mine uuid := public.current_family_id();
  result public.families;
begin
  if mine is null or public.current_user_role() <> 'sidekick' then
    raise exception 'parents_only';
  end if;
  loop
    begin
      update public.families
      set family_code = public.new_family_code(),
          code_expires_at = now() + interval '2 days'
      where id = mine
      returning * into result;
      return result;
    exception when unique_violation then
      -- somebody else has this code: try another
    end;
  end loop;
end;
$$;

-- 3. Family and role are fixed ------------------------------------------------

-- Not security definer on purpose: current_user is then 'authenticated' for a
-- direct write, and the owner inside create_family() and join_family().
create or replace function public.keep_family_and_role()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_user in ('authenticated', 'anon')
     and (new.family_id is distinct from old.family_id or new.role is distinct from old.role) then
    raise exception 'family_and_role_are_fixed' using errcode = 'insufficient_privilege';
  end if;
  return new;
end;
$$;

create trigger profiles_keep_family_and_role
  before update on public.profiles
  for each row execute function public.keep_family_and_role();

-- 4. Bringing earlier logs along ------------------------------------------------

-- `rows` holds food_entries as this app kept them on a device, plus `by`:
-- 'hero' or 'sidekick'. Rows that are already there are left alone, so a second
-- try is harmless. Answers how many were added.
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
  added int;
begin
  if mine is null then
    raise exception 'no_family';
  end if;

  select id into hero from public.profiles
  where family_id = mine and role = 'hero' order by created_at limit 1;
  select id into parent from public.profiles
  where family_id = mine and role = 'sidekick'
  order by (id = caller) desc, created_at limit 1;

  insert into public.food_entries
    (id, client_id, family_id, logged_by, food_name, protein_grams, meal_type, source, photo_url, date, created_at)
  select r.id, r.id, mine,
         case when r.by = 'hero' then coalesce(hero, caller) else coalesce(parent, caller) end,
         left(r.food_name, 120), r.protein_grams, r.meal_type, r.source, r.photo_url, r.date, r.created_at
  from jsonb_to_recordset(rows) as r (
    id uuid, by text, food_name text, protein_grams numeric, meal_type public.meal_type,
    source public.entry_source, photo_url text, date date, created_at timestamptz
  )
  on conflict do nothing;

  get diagnostics added = row_count;
  return added;
end;
$$;

-- 5. A product that one parent adds is on the other devices right away ------------

alter publication supabase_realtime add table public.custom_foods;

revoke execute on function public.create_family() from public, anon;
revoke execute on function public.join_family(text) from public, anon;
revoke execute on function public.renew_family_code() from public, anon;
revoke execute on function public.import_entries(jsonb) from public, anon;
grant execute on function public.create_family() to authenticated;
grant execute on function public.join_family(text) to authenticated;
grant execute on function public.renew_family_code() to authenticated;
grant execute on function public.import_entries(jsonb) to authenticated;
