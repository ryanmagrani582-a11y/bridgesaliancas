alter table public.bridges_orders add column if not exists infinitepay_transaction text, add column if not exists payment_review text;
create unique index if not exists bridges_infinitepay_transaction_unique on public.bridges_orders(infinitepay_transaction) where infinitepay_transaction is not null;
create or replace function public.bridges_infinitepay_confirm(p_order uuid,p_transaction text,p_amount integer) returns public.bridges_orders
language plpgsql security invoker set search_path='' as $$
declare o public.bridges_orders; event_id text := 'infinitepay:' || p_transaction; existing_order uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended('bridges-inventory',0));
  select * into o from public.bridges_orders where id=p_order for update;
  if not found or o.payment_url is null or p_amount<>o.total then raise exception 'Pagamento divergente.'; end if;
  select order_id into existing_order from public.bridges_events where id=event_id;
  if found then
    if existing_order<>p_order then raise exception 'Transação vinculada a outro pedido.'; end if;
    return o;
  end if;
  if o.infinitepay_transaction is not null or o.payment='approved' or o.payment='refunded' then
    insert into public.bridges_events(id,order_id,payment) values(event_id,p_order,'approved');
    update public.bridges_orders set payment_review='Pagamento adicional confirmado. Conferir transações e eventual estorno na InfinitePay.' where id=p_order returning * into o;
    return o;
  end if;
  if o.status='Cancelado' or o.expires_at<=now() or o.payment not in ('pending','rejected') then
    insert into public.bridges_events(id,order_id,payment) values(event_id,p_order,'approved');
    update public.bridges_orders set infinitepay_transaction=p_transaction,payment_review='Pagamento confirmado após cancelamento ou expiração. Conferir estoque e eventual estorno antes de produzir.' where id=p_order returning * into o;
    return o;
  end if;
  begin
    select * into o from public.bridges_payment(event_id,p_order,'approved',p_amount);
    if o.payment<>'approved' then raise exception 'Pagamento requer conferência.'; end if;
    update public.bridges_orders set infinitepay_transaction=p_transaction where id=p_order returning * into o;
  exception when raise_exception then
    insert into public.bridges_events(id,order_id,payment) values(event_id,p_order,'approved') on conflict do nothing;
    update public.bridges_orders set infinitepay_transaction=p_transaction,payment_review='Pagamento confirmado; estoque ou reserva exige conferência manual.' where id=p_order returning * into o;
  end;
  return o;
end $$;
revoke all on function public.bridges_infinitepay_confirm(uuid,text,integer) from public,anon,authenticated;
grant execute on function public.bridges_infinitepay_confirm(uuid,text,integer) to service_role;
