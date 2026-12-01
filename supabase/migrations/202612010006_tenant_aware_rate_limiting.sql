-- Tenant-aware sliding-window rate limiting.
-- Authenticated organization requests are checked against organization_members.
-- IP-scoped requests are restricted to server-side service-role callers.

create extension if not exists pg_cron with schema pg_catalog;

create table public.rate_limit_events (
  id bigint generated always as identity primary key,
  scope_type text not null check (scope_type in ('org', 'ip')),
  scope_key text not null check (length(scope_key) between 1 and 200),
  bucket text not null check (bucket ~ '^[a-z][a-z0-9:_-]{0,63}$'),
  occurred_at timestamptz not null default clock_timestamp()
);

create index rate_limit_events_scope_window_idx
  on public.rate_limit_events (scope_type, scope_key, bucket, occurred_at);

create index rate_limit_events_cleanup_idx
  on public.rate_limit_events (occurred_at);

alter table public.rate_limit_events enable row level security;
revoke all on public.rate_limit_events from public, anon, authenticated, service_role;

create or replace function public.enforce_rate_limit(
  p_scope_type text,
  p_scope_key text,
  p_bucket text,
  p_limit integer,
  p_window_seconds integer
)
returns table (
  allowed boolean,
  remaining integer,
  retry_after_seconds integer
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_now timestamptz := clock_timestamp();
  v_window_start timestamptz;
  v_count integer;
  v_oldest timestamptz;
  v_retry_after integer := 0;
begin
  if p_scope_type is null or p_scope_type not in ('org', 'ip')
     or p_scope_key is null
     or length(p_scope_key) not between 1 and 200
     or p_bucket is null
     or p_bucket !~ '^[a-z][a-z0-9:_-]{0,63}
    if auth.uid() is null or not exists (
      select 1
      from public.organization_members m
      where m.organization_id = p_scope_key::uuid
        and m.user_id = auth.uid()
        and m.status = 'active'
    ) then
      raise exception 'Organization membership required' using errcode = '42501';
    end if;
  elsif coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'IP rate limits require a trusted server caller' using errcode = '42501';
  end if;

  -- Serialize requests for the same scope/bucket so concurrent calls cannot
  -- all pass based on the same stale count. Hash collisions only add contention.
  perform pg_advisory_xact_lock(
    hashtextextended(p_scope_type || ':' || p_scope_key || ':' || p_bucket, 0)
  );

  v_window_start := v_now - make_interval(secs => p_window_seconds);

  select count(*)::integer, min(e.occurred_at)
    into v_count, v_oldest
  from public.rate_limit_events e
  where e.scope_type = p_scope_type
    and e.scope_key = p_scope_key
    and e.bucket = p_bucket
    and e.occurred_at > v_window_start;

  if v_count >= p_limit then
    v_retry_after := greatest(
      1,
      ceil(extract(epoch from (v_oldest + make_interval(secs => p_window_seconds) - v_now)))::integer
    );
    return query select false, 0, v_retry_after;
    return;
  end if;

  insert into public.rate_limit_events (scope_type, scope_key, bucket, occurred_at)
  values (p_scope_type, p_scope_key, p_bucket, v_now);

  return query select true, greatest(0, p_limit - v_count - 1), 0;
end;
$$;

revoke all on function public.enforce_rate_limit(text, text, text, integer, integer)
  from public, anon;
grant execute on function public.enforce_rate_limit(text, text, text, integer, integer)
  to authenticated, service_role;

-- Bounded cleanup avoids a single unbounded delete on a busy installation.
create or replace function public.cleanup_rate_limit_events()
returns bigint
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_deleted bigint;
begin
  with expired as (
    select id
    from public.rate_limit_events
    where occurred_at < clock_timestamp() - interval '24 hours'
    order by occurred_at
    limit 10000
  )
  delete from public.rate_limit_events e
  using expired
  where e.id = expired.id;

  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$$;

revoke all on function public.cleanup_rate_limit_events() from public, anon, authenticated, service_role;
grant execute on function public.cleanup_rate_limit_events() to postgres;

select cron.schedule(
  'opsflow-rate-limit-events-cleanup',
  '*/10 * * * *',
  'select public.cleanup_rate_limit_events();'
);

     or p_limit is null or p_window_seconds is null then
    raise exception 'Invalid rate limit parameters' using errcode = '22023';
  end if;

  -- Do not let an authenticated caller raise its own quota by invoking the RPC
  -- directly with a larger limit or a custom bucket.
  if p_scope_type = 'org' then
    if (p_bucket, p_limit, p_window_seconds) not in (
      ('api', 100, 60),
      ('ai', 10, 60),
      ('webhook', 60, 60)
    ) then
      raise exception 'Unsupported organization rate limit policy' using errcode = '22023';
    end if;
  elsif (p_bucket, p_limit, p_window_seconds) not in (('auth', 10, 60)) then
    raise exception 'Unsupported IP rate limit policy' using errcode = '22023';
  end if;

  if p_limit < 1 or p_limit > 10000 or p_window_seconds < 1 or p_window_seconds > 86400 then
    raise exception 'Invalid rate limit parameters' using errcode = '22023';
  end if;

  if p_scope_type = 'org' then
    if p_scope_key !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}
    if auth.uid() is null or not exists (
      select 1
      from public.organization_members m
      where m.organization_id = p_scope_key::uuid
        and m.user_id = auth.uid()
        and m.status = 'active'
    ) then
      raise exception 'Organization membership required' using errcode = '42501';
    end if;
  elsif coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'IP rate limits require a trusted server caller' using errcode = '42501';
  end if;

  -- Serialize requests for the same scope/bucket so concurrent calls cannot
  -- all pass based on the same stale count. Hash collisions only add contention.
  perform pg_advisory_xact_lock(
    hashtextextended(p_scope_type || ':' || p_scope_key || ':' || p_bucket, 0)
  );

  v_window_start := v_now - make_interval(secs => p_window_seconds);

  select count(*)::integer, min(e.occurred_at)
    into v_count, v_oldest
  from public.rate_limit_events e
  where e.scope_type = p_scope_type
    and e.scope_key = p_scope_key
    and e.bucket = p_bucket
    and e.occurred_at > v_window_start;

  if v_count >= p_limit then
    v_retry_after := greatest(
      1,
      ceil(extract(epoch from (v_oldest + make_interval(secs => p_window_seconds) - v_now)))::integer
    );
    return query select false, 0, v_retry_after;
    return;
  end if;

  insert into public.rate_limit_events (scope_type, scope_key, bucket, occurred_at)
  values (p_scope_type, p_scope_key, p_bucket, v_now);

  return query select true, greatest(0, p_limit - v_count - 1), 0;
