# DESIGN_SYSTEM, Projeto LG · Cronograma

Linguagem visual e padrões de interface, derivados do Rogério Rocha DS v1.3 com a co-marca Cereal Ouro.

## 1. Princípios

1. **A resposta antes do dado.** A primeira tela diz em uma frase se o projeto está adiantado ou atrasado ("A entrega está 18 pontos atrás do calendário").
2. **Laranja é o agora.** O acento laranja fica reservado para o tempo presente: ponteiro do medidor, linha de hoje no Gantt e foco. Nada mais compete com ele.
3. **Status por cor e por texto.** Toda cor de status vem acompanhada de rótulo ou ícone; nunca só cor.
4. **Densidade executiva.** Muita informação por tela, hierarquia tipográfica forte, nada de decoração sem função.
5. **Tudo é link.** Cada visão filtrada e cada atividade aberta tem URL própria para mandar no WhatsApp ou e-mail.

Assinatura visual: o medidor (arco = entrega, ponteiro = tempo decorrido). Quando o ponteiro passa do arco, o cronograma está comprimindo.

## 2. Tokens

Definidos em `src/styles/tokens.css`. Tema escuro `escuro` (padrão) e claro `branca`, alternados por `data-theme` no `<html>`.

### Cores

| Token | Escuro | Claro | Uso |
|-------|--------|-------|-----|
| --primary-bg | papel #F5F0EB | #1B3A5C | Botões principais |
| --accent | laranja #E8672A | #E8672A | O agora: ponteiro, linha de hoje |
| --sinal | azul sinal #6AB4FF | #26507C | Foco, seleção, links |
| --bg | tinta #070F1C | #FFFFFF | Fundo |
| --text | papel #F5F0EB | #1B3A5C | Texto principal |
| --st-concluida | #16C45A | #0F7A3C | Concluído |
| --st-andamento | #6AB4FF | #26507C | Em andamento |
| --st-atrasada | #FF7A6E | #B3261E | Atrasado |
| --st-nao-iniciada | #7286A0 | #5A7491 | Não iniciado |
| --org-lg | #6AB4FF | #26507C | Selo LG |
| --org-co | #E8C27A | #9A6A12 | Selo Cereal Ouro |

Componentes usam apenas tokens, nunca cores fixas.

### Tipografia, espaçamento e raio

- Display: Lexend (títulos, números, abas). Corpo: Source Sans 3. Dados e IDs: JetBrains Mono.
- Escala de espaçamento em múltiplos de 4 px.
- Raios: `--r-sm` 4 px, `--r-md`, `--r-lg` e `--r-pill` para chips.

## 3. Componentes

CSS próprio (sem framework de UI), ícones lucide-react.

- Cabeçalho com co-marca: logo Cereal Ouro, separador, marca do projeto (medidor) e nome.
- Medidor (gauge), cartões de Go Live com contagem regressiva, KPIs, lista de gargalos.
- Gantt com coluna de rótulos fixa, linha de hoje, marcos em losango e setas de dependência.
- Quadro kanban, tabela ordenável, cartões de responsáveis.
- Drawer lateral de detalhe, modais, paleta Ctrl+K, toasts, avatares de presença, chips de status e organização.

## 4. Estados obrigatórios

Todo componente com dados trata carregando (esqueleto), erro (toast + indicador de conexão), vazio (mensagem com ação) e sucesso.

## 5. Acessibilidade e responsividade

- Contraste mínimo WCAG AA nos dois temas.
- Navegação por teclado, foco visível em azul sinal, link "Pular para o conteúdo", `/` foca a busca e Ctrl+K abre a paleta.
- Layout validado em 375, 768 e 1440 px. No celular, filtros viram faixa rolável e o Gantt reduz a coluna de rótulos.
- `prefers-reduced-motion` respeitado.
