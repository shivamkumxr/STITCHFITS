-- =====================================================================
-- FASHN VTON v1.5 tracking & successful-only daily usage counting (corrected)
-- Runs AFTER stitchfits_phase2_fixed.sql.
-- Tags: [V-n] = issue numbers from the review.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. try_on_jobs: consent, generation params, completion time
-- ---------------------------------------------------------------------
-- [V-5] consent_accepted defaulted to TRUE, so a client that "forgot" the field
-- was recorded as having consented. Default is now false and the insert policy
-- below requires an explicit true. (Pre-existing rows become false = "not recorded".)
alter table public.try_on_jobs
  add column if not exists consent_accepted boolean not null default false,
  add column if not exists generation_params jsonb not null default '{}'::jsonb,
  add column if not exists completed_at timestamptz;

-- [V-6] generation_params is client-influenced: must be a small JSON object.
-- The worker must still WHITELIST keys before calling FASHN (never forward as-is).
alter table public.try_on_jobs
  drop constraint if exists try_on_jobs_generation_params_valid;
alter table public.try_on_jobs
  add constraint try_on_jobs_generation_params_valid
  check (jsonb_typeof(generation_params) = 'object' and pg_column_size(generation_params) <= 4096);

-- [V-5][V-6] Re-create client insert policy with the new columns locked down.
drop policy if exists "Users can insert own try-on jobs" on public.try_on_jobs;
create policy "Users can insert own try-on jobs"
on public.try_on_jobs
for insert
to authenticated
with check (
  auth.uid() = user_id
  and consent_accepted = true
  and status = 'pending'
  and priority = 10
  and result_image_url is null
  and result_public_id is null
  and error_message is null
  and provider_name is null
  and provider_job_id is null
  and completed_at is null
);

-- ---------------------------------------------------------------------
-- 2. vton_usage: per-day, successful-only counting
-- ---------------------------------------------------------------------
alter table public.vton_usage
  add column if not exists generation_date date not null default ((now() at time zone 'utc')::date),
  add column if not exists successful_generations integer not null default 1
    check (successful_generations >= 1);

-- [V-2] ADD COLUMN stamped EVERY existing row with the migration day, which would
-- make all historical usage count as "today". Backfill from the real timestamp.
update public.vton_usage
set generation_date = (created_at at time zone 'utc')::date;

-- [V-3] The old trigger logged a usage row at job CREATION. Those rows exist for
-- pending / processing / failed jobs and would (a) keep consuming quota and
-- (b) double-count once the job completes. Keep rows for completed jobs
-- (and orphaned rows whose job was deleted); remove the rest.
-- NOTE: this deletes data (only non-completed usage rows). Idempotent on re-run.
delete from public.vton_usage u
using public.try_on_jobs j
where u.job_id = j.id
  and j.status <> 'completed';

-- [V-3] At most ONE usage row per job => completing / re-completing the same job
-- can never count twice. Partial because job_id becomes NULL when a job is deleted.
create unique index if not exists vton_usage_job_unique_idx
  on public.vton_usage(job_id)
  where job_id is not null;

create index if not exists vton_usage_user_day_idx
  on public.vton_usage(user_id, generation_date desc);

-- ---------------------------------------------------------------------
-- 3. Replace creation-time trigger: failed/timeout/blocked jobs never consume quota
-- ---------------------------------------------------------------------
drop trigger if exists on_try_on_created on public.try_on_jobs;
drop function if exists public.log_vton_usage();

-- [V-1] The original was a BEFORE trigger inserting vton_usage(job_id = new.id).
-- In a BEFORE INSERT the job row does not exist yet => FK violation. Split in two:
--   BEFORE: stamp completed_at (modifies NEW, so it must be BEFORE)
--   AFTER : write the usage row (job row exists, FK is satisfied)

create or replace function public.set_try_on_completed_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.completed_at := coalesce(new.completed_at, now());
  return new;
end;
$$;

drop trigger if exists on_try_on_completed_stamp on public.try_on_jobs;
create trigger on_try_on_completed_stamp
before insert or update on public.try_on_jobs
for each row
when (new.status = 'completed')
execute function public.set_try_on_completed_at();

create or replace function public.log_vton_usage_on_complete()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Usage day = UTC day the job COMPLETED. Idempotent via the unique index.
  insert into public.vton_usage (user_id, job_id, generation_date, successful_generations)
  values (
    new.user_id,
    new.id,
    (coalesce(new.completed_at, now()) at time zone 'utc')::date,
    1
  )
  on conflict (job_id) where job_id is not null do nothing;

  return null; -- AFTER trigger: return value is ignored
end;
$$;

drop trigger if exists on_try_on_completed on public.try_on_jobs;
create trigger on_try_on_completed
after insert or update on public.try_on_jobs
for each row
when (new.status = 'completed')
execute function public.log_vton_usage_on_complete();

-- ---------------------------------------------------------------------
-- 4. OPTIONAL (recommended): one active job per user
-- Quota is now counted on COMPLETION, so a user could queue many jobs at once,
-- all pass the "used < limit" check, and all complete (provider cost + quota
-- bypass). A partial unique index serialises it at the DB level.
-- Requires the worker to fail stale pending/processing jobs (timeouts),
-- otherwise a stuck job blocks that user. Skip it if Pro users need parallel jobs.
-- ---------------------------------------------------------------------
-- create unique index if not exists try_on_jobs_one_active_per_user_idx
--   on public.try_on_jobs(user_id)
--   where status in ('pending', 'processing');

-- ---------------------------------------------------------------------
-- Quota query reference (server side):
--   select coalesce(sum(successful_generations), 0)
--   from public.vton_usage
--   where user_id = $1
--     and generation_date = (now() at time zone 'utc')::date;
-- ---------------------------------------------------------------------