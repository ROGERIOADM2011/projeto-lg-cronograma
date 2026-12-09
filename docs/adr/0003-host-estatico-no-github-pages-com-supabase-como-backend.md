# 0003. Host estático no GitHub Pages com Supabase como backend

Status: Aceito
Data: 2026-12-09
Relacionado à versão: 0.2.0

## Contexto

O app precisa de um link público, custo zero e tempo real, sem servidor próprio para manter.

## Decisão

Publicar o build do Vite como site estático no GitHub Pages, por GitHub Actions a cada push na `main`. Todo o backend fica no Supabase (Postgres, RLS, RPC, Realtime), acessado direto do navegador com a anon key.

Para funcionar em subcaminho (`/<repositorio>/`) e sem reescrita de rotas no servidor:
- `base: './'` no `vite.config.ts`.
- Roteamento por hash (`#/visao?filtros`), que também torna cada visão filtrada um link compartilhável.

## Alternativas consideradas

- **Vercel ou Netlify**: equivalentes para estático, mas acrescentam outra conta e outro painel; GitHub Pages já está junto do repositório.
- **Servidor próprio (Node ou Python)**: exigiria hospedagem paga ou always-on e manutenção, sem ganho para um app de leitura e escrita simples.
- **Roteamento por caminho (history API)**: quebra no GitHub Pages sem truque de 404.html.

## Consequências

- Custo zero e deploy automático.
- Variáveis VITE_* entram no bundle em build: ficam em Actions secrets e a segurança depende do RLS e das RPCs (ADR 0004).
- Sem Supabase configurado, o mesmo build roda em modo demonstração, útil para apresentar e testar.
- Mudança de domínio ou host não exige mudança de código.
