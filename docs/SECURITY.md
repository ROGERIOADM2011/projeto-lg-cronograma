# SECURITY, Projeto LG · Cronograma

Regras de segurança do projeto. Todo desenvolvedor e todo agente de IA deve seguir este arquivo.
Documentar aqui não substitui implementar a segurança no código.

## 1. Classificação dos dados

Interno não sigiloso. Nomes de consultores e departamentos. Observações passam por máscara de CPF na importação.

## 2. Autenticação e autorização

Provedor de identidade: não se aplica. Decisão do responsável: o dado não é sensível e o acesso precisa ser sem login (ADR 0004).

- Leitura: pública para quem tiver o link, via RLS `leitura_publica` (somente select para anon).
- Escrita: anon não tem insert, update ou delete em nenhuma tabela. Toda escrita passa por RPC `SECURITY DEFINER` que valida o código de edição da equipe contra hash bcrypt em `private.config`.
- O nome do autor é declarado pelo usuário e serve para assinatura e histórico, não como prova de identidade. Risco aceito e documentado.
- Bloqueio de força bruta: 25 falhas em 10 minutos.
- Troca do código: `select private.definir_codigo('NOVO');` no SQL Editor, efeito imediato.
- O código nunca é versionado, nunca vai em URL e fica só na sessão do navegador de quem editou.

## 3. Segredos e variáveis de ambiente

- Chaves, tokens e connection strings apenas em variáveis de ambiente, carregadas via python-dotenv ou equivalente.
- Nunca hardcoded, nunca em Markdown, nunca em logs.
- .env no .gitignore. .env.example contém somente nomes.
- Credenciais separadas para desenvolvimento e produção.

Variáveis deste projeto:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `LOG_LEVEL`

A anon key é pública por desenho (vai no bundle do navegador). A proteção está no RLS e nas RPCs. A service role key nunca entra neste projeto. No GitHub, as duas VITE_* ficam em Actions secrets.

## 4. Validação de entrada

- Validar toda entrada controlada por usuário, arquivo ou API externa.
- Validar de novo no servidor, mesmo que a interface já valide.
- Rejeitar campos inesperados e tipos inválidos (Pydantic, Zod ou equivalente).

## 5. Acesso a dados

- Queries sempre parametrizadas. Proibido concatenar strings em SQL.
- Menor privilégio para usuários de banco e contas de serviço.
- Coletar e reter apenas o dado necessário (LGPD, princípio da necessidade).

## 6. Erros e logs

Mensagens de erro ao usuário nunca revelam credenciais, stack traces, caminhos internos ou dados pessoais.
Logs usam logging.getLogger(__name__), sem dados sensíveis, com contexto suficiente para diagnóstico.

## 7. Dependências e infraestrutura

- Dependências com versão fixada e revisadas antes de upgrade.
- Nada de baixar e executar código de fonte não confiável.

## 8. Regras para agentes de IA

O agente de código deve:
- Nunca inventar ou hardcodar credenciais de produção.
- Nunca desabilitar autenticação ou validação para fazer algo funcionar.
- Nunca expor segredos em código cliente, logs ou documentação.
- Nunca executar ação destrutiva ou irreversível sem confirmação explícita.
- Pedir esclarecimento quando uma mudança pedida conflitar com este arquivo.
