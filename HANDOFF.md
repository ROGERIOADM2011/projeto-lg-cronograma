# Handoff · Projeto LG · Cronograma

Data: 09/12/2026. Projeto: `D:\PROJETOS\PORTFÓLIO\70. Rota Go Live LG` (git, branch main, só o commit inicial da genesis; todo o código e a documentação abaixo estão sem commit).

Nome do app: **Projeto LG · Cronograma** (antes "Rota Go Live"). As chaves internas de localStorage continuam com o prefixo `rota-go-live:` de propósito, para não perder preferências salvas.

## Pedido de Rogério Rocha

Cronograma vivo da implantação LG na Cereal Ouro, interativo e compartilhável em tempo real para a gestão. Status (Não iniciado, Em andamento, Atrasado, Concluído), comentários e delegação de responsável (LG com consultor ou Cereal Ouro com departamento). Supabase como banco. Sem login para ler. Visual SaaS moderno com a identidade Rogério Rocha DS v1.3 e a logo da Cereal Ouro.

## Decisões (com o usuário)

- Edição protegida por código da equipe validado no banco (ADR 0004), histórico por trigger (ADR 0005).
- Host GitHub Pages com Supabase (ADR 0003). Criar repo e fazer push só com confirmação explícita.
- Rogério cria o projeto Supabase.

## Pronto e validado

- Build sem erros (`npm run build`), lint sem erros (avisos de estilo de hooks restantes).
- Testado no navegador: 5 visões, drawer, modo edição local, paleta Ctrl+K, temas escuro e claro, 375, 768 e 1440 px.
- Logo Cereal Ouro (PNG estático extraído do SVG oficial) no cabeçalho e no rodapé: `public/logo-cerealouro.png`.
- `.github/workflows/pages.yml` e README com o passo a passo Supabase + GitHub Pages.
- Documentação genesis completa, ADRs 0003 a 0005, versão 0.2.0, `genesis check` sem erros.

## Falta (com o responsável)

1. Criar o projeto Supabase, rodar `supabase/migrations/0001_schema.sql`, `supabase/seed.sql` e `select private.definir_codigo('CODIGO');`.
2. Commit, criação do repositório, secrets VITE_* e Pages (só com OK explícito de Rogério Rocha).
3. Teste de ponta a ponta com dois navegadores contra o Supabase real.
4. Validar o ID 105 (aparece como LG, Fabian, na versão Cereal Ouro).

## Observação de ambiente

O preview do Claude lê `.claude/launch.json` da pasta da sessão original (`...\Analise Lg x FAP\.claude\launch.json`), que aponta para este projeto com `npm --prefix`. Pode ser apagado quando não precisar mais do preview por aquela sessão.

Regras do usuário: português brasileiro, nunca travessão, sem emoji como tópico, validar cada etapa, explicar código, nunca hardcode de segredo, ações destrutivas só com confirmação.
