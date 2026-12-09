# Changelog

Todas as mudanças relevantes deste projeto são registradas aqui.
Formato baseado em Keep a Changelog, versionamento SemVer (MAJOR.MINOR.PATCH).
Seções: Adicionado, Alterado, Atualizado, Corrigido, Removido, Segurança, Documentação, Dependências.

## [Não lançado]

### Segurança

- Escrita protegida por código de edição da equipe, sem login individual (ADR 0004)

### Alterado

- Arquitetura: Auditoria de toda alteração por trigger no banco (ADR 0005)

### Documentação

- Publicado em produção: GitHub Pages com Supabase ao vivo (projeto reaproveitado em us-west-2)

## [0.2.0] - 2026-12-09

### Adicionado

- Cronograma vivo completo: 5 visões, edição por código, tempo real, co-marca Cereal Ouro e deploy no GitHub Pages (ADR 0003)
  - Visões Pulso, Linha do tempo, Quadro, Lista e Responsáveis com filtros na URL e busca Ctrl+K
  - Schema Supabase com RLS de leitura pública, RPCs com código de edição, trigger de histórico e Realtime
  - Importador das duas planilhas (datas LG, IDs e dependências Cereal Ouro): 122 atividades, 29 dependências, 2 marcos
  - Modo demonstração local sem Supabase; temas escuro e claro; responsivo de 375 px a desktop
  - Nome Projeto LG · Cronograma e logo Cereal Ouro no cabeçalho e rodapé; workflow GitHub Pages e README de deploy

## [0.1.0] - 2026-12-09

### Adicionado

- Estrutura inicial gerada pelo project-genesis. Tipo: Aplicação Web (web-app).
- Documentação base: BRIEFING, PRD, ARCHITECTURE, SECURITY, CODE_STYLE, AGENTS e ADRs 0001 e 0002.
