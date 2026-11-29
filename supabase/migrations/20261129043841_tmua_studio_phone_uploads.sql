-- Temporary, service-only handoff from a phone to an authenticated working pad.
create table public.tmua_studio_phone_uploads (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  pad_key text not null check (pad_key ~ '^[0-9a-f]{64}$'),
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  state text not null default 'waiting' check (state in ('waiting', 'uploaded', 'received')),
  image text check (octet_length(image) <= 3600000 and image like 'data:image/jpeg;base64,%'),
  image_hash text check (image_hash ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  unique (user_id, pad_key),
  check ((state = 'waiting' and image is null and image_hash is null)
      or (state = 'uploaded' and image is not null and image_hash is not null)
      or (state = 'received' and image is null and image_hash is not null))
);
create index tmua_studio_phone_uploads_expiry_idx on public.tmua_studio_phone_uploads (expires_at);
alter table public.tmua_studio_phone_uploads enable row level security;
revoke all on public.tmua_studio_phone_uploads from public, anon, authenticated;
grant select, insert, update, delete on public.tmua_studio_phone_uploads to service_role;
comment on table public.tmua_studio_phone_uploads is '15-minute, one-photo capabilities. Tokens are hashed; photos are removed on desktop receipt. No client Data API access.';

-- pg_cron is already installed on the portal. Unclaimed photos expire even if
-- neither browser comes back; completed receipts contain no photo.
select cron.schedule('tmua-studio-phone-upload-cleanup', '*/5 * * * *',
  $$delete from public.tmua_studio_phone_uploads where expires_at <= now()$$);
