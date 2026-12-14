create table if not exists public.bridges_seo_documents (
 kind text not null check(kind in ('article','override','geo','audit')),
 id text not null check(length(id) between 1 and 210),
 data jsonb not null check(jsonb_typeof(data)='object'),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 primary key(kind,id)
);
alter table public.bridges_seo_documents enable row level security;
revoke all on public.bridges_seo_documents from public, anon, authenticated;
grant select, insert, update, delete on public.bridges_seo_documents to service_role;
create index if not exists bridges_seo_documents_updated_idx on public.bridges_seo_documents(kind,updated_at desc);
