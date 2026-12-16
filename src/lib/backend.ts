/**
 * Camada de dados. Dois backends com o mesmo contrato:
 * - Supabase: banco real, RPC com código de edição e Realtime.
 * - Local: demonstração sem servidor (seed.json + localStorage + BroadcastChannel entre abas).
 */
import { createClient, type RealtimeChannel, type SupabaseClient } from '@supabase/supabase-js'
import seed from '../data/seed.json'
import type {
  Atividade,
  CamposEditaveis,
  Comentario,
  Conexao,
  Dependencia,
  Editor,
  EventoBanco,
  Historico,
  NovaAtividade,
  Presente,
  Snapshot,
  Tabela,
} from './types'

export interface Backend {
  modo: 'supabase' | 'local'
  carregar(): Promise<Snapshot>
  verificar(ed: Editor): Promise<void>
  atualizar(ed: Editor, id: number, campos: CamposEditaveis): Promise<void>
  criar(ed: Editor, campos: NovaAtividade): Promise<number>
  dependencias(ed: Editor, id: number, dependeDe: number[]): Promise<void>
  comentar(ed: Editor, id: number, texto: string): Promise<void>
  assinar(onEvento: (e: EventoBanco) => void, onConexao: (c: Conexao) => void): () => void
  presenca(eu: Presente, onSync: (lista: Presente[]) => void): { atualizar(eu: Presente): void; sair(): void }
}

const TABELAS: Tabela[] = ['atividades', 'dependencias', 'comentarios', 'historico']

/* ------------------------------------------------------------------ Supabase */

class SupabaseBackend implements Backend {
  modo = 'supabase' as const
  private sb: SupabaseClient

  constructor(url: string, chave: string) {
    this.sb = createClient(url, chave, { auth: { persistSession: false }, realtime: { params: { eventsPerSecond: 20 } } })
  }

  private async lerEventos<T extends Comentario | Historico>(tabela: 'comentarios' | 'historico'): Promise<T[]> {
    const todos: T[] = []
    const pagina = 1000
    for (let inicio = 0; ; inicio += pagina) {
      const { data, error } = await this.sb.from(tabela).select('*').order('criado_em', { ascending: false }).order('id', { ascending: false }).range(inicio, inicio + pagina - 1)
      if (error) throw new Error(`Falha ao carregar ${tabela}: ${error.message}`)
      todos.push(...(data as T[]))
      if (!data || data.length < pagina) return todos
    }
  }

  async carregar(): Promise<Snapshot> {
    const [a, d, c, h] = await Promise.all([
      this.sb.from('atividades').select('*').order('ordem'),
      this.sb.from('dependencias').select('*'),
      this.lerEventos<Comentario>('comentarios'),
      this.lerEventos<Historico>('historico'),
    ])
    const erro = a.error ?? d.error
    if (erro) throw new Error(erro.message)
    return {
      atividades: a.data as Atividade[],
      dependencias: d.data as Dependencia[],
      comentarios: c,
      historico: h,
    }
  }

  private async rpc(nome: string, args: Record<string, unknown>): Promise<unknown> {
    const { data, error } = await this.sb.rpc(nome, args)
    if (error) throw new Error(error.message)
    return data
  }

  async verificar(ed: Editor): Promise<void> {
    await this.rpc('verificar_codigo', { p_codigo: ed.codigo, p_autor: ed.autor })
  }

  async atualizar(ed: Editor, id: number, campos: CamposEditaveis): Promise<void> {
    await this.rpc('atualizar_atividade', { p_codigo: ed.codigo, p_autor: ed.autor, p_id: id, p_campos: campos })
  }

  async criar(ed: Editor, campos: NovaAtividade): Promise<number> {
    const linha = (await this.rpc('criar_atividade', { p_codigo: ed.codigo, p_autor: ed.autor, p_campos: campos })) as Atividade
    return linha.id
  }

  async dependencias(ed: Editor, id: number, dependeDe: number[]): Promise<void> {
    await this.rpc('definir_dependencias', { p_codigo: ed.codigo, p_autor: ed.autor, p_id: id, p_depende_de: dependeDe })
  }

  async comentar(ed: Editor, id: number, texto: string): Promise<void> {
    await this.rpc('comentar', { p_codigo: ed.codigo, p_autor: ed.autor, p_id: id, p_texto: texto })
  }

