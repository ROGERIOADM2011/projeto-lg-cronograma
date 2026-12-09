-- Projeto LG · Cronograma · schema, segurança e tempo real
-- Rodar uma vez no SQL Editor do Supabase (ou supabase db push).
-- Modelo de acesso: leitura pública (anon), escrita somente por funções RPC
-- que validam o código de edição da equipe. Toda alteração vai para historico.

create extension if not exists pgcrypto with schema extensions;
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- ---------------------------------------------------------------- tabelas
create table if not exists public.atividades (
  id            integer primary key,
  ordem         integer not null,
  aplicacao     text    not null check (aplicacao in ('Folha', 'Ponto')),
  grupo         text    not null default '',
  titulo        text    not null check (char_length(titulo) between 2 and 300),
  papel         text,
  organizacao   text    not null check (organizacao in ('LG', 'Cereal Ouro')),
  responsavel   text    check (responsavel is null or char_length(responsavel) <= 80),
  inicio        date,
  termino       date,
  percentual    integer not null default 0 check (percentual between 0 and 100),
  status        text    not null default 'Não iniciado'
                check (status in ('Não iniciado', 'Em andamento', 'Atrasado', 'Concluído', 'Não se aplica')),
  marco         boolean not null default false,
  observacao    text    check (observacao is null or char_length(observacao) <= 4000),
  atualizado_em timestamptz not null default now(),
  atualizado_por text,
  constraint datas_coerentes check (inicio is null or termino is null or inicio <= termino)
);

create table if not exists public.dependencias (
  atividade_id integer not null references public.atividades (id) on delete cascade,
  depende_de   integer not null references public.atividades (id) on delete cascade,
  primary key (atividade_id, depende_de),
  check (atividade_id <> depende_de)
);

create table if not exists public.comentarios (
  id           bigint generated always as identity primary key,
  atividade_id integer not null references public.atividades (id) on delete cascade,
  autor        text    not null check (char_length(autor) between 2 and 60),
  texto        text    not null check (char_length(texto) between 1 and 2000),
  criado_em    timestamptz not null default now()
);
create index if not exists comentarios_atividade_idx on public.comentarios (atividade_id, criado_em desc);

create table if not exists public.historico (
  id             bigint generated always as identity primary key,
  atividade_id   integer not null references public.atividades (id) on delete cascade,
  campo          text    not null,
  valor_anterior text,
  valor_novo     text,
  autor          text    not null,
  criado_em      timestamptz not null default now()
);
create index if not exists historico_atividade_idx on public.historico (atividade_id, criado_em desc);
create index if not exists historico_recente_idx on public.historico (criado_em desc);

create table if not exists private.config (
  chave text primary key,
  valor text not null
);

create table if not exists private.tentativas (
  id        bigint generated always as identity primary key,
  criado_em timestamptz not null default now()
);

-- ------------------------------------------------------- auditoria (trigger)
create or replace function private.registrar_historico()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_autor text := coalesce(nullif(current_setting('app.autor', true), ''), 'Sistema');
  v_campo text;
  v_old   jsonb := to_jsonb(old);
  v_new   jsonb := to_jsonb(new);
begin
  foreach v_campo in array array['titulo', 'organizacao', 'responsavel', 'inicio', 'termino',
                                  'percentual', 'status', 'observacao', 'grupo', 'aplicacao', 'marco']
  loop
    if (v_old -> v_campo) is distinct from (v_new -> v_campo) then
      insert into public.historico (atividade_id, campo, valor_anterior, valor_novo, autor)
      values (new.id, v_campo, v_old ->> v_campo, v_new ->> v_campo, v_autor);
    end if;
  end loop;
  new.atualizado_em := now();
  new.atualizado_por := v_autor;
  return new;
end;
$$;

drop trigger if exists atividades_historico on public.atividades;
create trigger atividades_historico
  before update on public.atividades
  for each row execute function private.registrar_historico();

-- ------------------------------------------------------ código de edição
-- Definir ou trocar o código (rodar no SQL Editor, nunca pelo app):
--   select private.definir_codigo('SEU-CODIGO');
create or replace function private.definir_codigo(p_codigo text)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into private.config (chave, valor)
  values ('codigo_edicao', extensions.crypt(p_codigo, extensions.gen_salt('bf', 10)))
  on conflict (chave) do update set valor = excluded.valor;
$$;
revoke all on function private.definir_codigo(text) from public, anon, authenticated;

