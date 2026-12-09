/** Linha do tempo: Gantt com hierarquia, linha de hoje e cadeia de dependências acesa no foco. */
import { ChevronRight, Link2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { Cronograma } from '../lib/useCronograma'
import type { Atividade } from '../lib/types'
import { alcance, dias, fmtCurta, fmtMes, prazoHumano, somaDias, ROTULO_ESTADO } from '../lib/derive'
import { Segmentado, Vazio } from '../components/ui'

interface Props {
  c: Cronograma
  lista: Atividade[]
  abrir: (id: number) => void
  selecionado: number | null
}

type Linha =
  | { tipo: 'app'; chave: string; rotulo: string; n: number }
  | { tipo: 'grupo'; chave: string; rotulo: string; n: number; atrasadas: number }
  | { tipo: 'atv'; a: Atividade }

const ALT = { app: 40, grupo: 34, atv: 38 }
const ESCALAS = { semana: 18, mes: 7, trimestre: 3.2 } as const
type Escala = keyof typeof ESCALAS

export function Gantt({ c, lista, abrir, selecionado }: Props) {
  const d = c.d!
  const [escala, setEscala] = useState<Escala>('mes')
  const [fechados, setFechados] = useState<Set<string>>(new Set())
  const [foco, setFoco] = useState<number | null>(null)
  const [todas, setTodas] = useState(false)
  const rolagem = useRef<HTMLDivElement>(null)
  const pxd = ESCALAS[escala]

  const inicio = useMemo(() => {
    const base = somaDias(d.inicioProjeto, -7)
    const dow = new Date(`${base}T12:00:00Z`).getUTCDay()
    return somaDias(base, -((dow + 6) % 7))
  }, [d.inicioProjeto])
  const fim = somaDias(d.fimProjeto, 21)
  const larg = dias(inicio, fim) * pxd
  const x = (iso: string) => dias(inicio, iso) * pxd

  const linhas = useMemo(() => {
    const out: Linha[] = []
    const porApp = new Map<string, Atividade[]>()
    lista.forEach((a) => porApp.set(a.aplicacao, [...(porApp.get(a.aplicacao) ?? []), a]))
    for (const [app, atvs] of porApp) {
      out.push({ tipo: 'app', chave: app, rotulo: app === 'Folha' ? 'Gen.te Recebe · Folha de Pagamento' : 'Gen.te Monitora · Ponto', n: atvs.length })
      if (fechados.has(app)) continue
      const porGrupo = new Map<string, Atividade[]>()
      atvs.forEach((a) => porGrupo.set(a.grupo || 'Geral', [...(porGrupo.get(a.grupo || 'Geral') ?? []), a]))
      for (const [g, ga] of porGrupo) {
        const chave = `${app}/${g}`
        out.push({ tipo: 'grupo', chave, rotulo: g.trim(), n: ga.length, atrasadas: ga.filter((a) => d.estados.get(a.id) === 'atrasada').length })
        if (!fechados.has(chave)) ga.forEach((a) => out.push({ tipo: 'atv', a }))
      }
    }
    return out
  }, [lista, fechados, d.estados])

  const posY = useMemo(() => {
    const m = new Map<number, number>()
    let y = 0
    for (const l of linhas) {
      if (l.tipo === 'atv') m.set(l.a.id, y + ALT.atv / 2)
      y += ALT[l.tipo]
    }
    return { m, total: y }
  }, [linhas])

  const meses = useMemo(() => {
    const out: string[] = []
    let m = `${inicio.slice(0, 7)}-01`
    while (m <= fim) {
      out.push(m)
      const [a, mm] = [+m.slice(0, 4), +m.slice(5, 7)]
      m = mm === 12 ? `${a + 1}-01-01` : `${a}-${String(mm + 1).padStart(2, '0')}-01`
    }
    return out
  }, [inicio, fim])

  const semanas = useMemo(() => {
    const out: string[] = []
    for (let s = inicio; s <= fim; s = somaDias(s, 7)) out.push(s)
    return out
  }, [inicio, fim])

  const alvo = foco ?? selecionado
  const acesos = useMemo(() => {
    if (!alvo) return new Set<number>()
    return new Set([alvo, ...alcance(alvo, d.g.sucessoras), ...alcance(alvo, d.g.predecessoras)])
  }, [alvo, d.g])

  const setas = useMemo(() => {
    const deps = c.dados!.dependencias.filter((p) => posY.m.has(p.atividade_id) && posY.m.has(p.depende_de))
    return deps
      .filter((p) => todas || (acesos.has(p.atividade_id) && acesos.has(p.depende_de)))
      .map((p) => {
        const de = d.porId.get(p.depende_de)!
        const para = d.porId.get(p.atividade_id)!
        const x1 = x(de.termino ?? de.inicio ?? d.hoje) + pxd
        const y1 = posY.m.get(de.id)!
        const x2 = x(para.inicio ?? para.termino ?? d.hoje)
        const y2 = posY.m.get(para.id)!
        const dx = Math.max(24, Math.abs(x2 - x1) / 2)
        const aberta = d.estados.get(de.id) !== 'concluida'
        return {
          k: `${p.depende_de}-${p.atividade_id}`,
          path: `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2 - 4} ${y2}`,
          aberta,
          acesa: acesos.has(p.atividade_id) && acesos.has(p.depende_de) && !!alvo,
        }
      })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c.dados, posY, todas, acesos, pxd, inicio, alvo])

  useEffect(() => {
    const el = rolagem.current
    if (el) el.scrollLeft = Math.max(0, x(d.hoje) - el.clientWidth * 0.35)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [escala])

  useEffect(() => {
    if (!selecionado || !rolagem.current) return
    const y = posY.m.get(selecionado)
    if (y != null) rolagem.current.scrollTo({ top: Math.max(0, y - 160), behavior: 'smooth' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selecionado])

  const alternar = (chave: string) =>
    setFechados((s) => {
      const n = new Set(s)
      if (n.has(chave)) n.delete(chave)
      else n.add(chave)
      return n
    })

  if (!lista.length) return <Vazio titulo="Nenhuma atividade com esses filtros" texto="Limpe os filtros para ver a linha do tempo completa." />

  const xHoje = x(d.hoje)

  return (
    <div className="gantt-wrap">
      <div className="gantt-barra">
        <Segmentado
          rotulo="Escala"
          valor={escala}
          onChange={setEscala}
          opcoes={[
            { valor: 'semana', rotulo: 'Semanas' },
            { valor: 'mes', rotulo: 'Meses' },
            { valor: 'trimestre', rotulo: 'Trimestre' },
          ]}
        />
        <label className="toggle">
          <input type="checkbox" checked={todas} onChange={(e) => setTodas(e.target.checked)} />
          <span className="toggle__trilho" aria-hidden />
          <Link2 size={14} aria-hidden /> Todas as ligações
        </label>
        <button type="button" className="btn btn--ghost btn--sm" onClick={() => rolagem.current?.scrollTo({ left: Math.max(0, xHoje - (rolagem.current?.clientWidth ?? 0) * 0.35), behavior: 'smooth' })}>
          Ir para hoje
        </button>
        <div className="gantt-leg" aria-hidden>
          {(['concluida', 'andamento', 'nao-iniciada', 'atrasada'] as const).map((e) => (
            <span key={e}>
              <i className={`leg leg--${e}`} />
              {ROTULO_ESTADO[e]}
            </span>
          ))}
          <span>
            <i className="leg leg--marco" />
            Go Live
          </span>
        </div>
      </div>

      <div className="gantt" ref={rolagem} onMouseLeave={() => setFoco(null)}>
        <div className="gantt__grade" style={{ width: 360 + larg }}>
          {/* Cabeçalho */}
          <div className="gantt__cab">
            <div className="gantt__canto">
              <span className="eyebrow">Atividade</span>
              <span className="eyebrow">{lista.length}</span>
            </div>
            <div className="gantt__escala" style={{ width: larg }}>
              {meses.map((m) => (
                <span key={m} className="gantt__mes" style={{ left: Math.max(0, x(m)) }}>
                  {fmtMes(m)}
                </span>
              ))}
              {escala === 'semana' &&
                semanas.map((s) => (
                  <span key={s} className="gantt__sem" style={{ left: x(s) }}>
                    {fmtCurta(s)}
                  </span>
                ))}
              <span className="gantt__hoje-tag" style={{ left: xHoje }}>
                Hoje {fmtCurta(d.hoje)}
              </span>
            </div>
          </div>

          {/* Corpo */}
          <div className="gantt__corpo" style={{ height: posY.total }}>
            <div className="gantt__fundo" style={{ left: 360, width: larg, height: posY.total }} aria-hidden>
              {meses.map((m) => (
                <span key={m} className="gantt__vlinha" style={{ left: x(m) }} />
              ))}
              <span className="gantt__hoje" style={{ left: xHoje }} />
            </div>

            <svg className="gantt__setas" style={{ left: 360, width: larg, height: posY.total }} aria-hidden>
              <defs>
                <marker id="ponta" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" markerUnits="userSpaceOnUse" orient="auto">
                  <path d="M0 0 L8 4 L0 8 z" className="seta__ponta" />
                </marker>
              </defs>
              {setas.map((s) => (
                <path key={s.k} d={s.path} className={`seta${s.aberta ? ' seta--aberta' : ''}${s.acesa ? ' seta--acesa' : ''}`} markerEnd="url(#ponta)" />
              ))}
            </svg>

            {linhas.map((l) => {
              if (l.tipo === 'app')
                return (
                  <button key={l.chave} type="button" className="gl gl--app" style={{ height: ALT.app }} onClick={() => alternar(l.chave)} aria-expanded={!fechados.has(l.chave)}>
                    <span className="gl__fixo">
                      <ChevronRight size={16} className={`chev${fechados.has(l.chave) ? '' : ' chev--aberto'}`} aria-hidden />
                      <span>{l.rotulo}</span>
                      <small className="mono">{l.n}</small>
                    </span>
                  </button>
                )
              if (l.tipo === 'grupo')
                return (
                  <button key={l.chave} type="button" className="gl gl--grupo" style={{ height: ALT.grupo }} onClick={() => alternar(l.chave)} aria-expanded={!fechados.has(l.chave)}>
                    <span className="gl__fixo">
                      <ChevronRight size={14} className={`chev${fechados.has(l.chave) ? '' : ' chev--aberto'}`} aria-hidden />
                      <span>{l.rotulo}</span>
                      <small className="mono">{l.n}</small>
                      {l.atrasadas > 0 && <small className="gl__alerta">{l.atrasadas} atrasadas</small>}
                    </span>
                  </button>
                )
              const a = l.a
              const e = d.estados.get(a.id)!
              const temData = a.inicio || a.termino
              const xi = x(a.inicio ?? a.termino ?? d.hoje)
              const xf = x(a.termino ?? a.inicio ?? d.hoje) + pxd
              const apagada = !!alvo && !acesos.has(a.id)
              const recente = c.recentes.has(a.id)
              return (
                <div
                  key={a.id}
                  className={`gl gl--atv${apagada ? ' is-apagada' : ''}${a.id === selecionado ? ' is-sel' : ''}${recente ? ' is-recente' : ''}`}
                  style={{ height: ALT.atv }}
                  onMouseEnter={() => setFoco(a.id)}
                >
                  <button type="button" className="gl__rot" onClick={() => abrir(a.id)} title={a.titulo}>
                    <span className="mono gl__id">{a.id}</span>
                    <span className="gl__tit">{a.titulo}</span>
                    {!temData && <span className="gl__semdata" title="Sem data definida no cronograma">sem data</span>}
                    <span className={`gl__org gl__org--${a.organizacao === 'LG' ? 'lg' : 'co'}`}>{a.organizacao === 'LG' ? 'LG' : 'CO'}</span>
                  </button>
                  <div className="gl__trilha" style={{ width: larg }}>
                    {temData &&
                      (a.marco ? (
                        <>
                          <span className="barra barra--janela" style={{ left: xi, width: Math.max(pxd, xf - xi) }} />
                          <button type="button" className="marco" style={{ left: xi }} onClick={() => abrir(a.id)} aria-label={`${a.titulo}, ${fmtCurta(a.inicio)}`}>
                            <span />
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          className={`barra barra--${e}`}
                          style={{ left: xi, width: Math.max(pxd + 4, xf - xi) }}
                          onClick={() => abrir(a.id)}
                          aria-label={`#${a.id} ${a.titulo}, ${ROTULO_ESTADO[e]}, ${prazoHumano(a, d)}`}
                          title={`#${a.id} · ${ROTULO_ESTADO[e]} · ${fmtCurta(a.inicio)} a ${fmtCurta(a.termino)} · ${prazoHumano(a, d)}`}
                        >
                          {e !== 'concluida' && e !== 'na' && a.percentual > 0 && <span className="barra__pct" style={{ width: `${a.percentual}%` }} />}
                        </button>
                      ))}
                    {temData && (
                      <span className="barra__rot" style={{ left: xf + 8 }}>
                        {e === 'atrasada' ? prazoHumano(a, d) : fmtCurta(a.termino)}
                        {a.responsavel ? ` · ${a.responsavel}` : ''}
                      </span>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
