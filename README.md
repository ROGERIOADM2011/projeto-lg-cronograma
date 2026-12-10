# Projeto LG · Cronograma

Cronograma vivo da implantação da plataforma LG (Folha e Ponto) na Cereal Ouro. Um link aberto para toda a gestão, sem login, com status, responsáveis, dependências, comentários e contagem para os Go Lives, sincronizado em tempo real.

## O que entrega

- **Pulso**: medidor de entrega contra tempo decorrido, contagem para Go Live Ponto e Go Live Folha, KPIs (atrasadas, vencem em 14 dias, bloqueadas, em andamento), gargalos do caminho crítico e entregas próximas.
- **Linha do tempo**: Gantt por aplicação e grupo, linha de hoje, marcos de Go Live e cadeia de dependências destacada.
- **Quadro**: kanban por status (Não iniciado, Em andamento, Atrasado, Concluído).
- **Lista**: tabela ordenável, nova atividade e exportação CSV.
- **Responsáveis**: LG por consultor e Cereal Ouro por departamento.
- **Report**: e-mail semanal de atrasadas pronto para o Outlook (assunto, resumo, gargalo, movimentação desde a edição anterior e tabela), com conferência dos números e verificações internas.
- **Detalhe da atividade**: status, datas, percentual, delegação, dependências, comentários e histórico de auditoria.
- Filtros, busca e atividade aberta ficam na URL: qualquer visão filtrada vira um link compartilhável. `Ctrl+K` abre a busca rápida.
- Tema escuro (padrão) e claro, responsivo de 375 px a telas largas.

**Atrasado** é calculado: prazo vencido e não concluído. Ninguém precisa marcar manualmente.

## Arquitetura em uma linha

Site estático (Vite + React + TypeScript) no GitHub Pages, lendo e gravando no Supabase (Postgres + Realtime). Leitura pública via RLS; escrita só por funções RPC que validam um **código de edição** guardado com hash bcrypt. Todo update gera histórico por trigger. Sem Supabase configurado, o app roda em **modo demonstração** com os dados do seed salvos no navegador.

Detalhes em [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/DATABASE.md](docs/DATABASE.md) e [docs/SECURITY.md](docs/SECURITY.md).

## Rodar localmente

```powershell
npm install
```

```powershell
npm run dev
```

Sem `.env`, abre em modo demonstração. Para apontar ao Supabase, copie `.env.example` para `.env` e preencha `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.

## Publicar (Supabase + GitHub Pages)

### 1. Supabase

1. Crie um projeto em supabase.com (região São Paulo, `sa-east-1`).
2. No **SQL Editor**, rode o conteúdo de `supabase/migrations/0001_schema.sql` (tabelas, RLS, trigger de histórico, RPCs, Realtime).
3. Ainda no SQL Editor, rode `supabase/seed.sql` (122 atividades, 29 dependências, 2 marcos de Go Live).
4. Defina o código de edição que será passado para quem pode alterar o cronograma:
   ```sql
   select private.definir_codigo('SEU-CODIGO-AQUI');
   ```
   Para trocar o código depois, rode o mesmo comando com o novo valor. O código antigo para de funcionar na hora.
5. Em **Project Settings > API**, copie a `Project URL` e a chave `anon public`.

### 2. GitHub

1. Crie o repositório e faça o push da branch `main`.
2. Em **Settings > Secrets and variables > Actions**, crie os secrets `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.
3. Em **Settings > Pages**, em *Source*, escolha **GitHub Actions**.
4. O workflow `.github/workflows/pages.yml` publica a cada push na `main` (ou manualmente em *Actions > Deploy GitHub Pages > Run workflow*).

O link final fica no formato `https://<usuario>.github.io/<repositorio>/`.

## Edição

Qualquer pessoa com o link vê tudo. Para alterar, clique em **Editar**, informe seu nome e o código de edição. O nome assina comentários e histórico. Após 25 códigos errados em 10 minutos, as tentativas são bloqueadas temporariamente.

## Atualizar a base a partir das planilhas

`tools/importar_planilhas.py` lê `Cronograma LG - Versão LG.xlsx` (datas oficiais) e `Cronograma LG - Versão Cereal Ouro.xlsx` (IDs, dependências, delegação) e regenera `supabase/seed.sql` e `src/data/seed.json`. Use só para carga inicial ou recarga completa: depois do go-live do app, a fonte da verdade é o Supabase.

## Stack

Vite 8, React 19, TypeScript 7, @supabase/supabase-js, lucide-react. Identidade visual: Rogério Rocha DS v1.3 (Lexend, Source Sans 3, JetBrains Mono).
