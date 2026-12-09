# 0002. Stack e metodologia

Status: Aceito
Data: 2026-12-09

## Contexto

Tipo de projeto: Aplicação Web (web-app).
Objetivo: Cronograma vivo e compartilhado em tempo real da implantação da plataforma LG na Cereal Ouro, com status, responsáveis, dependências, comentários e histórico auditável.

Requisitos não funcionais que pesaram na escolha:

- Leitura pública sem autenticação
- Escrita somente via funções do banco que validam o código de edição
- Toda alteração auditada com autor e data
- Atualização em tempo real abaixo de 2 segundos
- Responsivo de 375 a 1920 px
- WCAG AA de contraste

## Decisão

Stack adotada:

- Linguagens: TypeScript, SQL, Python
- Frameworks: React 19, Vite
- Bibliotecas: @supabase/supabase-js, lucide-react, openpyxl
- Dados: Supabase Postgres, Supabase Realtime
- Deploy: GitHub Pages via GitHub Actions

Metodologia adotada:

- PRD e Design System antes das telas: requisitos, fluxos de usuário e tokens visuais definidos primeiro.
- Scaffold oficial do framework (create-next-app, Vite, Streamlit) e depois adoção pelo genesis, sem brigar com a estrutura do framework.
- Arquitetura por feature (feature-sliced), com UI, lógica de negócio e acesso a dados separados.
- Validação no cliente e sempre de novo no servidor.
- Estados de loading, erro e vazio tratados em todo componente com dados.

## Alternativas consideradas

- **Manter Excel no SharePoint/OneDrive**: já existia, mas sem status calculado, sem dependências visuais, sem histórico por campo e com duas versões divergentes.
- **Microsoft Lists ou Planner**: exigem login Microsoft para todos, inclusive LG, e não têm Gantt com dependências.
- **ClickUp, Monday, Asana**: custo por usuário, login obrigatório e identidade visual genérica.
- **Next.js com backend próprio (Vercel)**: mais peças para manter sem ganho real; o Supabase já entrega API, RLS e tempo real.
- **Firebase**: tempo real equivalente, mas regras de segurança menos expressivas que RLS + RPC em SQL e sem SQL para análise.

## Consequências

Ganhos: custo zero (free tiers), tempo real nativo, segurança no banco, um link sem login, identidade visual própria, código pequeno (cerca de 100 kB gzip).
Custos: dependência do Supabase (mitigada: Postgres padrão, migração exportável), projeto free pausa após inatividade longa.
Riscos: autoria declarada sem login (ver ADR 0004).
