# API, Projeto LG · Cronograma

O app não tem servidor próprio. Leitura usa o PostgREST do Supabase; escrita usa funções RPC do Postgres. Tempo real usa o Supabase Realtime.

## 1. Configuração base

- Desenvolvimento: http://localhost:5173 (`npm run dev`), em modo demonstração sem .env ou contra o Supabase com .env.
- Produção: GitHub Pages, `https://<usuario>.github.io/<repositorio>/`, com Supabase em `VITE_SUPABASE_URL`.
- Formato: JSON.

## 2. Autenticação

Não há login. Todas as chamadas usam a anon key (pública por desenho). Leitura é liberada por RLS. Escrita exige `p_codigo` (código de edição da equipe) e `p_autor` (nome que assina) em cada RPC; o banco compara o código com o hash bcrypt de `private.config`.

## 3. Leitura

| Recurso | Chamada | Observação |
|---------|---------|------------|
| Atividades | `from('atividades').select('*')` | 122 linhas no seed |
| Dependências | `from('dependencias').select('*')` | |
| Comentários | `from('comentarios').select('*').order('criado_em', desc).order('id', desc).range(...)` | Leitura paginada até o fim para o report |
| Histórico | `from('historico').select('*').order('criado_em', desc).order('id', desc).range(...)` | Leitura paginada até o fim para o report |

## 4. Escrita (RPC)

| Função | Parâmetros | Efeito | Erros |
|--------|------------|--------|-------|
| `verificar_codigo` | p_codigo, p_autor | Valida o código ao entrar no modo edição | código inválido, muitas tentativas |
| `atualizar_atividade` | p_codigo, p_autor, p_id, p_campos jsonb | Atualiza só os campos permitidos (status, datas, percentual, organização, responsável, observação, título) | código inválido, atividade inexistente, constraint violada |
| `criar_atividade` | p_codigo, p_autor, p_campos jsonb | Cria atividade e retorna o novo id | código inválido, campos obrigatórios |
| `definir_dependencias` | p_codigo, p_autor, p_id, p_depende_de int[] | Substitui as predecessoras | ciclo detectado, id inexistente |
| `comentar` | p_codigo, p_autor, p_id, p_texto | Insere comentário | código inválido, texto vazio ou longo |

Todas são `SECURITY DEFINER` com `search_path` fixo e gravam o autor via `set_config('app.autor')` para o trigger de histórico.

## 5. Tempo real

- Canal `postgres_changes` em atividades, dependencias, comentarios e historico.
- Canal de presença: nome, cor e se está editando, para os avatares do cabeçalho.

## 6. Regras de erro

- Erros de negócio saem com `errcode P0001` e mensagem curta em português, exibida em toast.
- Nunca retornar SQL, stack trace ou caminho interno.

## 7. Rate limiting

25 falhas de código em 10 minutos bloqueiam novas tentativas (tabela `private.tentativas`). Limites gerais da API seguem o plano do Supabase.

## 8. APIs de terceiros

- **Supabase**: banco, RLS, RPC e Realtime. Variáveis: VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY. Uso no cliente. Em falha, o app mostra conexão offline e mantém a última leitura.
- **Google Fonts**: Lexend, Source Sans 3, JetBrains Mono. Em falha, caem para fontes do sistema.
