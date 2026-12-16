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
  /** Prazo da importação, quando difere do atual (atrasada que já foi reagendada antes). */
  original: string | null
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

/** Prefixo do comentário que o detalhe da atividade grava junto com a mudança de prazo. */
export const PREFIXO_MOTIVO = 'Prazo alterado de'
/** Mudanças de prazo da mesma atividade com até esse intervalo contam como uma só (cliques seguidos no calendário). */
const JANELA_MESMA_MUDANCA_MS = 5 * 60 * 1000

/** Uma mudança de prazo, já agrupando os registros feitos em sequência. */
interface MudancaPrazo {
  de: string | null
  para: string | null
  quando: string
  autor: string
}

/** Atividade cujo prazo foi adiado no período: prazo original, prazo da semana anterior e prazo novo. */
export interface Reagendamento {
  a: Atividade
  /** Primeiro prazo registrado (linha de base da importação). */
  original: string | null
  /** Prazo vigente na data da edição anterior. */
  antes: string | null
  atual: string | null
  vezesPeriodo: number
  /** Adiamentos desde a importação, inclusive os do período. */
  vezesTotal: number
  /** O prazo já tinha vencido quando foi mudado: atraso que saiu da lista sem ser cumprido. */
  vencidoAoMudar: boolean
  /** Dias entre o prazo original e o atual. */
  diasAlemOriginal: number
  motivo: string | null
  autores: string[]
}

export interface Conclusao {
  a: Atividade
  original: string | null
  concluidaEm: string
  /** Positivo: concluída depois do prazo original. */
  diasAlemOriginal: number
}

export interface ComentarioReport {
  id: number
  titulo: string
  quando: string
  autor: string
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
  reagendadas: Reagendamento[]
  /** Prazo trazido para antes no período (não é atraso, só registro). */
  antecipadas: number[]
  concluidasSemana: Conclusao[]
  comentariosRecentes: ComentarioReport[]
  avisos: Aviso[]
  /** Descrição de cada atividade, para citar ID e descrição juntos no texto do e-mail. */
  titulos: Map<number, string>
}

const FECHADOS: Status[] = ['Concluído', 'Não se aplica']
const dataRegistro = (iso: string): string => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso))

function atrasadaEm(status: Status, termino: string | null, data: string): boolean {
  return !FECHADOS.includes(status) && !!termino && termino < data
}

/** Valor de um campo numa data passada: desfaz as alterações registradas depois dela. */
function valorEm<T extends string | null>(atual: T, alteracoes: Historico[], data: string): T {
  const depois = alteracoes.filter((h) => dataRegistro(h.criado_em) > data).sort((x, y) => x.criado_em.localeCompare(y.criado_em))
  return depois.length ? (depois[0].valor_anterior as T) : atual
}

/** Agrupa registros de prazo feitos em sequência e descarta idas e vindas que voltam à mesma data. */
function mudancasPrazo(hs: Historico[]): MudancaPrazo[] {
  const ordem = hs.filter((h) => h.campo === 'termino').sort((x, y) => x.criado_em.localeCompare(y.criado_em))
  const grupos: MudancaPrazo[] = []
  for (const h of ordem) {
    const ult = grupos[grupos.length - 1]
    if (ult && ult.autor === h.autor && Date.parse(h.criado_em) - Date.parse(ult.quando) <= JANELA_MESMA_MUDANCA_MS) {
      ult.para = h.valor_novo
      ult.quando = h.criado_em
    } else {
      grupos.push({ de: h.valor_anterior, para: h.valor_novo, quando: h.criado_em, autor: h.autor })
    }
  }
  return grupos.filter((m) => m.de !== m.para)
}