end;
$$;

revoke all on function public.enforce_rate_limit(text, text, text, integer, integer)
  from public, anon;
grant execute on function public.enforce_rate_limit(text, text, text, integer, integer)
  to authenticated, service_role;

-- Bounded cleanup avoids a single unbounded delete on a busy installation.
create or replace function public.cleanup_rate_limit_events()
returns bigint
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_deleted bigint;
begin
  with expired as (
    select id
    from public.rate_limit_events
    where occurred_at < clock_timestamp() - interval '24 hours'
    order by occurred_at
    limit 10000
  )
  delete from public.rate_limit_events e
  using expired
  where e.id = expired.id;

  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$$;

revoke all on function public.cleanup_rate_limit_events() from public, anon, authenticated, service_role;
grant execute on function public.cleanup_rate_limit_events() to postgres;

select cron.schedule(
  'opsflow-rate-limit-events-cleanup',
  '*/10 * * * *',
  'select public.cleanup_rate_limit_events();'
);
 then
      raise exception 'Invalid organization identifier' using errcode = '22023';
    end if
    if auth.uid() is null or not exists (
      select 1
      from public.organization_members m
      where m.organization_id = p_scope_key::uuid
        and m.user_id = auth.uid()
        and m.status = 'active'
    ) then
      raise exception 'Organization membership required' using errcode = '42501';
    end if;
  elsif coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'IP rate limits require a trusted server caller' using errcode = '42501';
  end if;

  -- Serialize requests for the same scope/bucket so concurrent calls cannot
  -- all pass based on the same stale count. Hash collisions only add contention.
  perform pg_advisory_xact_lock(
    hashtextextended(p_scope_type || ':' || p_scope_key || ':' || p_bucket, 0)
  );

  v_window_start := v_now - make_interval(secs => p_window_seconds);

  select count(*)::integer, min(e.occurred_at)
    into v_count, v_oldest
  from public.rate_limit_events e
  where e.scope_type = p_scope_type
    and e.scope_key = p_scope_key
    and e.bucket = p_bucket
    and e.occurred_at > v_window_start;

  if v_count >= p_limit then
    v_retry_after := greatest(
      1,
      ceil(extract(epoch from (v_oldest + make_interval(secs => p_window_seconds) - v_now)))::integer
    );
    return query select false, 0, v_retry_after;
    return;
  end if;

  insert into public.rate_limit_events (scope_type, scope_key, bucket, occurred_at)
  values (p_scope_type, p_scope_key, p_bucket, v_now);

  return query select true, greatest(0, p_limit - v_count - 1), 0;
end;
$$;

revoke all on function public.enforce_rate_limit(text, text, text, integer, integer)
  from public, anon;
grant execute on function public.enforce_rate_limit(text, text, text, integer, integer)
  to authenticated, service_role;

-- Bounded cleanup avoids a single unbounded delete on a busy installation.
create or replace function public.cleanup_rate_limit_events()
returns bigint
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_deleted bigint;
begin
  with expired as (
    select id
    from public.rate_limit_events
    where occurred_at < clock_timestamp() - interval '24 hours'
    order by occurred_at
    limit 10000
  )
  delete from public.rate_limit_events e
  using expired
  where e.id = expired.id;

  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$$;

revoke all on function public.cleanup_rate_limit_events() from public, anon, authenticated, service_role;
grant execute on function public.cleanup_rate_limit_events() to postgres;

select cron.schedule(
  'opsflow-rate-limit-events-cleanup',
  '*/10 * * * *',
  'select public.cleanup_rate_limit_events();'
);
