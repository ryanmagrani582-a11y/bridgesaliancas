create table public.bridges_staff (
  user_id uuid primary key references auth.users on delete cascade,
  role text not null check (role in ('administrador','catalogo','atendimento'))
);
create table public.bridges_products (
  slug text primary key,
  data jsonb not null,
  published boolean not null default false,
  updated_at timestamptz not null default now(),
  check (data->>'slug' = slug and (data->>'published')::boolean = published)
);
create table public.bridges_settings (
  id boolean primary key default true check (id),
  data jsonb not null
);
create table public.bridges_orders (
  id uuid primary key default gen_random_uuid(),
  request uuid not null unique,
  token uuid not null unique default gen_random_uuid(),
  code text not null unique,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '30 minutes',
  status text not null default 'Recebido' check (status in ('Recebido','Em produção','Pronto','Enviado','Disponível para retirada','Entregue','Cancelado')),
  payment text not null default 'pending' check (payment in ('pending','approved','rejected','expired','refunded')),
  total integer not null check (total >= 0),
  shipping integer not null check (shipping >= 0),
  production integer not null check (production >= 0),
  transit integer not null check (transit >= 0),
  items jsonb not null,
  customer jsonb not null,
  address jsonb not null,
  payment_url text
);
create table public.bridges_quotes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default ('OR-' || upper(replace(gen_random_uuid()::text,'-',''))),
  created_at timestamptz not null default now(),
  status text not null default 'Novo' check (status in ('Novo','Em atendimento','Proposta enviada','Convertido','Encerrado')),
  details jsonb not null
);
create table public.bridges_events (
  id text primary key,
  order_id uuid not null references public.bridges_orders,
  received_at timestamptz not null default now(),
  payment text not null
);
create table public.bridges_audit (
  id bigint generated always as identity primary key,
  actor uuid references auth.users on delete set null,
  action text not null,
  subject text not null,
  created_at timestamptz not null default now()
);

alter table public.bridges_staff enable row level security;
alter table public.bridges_products enable row level security;
alter table public.bridges_settings enable row level security;
alter table public.bridges_orders enable row level security;
alter table public.bridges_quotes enable row level security;
alter table public.bridges_events enable row level security;
alter table public.bridges_audit enable row level security;
revoke all on public.bridges_staff, public.bridges_products, public.bridges_settings, public.bridges_orders, public.bridges_quotes, public.bridges_events, public.bridges_audit from anon, authenticated;
grant select on public.bridges_products to anon, authenticated;
create policy bridges_public_catalog on public.bridges_products for select to anon, authenticated using (published);
grant select, insert, update, delete on public.bridges_staff, public.bridges_products, public.bridges_settings, public.bridges_orders, public.bridges_quotes, public.bridges_events, public.bridges_audit to service_role;
grant usage, select on sequence public.bridges_audit_id_seq to service_role;

-- Stock is physical quantity. Unpaid orders reserve capacity for 30 minutes.
-- The expiry predicate releases those reservations without a background job.
-- Serialize payment against catalog writes; aggregate quantity per variant.
create function public.bridges_checkout(
  p_request uuid, p_customer jsonb, p_address jsonb, p_items jsonb
) returns public.bridges_orders
language plpgsql security invoker set search_path = '' as $$
declare
  existing public.bridges_orders;
  p record;
  v jsonb;
  l jsonb;
  val jsonb;
  ship jsonb;
  shop jsonb;
  clean_items jsonb := '[]';
  clean_texts jsonb;
  subtotal integer := 0;
  unit_price integer;
  days_making integer := 0;
  count_rings integer;
  order_id uuid := gen_random_uuid();
  variant_qty integer;
  reserved integer;
