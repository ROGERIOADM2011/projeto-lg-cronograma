/**
 * Report semanal de atrasadas: objeto de fatos e redação, no padrão do email_spec do Prompt Mestre.
 *
 * Todo número do e-mail sai daqui, calculado sobre o snapshot do banco. Nada é estimado.
 * Definições fixas (não reinterpretar):
 * - Atrasada: status diferente de Concluído e de Não se aplica, com prazo preenchido e anterior à posição.
 * - Desatualizada: atrasada sem alteração nem comentário há DIAS_DESATUALIZADA dias.
 * - Com dependência: tem predecessora cadastrada. Os grupos se sobrepõem e não somam.
 * - Movimentação: o estado na edição anterior é reconstruído desfazendo o histórico posterior a ela.
 */
import type { Atividade, Comentario, Dependencia, Historico, Status } from './types'
import { alcance, dias, fmtCurta, fmtData, grafo, somaDias, type Grafo } from './derive'

export const DIAS_DESATUALIZADA = 14

export interface LinhaReport {
  a: Atividade
  diasAtraso: number
  /** Predecessoras com a indicação de já estarem concluídas. */
  dependeDe: { id: number; concluida: boolean }[]
  /** Sucessoras diretas ainda abertas. */
  bloqueia: number[]
  desatualizada: boolean
  /** Último toque (alteração ou comentário), ISO. */
  ultimoToque: string | null
}

export interface Gargalo {
  linha: LinhaReport
  diretos: number[]
  /** Sucessoras indiretas agrupadas pela sucessora direta que as segura. */
  indiretos: { via: number; ids: number[] }[]
  total: number
}

export interface Reprogramacao {
  id: number
  de: string | null
  para: string | null
  vezes: number
}

export interface Movimentacao {
  concluidas: number[]
  entraram: number[]
  /** Saíram da lista sem concluir (prazo novo ou Não se aplica). */
  sairam: number[]
  reprogramadas: Reprogramacao[]
  mudancasStatus: { id: number; de: Status; para: Status }[]
}

export interface Aviso {
  codigo: string
  ids: number[]
  texto: string
}

export interface FatosReport {
  posicao: string
  anterior: string
  linhas: LinhaReport[]
  total: number
  cereal: number
  lg: number
  desatualizadas: number[]
  comDependencia: number[]
  dependenciaResolvida: number[]
  gargalo: Gargalo | null
  segundo: Gargalo | null
  mov: Movimentacao
  avisos: Aviso[]
}

const FECHADOS: Status[] = ['Concluído', 'Não se aplica']

function atrasadaEm(status: Status, termino: string | null, data: string): boolean {
  return !FECHADOS.includes(status) && !!termino && termino < data
}

/** Valor de um campo numa data passada: desfaz as alterações registradas depois dela. */
function valorEm<T extends string | null>(atual: T, alteracoes: Historico[], data: string): T {
  const depois = alteracoes.filter((h) => h.criado_em.slice(0, 10) > data).sort((x, y) => x.criado_em.localeCompare(y.criado_em))
  return depois.length ? (depois[0].valor_anterior as T) : atual
}

function aberta(a: Atividade | undefined): boolean {
  return !!a && !FECHADOS.includes(a.status)
}

function montarGargalo(l: LinhaReport, g: Grafo, porId: Map<number, Atividade>): Gargalo {
  const abertos = (ids: number[]) => ids.filter((i) => aberta(porId.get(i)))
  const diretos = abertos(g.sucessoras.get(l.a.id) ?? []).sort((x, y) => x - y)
  const vistos = new Set([l.a.id, ...diretos])
  const indiretos: Gargalo['indiretos'] = []
  for (const via of diretos) {
    const ids = abertos(alcance(via, g.sucessoras)).filter((i) => !vistos.has(i))
    ids.forEach((i) => vistos.add(i))
    if (ids.length) indiretos.push({ via, ids: ids.sort((x, y) => x - y) })
  }
  return { linha: l, diretos, indiretos, total: vistos.size - 1 }
}

