# CODE_STYLE, Rota Go Live LG

Convenções de código deste repositório. Código novo segue os padrões existentes, a menos que este arquivo diga o contrário.
Se o código real divergir deste arquivo, atualize o arquivo em vez de forçar uma convenção nova.

## 1. Stack

- Linguagens: TypeScript, SQL, Python
- Frameworks: React 19, Vite
- Bibliotecas: @supabase/supabase-js, lucide-react, openpyxl
- Dados: Supabase Postgres, Supabase Realtime
- Deploy: GitHub Pages via GitHub Actions

## 2. Princípios gerais

- Código legível antes de código esperto.
- Funções e módulos focados, uma responsabilidade.
- Reutilizar antes de criar. Não duplicar lógica que já existe em utilitário compartilhado.
- Evitar abstrações sem necessidade concreta.

## 3. Padrões obrigatórios Python

1. Type hints em 100% das assinaturas públicas, tipos nativos (list[str], dict[str, Any]).
2. Docstrings Google style em todo módulo, classe e função pública (Args, Returns, Raises, Example).
3. Logging via logging.getLogger(__name__). print proibido em código de produção.
4. Configuração sensível via python-dotenv. Nada hardcoded.
5. Exceções específicas, nunca except genérico. Logar com contexto.
6. PEP8 e PEP257 via black, isort e ruff. Tipagem verificada com mypy.
7. Testes com pytest, fixtures parametrizadas, mocks via pytest-mock. Cobertura mínima 80%.
8. Python sempre em arquivo .py, executado com python nome_do_arquivo.py.

## 4. Nomenclatura

| Elemento | Convenção | Exemplo |
|----------|-----------|---------|
| Módulos e funções | snake_case | load_orders, extract_sales.py |
| Classes | PascalCase | OrderRepository |
| Constantes | UPPER_SNAKE_CASE | MAX_RETRY_COUNT |
| Booleanos | prefixo is, has, can | is_valid, has_access |
| Componentes React (se houver) | PascalCase | UserCard.tsx |

## 5. Comentários

Comentários explicam o PORQUÊ, não o óbvio.

Bom: `# Retry único porque o provedor retorna 503 transitório no fechamento do mês`
Evitar: `# incrementa contador`

## 6. Antes de concluir qualquer tarefa

- Lint, checagem de tipos e testes do stack do projeto.
- `python "$HOME/.claude/skills/project-genesis/scripts/genesis.py" check --target .`

- Remover logs de debug e código morto.
- Atualizar documentação afetada (ver protocolo em AGENTS.md).
