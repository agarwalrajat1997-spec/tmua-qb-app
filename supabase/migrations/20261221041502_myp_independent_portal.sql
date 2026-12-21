-- Independent MYP membership and question bank. Access only via verified server requests.
create table public.myp_access (
  email text primary key check (email = lower(btrim(email)) and email ~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$'),
  active boolean not null default true,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);
create table public.myp_objectives (
  id text primary key check (id ~ '^(MAT|EXT|PHY|CHE|BIO|INT)[0-9]{2}[.][0-9]{2}$'),
  unit_name text not null check (btrim(unit_name) <> ''),
  topic text not null check (btrim(topic) <> ''),
  objective text not null check (btrim(objective) <> ''),
  sort_order integer unique not null check (sort_order > 0)
);
create table public.myp_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  year smallint not null check (year in (4,5)),
  course text not null check (course in ('MS','ME','PHY','CHE','BIO','INT'))
);
create table public.myp_questions (
  id text primary key check (id ~ '^[A-Za-z0-9][A-Za-z0-9_.-]{1,79}$'),
  objective_id text not null references public.myp_objectives(id),
  title text not null check (char_length(btrim(title)) between 1 and 140),
  level text not null check (level in ('Foundation','Exam Standard','Advanced')),
  criterion text not null check (criterion in ('A','B','C','D')),
  marks smallint not null check (marks between 1 and 25),
  prompt text not null check (char_length(btrim(prompt)) between 1 and 20000),
  options text[],
  correct_index smallint,
  solution text check (char_length(btrim(solution)) between 1 and 20000),
  status text not null default 'draft' check (status in ('draft','review','published','retired')),
  reviewed_by text,
  created_at timestamptz not null default now(),
  constraint myp_valid_choice check (
    (options is null and correct_index is null) or
    (options is not null and array_ndims(options)=1 and array_lower(options,1)=1 and cardinality(options) between 2 and 6
      and array_position(options,null) is null and array_position(options,'') is null
      and correct_index is not null and correct_index between 0 and cardinality(options)-1)
  ),
  constraint myp_reviewed check (status <> 'published' or
    (nullif(btrim(reviewed_by),'') is not null and nullif(btrim(solution),'') is not null))
);
create index myp_questions_by_objective on public.myp_questions(objective_id, status);
create table public.myp_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  question_id text not null references public.myp_questions(id),
  self_marked boolean not null,
  score smallint,
  max_marks smallint not null check (max_marks between 1 and 25),
  attempted_at timestamptz not null default now(),
  check ((self_marked or score is not null) and score between 0 and max_marks)
);
create index myp_attempts_by_user on public.myp_attempts (user_id, question_id, attempted_at desc);
create index myp_attempts_by_question on public.myp_attempts (question_id);
create view public.myp_latest_scores with (security_invoker = true) as
 select distinct on (user_id, question_id) user_id, question_id, score
 from public.myp_attempts where score is not null
 order by user_id, question_id, attempted_at desc, id desc;

alter table public.myp_access enable row level security;
alter table public.myp_objectives enable row level security;
alter table public.myp_profiles enable row level security;
alter table public.myp_questions enable row level security;
alter table public.myp_attempts enable row level security;
revoke all on table public.myp_access, public.myp_objectives, public.myp_profiles,
  public.myp_questions, public.myp_attempts, public.myp_latest_scores from public, anon, authenticated, service_role;
grant select on table public.myp_access, public.myp_objectives, public.myp_questions, public.myp_latest_scores to service_role;
grant select, insert, update on table public.myp_profiles to service_role;
grant select, insert, update(score) on table public.myp_attempts to service_role;

-- A released item can be withdrawn. Corrections get a fresh ID to protect prior scores.
create function public.myp_validate_item() returns trigger language plpgsql security invoker
set search_path = '' as $$
begin
  if tg_op='UPDATE' and old.status in ('published','retired') and
    ((to_jsonb(new)-'status') is distinct from (to_jsonb(old)-'status') or new.status not in ('published','retired')) then
    raise exception 'Retire the old MYP question and give the revision a new ID';
  end if;
  if new.options is not null and (
    select count(distinct btrim(opt)) from unnest(new.options) as opt
    where char_length(btrim(opt)) between 1 and 2000
  ) <> cardinality(new.options) then
    raise exception 'Provide distinct MYP options, each 1 to 2000 characters';
  end if;
  return new;
end $$;
revoke all on function public.myp_validate_item() from public, anon, authenticated, service_role;
create trigger myp_validate_item before insert or update on public.myp_questions
for each row execute function public.myp_validate_item();
