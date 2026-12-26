-- Hero Fuel: is this Supabase project set up right? Only reads, changes nothing.
-- Paste it into the SQL Editor after all-migrations.sql and click Run: every row
-- should say true. `npm run db:test` runs the same list.
with expected (tabel, rechten) as (values
  ('badges', 'INSERT,SELECT'),
  ('custom_foods', 'DELETE,INSERT,SELECT,UPDATE'),
  ('families', 'SELECT'),
  ('food_entries', 'DELETE,INSERT,SELECT,UPDATE'),
  ('foods', 'SELECT'),
  ('profiles', 'SELECT,UPDATE'),
  ('story_progress', 'INSERT,SELECT,UPDATE'),
  ('weekly_challenges', 'INSERT,SELECT,UPDATE')
),
tables as (
  select c.oid, c.relname::text as tabel, c.relrowsecurity
  from pg_class c
  where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
    and c.relname in ('badges', 'custom_foods', 'families', 'food_entries', 'foods',
                      'join_attempts', 'profiles', 'story_progress', 'weekly_challenges')
),
rights as (
  select t.tabel, r.rol, string_agg(p.recht, ',' order by p.recht) as rechten
  from tables t
  cross join (values ('anon'), ('authenticated')) r (rol)
  cross join (values ('SELECT'), ('INSERT'), ('UPDATE'), ('DELETE'), ('TRUNCATE'), ('REFERENCES'), ('TRIGGER')) p (recht)
  where has_table_privilege(r.rol, t.oid, p.recht)
  group by 1, 2
),
functions as (
  select p.oid, p.proname::text as naam, p.prosecdef, p.proconfig
  from pg_proc p
  where p.pronamespace = 'public'::regnamespace
    and p.proname in ('create_family', 'join_family', 'renew_family_code', 'import_entries',
                      'current_family_id', 'current_user_role', 'handle_new_user')
),
checks (nr, controle, goed, gevonden) as (
  select 1, 'Alle 9 tabellen zijn afgeschermd (RLS)', count(*) = 9 and bool_and(relrowsecurity),
         count(*) filter (where relrowsecurity) || ' van ' || count(*)
  from tables
  union all
  select 2, 'Bezoekers zonder account mogen niets met de tabellen', count(*) = 0,
         coalesce(string_agg(tabel || ': ' || rechten, '; '), 'geen rechten')
  from rights where rol = 'anon'
  union all
  select 3, 'Ingelogde gebruikers mogen precies wat de app nodig heeft', count(*) = 0,
         coalesce(string_agg(coalesce(e.tabel, r.tabel) || ': ' || coalesce(r.rechten, 'niets'), '; '), 'klopt')
  from expected e
  full join (select * from rights where rol = 'authenticated') r on r.tabel = e.tabel
  where r.rechten is distinct from e.rechten
  union all
  select 4, 'Bezoekers zonder account kunnen geen functie aanroepen', count(*) = 0,
         coalesce(string_agg(naam, ', '), 'geen')
  from functions where has_function_privilege('anon', oid, 'execute')
  union all
  select 5, 'Ingelogde gebruikers kunnen alleen de 6 functies van de app aanroepen',
         count(*) = 6 and not bool_or(naam = 'handle_new_user'), count(*) || ' van 6'
  from functions where has_function_privilege('authenticated', oid, 'execute')
  union all
  select 6, 'Functies met extra rechten hebben een vast zoekpad', count(*) = 7, count(*) || ' van 7'
  from functions where prosecdef and array_to_string(proconfig, ',') like '%search_path=%'
  union all
  select 7, 'Nieuwe accounts krijgen een profiel', count(*) = 1, count(*) || ' trigger'
  from pg_trigger where tgname = 'on_auth_user_created' and tgrelid = 'auth.users'::regclass and tgenabled <> 'D'
  union all
  select 8, 'Team en rol liggen vast', count(*) = 1, count(*) || ' trigger'
  from pg_trigger where tgname = 'profiles_keep_family_and_role' and tgenabled <> 'D'
  union all
  select 9, 'Logs blijven staan als een account weggaat', count(*) = 1, count(*) || ' regel'
  from pg_constraint where conname = 'food_entries_logged_by_fkey' and confdeltype = 'n'
  union all
  select 10, 'De productlijst is gevuld, met de waarden van het RIVM', count(*) = 138 and bool_or(name = 'Beschuit' and protein_per_100g = 14.1),
    count(*) || ' producten' from public.foods
  union all
  select 11, 'Vijf tabellen gaan live naar de andere apparaten', count(*) = 5, string_agg(tablename::text, ', ' order by tablename)
  from pg_publication_tables
  where pubname = 'supabase_realtime' and schemaname = 'public'
    and tablename in ('food_entries', 'profiles', 'badges', 'story_progress', 'custom_foods')
  union all
  select 12, 'De map voor etiketfoto''s is prive', count(*) = 1 and not bool_or(public), count(*) || ' map'
  from storage.buckets where id = 'label-photos'
  union all
  select 13, 'Alleen het eigen team kan bij de foto''s', count(*) = 3, count(*) || ' van 3 regels'
  from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname like 'label photos:%'
  union all
  select 14, 'GraphQL staat uit (de app gebruikt het niet)', count(*) = 0,
         case when count(*) = 0 then 'uit' else 'aan: Database -> Extensions -> pg_graphql uitzetten' end
  from pg_extension where extname = 'pg_graphql'
)
select nr, controle, goed, gevonden from checks order by nr;
