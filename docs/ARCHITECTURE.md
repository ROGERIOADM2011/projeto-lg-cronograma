# ARCHITECTURE, Projeto LG · Cronograma

Descreve como a solução é organizada. Segue o modelo C4 (contexto, containers, componentes) em nível proporcional ao tamanho do projeto.
Decisões estruturais ficam registradas em docs/adr.

## 1. Tipo e metodologia

Tipo: Aplicação Web (web-app), SPA estática com backend gerenciado (Supabase).

- PRD e Design System antes das telas: requisitos, fluxos de usuário e tokens visuais definidos primeiro.
- Scaffold oficial do Vite (React + TypeScript) adotado pelo genesis, sem brigar com a estrutura do framework.
- Separação em camadas: `lib` (domínio, dados, derivação), `views` (telas), `components` (peças reutilizáveis).
- Validação no cliente e sempre de novo no banco (constraints + RPCs).
- Estados de carregando, erro e vazio tratados em todo componente com dados.

### Padrões adotados

- Backend como interface (`Backend`) com duas implementações: Supabase e Local (demonstração).
- Estado derivado puro (`derive.ts`): atraso, dependências, gargalos e indicadores calculados a partir dos dados brutos, nunca gravados.
- Navegação por hash: visão, filtros e atividade aberta vivem na URL (links compartilháveis, funciona em host estático).
- Design tokens em CSS custom properties, tema escuro e claro.
- Escrita só por RPC `SECURITY DEFINER` (ver ADR 0004).

## 2. Contexto (C4 nível 1)

```mermaid
flowchart LR
    gestao([Gestão Cereal Ouro<br/>leitura]) --> app[Projeto LG · Cronograma]
    coord([Coordenação Cereal Ouro<br/>edição]) --> app
    lg([Gerente e consultores LG<br/>edição]) --> app
    deptos([Departamentos RH, TI,<br/>Financeiro, Contábil]) --> app
    app --> supa[(Supabase<br/>Postgres + Realtime)]
    xlsx[[Planilhas Excel<br/>versão LG e versão Cereal Ouro]] -. carga inicial .-> supa
```

## 3. Containers (C4 nível 2)

```mermaid
flowchart LR
    browser[SPA React<br/>GitHub Pages] -- "REST (PostgREST) leitura" --> pg[(Postgres)]
    browser -- "RPC com código de edição" --> pg
    pg -- "postgres_changes" --> rt[Realtime]
    rt -- "WebSocket" --> browser
    browser <-- "presence" --> rt
    script[tools/importar_planilhas.py] -- "gera seed.sql / seed.json" --> pg
```

| Container | Responsabilidade | Tecnologia | Comunicação |
|-----------|------------------|------------|-------------|
| SPA | Visões, filtros, edição, presença | Vite 8, React 19, TypeScript 7 | HTTPS e WebSocket com o Supabase |
| Hospedagem | Servir arquivos estáticos | GitHub Pages via Actions | HTTPS |
| Postgres | Dados, RLS, RPCs, trigger de histórico | Supabase Postgres | PostgREST |
| Realtime | Propagar mudanças e presença | Supabase Realtime | WebSocket |
| Importador | Mesclar as duas planilhas na base | Python 3.11+, openpyxl | Arquivos SQL e JSON |

## 4. Componentes principais

| Módulo | Responsabilidade |
|--------|------------------|
| `src/lib/types.ts` | Tipos de domínio: Atividade, Dependência, Comentário, Histórico, Estado. |
| `src/lib/backend.ts` | Interface `Backend` e implementações `SupabaseBackend` e `LocalBackend` (seed + localStorage + BroadcastChannel). Escolha automática pela presença das variáveis VITE_*. |
| `src/lib/derive.ts` | Estado efetivo (atrasada), grafo de dependências, impacto, bloqueios, gargalos e indicadores de progresso contra tempo. |
| `src/lib/rota.ts` | Estado de navegação no hash da URL (visão, filtros, id aberto, data simulada). |
| `src/lib/useCronograma.ts` | Hook central: carrega, assina tempo real, aplica mudanças otimistas, guarda o editor da sessão. |
| `src/lib/report.ts` | Objeto de fatos do report semanal (atrasadas por data, reagendadas com prazo original reconstruído pelo histórico, concluídas da semana, gargalos, movimentação, verificações A1, A4, A7 a A11) e redação do e-mail em texto e HTML para o Outlook, com as tabelas definidas em `secoes()`. Mascara CPF e troca travessões. |
| `src/views/Report.tsx` | Aba Report: prévia do e-mail, data da edição anterior, cópia formatada, conferência e verificações internas. |
| `src/views/*` | Pulso, Linha do tempo (Gantt), Quadro, Lista e Responsáveis. |
| `src/components/Drawer.tsx` | Detalhe da atividade: edição, dependências, comentários, histórico. Mudança de término só grava com motivo, registrado como comentário. |
| `src/components/Modais.tsx` | Modo edição (nome + código), nova atividade, busca rápida Ctrl+K. |
| `supabase/migrations/0001_schema.sql` | Schema, RLS, trigger de auditoria, RPCs, publicação Realtime. |
| `tools/importar_planilhas.py` | Mescla planilhas: datas da versão LG, IDs e dependências da versão Cereal Ouro. |

