# SECURITY, Rota Go Live LG

Regras de segurança do projeto. Todo desenvolvedor e todo agente de IA deve seguir este arquivo.
Documentar aqui não substitui implementar a segurança no código.

## 1. Classificação dos dados

Interno não sigiloso. Nomes de consultores e departamentos. Observações passam por máscara de CPF na importação.

## 2. Autenticação e autorização

<!-- genesis:fill Provedor de identidade real do projeto, ou "não se aplica" com justificativa. -->

- Rotas, ferramentas e ações protegidas verificam identidade no servidor.
- Nunca confiar em id de usuário ou papel enviado somente pelo cliente.
- Verificar permissão antes de ler ou alterar dado protegido.

## 3. Segredos e variáveis de ambiente

- Chaves, tokens e connection strings apenas em variáveis de ambiente, carregadas via python-dotenv ou equivalente.
- Nunca hardcoded, nunca em Markdown, nunca em logs.
- .env no .gitignore. .env.example contém somente nomes.
- Credenciais separadas para desenvolvimento e produção.

Variáveis deste projeto:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `LOG_LEVEL`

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