/** Segundo ponto de atenção: a próxima cadeia que não está dentro da cadeia do gargalo principal. */
function segundoPonto(candidatos: Gargalo[]): Gargalo | null {
  const [primeiro, ...resto] = candidatos
  if (!primeiro) return null
  const naCadeia = new Set([primeiro.linha.a.id, ...primeiro.diretos, ...primeiro.indiretos.flatMap((x) => x.ids)])
  return resto.find((x) => !naCadeia.has(x.linha.a.id)) ?? null
}

export function calcularFatos(
  atividades: Atividade[],
  deps: Dependencia[],
  historico: Historico[],
  comentarios: Comentario[],
  posicao: string,
  anterior: string,
): FatosReport {
  const porId = new Map(atividades.map((a) => [a.id, a]))
  const g = grafo(deps.filter((d) => porId.has(d.atividade_id) && porId.has(d.depende_de)))
  const histPor = new Map<number, Historico[]>()
  for (const h of historico) histPor.set(h.atividade_id, [...(histPor.get(h.atividade_id) ?? []), h])

  // Último toque: alteração ou comentário. Sem nenhum, vale a data de gravação da linha (importação).
  const toque = new Map<number, string>()
  const marcar = (id: number, ts: string | null | undefined) => {
    if (ts && ts > (toque.get(id) ?? '')) toque.set(id, ts)
  }
  for (const a of atividades) marcar(a.id, a.atualizado_em)
  for (const h of historico) marcar(h.atividade_id, h.criado_em)
  for (const c of comentarios) marcar(c.atividade_id, c.criado_em)
  const limiteToque = somaDias(posicao, -DIAS_DESATUALIZADA)

  const linhas: LinhaReport[] = atividades
    .filter((a) => atrasadaEm(a.status, a.termino, posicao))
    .map((a) => {
      const ultimo = toque.get(a.id) ?? null
      return {
        a,
        diasAtraso: dias(a.termino!, posicao),
        dependeDe: (g.predecessoras.get(a.id) ?? []).sort((x, y) => x - y).map((id) => ({ id, concluida: porId.get(id)?.status === 'Concluído' })),
        bloqueia: (g.sucessoras.get(a.id) ?? []).filter((i) => aberta(porId.get(i))).sort((x, y) => x - y),
        desatualizada: !ultimo || ultimo.slice(0, 10) < limiteToque,
        ultimoToque: ultimo,
      }
    })
    .sort((x, y) => y.diasAtraso - x.diasAtraso || x.a.id - y.a.id)

  // Gargalos: atrasadas que seguram mais atividades abertas; desempate pelo atraso.
  const candidatos = linhas
    .map((l) => montarGargalo(l, g, porId))
    .filter((x) => x.total > 0)
    .sort((x, y) => y.total - x.total || y.linha.diasAtraso - x.linha.diasAtraso)

  // Movimentação: estado de cada atividade na data da edição anterior.
  const mov: Movimentacao = { concluidas: [], entraram: [], sairam: [], reprogramadas: [], mudancasStatus: [] }
  const ehPeriodo = (h: Historico) => h.criado_em.slice(0, 10) > anterior && h.criado_em.slice(0, 10) <= posicao
  for (const a of atividades) {
    const hs = histPor.get(a.id) ?? []
    const statusAntes = valorEm(a.status, hs.filter((h) => h.campo === 'status'), anterior) as Status
    const terminoAntes = valorEm(a.termino, hs.filter((h) => h.campo === 'termino'), anterior)
    const antes = atrasadaEm(statusAntes, terminoAntes, anterior)
    const agora = atrasadaEm(a.status, a.termino, posicao)
    if (a.status === 'Concluído' && statusAntes !== 'Concluído') mov.concluidas.push(a.id)
    else if (antes && !agora) mov.sairam.push(a.id)
    if (agora && !antes) mov.entraram.push(a.id)
    const prazos = hs.filter((h) => h.campo === 'termino' && ehPeriodo(h))
    if (prazos.length && a.status !== 'Concluído') mov.reprogramadas.push({ id: a.id, de: terminoAntes, para: a.termino, vezes: prazos.length })
    if (statusAntes !== a.status && a.status !== 'Concluído' && statusAntes !== undefined) {
      mov.mudancasStatus.push({ id: a.id, de: statusAntes, para: a.status })
    }
  }
  for (const k of ['concluidas', 'entraram', 'sairam'] as const) mov[k].sort((x, y) => x - y)

  // Verificações internas (não vão para o e-mail).
  const avisos: Aviso[] = []
  const a1 = atividades.filter((a) => a.status === 'Atrasado' && (!a.termino || a.termino >= posicao)).map((a) => a.id)
  if (a1.length) avisos.push({ codigo: 'A1', ids: a1, texto: 'Status Atrasado com prazo ainda não vencido. Não entram na contagem por data; confirmar o status real.' })
  const a4 = linhas.filter((l) => l.dependeDe.length && l.dependeDe.every((d) => d.concluida)).map((l) => l.a.id)
  if (a4.length) avisos.push({ codigo: 'A4', ids: a4, texto: 'Predecessora já concluída e a atividade segue atrasada: cobrar início, não desbloqueio.' })
  const a7 = atividades
    .filter((a) => (a.percentual === 100 && a.status !== 'Concluído') || (a.percentual === 0 && a.status === 'Em andamento'))
    .map((a) => a.id)
  if (a7.length) avisos.push({ codigo: 'A7', ids: a7, texto: 'Percentual incoerente com o status (100% sem concluir ou 0% em andamento). Tratar como pergunta.' })
  const a8 = mov.reprogramadas.filter((r) => r.vezes > 1).map((r) => r.id)
  if (a8.length) avisos.push({ codigo: 'A8', ids: a8, texto: 'Prazo reprogramado mais de uma vez no período.' })
  const a9: number[] = []
  for (const d of deps) {
    const suc = porId.get(d.atividade_id)
    const pre = porId.get(d.depende_de)
    if (aberta(suc) && suc?.termino && pre?.termino && suc.termino < pre.termino) a9.push(suc.id)
  }
  if (a9.length) avisos.push({ codigo: 'A9', ids: [...new Set(a9)].sort((x, y) => x - y), texto: 'Prazo da atividade anterior ao da predecessora.' })
  const a10 = mov.entraram.filter((id) => porId.get(id)?.status === 'Não iniciado')
  if (a10.length) avisos.push({ codigo: 'A10', ids: a10, texto: 'Entraram na lista sem nunca terem iniciado: confirmar se há motivo conhecido antes de cobrar.' })

  const cereal = linhas.filter((l) => l.a.organizacao === 'Cereal Ouro').length
  const comDependencia = linhas.filter((l) => l.dependeDe.length).map((l) => l.a.id)
  return {
    posicao,
    anterior,
    linhas,
    total: linhas.length,
    cereal,
    lg: linhas.length - cereal,
    desatualizadas: linhas.filter((l) => l.desatualizada).map((l) => l.a.id).sort((x, y) => x - y),
    comDependencia: comDependencia.sort((x, y) => x - y),
    dependenciaResolvida: a4,
    gargalo: candidatos[0] ?? null,
    segundo: segundoPonto(candidatos),
    mov,
    avisos,
  }
}

