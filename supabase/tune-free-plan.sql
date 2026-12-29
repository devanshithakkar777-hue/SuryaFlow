-- For a database on Supabase's free plan, where pages fail with "statement timeout" (57014).
-- Changes settings for signed-in requests only. No tables, records or access rules change.
--
-- The page queries go through many views and access rules, so planning them costs more than running
-- them. The two collapse limits make Postgres keep the join order as written, which cut planning time
-- by about a third in a local test. The longer time limit lets a page on a slow shared server finish.
--
-- To undo:
--   alter role authenticated set statement_timeout = '8s';
--   alter role authenticated reset join_collapse_limit;
--   alter role authenticated reset from_collapse_limit;
--   notify pgrst, 'reload config';

alter role authenticated set statement_timeout = '30s';
alter role authenticated set join_collapse_limit = '1';
alter role authenticated set from_collapse_limit = '1';
notify pgrst, 'reload config';

select unnest(rolconfig) as "setting for signed-in requests" from pg_roles where rolname = 'authenticated';
