create table public.myp_mock_papers (
  id text primary key check(id ~ '^[A-Z0-9-]{4,48}$'),
  course text not null check(course in ('MS','ME','PHY','CHE','BIO','INT')),
  title text not null check(length(title) between 3 and 100),
  minutes smallint not null default 120 check(minutes between 1 and 180),
  body jsonb not null check(jsonb_typeof(body)='array' and jsonb_array_length(body) = 3),
  scheme jsonb not null check(jsonb_typeof(scheme)='object' and scheme <> '{}'::jsonb),
  status text not null default 'review' check(status in ('review','published','retired')),
  reviewed_by text,
  created_at timestamptz not null default now(),
  check(status='review' or nullif(btrim(reviewed_by),'') is not null)
);
create index myp_mock_course on public.myp_mock_papers(course,id) where status='published';
create function public.myp_lock_paper() returns trigger language plpgsql set search_path='' as $$
begin
  if old.status <> 'review' and (new.status='review' or (to_jsonb(new)-'status') is distinct from (to_jsonb(old)-'status')) then
    raise exception 'Retire the paper and use a new ID for a revision';
  end if;
  return new;
end $$;
revoke all on function public.myp_lock_paper() from public,anon,authenticated;
create trigger myp_freeze_paper before update on public.myp_mock_papers for each row execute function public.myp_lock_paper();

create table public.myp_mock_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  paper_id text not null references public.myp_mock_papers(id),
  started_at timestamptz not null default now(),
  submitted_at timestamptz,
  scores jsonb check(scores is null or (submitted_at is not null and jsonb_typeof(scores)='object'))
);
create unique index myp_mock_open on public.myp_mock_sessions(user_id,paper_id) where submitted_at is null;
create index myp_mock_history on public.myp_mock_sessions(user_id,paper_id,started_at desc);
create index myp_mock_paper_lookup on public.myp_mock_sessions(paper_id);
alter table public.myp_mock_papers enable row level security;
alter table public.myp_mock_sessions enable row level security;
revoke all on public.myp_mock_papers,public.myp_mock_sessions from public,anon,authenticated,service_role;
grant select on public.myp_mock_papers to service_role;
grant select,insert(user_id,paper_id),update(submitted_at,scores) on public.myp_mock_sessions to service_role;