/* ----------------------------------------------------------------- redação */

/** Sem travessão (padrão de redação) e sem CPF (LGPD), em todo texto que sai da planilha. */
export function limpar(s: string | null | undefined): string {
  return (s ?? '')
    .replace(/\s*[—–]\s*/g, ', ')
    .replace(/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g, '[CPF omitido]')
    .replace(/\s+/g, ' ')
    .trim()
}

export function listaIds(ids: number[]): string {
  if (ids.length <= 1) return ids.join('')
  return `${ids.slice(0, -1).join(', ')} e ${ids[ids.length - 1]}`
}

const idsTxt = (ids: number[]) => `${ids.length === 1 ? 'o ID' : 'os IDs'} ${listaIds(ids)}`
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`
const curta = (s: string | null, n = 60) => {
  const t = limpar(s)
  return t.length > n ? `${t.slice(0, n).replace(/[\s,.;:]+\S*$/, '')}...` : t
}

function fraseGargalo(rotulo: string, x: Gargalo): string {
  const a = x.linha.a
  const obs = curta(a.observacao)
  const partes = [a.organizacao, plural(x.linha.diasAtraso, 'dia', 'dias'), obs ? obs.charAt(0).toLowerCase() + obs.slice(1) : ''].filter(Boolean)
  let f = `${rotulo}: o ID ${a.id} (${partes.join(', ')}) trava ${idsTxt(x.diretos)}`
  for (const ind of x.indiretos) f += ` e, por meio do ${ind.via}, ${idsTxt(ind.ids)}`
  return `${f}.`
}

export interface EmailReport {
  assunto: string
  paragrafos: string[]
  fechamento: string
  /** Palavras fora da tabela (o spec pede no máximo cerca de 130). */
  palavras: number
}

export function redigir(f: FatosReport): EmailReport {
  const assunto = `Status semanal | Implantação LG | ${plural(f.total, 'atividade atrasada', 'atividades atrasadas')} | Posição ${fmtData(f.posicao)}`
  const abertura = `Segue o status semanal das atividades atrasadas da implantação da plataforma LG, na posição de ${fmtData(f.posicao)}.`

  let resumo: string
  if (!f.total) {
    resumo = 'Resumo: nenhuma atividade atrasada nesta posição.'
  } else {
    resumo = `Resumo: ${plural(f.total, 'atividade atrasada', 'atividades atrasadas')}, ${f.cereal} com a Cereal Ouro e ${f.lg} com a LG.`
    const extra: string[] = []
    if (f.desatualizadas.length) extra.push(`${f.desatualizadas.length} ${f.desatualizadas.length === 1 ? 'está desatualizada' : 'estão desatualizadas'} (${f.desatualizadas.length === 1 ? 'ID' : 'IDs'} ${listaIds(f.desatualizadas)})`)
    if (f.comDependencia.length) extra.push(`${f.comDependencia.length} ${f.comDependencia.length === 1 ? 'depende' : 'dependem'} de outra atividade`)
    if (extra.length) resumo += ` ${extra.join(' e ').replace(/^./, (c) => c.toUpperCase())}.`
    if (f.gargalo) resumo += ` ${fraseGargalo('Gargalo', f.gargalo)}`
    if (f.segundo) resumo += ` ${fraseGargalo('Segundo ponto', f.segundo)}`
  }

  const m = f.mov
  const itens: string[] = []
  if (m.concluidas.length) itens.push(`${m.concluidas.length === 1 ? 'concluído o ID' : 'concluídos os IDs'} ${listaIds(m.concluidas)}`)
  if (m.entraram.length) itens.push(`${m.entraram.length === 1 ? 'entrou por vencimento o ID' : 'entraram por vencimento os IDs'} ${listaIds(m.entraram)}`)
  const rep = m.reprogramadas.filter((r) => r.para)
  if (rep.length) {
    const saiu = rep.filter((r) => m.sairam.includes(r.id))
    itens.push(
      `prazo reprogramado ${rep.length === 1 ? 'no ID' : 'nos IDs'} ${listaIds(rep.map((r) => r.id)).replace(/\d+/g, (id) => {
        const r = rep.find((x) => x.id === +id)
        return r ? `${id} (para ${fmtCurta(r.para)})` : id
      })}${saiu.length ? `${saiu.length === rep.length ? (rep.length === 1 ? ', que saiu da lista' : ', que saíram da lista') : `; ${saiu.length === 1 ? 'saiu da lista o ID' : 'saíram da lista os IDs'} ${listaIds(saiu.map((r) => r.id))}`}` : ''}`,
    )
  }
  const forasRep = m.sairam.filter((id) => !rep.some((r) => r.id === id))
  if (forasRep.length) itens.push(`${forasRep.length === 1 ? 'saiu da lista o ID' : 'saíram da lista os IDs'} ${listaIds(forasRep)}`)
  const relevantes = m.mudancasStatus.filter((s) => !m.concluidas.includes(s.id))
  if (relevantes.length) itens.push(`mudança de status: ${relevantes.map((s) => `ID ${s.id} de ${s.de} para ${s.para}`).join('; ')}`)
  const movimentacao = itens.length
    ? `Movimentação desde ${fmtCurta(f.anterior)}: ${itens.join('; ')}.`
    : `Movimentação desde ${fmtCurta(f.anterior)}: sem alterações registradas no cronograma.`

  const fechamento = 'Fico à disposição para alinharmos os pontos acima.'
  const paragrafos = ['Prezados,', abertura, resumo, movimentacao]
  const palavras = [...paragrafos, fechamento, 'Att.'].join(' ').split(/\s+/).filter(Boolean).length
  return { assunto, paragrafos, fechamento, palavras }
}

/* ------------------------------------------------------------- tabela */

export const COLUNAS = ['ID', 'Atividade', 'Responsável', 'Prazo', 'Dias', 'Status', 'Depende de', 'Bloqueia', 'Observação'] as const

export function celulas(l: LinhaReport): string[] {
  const a = l.a
  return [
    String(a.id),
    limpar(a.titulo),
    a.responsavel ? `${a.organizacao}, ${limpar(a.responsavel)}` : a.organizacao,
    fmtCurta(a.termino),
    String(l.diasAtraso),
    a.status,
    l.dependeDe.map((d) => (d.concluida ? `${d.id} (concluído, atraso sem bloqueio)` : String(d.id))).join(', '),
    l.bloqueia.join(', '),
    curta(a.observacao, 90),
  ]
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** HTML simples para o Outlook: cabeçalho real, sem células mescladas, sem larguras fixas, estilo inline. */
export function htmlEmail(e: EmailReport, f: FatosReport): string {
  const fonte = "font-family:Calibri,'Segoe UI',Arial,sans-serif;font-size:11pt;color:#1B3A5C"
  const th = 'border:1px solid #C9D3DD;padding:4px 8px;background:#1B3A5C;color:#FFFFFF;text-align:left;font-weight:600'
  const td = 'border:1px solid #C9D3DD;padding:4px 8px;vertical-align:top'
  const p = (t: string) => `<p style="margin:0 0 10px 0">${esc(t)}</p>`
  const tabela = f.linhas.length
    ? `<table style="border-collapse:collapse;${fonte};font-size:10pt;margin:6px 0 12px 0"><thead><tr>${COLUNAS.map((c) => `<th style="${th}">${c}</th>`).join('')}</tr></thead><tbody>${f.linhas
        .map((l, i) => `<tr style="background:${i % 2 ? '#F4F6F9' : '#FFFFFF'}">${celulas(l).map((c) => `<td style="${td}">${esc(c)}</td>`).join('')}</tr>`)
        .join('')}</tbody></table>`
    : ''
  return `<div style="${fonte}">${e.paragrafos.map(p).join('')}${tabela}${p(e.fechamento)}${p('Att.')}</div>`
}

/** Texto simples: tabela com uma linha por atividade, campos separados por barra vertical. */
export function textoEmail(e: EmailReport, f: FatosReport): string {
  const tabela = f.linhas.length ? [COLUNAS.join(' | '), ...f.linhas.map((l) => celulas(l).join(' | '))].join('\n') : ''
  return [...e.paragrafos, tabela, e.fechamento, 'Att.'].filter(Boolean).join('\n\n')
}
