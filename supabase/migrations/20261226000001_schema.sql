-- SuryaFlow core schema.
-- Conventions:
--   * every tenant-owned table carries org_id, and child rows reference their parent by
--     (org_id, id), so a row can never point at another installer's data;
--   * history tables (stage_events, audit_log, scheme_intake_status) are append-only;
--   * scheme-specific facts live in scheme_* tables, never in code.

create schema if not exists private;

create type public.staff_role as enum ('owner', 'office_admin', 'coordinator', 'field');
create type public.application_status as enum ('open', 'on_hold', 'completed', 'withdrawn', 'closed_by_authority');
create type public.financing_type as enum ('self', 'loan');
create type public.stage_actor as enum ('installer', 'customer', 'discom', 'government');
create type public.stage_event_kind as enum ('advance', 'move_back', 'import');
create type public.stage_source as enum
  ('portal_screenshot', 'discom_letter', 'customer_confirmation', 'phone_call', 'site_visit', 'internal');
create type public.requirement_basis as enum ('official', 'internal');
create type public.document_status as enum ('pending_review', 'verified', 'rejected', 'superseded');
create type public.run_status as enum ('running', 'succeeded', 'failed');
create type public.confidence_level as enum ('high', 'medium', 'low');
create type public.field_review as enum ('pending', 'accepted', 'corrected', 'rejected');
create type public.finding_severity as enum ('info', 'warning', 'blocker');
create type public.finding_source as enum ('rule', 'model');
create type public.finding_status as enum ('open', 'confirmed', 'dismissed');
create type public.task_status as enum ('open', 'in_progress', 'blocked', 'done', 'cancelled');
create type public.intake_status as enum
  ('paused', 'reopening_announced', 'observed_open', 'observed_closed', 'closed');
create type public.benchmark_method as enum ('manual', 'assisted');

-- ---------------------------------------------------------------------------
-- Tenancy and people
-- ---------------------------------------------------------------------------

create table public.organisations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 2 and 120),
  inactivity_threshold_days int not null default 7 check (inactivity_threshold_days between 1 and 90),
  created_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete restrict,
  org_id uuid not null references public.organisations (id) on delete restrict,
  full_name text not null check (length(trim(full_name)) between 2 and 120),
  email text not null,
  role public.staff_role not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (org_id, id)
);

-- ---------------------------------------------------------------------------
-- Reference data and versioned scheme configuration
-- ---------------------------------------------------------------------------

create table public.utilities (
  code text primary key,
  name text not null,
  service_area text not null,
  rule_refs text[] not null default '{}'
);

create table public.document_types (
  code text primary key,
  label text not null,
  ai_extraction boolean not null default false,
  field_can_upload boolean not null default false
);

create table public.schemes (
  code text primary key,
  name text not null
);

create table public.scheme_versions (
  id uuid primary key default gen_random_uuid(),
  scheme_code text not null references public.schemes (code),
  version int not null check (version > 0),
  effective_from date not null,
  source_note text not null,
  is_published boolean not null default false,
  unique (scheme_code, version)
);

create table public.scheme_stages (
  id uuid primary key default gen_random_uuid(),
  scheme_version_id uuid not null references public.scheme_versions (id),
  code text not null,
  label text not null,
  position int not null,
  actor public.stage_actor not null,
  -- Official stages describe something that happened outside SuryaFlow and need evidence.
  is_official boolean not null,
  is_skippable boolean not null default false,
  -- Deadline for reaching this stage, counted from when due_from_stage was reached.
  due_from_stage text,
  official_due_days int check (official_due_days > 0),
  official_due_non_loan_only boolean not null default false,
  internal_due_days int check (internal_due_days > 0),
  deadline_note text,
  rule_refs text[] not null default '{}',
  unique (scheme_version_id, code),
  unique (scheme_version_id, position),
  unique (scheme_version_id, id),
  foreign key (scheme_version_id, due_from_stage) references public.scheme_stages (scheme_version_id, code),
  check ((official_due_days is null and internal_due_days is null) or due_from_stage is not null)
);

create table public.scheme_document_requirements (
  id uuid primary key default gen_random_uuid(),
  scheme_version_id uuid not null references public.scheme_versions (id),
  document_type text not null references public.document_types (code),
  -- The document must be verified before this stage can be reached.
  required_for_stage text not null,
  basis public.requirement_basis not null,
  note text,
  rule_refs text[] not null default '{}',
  unique (scheme_version_id, document_type),
  foreign key (scheme_version_id, required_for_stage) references public.scheme_stages (scheme_version_id, code)
);

-- Whether a scheme accepts new applications, as recorded by staff. An announcement and an
-- observed open portal are different rows; the app never derives one from the other.
create table public.scheme_intake_status (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organisations (id),
  scheme_code text not null references public.schemes (code),
  status public.intake_status not null,
  effective_on date not null,
  source_title text not null,
  source_url text check (source_url is null or source_url ~ '^https://'),
  is_primary_source boolean not null,
  note text,
  recorded_by uuid,
  recorded_at timestamptz not null default now(),
  foreign key (org_id, recorded_by) references public.profiles (org_id, id)
);

