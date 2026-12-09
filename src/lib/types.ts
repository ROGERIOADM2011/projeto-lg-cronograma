/** Tipos de domínio do Projeto LG · Cronograma. */

export const STATUS = ['Não iniciado', 'Em andamento', 'Atrasado', 'Concluído', 'Não se aplica'] as const
export type Status = (typeof STATUS)[number]
export type Organizacao = 'LG' | 'Cereal Ouro'
export type Aplicacao = 'Folha' | 'Ponto'

/** Estado efetivo: combina o status gravado com o prazo. */
export type Estado = 'concluida' | 'atrasada' | 'andamento' | 'nao-iniciada' | 'na'

export interface Atividade {
  id: number
  ordem: number
  aplicacao: Aplicacao
  grupo: string
  titulo: string
  papel: string | null
  organizacao: Organizacao
  responsavel: string | null
  inicio: string | null
  termino: string | null
  percentual: number
  status: Status
  marco: boolean
  observacao: string | null
  atualizado_em?: string | null
  atualizado_por?: string | null
}

export interface Dependencia {
  atividade_id: number
  depende_de: number
}

export interface Comentario {
  id: number
  atividade_id: number
  autor: string
  texto: string
  criado_em: string
}

export interface Historico {
  id: number
  atividade_id: number
  campo: string
  valor_anterior: string | null
  valor_novo: string | null
  autor: string
  criado_em: string
}

export interface Snapshot {
  atividades: Atividade[]
  dependencias: Dependencia[]
  comentarios: Comentario[]
  historico: Historico[]
}

export type CamposEditaveis = Partial<
  Pick<Atividade, 'titulo' | 'organizacao' | 'responsavel' | 'inicio' | 'termino' | 'percentual' | 'status' | 'observacao' | 'grupo'>
>

export type NovaAtividade = Pick<Atividade, 'aplicacao' | 'grupo' | 'titulo' | 'organizacao'> &
  Partial<Pick<Atividade, 'responsavel' | 'inicio' | 'termino' | 'observacao' | 'papel'>>

export interface Editor {
  autor: string
  codigo: string
}

export interface Presente {
  id: string
  nome: string
  editando: boolean
}

export type Tabela = 'atividades' | 'dependencias' | 'comentarios' | 'historico'

export interface EventoBanco {
  tabela: Tabela
  tipo: 'INSERT' | 'UPDATE' | 'DELETE'
  novo: Record<string, unknown> | null
  antigo: Record<string, unknown> | null
}

export type Conexao = 'conectando' | 'ao-vivo' | 'local' | 'offline'
