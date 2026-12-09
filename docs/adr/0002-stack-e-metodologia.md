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

<!-- genesis:fill Alternativas avaliadas e por que foram descartadas (custo, maturidade, aderência ao stack do time, lock-in). -->

## Consequências

<!-- genesis:fill Ganhos, custos e riscos assumidos com esta escolha. -->
