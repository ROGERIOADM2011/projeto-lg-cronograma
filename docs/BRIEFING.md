# BRIEFING / ONBOARDING, Projeto LG · Cronograma

Documento vivo de onboarding. Qualquer pessoa ou agente de IA que chegue ao projeto começa por aqui.
Ele explica o que é a solução, como foi construída, como está hoje e como evoluiu.
Regra: toda mudança relevante atualiza este arquivo, o CHANGELOG.md e, se for decisão estrutural, um ADR.

Última atualização: 2026-12-09
Versão atual: 0.2.0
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

As duas planilhas são mescladas uma única vez por `tools/importar_planilhas.py` (datas da versão LG, IDs e dependências da versão Cereal Ouro) e carregadas no Supabase.
O site estático no GitHub Pages lê tudo do Supabase sem login e recebe as mudanças em tempo real.
Quem tem o código de edição altera status, datas, delegação e comenta; o banco valida o código, grava e registra o histórico.
Atraso, gargalos, impacto e progresso contra tempo são calculados no navegador a partir dos dados.

### Estrutura de pastas

```
70. Rota Go Live LG/
├── .github/workflows/pages.yml   deploy no GitHub Pages
├── docs/                         documentação viva (genesis) e ADRs
├── public/                       favicon e logo Cereal Ouro
├── src/
│   ├── components/               Drawer, Modais, Marca, ui
│   ├── data/seed.json            base do modo demonstração
│   ├── lib/                      types, backend, derive, rota, useCronograma
│   ├── styles/                   tokens.css e app.css
│   └── views/                    Pulso, Gantt, Quadro, Lista, Responsaveis
├── supabase/                     migrations/0001_schema.sql e seed.sql
├── tools/importar_planilhas.py   carga das duas planilhas
├── HANDOFF.md, README.md, AGENTS.md, CLAUDE.md, CHANGELOG.md
└── project.manifest.json
```

## 5. Como rodar

```powershell
npm install
npm run dev
npm run build
npm run lint
```

Sem `.env`, o app abre em modo demonstração (dados do seed no navegador). Publicação completa em README.md.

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

Funciona (validado no navegador em 375, 768 e 1440 px, temas escuro e claro):
- Visões Pulso, Linha do tempo, Quadro, Lista e Responsáveis, filtros na URL, busca Ctrl+K.
- Detalhe com edição, dependências, comentários e histórico; modo edição local testado.
- Co-marca Cereal Ouro no cabeçalho e rodapé; nome Projeto LG · Cronograma.
- Schema Supabase testado em Postgres embarcado; workflow do GitHub Pages pronto.
- Build sem erros (cerca de 101 kB gzip de JS). Lint sem erros, com avisos de estilo de hooks.

Pendente com o responsável:
- Criar o projeto Supabase, rodar schema e seed, definir o código de edição.
- Criar o repositório GitHub, secrets e Pages (commit e push só com confirmação explícita).
- Validar o ID 105 (aparece como LG, Fabian, na versão Cereal Ouro).

## 9. Próximos passos

1. Criar projeto Supabase e aplicar `0001_schema.sql`, `seed.sql` e `private.definir_codigo`.
2. Criar repositório, cadastrar secrets VITE_*, ativar Pages e publicar.
3. Teste de ponta a ponta com dois navegadores (tempo real, presença, histórico).
4. Divulgar o link para gestão, LG e departamentos; congelar as planilhas.
5. Resolver avisos de lint de hooks e considerar exportação PDF do Pulso para o reporte semanal.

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
| 2026-12-09 | 0.2.0 | feat | Cronograma vivo completo: 5 visões, edição por código, tempo real, co-marca Cereal Ouro e deploy no GitHub Pages | 0003 |
| 2026-12-09 | 0.2.0 | security | Escrita protegida por código de edição da equipe, sem login individual | 0004 |
| 2026-12-09 | 0.2.0 | arch | Auditoria de toda alteração por trigger no banco | 0005 |