create or replace function private.exigir_editor(p_codigo text, p_autor text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_hash text;
  v_falhas integer;
begin
  select count(*) into v_falhas from private.tentativas where criado_em > now() - interval '10 minutes';
  if v_falhas >= 25 then
    raise exception 'Muitas tentativas. Aguarde alguns minutos.' using errcode = 'P0001';
  end if;
  select valor into v_hash from private.config where chave = 'codigo_edicao';
  if v_hash is null or p_codigo is null or extensions.crypt(p_codigo, v_hash) <> v_hash then
    insert into private.tentativas default values;
    perform pg_sleep(0.6);
    raise exception 'Código de edição inválido.' using errcode = '28000';
  end if;
  if p_autor is null or char_length(trim(p_autor)) not between 2 and 60 then
    raise exception 'Informe seu nome (2 a 60 caracteres).' using errcode = '22023';
  end if;
  perform set_config('app.autor', trim(p_autor), true);
end;
$$;
revoke all on function private.exigir_editor(text, text) from public, anon, authenticated;

-- --------------------------------------------------------------- RPC públicas
create or replace function public.verificar_codigo(p_codigo text, p_autor text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.exigir_editor(p_codigo, p_autor);
  return true;
end;
$$;

create or replace function public.atualizar_atividade(p_codigo text, p_autor text, p_id integer, p_campos jsonb)
returns public.atividades
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_linha public.atividades;
  v_chave text;
begin
  perform private.exigir_editor(p_codigo, p_autor);
  for v_chave in select jsonb_object_keys(p_campos) loop
    if v_chave not in ('titulo', 'organizacao', 'responsavel', 'inicio', 'termino',
                       'percentual', 'status', 'observacao', 'grupo') then
      raise exception 'Campo não editável: %', v_chave using errcode = '22023';
    end if;
  end loop;

  update public.atividades a set
    titulo      = case when p_campos ? 'titulo'      then p_campos ->> 'titulo'                       else a.titulo end,
    organizacao = case when p_campos ? 'organizacao' then p_campos ->> 'organizacao'                  else a.organizacao end,
    responsavel = case when p_campos ? 'responsavel' then nullif(trim(p_campos ->> 'responsavel'), '') else a.responsavel end,
    inicio      = case when p_campos ? 'inicio'      then (p_campos ->> 'inicio')::date               else a.inicio end,
    termino     = case when p_campos ? 'termino'     then (p_campos ->> 'termino')::date              else a.termino end,
    percentual  = case when p_campos ? 'percentual'  then (p_campos ->> 'percentual')::integer        else a.percentual end,
    status      = case when p_campos ? 'status'      then p_campos ->> 'status'                       else a.status end,
    observacao  = case when p_campos ? 'observacao'  then nullif(p_campos ->> 'observacao', '')       else a.observacao end,
    grupo       = case when p_campos ? 'grupo'       then p_campos ->> 'grupo'                        else a.grupo end
  where a.id = p_id
  returning * into v_linha;

  if v_linha.id is null then
    raise exception 'Atividade % não encontrada.', p_id using errcode = 'P0002';
  end if;
  -- Concluir fecha o percentual em 100%.
  if v_linha.status = 'Concluído' and v_linha.percentual < 100 then
    update public.atividades set percentual = 100 where id = p_id returning * into v_linha;
  end if;
  return v_linha;
end;
$$;

create or replace function public.criar_atividade(p_codigo text, p_autor text, p_campos jsonb)
returns public.atividades
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id    integer;
  v_ordem integer;
  v_linha public.atividades;
begin
  perform private.exigir_editor(p_codigo, p_autor);
  select greatest(coalesce(max(id), 0) + 1, 300) into v_id from public.atividades;
  select coalesce(max(ordem), 0) + 1 into v_ordem
    from public.atividades
   where aplicacao = p_campos ->> 'aplicacao' and grupo = coalesce(p_campos ->> 'grupo', '');
  update public.atividades set ordem = ordem + 1 where ordem >= v_ordem;
  insert into public.atividades (id, ordem, aplicacao, grupo, titulo, papel, organizacao, responsavel,
                                 inicio, termino, status, observacao, atualizado_por)
  values (v_id, v_ordem, p_campos ->> 'aplicacao', coalesce(p_campos ->> 'grupo', ''), p_campos ->> 'titulo',
          nullif(p_campos ->> 'papel', ''), p_campos ->> 'organizacao', nullif(trim(p_campos ->> 'responsavel'), ''),
          (p_campos ->> 'inicio')::date, (p_campos ->> 'termino')::date,
          coalesce(p_campos ->> 'status', 'Não iniciado'), nullif(p_campos ->> 'observacao', ''), trim(p_autor))
  returning * into v_linha;
  insert into public.historico (atividade_id, campo, valor_anterior, valor_novo, autor)
  values (v_id, 'criação', null, v_linha.titulo, trim(p_autor));
  return v_linha;
end;
$$;

create or replace function public.definir_dependencias(p_codigo text, p_autor text, p_id integer, p_depende_de integer[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_antes text;
  v_depois text;
  v_ciclo boolean;
begin
  perform private.exigir_editor(p_codigo, p_autor);
  if p_id = any(coalesce(p_depende_de, '{}')) then
    raise exception 'Uma atividade não pode depender dela mesma.' using errcode = '22023';
  end if;
  -- Bloqueia ciclo: alguma predecessora nova já depende (direta ou indiretamente) de p_id?
  with recursive desc_ as (
    select d.atividade_id from public.dependencias d where d.depende_de = p_id
    union
    select d.atividade_id from public.dependencias d join desc_ on d.depende_de = desc_.atividade_id
  )
  select exists (select 1 from desc_ where atividade_id = any(coalesce(p_depende_de, '{}'))) into v_ciclo;
  if v_ciclo then
    raise exception 'Essa ligação cria um ciclo de dependências.' using errcode = '22023';
  end if;

  select string_agg(depende_de::text, ', ' order by depende_de) into v_antes
    from public.dependencias where atividade_id = p_id;
  delete from public.dependencias where atividade_id = p_id;
  insert into public.dependencias (atividade_id, depende_de)
  select p_id, x from unnest(coalesce(p_depende_de, '{}')) as x group by x;
  select string_agg(depende_de::text, ', ' order by depende_de) into v_depois
    from public.dependencias where atividade_id = p_id;
  if v_antes is distinct from v_depois then
    insert into public.historico (atividade_id, campo, valor_anterior, valor_novo, autor)
    values (p_id, 'dependencias', v_antes, v_depois, trim(p_autor));
  end if;
end;
$$;

create or replace function public.comentar(p_codigo text, p_autor text, p_id integer, p_texto text)
returns public.comentarios
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_linha public.comentarios;
begin
  perform private.exigir_editor(p_codigo, p_autor);
  insert into public.comentarios (atividade_id, autor, texto)
  values (p_id, trim(p_autor), trim(p_texto))
  returning * into v_linha;
  return v_linha;
end;
$$;

-- --------------------------------------------------------- permissões e RLS
alter table public.atividades   enable row level security;
alter table public.dependencias enable row level security;
alter table public.comentarios  enable row level security;
alter table public.historico    enable row level security;
alter table private.config      enable row level security;
alter table private.tentativas  enable row level security;

drop policy if exists leitura_publica on public.atividades;
drop policy if exists leitura_publica on public.dependencias;
drop policy if exists leitura_publica on public.comentarios;
drop policy if exists leitura_publica on public.historico;
create policy leitura_publica on public.atividades   for select to anon, authenticated using (true);
create policy leitura_publica on public.dependencias for select to anon, authenticated using (true);
create policy leitura_publica on public.comentarios  for select to anon, authenticated using (true);
create policy leitura_publica on public.historico    for select to anon, authenticated using (true);

grant usage on schema public to anon, authenticated;
revoke insert, update, delete, truncate on public.atividades, public.dependencias,
       public.comentarios, public.historico from anon, authenticated;
grant select on public.atividades, public.dependencias, public.comentarios, public.historico
      to anon, authenticated;

revoke all on function public.verificar_codigo(text, text) from public;
revoke all on function public.atualizar_atividade(text, text, integer, jsonb) from public;
revoke all on function public.criar_atividade(text, text, jsonb) from public;
revoke all on function public.definir_dependencias(text, text, integer, integer[]) from public;
revoke all on function public.comentar(text, text, integer, text) from public;
grant execute on function public.verificar_codigo(text, text) to anon, authenticated;
grant execute on function public.atualizar_atividade(text, text, integer, jsonb) to anon, authenticated;
grant execute on function public.criar_atividade(text, text, jsonb) to anon, authenticated;
grant execute on function public.definir_dependencias(text, text, integer, integer[]) to anon, authenticated;
grant execute on function public.comentar(text, text, integer, text) to anon, authenticated;

-- ------------------------------------------------------------- tempo real
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin
      alter publication supabase_realtime add table public.atividades, public.dependencias,
                                                    public.comentarios, public.historico;
    exception when duplicate_object then null;
    end;
  end if;
end $$;
alter table public.dependencias replica identity full;
