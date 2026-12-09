# BRIEFING / ONBOARDING, Rota Go Live LG

Documento vivo de onboarding. Qualquer pessoa ou agente de IA que chegue ao projeto começa por aqui.
Ele explica o que é a solução, como foi construída, como está hoje e como evoluiu.
Regra: toda mudança relevante atualiza este arquivo, o CHANGELOG.md e, se for decisão estrutural, um ADR.

Última atualização: 2026-12-09
Versão atual: 0.1.0
Tipo de projeto: Aplicação Web (web-app)
Responsável: ROGERIOADM2011

## 1. Em uma frase

Cronograma vivo e compartilhado em tempo real da implantação da plataforma LG na Cereal Ouro, com status, responsáveis, dependências, comentários e histórico auditável.

## 2. Problema que resolve

O cronograma vive em duas planilhas Excel divergentes (versão LG com datas oficiais e versão Cereal Ouro com IDs e dependências), sem interatividade, sem histórico e sem visão única para a gestão.

## 3. Para quem

- Gestão da Cereal Ouro (leitura)
- Coordenação do projeto na Cereal Ouro (edição)
- Gerente de projeto e consultores LG (edição)
- Departamentos da Cereal Ouro: RH, TI, Financeiro, Contábil

## 4. Como a solução foi construída

### Metodologia aplicada

- PRD e Design System antes das telas: requisitos, fluxos de usuário e tokens visuais definidos primeiro.
- Scaffold oficial do framework (create-next-app, Vite, Streamlit) e depois adoção pelo genesis, sem brigar com a estrutura do framework.
- Arquitetura por feature (feature-sliced), com UI, lógica de negócio e acesso a dados separados.
- Validação no cliente e sempre de novo no servidor.
- Estados de loading, erro e vazio tratados em todo componente com dados.

### Stack

- Linguagens: TypeScript, SQL, Python
- Frameworks: React 19, Vite
- Bibliotecas: @supabase/supabase-js, lucide-react, openpyxl
- Dados: Supabase Postgres, Supabase Realtime
- Deploy: GitHub Pages via GitHub Actions

### Visão da arquitetura

Resumo em linguagem simples do fluxo principal. O detalhe técnico fica em docs/ARCHITECTURE.md.

<!-- genesis:fill Descrever em 3 a 6 linhas o fluxo principal: de onde vêm os dados ou pedidos, o que processa, onde entrega. -->

### Estrutura de pastas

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

## 5. Como rodar

<!-- genesis:fill Comandos de instalação, execução e teste do stack (ex.: npm install, npm run dev). -->

### Variáveis de ambiente

Definidas em .env (nunca versionado). Modelo em .env.example.

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `LOG_LEVEL`

## 6. Integrações externas

- **Supabase**: Banco, RLS, RPC e Realtime Variáveis: VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY.

## 7. Regras de negócio e restrições

- Atrasada: status diferente de Concluído e Não se aplica com término anterior a hoje
- Datas oficiais vêm da versão LG
- IDs e dependências vêm da versão Cereal Ouro
- Sem CPF ou dado pessoal sensível nas observações
- Identidade visual Rogério Rocha DS v1.3

## 8. Estado atual

<!-- genesis:fill O que já funciona, o que está em construção, o que está bloqueado e por quê. -->

## 9. Próximos passos

<!-- genesis:fill Lista priorizada dos próximos 3 a 5 passos. -->

## 10. Mapa da documentação

- `AGENTS.md`: Instruções para agentes de IA de código e protocolo de evolução
- `CHANGELOG.md`: Histórico de versões e mudanças
- `docs/BRIEFING.md`: Onboarding: visão geral, como foi construído, estado atual e histórico
- `docs/PRD.md`: Requisitos, escopo, regras de negócio e critérios de aceite
- `docs/ARCHITECTURE.md`: Arquitetura C4, fluxos, padrões e integrações
- `docs/SECURITY.md`: Segurança, segredos, LGPD e limites para agentes de IA
- `docs/CODE_STYLE.md`: Convenções de código e gates de qualidade
- `docs/adr/README.md`: Índice de decisões de arquitetura (ADR)
- `docs/DATABASE.md`: Modelo de dados, convenções e migrações
- `docs/API.md`: Contratos de API e integrações externas
- `docs/DESIGN_SYSTEM.md`: Tokens visuais e padrões de interface

## 11. Histórico de evolução

Resumo cronológico das mudanças relevantes. Detalhe completo em CHANGELOG.md, decisões em docs/adr.

<!-- genesis:history -->
| Data | Versão | Tipo | Resumo | ADR |
|------|--------|------|--------|-----|
| 2026-12-09 | 0.1.0 | init | Estrutura, documentação e arquitetura inicial geradas pelo project-genesis | 0001, 0002 |
