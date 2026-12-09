# DATABASE, Projeto LG · Cronograma

Como os dados da solução são estruturados, relacionados, acessados e alterados com segurança.

## 1. Stack de dados

- Banco: Supabase Postgres (região sugerida sa-east-1).
- Acesso: @supabase/supabase-js (PostgREST para leitura, RPC para escrita), Realtime para eventos.
- Migração: scripts SQL versionados em `supabase/migrations`, aplicados no SQL Editor ou com `supabase db push`.
- Carga inicial: `supabase/seed.sql`, gerado por `tools/importar_planilhas.py`.

## 2. Ambientes e conexão

- URL e anon key vêm de `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` (.env local, secrets no GitHub). Nunca hardcoded.
- Sem essas variáveis o app usa o modo demonstração (seed.json no navegador), que serve como ambiente de desenvolvimento.
- A service role key nunca é usada pelo app.

## 3. Modelo de dados

### public.atividades
Propósito: uma linha por atividade ou marco do cronograma.
Chave: `id` (ID herdado da planilha Cereal Ouro; marcos novos a partir de 200).
Campos: ordem, aplicacao (Folha, Ponto), grupo, titulo, papel, organizacao (LG, Cereal Ouro), responsavel (consultor ou departamento), inicio, termino, percentual (0 a 100), status, marco, observacao, atualizado_em, atualizado_por.
Regras: `inicio <= termino`; status no domínio Não iniciado, Em andamento, Atrasado, Concluído, Não se aplica. "Atrasada" exibida na tela é calculada (término vencido e não concluída).

### public.dependencias
Propósito: predecessoras. Uma linha por par (atividade, depende_de).
Chave: (atividade_id, depende_de). Sem auto dependência; ciclos bloqueados pela RPC `definir_dependencias`.

### public.comentarios
Propósito: conversa por atividade. Autor (2 a 60 caracteres) e texto (até 2000).

### public.historico
Propósito: trilha de auditoria. Uma linha por campo alterado: campo, valor_anterior, valor_novo, autor, criado_em. Preenchida por trigger, nunca pelo cliente.

### private.config e private.tentativas
`config` guarda o hash bcrypt do código de edição. `tentativas` registra falhas para o bloqueio de força bruta. Schema `private` sem acesso para anon.

```mermaid
erDiagram
    ATIVIDADES ||--o{ DEPENDENCIAS : "tem predecessoras"
    ATIVIDADES ||--o{ COMENTARIOS : recebe
    ATIVIDADES ||--o{ HISTORICO : audita
```

## 4. Convenções

- Nomes em snake_case, sem acentos, em português do domínio.
- Datas como `date` (sem hora) para o cronograma; eventos em `timestamptz`.
- Estado derivado (atraso, gargalos, impacto) não é gravado: é calculado no cliente.
- Índices só onde há padrão de consulta: comentários e histórico por atividade e data.

## 5. Migrações e mudanças de schema

1. Criar novo arquivo `supabase/migrations/000N_descricao.sql` (nunca editar um já aplicado em produção).
2. Testar em projeto Supabase de teste ou Postgres local.
3. Aplicar no SQL Editor de produção.
4. Ajustar `types.ts` e `backend.ts` se o contrato mudar.
5. Registrar com genesis evolve e atualizar este arquivo.

## 6. Dados de teste

O seed contém o cronograma real do projeto (dado interno não sigiloso, sem CPF). O modo demonstração grava só no localStorage do navegador.

## 7. Segurança em produção

- Backup: diário automático do Supabase; exportar CSV pela Lista antes de mudanças grandes.
- Nenhuma mudança destrutiva de schema sem plano de rollback.
- Trocar o código de edição com `select private.definir_codigo('NOVO');` quando alguém sair do projeto.
- Ver SECURITY.md.
