create table if not exists public.bridges_shipments (order_id uuid primary key references public.bridges_orders(id), stage text not null default 'draft', quote jsonb, package jsonb, provider_id uuid unique, tracking text, provider_status text, updated_at timestamptz not null default now(), error text);
alter table public.bridges_shipments enable row level security;
revoke all on public.bridges_shipments from public,anon,authenticated;
grant select,insert,update on public.bridges_shipments to service_role;
