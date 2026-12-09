# DATABASE, Rota Go Live LG

Como os dados da solução são estruturados, relacionados, acessados e alterados com segurança.
A parte mais valiosa deste arquivo é o modelo real de dados explicado em linguagem simples.

## 1. Stack de dados

<!-- genesis:fill Banco principal, provedor, ORM ou driver, ferramenta de migração. Ex.: SQL Server via pyodbc, BigQuery via google-cloud-bigquery. -->

## 2. Ambientes e conexão

- Connection strings e credenciais vêm de variáveis de ambiente. Nunca hardcoded.
- Desenvolvimento, homologação e produção usam bases separadas.

## 3. Modelo de dados

Para cada tabela, entidade ou modelo relevante: propósito, campos principais, chave, granularidade e relacionamentos.

<!-- genesis:fill Entidades reais. Exemplo de formato:

### fat_pedido_compra
Propósito: um registro por item de pedido de compra aprovado.
Granularidade: pedido x item.
Chave: (num_pedido, item).
Campos: num_pedido, item, dt_emissao, fornecedor_id, valor_total_liquido.
Relacionamentos: fornecedor_id -> dim_fornecedor.id.
Particionamento: dt_emissao (dia). Clustering: fornecedor_id.
-->

```mermaid
erDiagram
    ENTIDADE_A ||--o{ ENTIDADE_B : possui
```

## 4. Convenções

- Tabelas fato com prefixo fat_, dimensões com dim_, staging com stg_.
- Nomes em snake_case, sem acentos.
- Chaves estáveis, datas em UTC ou fuso documentado.
- Índices, partições e clusters apenas quando justificados por padrão de consulta.
- Não armazenar o mesmo fato em mais de um lugar sem motivo documentado.

## 5. Migrações e mudanças de schema

1. Atualizar a definição do schema.
2. Criar script de migração versionado.
3. Revisar e testar em ambiente de desenvolvimento.
4. Aplicar pelo processo de deploy do projeto.
5. Registrar com genesis evolve e atualizar este arquivo.

Nunca alterar produção manualmente para pular uma migração.

## 6. Dados de teste

Scripts de seed geram apenas dados fictícios. Nunca usar dados reais de pessoas ou segredos de produção.

## 7. Segurança em produção

- Backup dos dados importantes.
- Nenhuma mudança destrutiva de schema sem plano de migração e rollback.
- Nunca executar comandos de reset contra produção.
- Transações para operações que precisam ter sucesso ou falhar juntas.
- Seguir SECURITY.md para acesso e dados sensíveis.
