alter table ajustes add column if not exists meio_corte int not null default 1500 check (meio_corte >= 0);
alter table ajustes add column if not exists verniz int not null default 1000 check (verniz >= 0);
create or replace function criar_pedido(p_nome text, p_whatsapp text, p_recebimento text, p_forma text, p_itens jsonb)
returns json language plpgsql security definer set search_path = public as $$
declare i jsonb; p produtos; aj ajustes; mc boolean; vz boolean; l numeric; a numeric; q numeric; com boolean; v bigint; soma bigint := 0; lista jsonb := '[]'; novo bigint;
begin
  if coalesce(trim(p_nome),'') = '' or coalesce(trim(p_whatsapp),'') = '' or length(p_nome) > 120 or length(p_whatsapp) > 30
     or length(p_recebimento) > 30 or length(p_forma) > 30 or jsonb_array_length(p_itens) not between 1 and 50 then
    raise exception 'Dados inválidos'; end if;
  select * into aj from ajustes where id = 1;
  for i in select * from jsonb_array_elements(p_itens) loop
    select * into p from produtos where id = (i->>'produto')::bigint and ativo;
    l := (i->>'largura')::numeric; a := (i->>'altura')::numeric; q := (i->>'qtd')::numeric; com := coalesce((i->>'laminacao')::boolean, false);
    mc := coalesce((i->>'meio_corte')::boolean, false); vz := coalesce((i->>'verniz')::boolean, false);
    if p.id is null or l is null or a is null or q is null or not (l > 0 and l <= 10000 and a > 0 and a <= 10000 and q between 1 and 10000 and q = trunc(q)) then
      raise exception 'Item inválido'; end if;
    if p.categoria !~* 'adesivo' then com := false; mc := false; vz := false; end if;
    v := greatest(round(l * a / 10000 * q * (p.preco + case when com then aj.laminacao else 0 end + case when mc then aj.meio_corte else 0 end + case when vz then aj.verniz else 0 end)), p.minimo);
    soma := soma + v;
    lista := lista || jsonb_build_object('nome', p.nome, 'largura', l, 'altura', a, 'qtd', q, 'laminacao', com, 'meio_corte', mc, 'verniz', vz, 'total', v);
  end loop;
  insert into pedidos (nome, whatsapp, recebimento, forma, itens, total)
    values (p_nome, p_whatsapp, p_recebimento, p_forma, lista, soma) returning id into novo;
  return json_build_object('id', novo, 'total', soma);
end $$;