  assinar(onEvento: (e: EventoBanco) => void, onConexao: (c: Conexao) => void): () => void {
    let canal: RealtimeChannel = this.sb.channel('rota-db')
    for (const tabela of TABELAS) {
      canal = canal.on('postgres_changes', { event: '*', schema: 'public', table: tabela }, (p) => {
        onEvento({
          tabela,
          tipo: p.eventType,
          novo: Object.keys(p.new ?? {}).length ? (p.new as Record<string, unknown>) : null,
          antigo: Object.keys(p.old ?? {}).length ? (p.old as Record<string, unknown>) : null,
        })
      })
    }
    onConexao('conectando')
    canal.subscribe((s) => onConexao(s === 'SUBSCRIBED' ? 'ao-vivo' : s === 'CLOSED' || s === 'CHANNEL_ERROR' || s === 'TIMED_OUT' ? 'offline' : 'conectando'))
    return () => void this.sb.removeChannel(canal)
  }

  presenca(eu: Presente, onSync: (lista: Presente[]) => void) {
    const canal = this.sb.channel('rota-presenca', { config: { presence: { key: eu.id } } })
    let atual = eu
    canal
      .on('presence', { event: 'sync' }, () => {
        const estado = canal.presenceState<Presente>()
        onSync(Object.values(estado).map((l) => l[0]).filter(Boolean) as Presente[])
      })
      .subscribe(async (s) => {
        if (s === 'SUBSCRIBED') await canal.track(atual)
      })
    return {
      atualizar: (novo: Presente) => {
        atual = novo
        void canal.track(novo)
      },
      sair: () => void this.sb.removeChannel(canal),
    }
  }
}

/* --------------------------------------------------------------------- Local */

const CHAVE_LOCAL = 'rota-go-live:demo:v1'

class LocalBackend implements Backend {
  modo = 'local' as const
  private canal = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('rota-go-live-demo') : null
  private ouvintes = new Set<(e: EventoBanco) => void>()
  private seq = Date.now()

  constructor() {
    this.canal?.addEventListener('message', (m) => {
      const e = m.data as EventoBanco
      if (e?.tabela) this.ouvintes.forEach((f) => f(e))
    })
  }

  private ler(): Snapshot {
    const bruto = localStorage.getItem(CHAVE_LOCAL)
    if (bruto) return JSON.parse(bruto) as Snapshot
    const atividades = (seed.atividades as unknown as (Atividade & { depende_de: number[] })[]).map(({ depende_de: _d, ...a }) => a)
    const dependencias = (seed.atividades as unknown as { id: number; depende_de: number[] }[]).flatMap((a) =>
      a.depende_de.map((d) => ({ atividade_id: a.id, depende_de: d })),
    )
    return { atividades, dependencias, comentarios: [], historico: [] }
  }

  private gravar(s: Snapshot) {
    localStorage.setItem(CHAVE_LOCAL, JSON.stringify(s))
  }

  private emitir(e: EventoBanco) {
    this.ouvintes.forEach((f) => f(e))
    this.canal?.postMessage(e)
  }

  private historico(s: Snapshot, id: number, campo: string, antes: unknown, depois: unknown, autor: string) {
    const h: Historico = {
      id: ++this.seq,
      atividade_id: id,
      campo,
      valor_anterior: antes == null ? null : String(antes),
      valor_novo: depois == null ? null : String(depois),
      autor,
      criado_em: new Date().toISOString(),
    }
    s.historico.unshift(h)
    this.emitir({ tabela: 'historico', tipo: 'INSERT', novo: h as unknown as Record<string, unknown>, antigo: null })
  }

  private validar(ed: Editor) {
    if (!ed.autor || ed.autor.trim().length < 2) throw new Error('Informe seu nome (2 a 60 caracteres).')
    if (!ed.codigo) throw new Error('Código de edição inválido.')
  }

  async carregar(): Promise<Snapshot> {
    return structuredClone(this.ler())
  }

  async verificar(ed: Editor): Promise<void> {
    this.validar(ed)
  }

  async atualizar(ed: Editor, id: number, campos: CamposEditaveis): Promise<void> {
    this.validar(ed)
    const s = this.ler()
    const a = s.atividades.find((x) => x.id === id)
    if (!a) throw new Error(`Atividade ${id} não encontrada.`)
    const novo = { ...a, ...campos } as Atividade
    if (novo.inicio && novo.termino && novo.inicio > novo.termino) throw new Error('A data de início precisa ser anterior ao término.')
    if (novo.status === 'Concluído') novo.percentual = 100
    for (const k of Object.keys(novo) as (keyof Atividade)[]) {
      if (k !== 'atualizado_em' && k !== 'atualizado_por' && a[k] !== novo[k]) this.historico(s, id, k, a[k], novo[k], ed.autor.trim())
    }
    novo.atualizado_em = new Date().toISOString()
    novo.atualizado_por = ed.autor.trim()
    s.atividades = s.atividades.map((x) => (x.id === id ? novo : x))
    this.gravar(s)
    this.emitir({ tabela: 'atividades', tipo: 'UPDATE', novo: novo as unknown as Record<string, unknown>, antigo: null })
  }