## 5. Fluxo de dados principal

```mermaid
sequenceDiagram
    participant U as Usuário
    participant A as SPA
    participant DB as Postgres (RPC)
    participant RT as Realtime
    participant O as Outros navegadores
    U->>A: Abre o link
    A->>DB: select atividades, dependencias, comentarios, historico
    DB-->>A: Snapshot
    A->>RT: Assina postgres_changes + presence
    U->>A: Editar (nome + código)
    A->>DB: rpc verificar_codigo
    U->>A: Muda status para Concluído
    A->>A: Atualização otimista
    A->>DB: rpc atualizar_atividade(código, autor, id, campos)
    DB->>DB: Valida código (bcrypt), grava, trigger registra historico
    DB-->>RT: Evento de mudança
    RT-->>O: Atualiza em tempo real
```

## 6. Estrutura de pastas

```
70. Rota Go Live LG/
├── .github/workflows/pages.yml   deploy no GitHub Pages
├── docs/                         documentação viva (genesis)
│   └── adr/
├── public/                       favicon e logo Cereal Ouro
├── src/
│   ├── components/               Drawer, Modais, Marca, ui
│   ├── data/seed.json            base para o modo demonstração
│   ├── lib/                      types, backend, derive, rota, useCronograma
│   ├── styles/                   tokens.css e app.css
│   ├── views/                    Pulso, Gantt, Quadro, Lista, Responsaveis
│   ├── App.tsx
│   └── main.tsx
├── supabase/
│   ├── migrations/0001_schema.sql
│   └── seed.sql
├── tools/importar_planilhas.py
├── index.html
├── vite.config.ts                base './' para funcionar em subcaminho
└── project.manifest.json
```

## 7. Stack

- Linguagens: TypeScript, SQL, Python
- Frameworks: React 19, Vite 8
- Bibliotecas: @supabase/supabase-js, lucide-react, openpyxl
- Dados: Supabase Postgres, Supabase Realtime
- Deploy: GitHub Pages via GitHub Actions

## 8. Integrações

- **Supabase**: banco, RLS, RPC e Realtime. Variáveis: VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY.

## 9. Atributos de qualidade

- Leitura pública sem autenticação: política RLS `leitura_publica` em todas as tabelas públicas.
- Escrita somente via funções do banco que validam o código de edição: anon não tem insert, update nem delete direto.
- Toda alteração auditada com autor e data: trigger `private.registrar_historico`.
- Atualização em tempo real abaixo de 2 segundos: Realtime `postgres_changes`.
- Responsivo de 375 a 1920 px: validado em 375, 768 e 1440 px.
- WCAG AA de contraste: tokens dos dois temas do Rogério Rocha DS.

## 10. Tratamento de falhas e observabilidade

- Atualização otimista: a tela muda na hora; se a RPC falhar, o snapshot é recarregado e o erro aparece em toast.
- Indicador de conexão no cabeçalho: ao vivo, conectando, offline ou demonstração local.
- Ao reconectar o canal Realtime, o app recarrega o snapshot para não perder eventos.
- Erros do banco chegam como mensagens curtas (`raise exception ... errcode P0001`), sem detalhes internos.
- Bloqueio de força bruta: 25 códigos errados em 10 minutos suspendem novas tentativas.
- Histórico no banco é a trilha de auditoria; não há logs no cliente com dados.

## 11. Decisões de arquitetura

Índice em docs/adr/README.md.
