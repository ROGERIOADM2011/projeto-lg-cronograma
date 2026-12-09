# CODE_STYLE, Projeto LG · Cronograma

Convenções de código deste repositório. Código novo segue os padrões existentes, a menos que este arquivo diga o contrário.
Se o código real divergir deste arquivo, atualize o arquivo em vez de forçar uma convenção nova.

## 1. Stack

- Linguagens: TypeScript, SQL, Python
- Frameworks: React 19, Vite 8
- Bibliotecas: @supabase/supabase-js, lucide-react, openpyxl
- Dados: Supabase Postgres, Supabase Realtime
- Deploy: GitHub Pages via GitHub Actions

## 2. Princípios gerais

- Código legível antes de código esperto.
- Funções e módulos focados, uma responsabilidade.
- Reutilizar antes de criar. Cálculo de domínio vive em `lib/derive.ts`, nunca duplicado em views.
- Evitar abstrações sem necessidade concreta.

## 3. TypeScript e React

1. `tsc -b` precisa passar sem erros (faz parte do `npm run build`), com `noUnusedLocals`, `noUnusedParameters` e `verbatimModuleSyntax`.
2. Componentes funcionais com hooks. Estado global só no `useCronograma`; views recebem `c` e callbacks por props.
3. Imports de tipo com `import type`.
4. Acesso a dados só pela interface `Backend` (`lib/backend.ts`). View nunca chama o Supabase direto.
5. Estado derivado é calculado com `useMemo` a partir do snapshot, nunca guardado em paralelo.
6. Estilo só em `styles/app.css` com tokens de `styles/tokens.css`. Sem cores fixas em componentes. Classes em português, BEM simplificado (`bloco__elemento`, `bloco--variante`, `is-estado`).
7. Lint com oxlint (`npm run lint`).
8. Textos de interface em português do Brasil, sem travessões.

## 4. SQL

1. Toda escrita por RPC `SECURITY DEFINER` com `set search_path` fixo e validação do código.
2. Parâmetros tipados, nada de SQL dinâmico por concatenação.
3. Migrações novas em arquivo novo numerado.

## 5. Python (tools/)

1. Type hints nas assinaturas públicas, docstrings Google style.
2. `logging.getLogger(__name__)`, sem print em código de produção.
3. Exceções específicas com log contextual.
4. Executar com `python tools/importar_planilhas.py`.

## 6. Nomenclatura

| Elemento | Convenção | Exemplo |
|----------|-----------|---------|
| Componentes React | PascalCase | `Drawer.tsx`, `Gantt` |
| Funções e variáveis TS | camelCase em português | `estadoEfetivo`, `prazoHumano` |
| Tipos e interfaces | PascalCase | `Atividade`, `Backend` |
| Tabelas e colunas SQL | snake_case | `atividade_id`, `criado_em` |
| Funções Python | snake_case | `mesclar_planilhas` |

## 7. Comentários

Comentários explicam o PORQUÊ, não o óbvio.

Bom: `// base relativa: o mesmo build funciona no GitHub Pages (subcaminho /repo/) e localmente.`

## 8. Antes de concluir qualquer tarefa

- `npm run build` (tipos + bundle) e `npm run lint`.
- Testar no navegador as visões afetadas, em 375 px e desktop, nos dois temas.
- `python "$HOME/.claude/skills/project-genesis/scripts/genesis.py" check --target .`
- Atualizar documentação afetada (ver protocolo em AGENTS.md).
