# 0004. Escrita por código de edição sem login individual

Status: Aceito
Data: 2026-12-09
Relacionado à versão: 0.2.0

## Contexto

Requisito do responsável: acesso sem login e dado não sensível, mas alteração restrita à equipe do projeto (coordenação Cereal Ouro e equipe LG). Contas individuais para consultores externos e departamentos seriam atrito e manutenção.

## Decisão

- Leitura pública por RLS (`select` para anon em todas as tabelas públicas).
- Nenhum `insert`, `update` ou `delete` direto para anon.
- Escrita só pelas RPCs `verificar_codigo`, `atualizar_atividade`, `criar_atividade`, `definir_dependencias` e `comentar`, todas `SECURITY DEFINER` com `search_path` fixo.
- Cada RPC recebe o código e o nome do autor; o código é comparado com hash bcrypt em `private.config` (schema sem acesso para anon).
- Bloqueio após 25 falhas em 10 minutos.
- O código é definido e trocado só no SQL Editor: `select private.definir_codigo('...')`. No navegador fica em sessionStorage.

## Alternativas consideradas

- **Supabase Auth com magic link**: identidade forte, mas exige e-mail e login de todos, contra o requisito.
- **Escrita aberta para anon**: sem barreira contra alterações indevidas.
- **Código validado só no cliente**: trivial de contornar chamando a API direto.

## Consequências

- Uma barreira real de escrita, sem login.
- Autoria é declarada, não comprovada: risco aceito, mitigado pela auditoria (ADR 0005) e pela troca rápida do código.
- Se o código vazar, troca-se em um comando e o antigo para de valer na hora.
- Se um dia houver dado sensível, migrar para Supabase Auth mantendo as RPCs.
