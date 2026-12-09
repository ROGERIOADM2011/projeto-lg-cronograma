/** Cálculos derivados: datas, estado efetivo, cadeias de dependência e indicadores. */
import type { Atividade, Dependencia, Estado } from './types'

const DIA = 86_400_000
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

/** Data local de hoje em ISO (AAAA-MM-DD). Aceita ?hoje=AAAA-MM-DD para simulação. */
export function hojeISO(): string {
  const p = new URLSearchParams(location.hash.split('?')[1] ?? '').get('hoje')
  if (p && /^\d{4}-\d{2}-\d{2}$/.test(p)) return p
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export const utc = (iso: string) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10))
export const dias = (de: string, ate: string) => Math.round((utc(ate) - utc(de)) / DIA)
export function somaDias(iso: string, n: number): string {
  return new Date(utc(iso) + n * DIA).toISOString().slice(0, 10)
}

export const fmtCurta = (iso: string | null) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : 'sem data')
export const fmtData = (iso: string | null) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : 'sem data')
export const fmtMes = (iso: string) => `${MESES[+iso.slice(5, 7) - 1]} ${iso.slice(2, 4)}`
export const fmtDiaMes = (iso: string) => `${+iso.slice(8, 10)} ${MESES[+iso.slice(5, 7) - 1]}`

export function fmtRelativo(ts: string): string {
  const s = Math.max(0, (Date.now() - new Date(ts).getTime()) / 1000)
  if (s < 50) return 'agora'
  if (s < 3600) return `há ${Math.round(s / 60)} min`
  if (s < 86_400) return `há ${Math.round(s / 3600)} h`
  const d = Math.round(s / 86_400)
  return d === 1 ? 'ontem' : `há ${d} dias`
}

export const pct = (n: number) => `${n.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}%`

/** Estado efetivo: prazo vencido e não concluído conta como atrasada. */
export function estado(a: Atividade, hoje: string): Estado {
  if (a.status === 'Concluído') return 'concluida'
  if (a.status === 'Não se aplica') return 'na'
  if (a.status === 'Atrasado' || (a.termino && a.termino < hoje)) return 'atrasada'
  if (a.status === 'Em andamento') return 'andamento'
  return 'nao-iniciada'
}

export const aberta = (e: Estado) => e === 'atrasada' || e === 'andamento' || e === 'nao-iniciada'

export const ROTULO_ESTADO: Record<Estado, string> = {
  concluida: 'Concluída',
  atrasada: 'Atrasada',
  andamento: 'Em andamento',
  'nao-iniciada': 'Não iniciada',
  na: 'Não se aplica',
}

export function diasAtraso(a: Atividade, hoje: string): number {
  return a.termino ? Math.max(0, dias(a.termino, hoje)) : 0
}

export interface Grafo {
  predecessoras: Map<number, number[]>
  sucessoras: Map<number, number[]>
}

export function grafo(deps: Dependencia[]): Grafo {
  const predecessoras = new Map<number, number[]>()
  const sucessoras = new Map<number, number[]>()
  for (const d of deps) {
    predecessoras.set(d.atividade_id, [...(predecessoras.get(d.atividade_id) ?? []), d.depende_de])
    sucessoras.set(d.depende_de, [...(sucessoras.get(d.depende_de) ?? []), d.atividade_id])
  }
  return { predecessoras, sucessoras }
}

/** Percorre o grafo a partir de um ID (sucessoras = jusante, predecessoras = montante). */
export function alcance(id: number, mapa: Map<number, number[]>): number[] {
  const vistos = new Set<number>()
  const fila = [id]
  while (fila.length) {
    const x = fila.shift()!
    for (const y of mapa.get(x) ?? []) {
      if (!vistos.has(y) && y !== id) {
        vistos.add(y)
        fila.push(y)
      }
    }
  }
  return [...vistos]
}

export interface Derivados {
  hoje: string
  porId: Map<number, Atividade>
  estados: Map<number, Estado>
  g: Grafo
  /** Atividades abertas a jusante (quantas ela segura). */
  impacto: Map<number, number>
  /** Predecessoras ainda abertas (o que a bloqueia). */
  bloqueios: Map<number, number[]>
  inicioProjeto: string
  fimProjeto: string
}