  async criar(ed: Editor, campos: NovaAtividade): Promise<number> {
    this.validar(ed)
    const s = this.ler()
    const id = Math.max(299, ...s.atividades.map((a) => a.id)) + 1
    const doGrupo = s.atividades.filter((a) => a.aplicacao === campos.aplicacao && a.grupo === campos.grupo)
    const ordem = (doGrupo.length ? Math.max(...doGrupo.map((a) => a.ordem)) : Math.max(0, ...s.atividades.map((a) => a.ordem))) + 1
    s.atividades = s.atividades.map((a) => (a.ordem >= ordem ? { ...a, ordem: a.ordem + 1 } : a))
    const nova: Atividade = {
      id,
      ordem,
      papel: campos.papel ?? null,
      responsavel: campos.responsavel ?? null,
      inicio: campos.inicio ?? null,
      termino: campos.termino ?? null,
      observacao: campos.observacao ?? null,
      percentual: 0,
      status: 'Não iniciado',
      marco: false,
      aplicacao: campos.aplicacao,
      grupo: campos.grupo,
      titulo: campos.titulo,
      organizacao: campos.organizacao,
      atualizado_em: new Date().toISOString(),
      atualizado_por: ed.autor.trim(),
    }
    s.atividades.push(nova)
    s.atividades.sort((x, y) => x.ordem - y.ordem)
    this.historico(s, id, 'criação', null, nova.titulo, ed.autor.trim())
    this.gravar(s)
    this.emitir({ tabela: 'atividades', tipo: 'INSERT', novo: nova as unknown as Record<string, unknown>, antigo: null })
    return id
  }

  async dependencias(ed: Editor, id: number, dependeDe: number[]): Promise<void> {
    this.validar(ed)
    const s = this.ler()
    const sucessores = new Map<number, number[]>()
    s.dependencias.forEach((d) => sucessores.set(d.depende_de, [...(sucessores.get(d.depende_de) ?? []), d.atividade_id]))
    const fila = [id]
    const vistos = new Set<number>()
    while (fila.length) {
      const x = fila.shift()!
      for (const y of sucessores.get(x) ?? []) if (!vistos.has(y)) (vistos.add(y), fila.push(y))
    }
    if (dependeDe.includes(id) || dependeDe.some((d) => vistos.has(d))) throw new Error('Essa ligação cria um ciclo de dependências.')
    const antes = s.dependencias.filter((d) => d.atividade_id === id).map((d) => d.depende_de).sort((a, b) => a - b)
    s.dependencias = s.dependencias.filter((d) => d.atividade_id !== id)
    const unicas = [...new Set(dependeDe)].sort((a, b) => a - b)
    unicas.forEach((d) => s.dependencias.push({ atividade_id: id, depende_de: d }))
    antes.forEach((d) => this.emitir({ tabela: 'dependencias', tipo: 'DELETE', novo: null, antigo: { atividade_id: id, depende_de: d } }))
    unicas.forEach((d) => this.emitir({ tabela: 'dependencias', tipo: 'INSERT', novo: { atividade_id: id, depende_de: d }, antigo: null }))
    if (antes.join() !== unicas.join()) this.historico(s, id, 'dependencias', antes.join(', ') || null, unicas.join(', ') || null, ed.autor.trim())
    this.gravar(s)
  }

  async comentar(ed: Editor, id: number, texto: string): Promise<void> {
    this.validar(ed)
    const s = this.ler()
    const c: Comentario = { id: ++this.seq, atividade_id: id, autor: ed.autor.trim(), texto: texto.trim(), criado_em: new Date().toISOString() }
    s.comentarios.unshift(c)
    this.gravar(s)
    this.emitir({ tabela: 'comentarios', tipo: 'INSERT', novo: c as unknown as Record<string, unknown>, antigo: null })
  }

  assinar(onEvento: (e: EventoBanco) => void, onConexao: (c: Conexao) => void): () => void {
    this.ouvintes.add(onEvento)
    onConexao('local')
    return () => void this.ouvintes.delete(onEvento)
  }

  presenca(eu: Presente, onSync: (lista: Presente[]) => void) {
    onSync([eu])
    return { atualizar: (novo: Presente) => onSync([novo]), sair: () => undefined }
  }
}

/** Escolhe o backend pelas variáveis de ambiente do build. */
export function criarBackend(): Backend {
  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
  const chave = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
  if (url && chave) return new SupabaseBackend(url, chave)
  return new LocalBackend()
}

export function limparDemo() {
  localStorage.removeItem(CHAVE_LOCAL)
}
