# 0001. Registrar decisões de arquitetura

Status: Aceito
Data: 2026-12-09

## Contexto

Projetos construídos com apoio de agentes de IA perdem rapidamente o porquê das escolhas. Sem registro, o agente e as pessoas repetem discussões ou revertem decisões sem saber.

## Decisão

Toda decisão estrutural será registrada como ADR em docs/adr, numerada e imutável. Mudanças de decisão geram um novo ADR que substitui o anterior.
O registro é feito com `python "$HOME/.claude/skills/project-genesis/scripts/genesis.py" evolve --kind arch --adr "<título>"`.

## Consequências

- Histórico de decisões auditável e legível por humanos e agentes.
- Pequeno custo de escrita a cada decisão relevante.
