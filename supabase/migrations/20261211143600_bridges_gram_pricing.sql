create table if not exists public.bridges_pricing (
 id boolean primary key default true check(id), gram_price integer not null check(gram_price between 1 and 5000000),
 stone_markup numeric(5,2) not null check(stone_markup between 0 and 100), updated_at timestamptz not null default now()
);
alter table public.bridges_pricing enable row level security;
revoke all on public.bridges_pricing from public,anon,authenticated;
grant select,insert,update on public.bridges_pricing to service_role;
insert into public.bridges_pricing(id,gram_price,stone_markup) values(true,98000,15) on conflict(id) do nothing;
create or replace function public.bridges_apply_product_pricing() returns trigger
language plpgsql security invoker set search_path='' as $pricing$
declare grams numeric; rule public.bridges_pricing; variants jsonb; v jsonb; computed numeric; has_stone boolean;
begin
 if not (new.data ? 'pricingWeightGrams') or new.data->'pricingWeightGrams'='null'::jsonb then return new; end if;
 if jsonb_typeof(new.data->'pricingWeightGrams')<>'number' then raise exception 'Informe um peso numérico em gramas.'; end if;
 grams:=(new.data->>'pricingWeightGrams')::numeric;
 if grams<=0 or grams>1000 then raise exception 'Peso para precificação inválido.'; end if;
 select * into rule from public.bridges_pricing where id;
 if not found then raise exception 'Regra de precificação indisponível.'; end if;
 variants:='[]'::jsonb;
 for v in select value from jsonb_array_elements(new.data->'variants') loop
   has_stone:=coalesce((v->>'pricingHasStone')::boolean,lower(trim(coalesce(nullif(v->>'stones',''),new.data->'facts'->>'Pedras',''))) not in ('','sem pedra','sem pedras','nenhuma','não','nao','0'));
   computed:=round(grams*rule.gram_price*(case when has_stone then 1+rule.stone_markup/100 else 1 end));
   if computed<1 or computed>5000000 then raise exception 'Preço calculado fora do limite de R$ 50.000,00. Confira o peso e o valor da grama.'; end if;
   variants:=variants||jsonb_build_array(v||jsonb_build_object('price',computed::integer,'pricingHasStone',has_stone));
 end loop;
 new.data:=jsonb_set(new.data,array['variants'],variants);
 return new;
end $pricing$;
revoke all on function public.bridges_apply_product_pricing() from public,anon,authenticated;
grant execute on function public.bridges_apply_product_pricing() to service_role;
drop trigger if exists bridges_apply_product_pricing on public.bridges_products;
create trigger bridges_apply_product_pricing before insert or update of data on public.bridges_products for each row execute function public.bridges_apply_product_pricing();
create or replace function public.bridges_set_pricing(p_actor uuid,p_gram_price integer,p_stone_markup numeric) returns integer
language plpgsql security invoker set search_path='' as $updatepricing$
declare n integer;
begin
 if not exists(select 1 from public.bridges_staff where user_id=p_actor and role='administrador') then raise exception 'Acesso restrito.'; end if;
 if p_gram_price is null or p_gram_price not between 1 and 5000000 or p_stone_markup is null or p_stone_markup not between 0 and 100 then raise exception 'Regra de precificação inválida.'; end if;
 perform pg_advisory_xact_lock(hashtextextended('bridges-inventory',0));
 update public.bridges_pricing set gram_price=p_gram_price,stone_markup=p_stone_markup,updated_at=now() where id;
 update public.bridges_products set data=data,updated_at=now() where jsonb_typeof(data->'pricingWeightGrams')='number';
 get diagnostics n=row_count;
 insert into public.bridges_audit(actor,action,subject) values(p_actor,'pricing',format('%s centavos/g; pedras +%s%%; %s produtos',p_gram_price,p_stone_markup,n));
 return n;
end $updatepricing$;
revoke all on function public.bridges_set_pricing(uuid,integer,numeric) from public,anon,authenticated;
grant execute on function public.bridges_set_pricing(uuid,integer,numeric) to service_role;
update public.bridges_products set data=jsonb_set(data,array['pricingWeightGrams'],to_jsonb(replace(substring(data->'facts'->>'Peso' from '^[0-9]+[,.]?[0-9]*'),',','.')::numeric)),updated_at=now()
where not (data ? 'pricingWeightGrams') and data->'facts'->>'Peso' ~ '^[0-9]+([,.][0-9]+)?g\* \(Peso aproximado\)$';