begin
  perform pg_advisory_xact_lock(hashtextextended('bridges-inventory',0));
  select * into existing from public.bridges_orders where request=p_request;
  if found then
    if existing.customer<>p_customer or existing.address<>p_address
       or (select coalesce(jsonb_agg(item - 'name' - 'sku' - 'metal' - 'width' - 'finish' - 'stones' - 'unit' - 'subtotal' - 'days' - 'image' order by ord),'[]')
             from jsonb_array_elements(existing.items) with ordinality as x(item,ord)) <> p_items
    then raise exception 'Identificador já usado em outro pedido.'; end if;
    return existing;
  end if;
  select data into shop from public.bridges_settings where id;
  if p_address->>'method'='retirada' and coalesce((shop->>'pickup')::boolean,false) then
    ship := '{"price":0,"days":0}';
  elsif p_address->>'method'='entrega' and p_address->>'cep' ~ '^[0-9]{8}$' then
    select value into ship from jsonb_array_elements(shop->'zones') where p_address->>'cep' between value->>'from' and value->>'to' limit 1;
  end if;
  if ship is null then raise exception 'Consulte a entrega para este CEP.'; end if;
  if jsonb_typeof(p_items)<>'array' or jsonb_array_length(p_items) not between 1 and 20 then raise exception 'Revise os itens da sacola.'; end if;
  for l in select value from jsonb_array_elements(p_items) loop
    select data into p from public.bridges_products where slug=l->>'slug' and published;
    if not found or p.data->>'sale'='quote' then raise exception 'Um modelo deixou de estar disponível.'; end if;
    select value into v from jsonb_array_elements(p.data->'variants') where value->>'id'=l->>'variant';
    if v is null then raise exception 'Combinação indisponível.'; end if;
    select sum((item->>'qty')::integer) into variant_qty from jsonb_array_elements(p_items) as x(item)
      where item->>'variant'=l->>'variant' and item->>'slug'=l->>'slug';
    select coalesce(sum((item->>'qty')::integer),0) into reserved
      from public.bridges_orders o cross join lateral jsonb_array_elements(o.items) as x(item)
      where o.payment in ('pending','rejected') and o.status<>'Cancelado' and o.expires_at>now()
        and item->>'variant'=l->>'variant' and item->>'slug'=l->>'slug';
    if (l->>'qty')::integer not between 1 and 10
      or (v->>'stock' is not null and (v->>'stock')::integer<variant_qty+reserved)
    then raise exception 'Quantidade indisponível.'; end if;
    count_rings := case when p.data->>'sale'='pair' then 2 else 1 end;
    if jsonb_array_length(l->'sizes')<>count_rings or jsonb_array_length(l->'inscriptions')<>count_rings
      then raise exception 'Confira os aros e gravações.'; end if;
    for val in select value from jsonb_array_elements(l->'sizes') loop
      if not v->'aros' @> jsonb_build_array(val) then raise exception 'Aro indisponível.'; end if;
    end loop;
    unit_price := (v->>'price')::integer;
    clean_texts := '[]';
    for val in select value from jsonb_array_elements(l->'inscriptions') loop
      if char_length(val #>> '{}')>24 or (val #>> '{}' <> '' and v->>'engraving' is null)
        then raise exception 'Confira as gravações.'; end if;
      if val #>> '{}' <> '' then unit_price := unit_price+(v->>'engraving')::integer; end if;
      clean_texts := clean_texts || jsonb_build_array(val);
    end loop;
    subtotal := subtotal + unit_price*(l->>'qty')::integer;
    days_making := greatest(days_making,(v->>'days')::integer);
    clean_items := clean_items || jsonb_build_array(l || jsonb_build_object(
      'name',p.data->>'name','sku',v->>'sku','metal',v->>'metal','width',v->'width','finish',v->>'finish',
      'stones',v->>'stones','unit',unit_price,'subtotal',unit_price*(l->>'qty')::integer,
      'days',v->'days','image',coalesce(p.data->'images'->>0,''),'inscriptions',clean_texts
    ));
  end loop;
  insert into public.bridges_orders(id,request,code,total,shipping,production,transit,items,customer,address)
    values (order_id,p_request,'BR-'||upper(replace(order_id::text,'-','')),subtotal+(ship->>'price')::integer,
      (ship->>'price')::integer, days_making,(ship->>'days')::integer,clean_items,p_customer,p_address)
    returning * into existing;
  return existing;
end $$;

create function public.bridges_payment(p_event text,p_order uuid,p_status text,p_amount integer) returns public.bridges_orders
language plpgsql security invoker set search_path = '' as $$
declare
  current_order public.bridges_orders;
  line record;
  item jsonb;
  variant jsonb;
  idx bigint;
  inserted integer;
begin
  perform pg_advisory_xact_lock(hashtextextended('bridges-inventory',0));
  select * into current_order from public.bridges_orders where id=p_order for update;
  if not found or p_amount<>current_order.total then raise exception 'Pagamento divergente.'; end if;
  if p_status not in ('pending','approved','rejected','expired','refunded') then raise exception 'Estado financeiro inválido.'; end if;
  insert into public.bridges_events(id,order_id,payment) values(p_event,p_order,p_status) on conflict do nothing;
  get diagnostics inserted = row_count;
  if inserted=0 then return current_order; end if;
  if current_order.payment in ('pending','rejected') and p_status='approved' and current_order.status<>'Cancelado' and current_order.expires_at>now() then
    for line in select l->>'slug' as slug, l->>'variant' as vid, sum((l->>'qty')::integer) as qty
      from jsonb_array_elements(current_order.items) l group by 1, 2
    loop
      select data into item from public.bridges_products where slug=line.slug for update;
      select value, ordinality-1 into variant,idx from jsonb_array_elements(item->'variants') with ordinality where value->>'id'=line.vid;
      if variant is null or (variant->>'stock' is not null and (variant->>'stock')::integer<line.qty)
      then raise exception 'Estoque insuficiente para aprovar a cobrança.'; end if;
      if variant->>'stock' is not null then
        update public.bridges_products
        set data=jsonb_set(data,array['variants',idx::text,'stock'],to_jsonb((variant->>'stock')::integer-line.qty))
        where slug=line.slug;
      end if;
    end loop;
    update public.bridges_orders set payment='approved' where id=p_order returning * into current_order;
  elsif (current_order.payment in ('pending','rejected') and current_order.expires_at<=now()) or
        (current_order.payment='pending' and p_status in ('rejected','expired')) or
        (current_order.payment='rejected' and p_status='expired') or
        (current_order.payment='approved' and p_status='refunded') then
    update public.bridges_orders set payment=case when current_order.payment in ('pending','rejected') and current_order.expires_at<=now() then 'expired' else p_status end where id=p_order returning * into current_order;
  end if;
  return current_order;
end $$;

create function public.bridges_admin_write(p_actor uuid,p_kind text,p_data jsonb) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  actor_role text;
  subject text;
  affected integer;
begin
  select role into actor_role from public.bridges_staff where user_id=p_actor;
  subject := coalesce(p_data->>'id',p_data->>'slug','loja');
  if actor_role is null then raise exception 'Acesso restrito.'; end if;
  if p_kind='product' and actor_role in ('administrador','catalogo') then
    perform pg_advisory_xact_lock(hashtextextended('bridges-inventory',0));
    insert into public.bridges_products(slug,data,published)
      values(p_data->>'slug',p_data,(p_data->>'published')::boolean)
      on conflict(slug) do update set data=excluded.data,published=excluded.published,updated_at=now();
  elsif p_kind='import' and actor_role in ('administrador','catalogo') then
    if exists(select 1 from public.bridges_products p join jsonb_array_elements(p_data->'products') as x(item) on p.slug=item->>'slug')
      then raise exception 'O CSV contém um produto que já existe.'; end if;
    insert into public.bridges_products(slug,data,published)
      select item->>'slug',item,false from jsonb_array_elements(p_data->'products') as x(item);
    subject := jsonb_array_length(p_data->'products')::text;
  elsif p_kind='settings' and actor_role='administrador' then
    insert into public.bridges_settings(id,data) values(true,p_data) on conflict(id) do update set data=excluded.data;
  elsif p_kind='order' and actor_role in ('administrador','atendimento') then
    perform pg_advisory_xact_lock(hashtextextended('bridges-inventory',0));
    update public.bridges_orders set status=p_data->>'status' where id=(p_data->>'id')::uuid
     and (status=p_data->>'status' or status not in ('Entregue','Cancelado'))
     and ((p_data->>'status') in ('Recebido','Cancelado') or payment='approved');
    get diagnostics affected=row_count;
    if affected=0 then raise exception 'Pedido ou transição indisponível.'; end if;
  elsif p_kind='quote' and actor_role in ('administrador','atendimento') then
    update public.bridges_quotes set status=p_data->>'status' where id=(p_data->>'id')::uuid;
    get diagnostics affected=row_count;
    if affected=0 then raise exception 'Orçamento indisponível.'; end if;
  else raise exception 'Acesso restrito.'; end if;
  insert into public.bridges_audit(actor,action,subject) values(p_actor,p_kind,subject);
end $$;
revoke all on function public.bridges_checkout(uuid,jsonb,jsonb,jsonb), public.bridges_payment(text,uuid,text,integer), public.bridges_admin_write(uuid,text,jsonb) from public, anon, authenticated;
grant execute on function public.bridges_checkout(uuid,jsonb,jsonb,jsonb), public.bridges_payment(text,uuid,text,integer), public.bridges_admin_write(uuid,text,jsonb) to service_role;