/** Motivo do reagendamento: comentários do período, com preferência para o motivo gravado junto da mudança. */
function motivoDe(cs: Comentario[]): string | null {
  if (!cs.length) return null
  const formais = cs.filter((c) => c.texto.startsWith(PREFIXO_MOTIVO))
  const usados = formais.length ? formais : cs
  return usados
    .sort((x, y) => x.criado_em.localeCompare(y.criado_em))
    .map((c) => (c.texto.startsWith(PREFIXO_MOTIVO) ? c.texto.replace(/^.*?Motivo:\s*/s, '') : c.texto))
    .join('; ')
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
        original: mudancasPrazo(histPor.get(a.id) ?? [])[0]?.de ?? a.termino,
        dependeDe: (g.predecessoras.get(a.id) ?? []).sort((x, y) => x - y).map((id) => ({ id, concluida: porId.get(id)?.status === 'Concluído' })),
        bloqueia: (g.sucessoras.get(a.id) ?? []).filter((i) => aberta(porId.get(i))).sort((x, y) => x - y),
        desatualizada: !ultimo || dataRegistro(ultimo) < limiteToque,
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
  const noPeriodo = (iso: string) => dataRegistro(iso) > anterior && dataRegistro(iso) <= posicao
  const ehPeriodo = (h: Historico) => noPeriodo(h.criado_em)
  for (const a of atividades) {
    const hs = histPor.get(a.id) ?? []
    const statusAntes = valorEm(a.status, hs.filter((h) => h.campo === 'status'), anterior) as Status
    const terminoAntes = valorEm(a.termino, hs.filter((h) => h.campo === 'termino'), anterior)
    const antes = atrasadaEm(statusAntes, terminoAntes, anterior)
    const agora = atrasadaEm(a.status, a.termino, posicao)
    if (a.status === 'Concluído' && statusAntes !== 'Concluído') mov.concluidas.push(a.id)
    else if (antes && !agora) mov.sairam.push(a.id)
    if (agora && !antes) mov.entraram.push(a.id)
    const prazos = mudancasPrazo(hs).filter((m) => noPeriodo(m.quando))
    if (prazos.length && a.status !== 'Concluído') mov.reprogramadas.push({ id: a.id, de: terminoAntes, para: a.termino, vezes: prazos.length })
    if (statusAntes !== a.status && a.status !== 'Concluído' && statusAntes !== undefined) {
      mov.mudancasStatus.push({ id: a.id, de: statusAntes, para: a.status })
    }
  }
  for (const k of ['concluidas', 'entraram', 'sairam'] as const) mov[k].sort((x, y) => x - y)

  // Reagendadas: prazo adiado no período. Saem da lista de atrasadas, mas não somem do report.
  const comentPor = new Map<number, Comentario[]>()
  for (const c of comentarios) if (noPeriodo(c.criado_em)) comentPor.set(c.atividade_id, [...(comentPor.get(c.atividade_id) ?? []), c])
  const reagendadas: Reagendamento[] = []
  const antecipadas: number[] = []
  const concluidasSemana: Conclusao[] = []
  for (const a of atividades) {
    const todas = mudancasPrazo(histPor.get(a.id) ?? [])
    const original = todas.length ? todas[0].de : a.termino
    const periodo = todas.filter((m) => noPeriodo(m.quando))
    if (periodo.length) {
      const antes = periodo[0].de
      const adiou = !!a.termino && (!antes || a.termino > antes)
      if (!adiou) {
        if (antes && a.termino && a.termino < antes) antecipadas.push(a.id)
      } else {
        const adiamentos = todas.filter((m) => !!m.para && (!m.de || m.para > m.de))
        reagendadas.push({
          a,
          original,
          antes,
          atual: a.termino,
          vezesPeriodo: periodo.filter((m) => adiamentos.includes(m)).length,
          vezesTotal: adiamentos.length,
          vencidoAoMudar: periodo.some((m) => !!m.de && m.de < dataRegistro(m.quando)),
          diasAlemOriginal: original && a.termino ? dias(original, a.termino) : 0,
          motivo: motivoDe(comentPor.get(a.id) ?? []),
          autores: [...new Set(periodo.map((m) => m.autor))],
        })
      }
    }
    if (mov.concluidas.includes(a.id)) {
      const fim = (histPor.get(a.id) ?? [])
        .filter((h) => h.campo === 'status' && h.valor_novo === 'Concluído' && ehPeriodo(h))
        .sort((x, y) => y.criado_em.localeCompare(x.criado_em))[0]
      const concluidaEm = fim ? dataRegistro(fim.criado_em) : a.atualizado_em ? dataRegistro(a.atualizado_em) : posicao
      concluidasSemana.push({ a, original, concluidaEm, diasAlemOriginal: original ? dias(original, concluidaEm) : 0 })
    }
  }
  reagendadas.sort((x, y) => Number(y.vencidoAoMudar) - Number(x.vencidoAoMudar) || y.diasAlemOriginal - x.diasAlemOriginal || x.a.id - y.a.id)
  concluidasSemana.sort((x, y) => x.a.id - y.a.id)

  const comentariosRecentes: ComentarioReport[] = comentarios
    .filter((c) => noPeriodo(c.criado_em) && porId.has(c.atividade_id))
    .map((c) => ({ id: c.atividade_id, titulo: porId.get(c.atividade_id)!.titulo, quando: c.criado_em, autor: c.autor, texto: c.texto }))
    .sort((a, b) => a.quando.localeCompare(b.quando) || a.id - b.id)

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
  const a11 = reagendadas.filter((r) => !r.motivo).map((r) => r.a.id).sort((x, y) => x - y)
  if (a11.length) avisos.push({ codigo: 'A11', ids: a11, texto: 'Prazo adiado sem motivo registrado no período. Registrar o motivo antes de enviar o e-mail.' })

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
    reagendadas,
    antecipadas: antecipadas.sort((x, y) => x - y),
    concluidasSemana,
    comentariosRecentes,
    avisos,
    titulos: new Map(atividades.map((a) => [a.id, a.titulo])),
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

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`
const curta = (s: string | null, n = 60) => {
  const t = limpar(s)
  return t.length > n ? `${t.slice(0, n).replace(/[\s,.;:]+\S*$/, '')}...` : t
}

/** "ID 24, Desenvolvimento de Layouts (Benefícios)": o ID nunca aparece sem a descrição no texto do e-mail. */
function comDescricao(titulos: Map<number, string>, id: number): string {
  const t = limpar(titulos.get(id)).replace(/[.\s]+$/, '')
  return t ? `ID ${id}, ${t}` : `ID ${id}`
}

/** Lista "ID 20, Descrição; ID 22, Descrição e ID 24, Descrição". */
export function listaComDescricao(titulos: Map<number, string>, ids: number[]): string {
  const r = ids.map((id) => comDescricao(titulos, id))
  return r.length <= 1 ? r.join('') : `${r.slice(0, -1).join('; ')} e ${r[r.length - 1]}`
}

function fraseGargalo(rotulo: string, x: Gargalo, titulos: Map<number, string>): string {
  const a = x.linha.a
  const obs = curta(a.observacao)
  const partes = [a.organizacao, plural(x.linha.diasAtraso, 'dia', 'dias'), obs ? obs.charAt(0).toLowerCase() + obs.slice(1) : ''].filter(Boolean)
  let f = `${rotulo}: ${comDescricao(titulos, a.id)} (${partes.join(', ')}) trava ${listaComDescricao(titulos, x.diretos)}`
  for (const ind of x.indiretos) f += `; por meio do ID ${ind.via}, trava também ${listaComDescricao(titulos, ind.ids)}`
  return `${f}.`
}

export interface EmailReport {
  assunto: string
  paragrafos: string[]
  fechamento: string
  /** Palavras fora das tabelas (o spec pede no máximo cerca de 130). */
  palavras: number
}

const contagem = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`

export function redigir(f: FatosReport): EmailReport {
  const r = f.reagendadas
  const nConc = f.concluidasSemana.length
  const quadro = [contagem(f.total, 'atrasada', 'atrasadas'), contagem(r.length, 'reagendada', 'reagendadas'), contagem(nConc, 'concluída', 'concluídas')]
  const assunto = `Status semanal | Implantação LG | ${quadro.join(', ')} | Posição ${fmtData(f.posicao)}`
  const abertura = `Segue o status semanal da implantação da plataforma LG na posição de ${fmtData(f.posicao)}, com atrasadas, reagendadas e concluídas desde ${fmtCurta(f.anterior)}.`

  let semana = `Quadro da semana: ${contagem(f.total, 'atividade atrasada', 'atividades atrasadas')}, ${contagem(r.length, 'reagendada', 'reagendadas')} e ${contagem(nConc, 'concluída', 'concluídas')}.`
  const vencidas = r.filter((x) => x.vencidoAoMudar).map((x) => x.a.id).sort((x, y) => x - y)
  const tt = f.titulos
  if (vencidas.length) {
    const um = vencidas.length === 1
    semana +=
      vencidas.length === r.length && !um
        ? ` Todas as ${r.length} reagendadas já estavam vencidas quando o prazo mudou, ou seja, saíram da lista de atrasadas sem entrega.`
        : ` ${um ? 'Já estava vencida' : 'Já estavam vencidas'} quando o prazo mudou, saindo da lista de atrasadas sem entrega: ${listaComDescricao(tt, vencidas)}.`
  }
  const semMotivo = r.filter((x) => !x.motivo).map((x) => x.a.id)
  if (semMotivo.length) semana += ` Sem motivo registrado: ${listaComDescricao(tt, semMotivo)}.`
  if (f.antecipadas.length) semana += ` Prazo antecipado: ${listaComDescricao(tt, f.antecipadas)}.`
  if (!nConc) semana += ' Nenhuma atividade foi concluída no período.'

  const paragrafos = ['Prezados,', abertura, semana]

  if (f.total) {
    let resumo = `Atrasadas: ${f.cereal} com a Cereal Ouro e ${f.lg} com a LG.`
    if (f.comDependencia.length) resumo += ` ${f.comDependencia.length} ${f.comDependencia.length === 1 ? 'depende' : 'dependem'} de outra atividade.`
    if (f.desatualizadas.length) resumo += ` ${f.desatualizadas.length === 1 ? 'Desatualizada' : 'Desatualizadas'} há ${DIAS_DESATUALIZADA} dias ou mais: ${listaComDescricao(tt, f.desatualizadas)}.`
    if (f.gargalo) resumo += ` ${fraseGargalo('Gargalo', f.gargalo, tt)}`
    if (f.segundo) resumo += ` ${fraseGargalo('Segundo ponto', f.segundo, tt)}`
    paragrafos.push(resumo)
  }

  // Movimentação restante: reagendadas e concluídas já têm tabela própria.
  const m = f.mov
  const itens: string[] = []
  if (m.entraram.length) itens.push(`${m.entraram.length === 1 ? 'Entrou' : 'Entraram'} por vencimento: ${listaComDescricao(tt, m.entraram)}.`)
  const sairamSemReagendar = m.sairam.filter((id) => !r.some((x) => x.a.id === id))
  if (sairamSemReagendar.length) itens.push(`${sairamSemReagendar.length === 1 ? 'Saiu' : 'Saíram'} da lista sem reagendamento: ${listaComDescricao(tt, sairamSemReagendar)}.`)
  const relevantes = m.mudancasStatus.filter((s) => !m.concluidas.includes(s.id))
  if (relevantes.length) itens.push(`Mudança de status: ${relevantes.map((s) => `${comDescricao(tt, s.id)}, de ${s.de} para ${s.para}`).join('; ')}.`)
  if (itens.length) paragrafos.push(`Outras movimentações desde ${fmtCurta(f.anterior)}. ${itens.join(' ')}`)

  const fechamento = 'Fico à disposição para alinharmos os pontos acima.'
  const palavras = [...paragrafos, fechamento, 'Att.'].join(' ').split(/\s+/).filter(Boolean).length
  return { assunto, paragrafos, fechamento, palavras }
}

/* ------------------------------------------------------------- tabelas */

export interface LinhaSecao {
  id: number
  celulas: string[]
  /** Linha que merece destaque (desatualizada, vencida ao reagendar, sem motivo). */
  alerta: boolean
}

export interface Secao {
  chave: 'atrasadas' | 'reagendadas' | 'concluidas' | 'comentarios'
  titulo: string
  colunas: readonly string[]
  linhas: LinhaSecao[]
  vazio: string
}

export const COLUNAS = ['ID', 'Atividade', 'Responsável', 'Prazo', 'Dias', 'Status', 'Depende de', 'Bloqueia', 'Observação'] as const
export const COLUNAS_REAGENDADAS = ['ID', 'Atividade', 'Responsável', 'Prazo original', 'Prazo anterior', 'Novo prazo', 'Adiamentos', 'Vencido ao mudar', 'Status', 'Motivo'] as const
export const COLUNAS_CONCLUIDAS = ['ID', 'Atividade', 'Responsável', 'Prazo original', 'Concluída em', 'Situação'] as const
export const COLUNAS_COMENTARIOS = ['ID', 'Atividade', 'Data', 'Autor', 'Comentário'] as const

const responsavel = (a: Atividade) => (a.responsavel ? `${a.organizacao}, ${limpar(a.responsavel)}` : a.organizacao)
const dataHora = (iso: string) => new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(new Date(iso))

export function celulas(l: LinhaReport): string[] {
  const a = l.a
  const prazo = l.original && l.original !== a.termino ? `${fmtCurta(a.termino)} (original ${fmtCurta(l.original)})` : fmtCurta(a.termino)
  return [
    String(a.id),
    limpar(a.titulo),
    responsavel(a),
    prazo,
    String(l.diasAtraso),
    a.status,
    l.dependeDe.map((d) => (d.concluida ? `${d.id} (concluído, atraso sem bloqueio)` : String(d.id))).join(', '),
    l.bloqueia.join(', '),
    curta(a.observacao, 90),
  ]
}

export function celulasReagendada(r: Reagendamento): string[] {
  return [
    String(r.a.id),
    limpar(r.a.titulo),
    responsavel(r.a),
    fmtCurta(r.original),
    fmtCurta(r.antes),
    fmtCurta(r.atual),
    r.vezesTotal > r.vezesPeriodo ? `${r.vezesPeriodo} na semana, ${r.vezesTotal} no total` : `${r.vezesPeriodo} na semana`,
    r.vencidoAoMudar ? 'Sim' : 'Não',
    r.a.status,
    r.motivo ? curta(r.motivo, 160) : 'Sem motivo registrado',
  ]
}

export function celulasConcluida(c: Conclusao): string[] {
  const situacao = c.diasAlemOriginal > 0 ? `${plural(c.diasAlemOriginal, 'dia', 'dias')} após o prazo original` : 'No prazo original'
  return [String(c.a.id), limpar(c.a.titulo), responsavel(c.a), fmtCurta(c.original), fmtCurta(c.concluidaEm), situacao]
}

export function celulasComentario(c: ComentarioReport): string[] {
  return [String(c.id), limpar(c.titulo), dataHora(c.quando), limpar(c.autor), curta(c.texto, 200)]
}

/** Tabelas do e-mail, na ordem em que aparecem. A de comentários só traz atividades fora das reagendadas. */
export function secoes(f: FatosReport): Secao[] {
  const reag = new Set(f.reagendadas.map((r) => r.a.id))
  const lista: Secao[] = [
    {
      chave: 'atrasadas',
      titulo: 'Atrasadas',
      colunas: COLUNAS,
      linhas: f.linhas.map((l) => ({ id: l.a.id, celulas: celulas(l), alerta: l.desatualizada })),
      vazio: 'Nenhuma atividade atrasada nesta posição.',
    },
    {
      chave: 'reagendadas',
      titulo: 'Reagendadas na semana',
      colunas: COLUNAS_REAGENDADAS,
      linhas: f.reagendadas.map((r) => ({ id: r.a.id, celulas: celulasReagendada(r), alerta: r.vencidoAoMudar || !r.motivo })),
      vazio: 'Nenhum prazo adiado no período.',
    },
    {
      chave: 'concluidas',
      titulo: 'Concluídas na semana',
      colunas: COLUNAS_CONCLUIDAS,
      linhas: f.concluidasSemana.map((c) => ({ id: c.a.id, celulas: celulasConcluida(c), alerta: false })),
      vazio: 'Nenhuma atividade concluída no período.',
    },
  ]
  const outros = f.comentariosRecentes.filter((c) => !reag.has(c.id))
  if (outros.length) {
    lista.push({
      chave: 'comentarios',
      titulo: 'Outros comentários da semana',
      colunas: COLUNAS_COMENTARIOS,
      linhas: outros.map((c) => ({ id: c.id, celulas: celulasComentario(c), alerta: false })),
      vazio: '',
    })
  }
  return lista
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** HTML simples para o Outlook: cabeçalho real, sem células mescladas, sem larguras fixas, estilo inline. */
export function htmlEmail(e: EmailReport, f: FatosReport): string {
  const fonte = "font-family:Calibri,'Segoe UI',Arial,sans-serif;font-size:11pt;color:#1B3A5C"
  const th = 'border:1px solid #C9D3DD;padding:4px 8px;background:#1B3A5C;color:#FFFFFF;text-align:left;font-weight:600'
  const td = 'border:1px solid #C9D3DD;padding:4px 8px;vertical-align:top'
  const p = (t: string) => `<p style="margin:0 0 10px 0">${esc(t)}</p>`
  const tabela = (s: Secao) =>
    `<p style="margin:14px 0 6px 0;font-weight:600">${esc(s.titulo)}</p>${
      s.linhas.length
        ? `<table style="border-collapse:collapse;${fonte};font-size:10pt;margin:0 0 12px 0"><thead><tr>${s.colunas.map((c) => `<th style="${th}">${esc(c)}</th>`).join('')}</tr></thead><tbody>${s.linhas
            .map((l, i) => `<tr style="background:${l.alerta ? '#FDF1E7' : i % 2 ? '#F4F6F9' : '#FFFFFF'}">${l.celulas.map((c) => `<td style="${td}">${esc(c)}</td>`).join('')}</tr>`)
            .join('')}</tbody></table>`
        : p(s.vazio)
    }`
  return `<div style="${fonte}">${e.paragrafos.map(p).join('')}${secoes(f).map(tabela).join('')}${p(e.fechamento)}${p('Att.')}</div>`
}

/** Texto simples: cada tabela com uma linha por atividade, campos separados por barra vertical. */
export function textoEmail(e: EmailReport, f: FatosReport): string {
  const blocos = secoes(f).map((s) => [s.titulo, s.linhas.length ? [s.colunas.join(' | '), ...s.linhas.map((l) => l.celulas.join(' | '))].join('\n') : s.vazio].join('\n'))
  return [...e.paragrafos, ...blocos, e.fechamento, 'Att.'].join('\n\n')
}
