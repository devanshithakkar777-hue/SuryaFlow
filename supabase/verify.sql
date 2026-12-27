-- Run after setup.sql. Every row should say ok = true.
with public_tables as (
  select c.oid, c.relname, c.relrowsecurity
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind = 'r'
)
select 'Core tables exist' as "check",
       count(*) = 19 as ok,
       count(*) || ' of 19' as found
from public_tables
where relname in ('organisations', 'profiles', 'utilities', 'document_types', 'schemes', 'scheme_versions',
  'scheme_stages', 'scheme_document_requirements', 'scheme_intake_status', 'customers', 'applications', 'tasks',
  'documents', 'extraction_runs', 'extracted_fields', 'findings', 'stage_events', 'audit_log', 'benchmark_trials')
union all
select 'Row-level security is on everywhere', bool_and(relrowsecurity), count(*) filter (where not relrowsecurity) || ' without it'
from public_tables
union all
select 'Signed-out visitors can read nothing', count(*) = 0, count(*) || ' readable tables'
from public_tables where has_table_privilege('anon', oid, 'select')
union all
select 'Document storage is private', coalesce(bool_and(not public), false), count(*) || ' bucket'
from storage.buckets where id = 'documents'
union all
select 'PM Surya Ghar version 1 is published', count(*) = 15, count(*) || ' of 15 stages'
from public.scheme_stages s join public.scheme_versions v on v.id = s.scheme_version_id
where v.scheme_code = 'PMSG' and v.version = 1 and v.is_published
union all
select 'Audit triggers are attached', count(*) >= 10, count(*) || ', at least 10'
from pg_trigger where tgname = 'audit' and not tgisinternal;
