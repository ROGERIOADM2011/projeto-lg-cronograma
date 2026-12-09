# API, Rota Go Live LG

Como frontend, backend, agentes e serviços externos se comunicam.
Se o projeto usar GraphQL, tRPC, server actions ou filas em vez de REST, documente esse padrão no lugar dos exemplos.

## 1. Configuração base

- Desenvolvimento: <!-- genesis:fill URL local -->
- Produção: <!-- genesis:fill URL de produção ou "não se aplica" -->
- Formato: JSON
- Versionamento: prefixo /api/v1

## 2. Autenticação

Endpoints protegidos exigem sessão ou token válido (Authorization: Bearer <token>).
Credenciais de servidor nunca chegam ao navegador ou ao cliente.

## 3. Convenções de endpoint

Substantivos para recursos:

```
GET    /api/v1/<recurso>
GET    /api/v1/<recurso>/:id
POST   /api/v1/<recurso>
PATCH  /api/v1/<recurso>/:id
DELETE /api/v1/<recurso>/:id
```

## 4. Endpoints

<!-- genesis:fill Para cada endpoint real: método, rota, propósito, autenticação, request, response de sucesso e de erro. -->

## 5. Formato de resposta

Sucesso:
```json
{ "success": true, "data": { } }
```

Erro:
```json
{ "success": false, "error": { "code": "INVALID_INPUT", "message": "Mensagem útil sem detalhes internos." } }
```

## 6. Códigos de status

200 sucesso, 201 criado, 400 requisição inválida, 401 autenticação necessária, 403 sem permissão, 404 não encontrado, 409 conflito, 429 excesso de requisições, 500 erro inesperado.

## 7. Regras de erro

- Formato de erro consistente em toda a API.
- Nunca retornar stack traces, SQL ou caminhos internos.

## 8. Rate limiting

Aplicar em autenticação, geração por IA, formulários públicos e buscas custosas.

## 9. APIs de terceiros

- **Supabase**: Banco, RLS, RPC e Realtime Variáveis: VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY.

Para cada integração: provedor, propósito, variáveis de ambiente, uso no servidor ou cliente, webhooks e comportamento esperado em falha.
