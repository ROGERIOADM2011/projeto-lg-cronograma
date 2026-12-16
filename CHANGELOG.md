# Changelog

Todas as mudanças relevantes deste projeto são registradas aqui.
Formato baseado em Keep a Changelog, versionamento SemVer (MAJOR.MINOR.PATCH).
Seções: Adicionado, Alterado, Atualizado, Corrigido, Removido, Segurança, Documentação, Dependências.

## [Não lançado]

## [0.4.0] - 2026-12-16

### Adicionado

- Report com reagendadas e concluídas da semana e motivo obrigatório para mudar prazo
  - Assunto com o quadro: atrasadas, reagendadas e concluídas
  - Reagendadas: prazo original pelo histórico, prazo anterior e novo, adiamentos, vencido ao mudar e motivo
  - Concluídas na semana com dias além do prazo original; A11 para adiamento sem motivo
  - Detalhe da atividade só grava novo término com motivo, salvo como comentário
  - Todo ID citado no texto do e-mail vem com a descrição da atividade
- Histórico e comentários lidos por paginação completa

## [0.3.0] - 2026-12-10

### Segurança

- Escrita protegida por código de edição da equipe, sem login individual (ADR 0004)

### Alterado

- Arquitetura: Auditoria de toda alteração por trigger no banco (ADR 0005)

### Documentação

- Publicado em produção: GitHub Pages com Supabase ao vivo (projeto reaproveitado em us-west-2)

### Adicionado

- Aba Report: e-mail semanal de atrasadas pronto para o Outlook
  - Objeto de fatos em src/lib/report.ts: atrasadas por data, por empresa, desatualizadas (14 dias), dependências, gargalo e segundo ponto
  - Movimentação desde a edição anterior reconstruída pela tabela historico, sem snapshots
  - Cópia formatada (HTML + texto), conferência dos números e verificações internas A1, A4, A7 a A10
  - Máscara de CPF e troca de travessões em todo texto vindo do cronograma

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