export function derivar(atividades: Atividade[], deps: Dependencia[], hoje: string): Derivados {
  const porId = new Map(atividades.map((a) => [a.id, a]))
  const estados = new Map(atividades.map((a) => [a.id, estado(a, hoje)]))
  const g = grafo(deps.filter((d) => porId.has(d.atividade_id) && porId.has(d.depende_de)))
  const impacto = new Map<number, number>()
  const bloqueios = new Map<number, number[]>()
  for (const a of atividades) {
    const ab = (id: number) => aberta(estados.get(id) ?? 'na')
    impacto.set(a.id, alcance(a.id, g.sucessoras).filter(ab).length)
    const pre = (g.predecessoras.get(a.id) ?? []).filter(ab)
    if (pre.length && ab(a.id)) bloqueios.set(a.id, pre)
  }
  const inicios = atividades.map((a) => a.inicio).filter(Boolean) as string[]
  const fins = atividades.map((a) => a.termino).filter(Boolean) as string[]
  return {
    hoje,
    porId,
    estados,
    g,
    impacto,
    bloqueios,
    inicioProjeto: inicios.length ? inicios.reduce((m, x) => (x < m ? x : m)) : hoje,
    fimProjeto: fins.length ? fins.reduce((m, x) => (x > m ? x : m)) : hoje,
  }
}

export interface Indicadores {
  total: number
  validas: number
  concluidas: number
  atrasadas: number
  andamento: number
  naoIniciadas: number
  proximas: number
  bloqueadas: number
  progresso: number
  tempo: number
}

export function indicadores(lista: Atividade[], d: Derivados, janela = 14): Indicadores {
  let concluidas = 0
  let atrasadas = 0
  let andamento = 0
  let naoIniciadas = 0
  let proximas = 0
  let bloqueadas = 0
  let na = 0
  const limite = somaDias(d.hoje, janela)
  for (const a of lista) {
    const e = d.estados.get(a.id)!
    if (e === 'concluida') concluidas++
    else if (e === 'na') na++
    else if (e === 'atrasada') atrasadas++
    else if (e === 'andamento') andamento++
    else naoIniciadas++
    if (aberta(e) && e !== 'atrasada' && a.termino && a.termino >= d.hoje && a.termino <= limite) proximas++
    if (d.bloqueios.has(a.id)) bloqueadas++
  }
  const validas = lista.length - na
  const total = dias(d.inicioProjeto, d.fimProjeto) || 1
  return {
    total: lista.length,
    validas,
    concluidas,
    atrasadas,
    andamento,
    naoIniciadas,
    proximas,
    bloqueadas,
    progresso: validas ? (concluidas / validas) * 100 : 0,
    tempo: Math.min(100, Math.max(0, (dias(d.inicioProjeto, d.hoje) / total) * 100)),
  }
}

/** Gargalos: abertas que seguram mais atividades, priorizando atrasadas. */
export function gargalos(lista: Atividade[], d: Derivados, n = 5): Atividade[] {
  return lista
    .filter((a) => aberta(d.estados.get(a.id)!) && (d.impacto.get(a.id) ?? 0) > 0)
    .sort(
      (x, y) =>
        Number(d.estados.get(y.id) === 'atrasada') - Number(d.estados.get(x.id) === 'atrasada') ||
        (d.impacto.get(y.id) ?? 0) - (d.impacto.get(x.id) ?? 0) ||
        diasAtraso(y, d.hoje) - diasAtraso(x, d.hoje),
    )
    .slice(0, n)
}

/** Texto de prazo humano: "vence hoje", "em 3 dias", "12 dias de atraso". */
export function prazoHumano(a: Atividade, d: Derivados): string {
  const e = d.estados.get(a.id)
  if (!a.termino) return 'sem prazo'
  if (e === 'concluida') return `concluída · prazo ${fmtCurta(a.termino)}`
  if (e === 'na') return 'não se aplica'
  const n = dias(d.hoje, a.termino)
  if (n < 0) return `${-n} ${-n === 1 ? 'dia' : 'dias'} de atraso`
  if (n === 0) return 'vence hoje'
  if (n === 1) return 'vence amanhã'
  return `vence em ${n} dias`
}

export function iniciais(nome: string): string {
  const p = nome.trim().split(/\s+/)
  return ((p[0]?.[0] ?? '') + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase()
}

export function normalizar(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}