-- ---------------------------------------------------------------------------
-- Customers and applications
-- ---------------------------------------------------------------------------

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organisations (id),
  full_name text not null check (length(trim(full_name)) between 2 and 160),
  phone text not null check (phone ~ '^[6-9][0-9]{9}$'),
  email text,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, id),
  foreign key (org_id, created_by) references public.profiles (org_id, id)
);
create index customers_search_idx on public.customers (org_id, lower(full_name));
create index customers_phone_idx on public.customers (org_id, phone);

create table public.applications (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organisations (id),
  reference_no bigint generated always as identity,
  customer_id uuid not null,
  scheme_version_id uuid not null references public.scheme_versions (id),
  current_stage_id uuid not null,
  status public.application_status not null default 'open',
  utility_code text not null references public.utilities (code),
  consumer_number text not null check (consumer_number ~ '^[0-9A-Za-z/-]{4,20}$'),
  portal_application_no text,
  site_address text not null check (length(trim(site_address)) between 5 and 400),
  site_city text not null,
  site_pincode text not null check (site_pincode ~ '^[1-9][0-9]{5}$'),
  capacity_kwp numeric(6, 2) not null check (capacity_kwp > 0 and capacity_kwp <= 1000),
  financing public.financing_type not null default 'self',
  owner_id uuid not null,
  -- Moved only by real progress: a stage event, a verified document or a completed task.
  last_progress_at timestamptz not null default now(),
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, id),
  unique (reference_no),
  foreign key (org_id, customer_id) references public.customers (org_id, id),
  foreign key (org_id, owner_id) references public.profiles (org_id, id),
  foreign key (org_id, created_by) references public.profiles (org_id, id),
  -- The current stage must belong to the version this application is pinned to.
  foreign key (scheme_version_id, current_stage_id) references public.scheme_stages (scheme_version_id, id)
);
-- One live application per electricity connection per installer.
create unique index applications_live_connection_idx
  on public.applications (org_id, utility_code, upper(consumer_number))
  where status in ('open', 'on_hold');
create index applications_queue_idx on public.applications (org_id, status, last_progress_at);
create index applications_customer_idx on public.applications (org_id, customer_id);

-- ---------------------------------------------------------------------------
-- Tasks
-- ---------------------------------------------------------------------------

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organisations (id),
  application_id uuid not null,
  title text not null check (length(trim(title)) between 3 and 160),
  instructions text,
  is_field_task boolean not null default false,
  assignee_id uuid,
  due_on date,
  status public.task_status not null default 'open',
  completion_note text,
  completed_at timestamptz,
  completed_by uuid,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, id),
  foreign key (org_id, application_id) references public.applications (org_id, id),
  foreign key (org_id, assignee_id) references public.profiles (org_id, id),
  foreign key (org_id, completed_by) references public.profiles (org_id, id),
  foreign key (org_id, created_by) references public.profiles (org_id, id),
  check ((status = 'done') = (completed_at is not null and completed_by is not null))
);
create index tasks_assignee_idx on public.tasks (org_id, assignee_id, status, due_on);
create index tasks_application_idx on public.tasks (org_id, application_id);

-- ---------------------------------------------------------------------------
-- Documents, extraction and review
-- ---------------------------------------------------------------------------

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organisations (id),
  application_id uuid not null,
  task_id uuid,
  document_type text not null references public.document_types (code),
  storage_path text not null unique,
  original_name text not null,
  mime_type text not null check (mime_type in ('application/pdf', 'image/jpeg', 'image/png', 'image/webp')),
  size_bytes int not null check (size_bytes > 0 and size_bytes <= 10485760),
  sha256 text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  status public.document_status not null default 'pending_review',
  supersedes_id uuid,
  uploaded_by uuid not null,
  uploaded_at timestamptz not null default now(),
  reviewed_by uuid,
  reviewed_at timestamptz,
  rejection_reason text,
  unique (org_id, id),
  foreign key (org_id, application_id) references public.applications (org_id, id),
  foreign key (org_id, task_id) references public.tasks (org_id, id),
  foreign key (org_id, supersedes_id) references public.documents (org_id, id),
  foreign key (org_id, uploaded_by) references public.profiles (org_id, id),
  foreign key (org_id, reviewed_by) references public.profiles (org_id, id),
  -- Only a named person can verify or reject a document.
  check (status not in ('verified', 'rejected') or (reviewed_by is not null and reviewed_at is not null)),
  check (status <> 'rejected' or length(trim(rejection_reason)) > 0)
);
create index documents_application_idx on public.documents (org_id, application_id, document_type);
create unique index documents_same_file_idx on public.documents (org_id, application_id, sha256)
  where status <> 'superseded';

