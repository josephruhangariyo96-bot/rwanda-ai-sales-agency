alter table public.crypto_ai_generation_runs
  add column if not exists task_date date not null default ((now() at time zone 'utc')::date);

create unique index if not exists crypto_ai_generation_runs_task_date_uidx
  on public.crypto_ai_generation_runs (task_name, task_date);

create or replace function public.start_crypto_ai_generation_run(
  p_task_name text,
  p_model text
)
returns table(run_id uuid, should_run boolean)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_date date := (now() at time zone 'utc')::date;
  v_run public.crypto_ai_generation_runs%rowtype;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'service_role_required' using errcode = '42501';
  end if;
  if p_task_name is null or length(trim(p_task_name)) = 0 or length(p_task_name) > 120 then
    raise exception 'invalid_task_name' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtext(p_task_name), v_date - date '2000-01-01');

  select * into v_run
  from public.crypto_ai_generation_runs
  where task_name = p_task_name and task_date = v_date
  for update;

  if found and v_run.status = 'completed' then
    return query select v_run.id, false;
    return;
  end if;

  if found then
    update public.crypto_ai_generation_runs
      set status = 'running',
          model = p_model,
          assets_synced = 0,
          summaries_generated = 0,
          error_message = null,
          started_at = now(),
          finished_at = null
    where id = v_run.id
    returning * into v_run;
  else
    insert into public.crypto_ai_generation_runs(task_name, task_date, status, model)
      values (p_task_name, v_date, 'running', p_model)
      returning * into v_run;
  end if;

  return query select v_run.id, true;
end;
$$;

revoke all on function public.start_crypto_ai_generation_run(text, text) from public, anon, authenticated;
grant execute on function public.start_crypto_ai_generation_run(text, text) to service_role;
