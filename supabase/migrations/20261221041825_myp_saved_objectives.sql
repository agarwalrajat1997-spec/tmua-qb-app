create table public.myp_saved_objectives (
  user_id uuid not null references auth.users(id) on delete cascade,
  objective_id text not null references public.myp_objectives(id),
  primary key(user_id,objective_id)
);
create index myp_saved_objective_id on public.myp_saved_objectives(objective_id);
alter table public.myp_saved_objectives enable row level security;
revoke all on public.myp_saved_objectives from public, anon, authenticated, service_role;
grant select, insert, delete on public.myp_saved_objectives to service_role;