-- One row per model call. This is the AI trace and the source for cost and latency figures.
create table public.extraction_runs (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organisations (id),
  document_id uuid not null,
  status public.run_status not null default 'running',
  provider text not null,
  model text not null,
  prompt_version text not null,
  contract_version text not null,
  detected_type text references public.document_types (code),
  type_confidence public.confidence_level,
  raw_output jsonb,
  input_tokens int,
  output_tokens int,
  cost_usd numeric(10, 6),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  duration_ms int,
  error_code text,
  requested_by uuid,
  unique (org_id, id),
  foreign key (org_id, document_id) references public.documents (org_id, id),
  foreign key (org_id, requested_by) references public.profiles (org_id, id),
  check ((status = 'running') = (finished_at is null)),
  check (status <> 'failed' or error_code is not null)
);
create index extraction_runs_document_idx on public.extraction_runs (org_id, document_id, started_at desc);
create unique index extraction_runs_single_active_idx on public.extraction_runs (document_id) where status = 'running';

create table public.extracted_fields (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organisations (id),
  run_id uuid not null,
  document_id uuid not null,
  field_key text not null,
  ai_value text,
  confidence public.confidence_level not null,
  evidence text,
  page int check (page > 0),
  review public.field_review not null default 'pending',
  final_value text,
  reviewed_by uuid,
  reviewed_at timestamptz,
  unique (run_id, field_key),
  foreign key (org_id, run_id) references public.extraction_runs (org_id, id),
  foreign key (org_id, document_id) references public.documents (org_id, id),
  foreign key (org_id, reviewed_by) references public.profiles (org_id, id),
  check ((review = 'pending') = (reviewed_by is null))
);
create index extracted_fields_document_idx on public.extracted_fields (org_id, document_id);

create table public.findings (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organisations (id),
  application_id uuid not null,
  document_id uuid not null,
  related_document_id uuid,
  run_id uuid,
  source public.finding_source not null,
  code text not null,
  severity public.finding_severity not null,
  message text not null,
  details jsonb not null default '{}',
  status public.finding_status not null default 'open',
  resolution_note text,
  resolved_by uuid,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (org_id, application_id) references public.applications (org_id, id),
  foreign key (org_id, document_id) references public.documents (org_id, id),
  foreign key (org_id, related_document_id) references public.documents (org_id, id),
  foreign key (org_id, run_id) references public.extraction_runs (org_id, id),
  foreign key (org_id, resolved_by) references public.profiles (org_id, id),
  check ((status = 'open') = (resolved_by is null)),
  check (status <> 'dismissed' or length(trim(resolution_note)) > 0)
);
create index findings_application_idx on public.findings (org_id, application_id, status);

-- ---------------------------------------------------------------------------
-- Stage history and audit
-- ---------------------------------------------------------------------------

create table public.stage_events (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organisations (id),
  application_id uuid not null,
  kind public.stage_event_kind not null,
  from_stage_id uuid references public.scheme_stages (id),
  to_stage_id uuid not null references public.scheme_stages (id),
  occurred_on date not null,
  source public.stage_source not null,
  evidence_document_id uuid,
  note text,
  recorded_by uuid not null,
  recorded_at timestamptz not null default now(),
  foreign key (org_id, application_id) references public.applications (org_id, id),
  foreign key (org_id, evidence_document_id) references public.documents (org_id, id),
  foreign key (org_id, recorded_by) references public.profiles (org_id, id),
  check (kind = 'advance' or length(trim(note)) > 0)
);
create index stage_events_application_idx on public.stage_events (org_id, application_id, recorded_at desc);

create table public.audit_log (
  id bigint generated always as identity primary key,
  org_id uuid not null references public.organisations (id),
  -- Null actor means the server acted (for example, storing an extraction result).
  actor_id uuid,
  action text not null,
  entity text not null,
  entity_id uuid not null,
  application_id uuid,
  before jsonb,
  after jsonb,
  at timestamptz not null default now()
);
create index audit_log_application_idx on public.audit_log (org_id, application_id, at desc);

-- ---------------------------------------------------------------------------
-- Benchmark
-- ---------------------------------------------------------------------------

create table public.benchmark_trials (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organisations (id),
  dataset_version text not null,
  case_code text not null,
  method public.benchmark_method not null,
  participant text not null,
  familiarity text not null,
  sequence_no int not null check (sequence_no > 0),
  started_at timestamptz not null,
  finished_at timestamptz not null,
  human_ms int not null check (human_ms >= 0),
  ai_ms int not null default 0 check (ai_ms >= 0),
  cost_usd numeric(10, 6),
  model text,
  prompt_version text,
  submitted jsonb not null,
  recorded_by uuid not null,
  foreign key (org_id, recorded_by) references public.profiles (org_id, id),
  check (finished_at >= started_at),
  check (method = 'assisted' or (ai_ms = 0 and model is null))
);
