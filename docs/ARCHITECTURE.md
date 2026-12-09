# ARCHITECTURE, Rota Go Live LG

Descreve como a solução é organizada. Segue o modelo C4 (contexto, containers, componentes) em nível proporcional ao tamanho do projeto.
Decisões estruturais ficam registradas em docs/adr.

## 1. Tipo e metodologia

Tipo: Aplicação Web (web-app)

- PRD e Design System antes das telas: requisitos, fluxos de usuário e tokens visuais definidos primeiro.
- Scaffold oficial do framework (create-next-app, Vite, Streamlit) e depois adoção pelo genesis, sem brigar com a estrutura do framework.
- Arquitetura por feature (feature-sliced), com UI, lógica de negócio e acesso a dados separados.
- Validação no cliente e sempre de novo no servidor.
- Estados de loading, erro e vazio tratados em todo componente com dados.

### Padrões adotados

- Feature-sliced design
- Server-side validation
- Design tokens
- Componentes reutilizáveis

## 2. Contexto (C4 nível 1)

Quem usa o sistema e com quais sistemas externos ele conversa.

```mermaid
flowchart LR
    user([Usuário]) --> system[Rota Go Live LG]
    system --> ext[(Sistema externo)]
```

<!-- genesis:fill Substituir o diagrama acima pelos atores e sistemas reais. -->

## 3. Containers (C4 nível 2)

Aplicações, serviços, bancos, filas e agentes que compõem a solução.

<!-- genesis:fill Diagrama mermaid e tabela: container, responsabilidade, tecnologia, comunicação. -->

## 4. Componentes principais

<!-- genesis:fill Módulos internos relevantes e suas responsabilidades. Não documentar funções pequenas. -->

## 5. Fluxo de dados principal

<!-- genesis:fill Sequência passo a passo do caminho feliz, com mermaid sequenceDiagram quando ajudar. -->

## 6. Estrutura de pastas

```
rota-go-live-lg/
├── docs/
│   ├── adr/
│   │   └── README.md
│   ├── API.md
│   ├── ARCHITECTURE.md
│   ├── BRIEFING.md
│   ├── CODE_STYLE.md
│   ├── DATABASE.md
│   ├── DESIGN_SYSTEM.md
│   ├── PRD.md
│   └── SECURITY.md
├── .env.example
├── .gitignore
├── AGENTS.md
├── CHANGELOG.md
├── CLAUDE.md
├── project.manifest.json
└── README.md
```

## 7. Stack

- Linguagens: TypeScript, SQL, Python
- Frameworks: React 19, Vite
- Bibliotecas: @supabase/supabase-js, lucide-react, openpyxl
- Dados: Supabase Postgres, Supabase Realtime
- Deploy: GitHub Pages via GitHub Actions

## 8. Integrações

- **Supabase**: Banco, RLS, RPC e Realtime Variáveis: VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY.

## 9. Atributos de qualidade

Como a arquitetura atende os requisitos não funcionais.

- Leitura pública sem autenticação
- Escrita somente via funções do banco que validam o código de edição
- Toda alteração auditada com autor e data
- Atualização em tempo real abaixo de 2 segundos
- Responsivo de 375 a 1920 px
- WCAG AA de contraste

## 10. Tratamento de falhas e observabilidade

<!-- genesis:fill Retry, timeouts, idempotência, logs, métricas, alertas. -->

## 11. Decisões de arquitetura

Índice em docs/adr/README.md.
