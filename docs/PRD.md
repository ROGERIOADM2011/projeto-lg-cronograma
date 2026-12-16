# PRD, Projeto LG · Cronograma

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
- Geração do report semanal de atrasadas no padrão do e-mail de status (aba Report), com movimentação calculada pelo histórico
- Report com reagendadas e concluídas da semana: prazo original, prazo novo, quantas vezes mudou, se já estava vencido ao mudar e motivo; assunto com o quadro de atrasadas, reagendadas e concluídas
- Motivo obrigatório para mudar o prazo de uma atividade

### Fora do escopo

- Login individual e perfis de acesso
- Envio automático do e-mail semanal: o app gera e copia, o envio pelo Outlook segue manual e aprovado por Rogério Rocha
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

- **Atraso calculado.** Dado uma atividade Em andamento com término 05/12, quando hoje é 09/12, então ela aparece como Atrasada em todas as visões e conta no KPI Atrasadas.
- **Alterar status.** Dado o modo edição ativo, quando mudo o status para Concluído, então o percentual vai a 100%, a mudança aparece em outro navegador aberto em até 2 segundos e o histórico registra autor, valor anterior e novo.
- **Delegar.** Dado uma atividade, quando escolho Cereal Ouro e departamento RH, então ela passa a aparecer no cartão RH da visão Responsáveis.
- **Comentar.** Dado o modo edição ativo, quando envio um comentário, então ele aparece no detalhe com meu nome e data.
- **Dependências.** Dado a atividade 93, quando abro a Linha do tempo com "Todas as ligações" ou passo o mouse nela, então predecessoras e sucessoras ficam destacadas e as setas aparecem.
- **Sem código, sem escrita.** Dado alguém sem o código, quando tenta editar, então o banco recusa e nada muda.
- **Link compartilhável.** Dado filtros aplicados e uma atividade aberta, quando copio a URL e abro em outro navegador, então vejo a mesma visão filtrada e o mesmo detalhe.
- **Prazo reagendado visível.** Dada uma atividade com prazo vencido que recebe uma data futura, quando gero o report, então ela sai da tabela de atrasadas, entra em Reagendadas na semana com prazo original, novo prazo, adiamentos, "Vencido ao mudar: Sim" e motivo, e conta no assunto como reagendada.
- **Motivo obrigatório.** Dado o modo edição, quando mudo o término de uma atividade, então nada é gravado até eu informar o motivo e clicar em Salvar prazo; o motivo vira comentário da atividade.

## 9. Métricas de sucesso

- Gestão consulta o link em vez da planilha
- Status atualizados semanalmente por LG e Cereal Ouro
- Zero divergência entre visão LG e visão Cereal Ouro

## 10. Premissas, riscos e dependências

Premissas:
- Datas oficiais são as da versão LG; IDs, dependências e delegação, da versão Cereal Ouro.
- O código de edição é compartilhado só com coordenação Cereal Ouro e equipe LG.
- Após a carga inicial, o app passa a ser a fonte da verdade; as planilhas deixam de ser editadas.

Riscos:
| Risco | Impacto | Mitigação |
|-------|---------|-----------|
| Código de edição vaza | Alterações indevidas | Histórico mostra quem e o quê; trocar o código com `private.definir_codigo` |
| Nome de autor falso | Auditoria menos confiável | Risco aceito (sem login por decisão); código restrito à equipe |
| Projeto Supabase free pausado por inatividade | Link fora do ar | Uso semanal mantém ativo; reativar no painel |
| Planilhas continuarem sendo editadas em paralelo | Divergência | Comunicar o link como fonte única |
| ID 105 com organização divergente entre as versões | Delegação errada | Validar com Rogério Rocha e corrigir no app |

Dependências: projeto Supabase criado pelo responsável; repositório GitHub com Pages ativo.

## 11. Dados sensíveis e conformidade

Interno não sigiloso. Nomes de consultores e departamentos. Observações passam por máscara de CPF na importação.
