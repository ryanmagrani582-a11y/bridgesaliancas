alter table public.bridges_orders add column if not exists shipping_details jsonb;
create table if not exists public.bridges_shipping_quotes(
 id uuid primary key default gen_random_uuid(), cep text not null check (cep ~ '^[0-9]{8}$'), items jsonb not null, package jsonb not null,
 subtotal integer not null check(subtotal>0), approval_ref text not null, client_hash text not null, state text not null default 'new',
 rates jsonb not null default '[]', created_at timestamptz not null default now(), expires_at timestamptz not null default now()+interval '15 minutes',
 used_order uuid references public.bridges_orders(id)
);
create index if not exists bridges_shipping_quote_client on public.bridges_shipping_quotes(client_hash,created_at);
alter table public.bridges_shipping_quotes enable row level security;
revoke all on public.bridges_shipping_quotes from public,anon,authenticated;
grant select,insert,update,delete on public.bridges_shipping_quotes to service_role;
CREATE OR REPLACE FUNCTION public.bridges_prepare_shipping(p_cep text, p_items jsonb, p_package jsonb, p_subtotal integer, p_authorization text, p_client text)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare q uuid;
begin
 perform pg_advisory_xact_lock(hashtextextended('shipping:'||p_client,0));
 delete from public.bridges_shipping_quotes where expires_at<now()-interval '1 day';
 if (select count(*) from public.bridges_shipping_quotes where client_hash=p_client and created_at>now()-interval '5 minutes')>=20 then raise exception 'Muitas cotações. Aguarde alguns minutos.'; end if;
 insert into public.bridges_shipping_quotes(cep,items,package,subtotal,approval_ref,client_hash) values(p_cep,p_items,p_package,p_subtotal,p_authorization,p_client) returning id into q;
 return q;
end $function$;
revoke all on function public.bridges_prepare_shipping(text,jsonb,jsonb,integer,text,text) from public,anon,authenticated;
grant execute on function public.bridges_prepare_shipping(text,jsonb,jsonb,integer,text,text) to service_role;
CREATE OR REPLACE FUNCTION public.bridges_checkout_shipping(p_request uuid, p_customer jsonb, p_address jsonb, p_items jsonb, p_quote uuid, p_service integer)
 RETURNS bridges_orders
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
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
  shipping_quote public.bridges_shipping_quotes;
  rate jsonb;
begin
  perform pg_advisory_xact_lock(hashtextextended('bridges-inventory',0));
  select * into existing from public.bridges_orders where request=p_request;
  if found then
    if existing.customer<>p_customer or existing.address<>p_address
       or (select coalesce(jsonb_agg(item - 'name' - 'sku' - 'metal' - 'width' - 'finish' - 'stones' - 'unit' - 'subtotal' - 'days' - 'image' order by ord),'[]')
             from jsonb_array_elements(existing.items) with ordinality as x(item,ord)) <> p_items
    then raise exception 'Identificador já usado em outro pedido.'; end if;
    if existing.shipping_details->>'quote_id' is distinct from p_quote::text or (existing.shipping_details->>'id')::integer is distinct from p_service then raise exception 'A cotação já foi vinculada a outro pedido.'; end if;
    return existing;
  end if;
  select data into shop from public.bridges_settings where id;
  if p_address->>'method'<>'entrega' or coalesce(length(trim(shop->>'shippingAuthorization')),0)<5 then raise exception 'Entrega de joias ainda não habilitada.'; end if;
  select * into shipping_quote from public.bridges_shipping_quotes where id=p_quote for update;
  if not found or shipping_quote.expires_at<=now() or shipping_quote.state<>'ready' or shipping_quote.used_order is not null or shipping_quote.cep<>p_address->>'cep' or shipping_quote.items<>p_items or shipping_quote.approval_ref<>shop->>'shippingAuthorization' then raise exception 'Cotação expirada ou divergente. Calcule o frete novamente.'; end if;
  select value into rate from jsonb_array_elements(shipping_quote.rates) where (value->>'id')::integer=p_service limit 1;
  ship := rate;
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
  if shipping_quote.subtotal<>subtotal or (rate->>'insurance')::numeric*100<>subtotal then raise exception 'Preço alterado. Calcule o frete novamente.'; end if;
  insert into public.bridges_orders(id,request,code,total,shipping,production,transit,items,customer,address,shipping_details)
    values (order_id,p_request,'BR-'||upper(replace(order_id::text,'-','')),subtotal+(ship->>'price')::integer,
      (ship->>'price')::integer, days_making,(ship->>'days')::integer,clean_items,p_customer,p_address,rate||jsonb_build_object('quote_id',p_quote,'package',shipping_quote.package,'authorization',shipping_quote.approval_ref))
    returning * into existing;
  update public.bridges_shipping_quotes set used_order=order_id where id=p_quote;
  return existing;
end $function$;
revoke all on function public.bridges_checkout_shipping(uuid,jsonb,jsonb,jsonb,uuid,integer) from public,anon,authenticated;
grant execute on function public.bridges_checkout_shipping(uuid,jsonb,jsonb,jsonb,uuid,integer) to service_role;