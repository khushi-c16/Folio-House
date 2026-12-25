create table profiles (id uuid primary key default gen_random_uuid(), owner uuid not null default auth.uid() references auth.users on delete cascade,
  is_self boolean not null default false, data jsonb not null default '{}', created_at timestamptz default now());
create unique index one_self on profiles(owner) where is_self;
create table projects (id uuid primary key default gen_random_uuid(), owner uuid not null default auth.uid() references auth.users on delete cascade,
  data jsonb not null default '{}', created_at timestamptz default now());
create table files (id uuid primary key default gen_random_uuid(), owner uuid not null default auth.uid() references auth.users on delete cascade,
  profile_id uuid references profiles on delete cascade, project_id uuid references projects on delete cascade,
  category text not null, name text not null, path text not null unique, type text not null, size bigint not null, created_at timestamptz default now());

alter table profiles enable row level security;
alter table projects enable row level security;
alter table files enable row level security;
create policy own on profiles for all to authenticated using (owner = auth.uid()) with check (owner = auth.uid());
create policy own on projects for all to authenticated using (owner = auth.uid()) with check (owner = auth.uid());
create policy own on files for all to authenticated using (owner = auth.uid()) with check (owner = auth.uid());

-- private bucket, 50 MB per file
insert into storage.buckets (id, name, public, file_size_limit) values ('library', 'library', false, 52428800);
create policy own_library on storage.objects for all to authenticated
  using (bucket_id = 'library' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'library' and (storage.foldername(name))[1] = auth.uid()::text);
