-- Additive migration for FASHN VTON v1.5 tracking & successful-only daily usage counting.
-- Reuses existing public.try_on_jobs and public.vton_usage without creating duplicate tables.

alter table public.try_on_jobs
  add column if not exists consent_accepted boolean not null default true,
  add column if not exists generation_params jsonb not null default '{}'::jsonb,
  add column if not exists completed_at timestamptz;

alter table public.vton_usage
  add column if not exists generation_date date not null default ((now() at time zone 'utc')::date),
  add column if not exists successful_generations integer not null default 1;

create index if not exists vton_usage_user_day_idx
  on public.vton_usage(user_id, generation_date desc);

-- Replace creation-time trigger so failed/timeout/quota-blocked jobs NEVER consume daily quota.
drop trigger if exists on_try_on_created on public.try_on_jobs;

create or replace function public.log_vton_usage_on_complete()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status = 'completed' and (tg_op = 'INSERT' or old.status is distinct from 'completed') then
    new.completed_at = coalesce(new.completed_at, now());
    insert into public.vton_usage (user_id, job_id, generation_date, successful_generations)
    values (new.user_id, new.id, (now() at time zone 'utc')::date, 1);
  end if;
  return new;
end;
$$;

drop trigger if exists on_try_on_completed on public.try_on_jobs;

create trigger on_try_on_completed
before insert or update on public.try_on_jobs
for each row
execute function public.log_vton_usage_on_complete();
