# AGENTS.md, Projeto LG · Cronograma

Instruções para qualquer agente de IA de código (Claude Code, Cursor, Codex) que trabalhe neste repositório.
Estes arquivos são contexto, não mágica: o código gerado ainda precisa de revisão, testes e verificação de segurança.

## Projeto

- Nome: Projeto LG · Cronograma (rota-go-live-lg)
- Tipo: Aplicação Web (web-app)
- Objetivo: Cronograma vivo e compartilhado em tempo real da implantação da plataforma LG na Cereal Ouro, com status, responsáveis, dependências, comentários e histórico auditável.
- Versão: 0.3.0

## Leitura obrigatória antes de qualquer mudança

1. docs/BRIEFING.md, visão geral, estado atual e histórico.
2. O documento específico da tarefa, conforme a tabela abaixo.
3. O código existente relacionado, para seguir os padrões já adotados.

| Tarefa | Ler antes |
|--------|-----------|
| Qualquer mudança | docs/BRIEFING.md, docs/CODE_STYLE.md |
| Nova funcionalidade | docs/PRD.md, docs/ARCHITECTURE.md |
| Banco, schema ou tabelas | docs/DATABASE.md, docs/SECURITY.md |
| Endpoint, integração ou webhook | docs/API.md, docs/SECURITY.md |
| Interface e telas | docs/DESIGN_SYSTEM.md |
| Decisão estrutural | docs/adr/README.md, docs/ARCHITECTURE.md |

## Regras de trabalho

- Não inventar modelos de dados, padrões de API, dependências ou regras de segurança que não estejam documentados ou não sejam necessários.
- Se a documentação conflitar com o código existente, sinalizar o conflito antes de uma mudança grande.
- Validar cada etapa antes de avançar em construções complexas.
- Nunca executar ação destrutiva ou irreversível sem confirmação explícita.
- Credenciais sempre via .env. Nunca em código, logs ou Markdown.

## Protocolo de evolução (obrigatório ao concluir qualquer mudança relevante)

Toda mudança que altere comportamento, arquitetura, dependências, dados, API ou segurança precisa, antes de ser considerada concluída:

1. Atualizar o documento de domínio afetado (API.md, DATABASE.md, SECURITY.md, TOPOLOGY.md etc.).
2. Registrar a mudança com o project-genesis:
   `python "$HOME/.claude/skills/project-genesis/scripts/genesis.py" evolve --target . --kind <feat|fix|upgrade|refactor|arch|security|docs|remove> --summary "<resumo>"`
   Isso atualiza CHANGELOG.md, o histórico do docs/BRIEFING.md e a versão no project.manifest.json.
3. Se a mudança for uma decisão estrutural (nova tecnologia, novo padrão, troca de banco, nova topologia de agentes), abrir um ADR com `--adr "<título>"`.
4. Atualizar as seções "Estado atual" e "Próximos passos" do BRIEFING.
5. Rodar `python "$HOME/.claude/skills/project-genesis/scripts/genesis.py" check --target .` e resolver os erros.

## Qualidade

- Lint, checagem de tipos e testes do stack do projeto.
- `python "$HOME/.claude/skills/project-genesis/scripts/genesis.py" check --target .`
