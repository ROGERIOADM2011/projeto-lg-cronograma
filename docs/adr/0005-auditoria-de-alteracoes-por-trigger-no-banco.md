# 0005. Auditoria de alterações por trigger no banco

Status: Aceito
Data: 2026-12-09
Relacionado à versão: 0.2.0

## Contexto

Sem login, a rastreabilidade precisa vir do próprio banco, independente do cliente. A gestão precisa saber quem mudou o quê e quando, campo a campo.

## Decisão

- Trigger `private.registrar_historico` em `public.atividades` (insert e update) grava uma linha em `public.historico` por campo alterado: campo, valor anterior, valor novo, autor e data.
- O autor vem de `set_config('app.autor', ...)` feito pela RPC na mesma transação; a importação usa "Importação das planilhas".
- O cliente não tem permissão de escrever em `historico`; ele só lê e exibe no detalhe da atividade.

## Alternativas consideradas

- **Histórico gravado pelo cliente**: pode ser omitido ou forjado.
- **Supabase Audit (pgaudit) ou logs da plataforma**: não ficam acessíveis à interface e não são por campo.
- **Versionar a linha inteira**: mais volume e mais difícil de ler na tela.

## Consequências

- Toda mudança feita por qualquer caminho (RPC, SQL Editor, seed) fica registrada.
- Histórico cresce com o uso; volume baixo para o porte do projeto (índices por atividade e por data).
- Alterações feitas direto no SQL Editor sem `app.autor` aparecem com autor padrão: preferir sempre as RPCs.
