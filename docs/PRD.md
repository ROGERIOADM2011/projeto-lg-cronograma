# PRD, Rota Go Live LG

Documento de requisitos do produto. Define o que será construído e como saberemos que deu certo.
Não descreve como implementar, isso fica em ARCHITECTURE.md.

## 1. Objetivo

Cronograma vivo e compartilhado em tempo real da implantação da plataforma LG na Cereal Ouro, com status, responsáveis, dependências, comentários e histórico auditável.

## 2. Problema e contexto

O cronograma vive em duas planilhas Excel divergentes (versão LG com datas oficiais e versão Cereal Ouro com IDs e dependências), sem interatividade, sem histórico e sem visão única para a gestão.

## 3. Usuários e stakeholders

- Gestão da Cereal Ouro (leitura)
- Coordenação do projeto na Cereal Ouro (edição)
- Gerente de projeto e consultores LG (edição)
- Departamentos da Cereal Ouro: RH, TI, Financeiro, Contábil

## 4. Escopo

### Dentro do escopo

- Importação das duas planilhas em base única no Supabase
- Visões Pulso, Linha do tempo (Gantt com dependências), Quadro por status, Lista e Responsáveis
- Edição de status, datas, %, responsável e observação
- Comentários por atividade
- Histórico automático de alterações
- Tempo real e presença
- Leitura sem login, edição por código de equipe
- Publicação no GitHub Pages

### Fora do escopo

- Login individual e perfis de acesso
- Envio automático do e-mail semanal (fica com o agente do prompt mestre)
- Sincronização de volta para o Excel

## 5. Requisitos funcionais

- Ver todas as atividades com status calculado de atraso
- Alterar status entre Não iniciado, Em andamento, Atrasado, Concluído e Não se aplica
- Delegar responsável: LG e consultor, ou Cereal Ouro e departamento
- Comentar atividades
- Ver cadeias de dependência e gargalos
- Filtrar por aplicação, organização, responsável e status

## 6. Requisitos não funcionais

- Leitura pública sem autenticação
- Escrita somente via funções do banco que validam o código de edição
- Toda alteração auditada com autor e data
- Atualização em tempo real abaixo de 2 segundos
- Responsivo de 375 a 1920 px
- WCAG AA de contraste

## 7. Regras de negócio

- Atrasada: status diferente de Concluído e Não se aplica com término anterior a hoje
- Datas oficiais vêm da versão LG
- IDs e dependências vêm da versão Cereal Ouro
- Sem CPF ou dado pessoal sensível nas observações
- Identidade visual Rogério Rocha DS v1.3

## 8. Critérios de aceite

<!-- genesis:fill Para cada requisito funcional crítico, um critério verificável no formato Dado, Quando, Então. -->

## 9. Métricas de sucesso

- Gestão consulta o link em vez da planilha
- Status atualizados semanalmente por LG e Cereal Ouro
- Zero divergência entre visão LG e visão Cereal Ouro

## 10. Premissas, riscos e dependências

<!-- genesis:fill Premissas assumidas, riscos com impacto e mitigação, dependências de outras equipes ou sistemas. -->

## 11. Dados sensíveis e conformidade

Interno não sigiloso. Nomes de consultores e departamentos. Observações passam por máscara de CPF na importação.
