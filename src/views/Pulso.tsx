/** Visão executiva: medidor entrega x tempo, contagem para os Go Lives, gargalos e o que mudou. */
import { ArrowUpRight, CalendarClock, Clock3, Flag, GitBranch, MessageSquare, TriangleAlert } from 'lucide-react'
import type { CSSProperties } from 'react'
import type { Cronograma } from '../lib/useCronograma'
import type { Atividade, Estado, Organizacao } from '../lib/types'
import type { Filtros, Vista } from '../lib/rota'
import {
  aberta,
  dias,
  diasAtraso,
  fmtCurta,
  fmtData,
  fmtDiaMes,
  fmtRelativo,
  gargalos,
  indicadores,
  pct,
  prazoHumano,
  somaDias,
  type Derivados,
} from '../lib/derive'
import { EstadoPill, IdChip, OrgTag, tituloCurto } from '../components/ui'

interface Props {
  c: Cronograma
  lista: Atividade[]
  abrir: (id: number) => void
  ir: (v: Vista, f?: Partial<Filtros>) => void
}

const stagger = (i: number) => ({ '--i': i }) as CSSProperties

/* ----------------------------------------------------------------- Medidor */

function ponto(cx: number, cy: number, r: number, graus: number) {
  const rad = (graus * Math.PI) / 180
  return [cx + r * Math.sin(rad), cy - r * Math.cos(rad)] as const
}

function arco(cx: number, cy: number, r: number, de: number, ate: number) {
  const [x1, y1] = ponto(cx, cy, r, de)
  const [x2, y2] = ponto(cx, cy, r, ate)
  return `M ${x1} ${y1} A ${r} ${r} 0 ${ate - de > 180 ? 1 : 0} 1 ${x2} ${y2}`
}

function Medidor({ progresso, tempo }: { progresso: number; tempo: number }) {
  const cx = 160
  const cy = 160
  const r = 128
  const ini = -125
  const varredura = 250
  const angP = ini + (varredura * progresso) / 100
  const angT = ini + (varredura * tempo) / 100
  const [nx, ny] = ponto(cx, cy, r - 18, angT)
  const marcas = Array.from({ length: 11 }, (_, i) => ini + (varredura * i) / 10)
  return (
    <svg viewBox="0 0 320 270" className="medidor" role="img" aria-label={`Entrega ${pct(progresso)} e tempo decorrido ${pct(tempo)}`}>
      <defs>
        <linearGradient id="g-arco" x1="0" x2="1" y1="1" y2="0">
          <stop offset="0" stopColor="var(--rr-azul-horizonte)" />
          <stop offset="1" stopColor="var(--sinal)" />
        </linearGradient>
      </defs>
      {marcas.map((m, i) => {
        const [x1, y1] = ponto(cx, cy, r + 14, m)
        const [x2, y2] = ponto(cx, cy, r + (i % 5 === 0 ? 24 : 19), m)
        return <line key={m} x1={x1} y1={y1} x2={x2} y2={y2} className="medidor__marca" />
      })}
      <path d={arco(cx, cy, r, ini, ini + varredura)} className="medidor__trilho" />
      <path d={arco(cx, cy, r, ini, Math.max(ini + 0.5, angP))} className="medidor__arco" stroke="url(#g-arco)" pathLength={100} />
      {[0.8, 0.6, 0.4].map((o, i) => {
        const [x, y] = ponto(cx, cy, r, Math.min(ini + varredura, angP + 7 + i * 6))
        return progresso < 97 ? <circle key={o} cx={x} cy={y} r={4.2 - i} fill="var(--sinal)" opacity={o * 0.7} /> : null
      })}
      <g className="medidor__ponteiro" style={{ '--ang': `${angT}deg` } as CSSProperties}>
        <line x1={cx} y1={cy} x2={nx} y2={ny} />
        <circle cx={cx} cy={cy} r={9} />
        <circle cx={cx} cy={cy} r={16} className="medidor__anel" />
      </g>
      <text x={cx} y={cy + 62} textAnchor="middle" className="medidor__valor">
        {Math.round(progresso)}
        <tspan className="medidor__pct">%</tspan>
      </text>
      <text x={cx} y={cy + 86} textAnchor="middle" className="medidor__rotulo">
        ENTREGUE
      </text>
    </svg>
  )
}

/* ------------------------------------------------------------- Contagem */

function nomeMarco(a: Atividade) {
  return a.titulo.replace(/\s*-\s*P\.A.*$/i, '').trim()
}

function Contagem({ marco, lista, d, abrir, i }: { marco: Atividade; lista: Atividade[]; d: Derivados; abrir: (id: number) => void; i: number }) {
  const ini = marco.inicio ?? marco.termino ?? d.hoje
  const fim = marco.termino ?? ini
  const faltam = dias(d.hoje, ini)
  const dentro = d.hoje >= ini && d.hoje <= fim
  const antes = lista.filter((a) => a.aplicacao === marco.aplicacao && a.id !== marco.id && aberta(d.estados.get(a.id)!) && a.termino && a.termino <= ini)
  const atrasadas = antes.filter((a) => d.estados.get(a.id) === 'atrasada').length
  const doApp = lista.filter((a) => a.aplicacao === marco.aplicacao && d.estados.get(a.id) !== 'na')
  const concl = doApp.filter((a) => d.estados.get(a.id) === 'concluida').length
  return (
    <button type="button" className="golive reveal" style={stagger(i)} onClick={() => abrir(marco.id)}>
      <span className="eyebrow">
        <Flag size={13} aria-hidden /> {marco.aplicacao}
      </span>
      <strong className="golive__nome">{nomeMarco(marco)}</strong>
      <span className="golive__num">
        {d.estados.get(marco.id) === 'concluida' ? 'OK' : dentro ? 'Agora' : faltam < 0 ? `+${-faltam}` : faltam}
        {!dentro && d.estados.get(marco.id) !== 'concluida' && <small>{faltam < 0 ? 'dias após o início' : faltam === 1 ? 'dia' : 'dias'}</small>}
      </span>
      <span className="golive__janela">
        Janela {fmtDiaMes(ini)} a {fmtDiaMes(fim)}
      </span>
      <span className="golive__barra" aria-hidden>
        <span style={{ width: `${doApp.length ? (concl / doApp.length) * 100 : 0}%` }} />
      </span>
      <span className="golive__rodape">
        <span>{pct(doApp.length ? (concl / doApp.length) * 100 : 0)} de {marco.aplicacao} concluído</span>
        <span className={atrasadas ? 'txt-atrasada' : ''}>
          {antes.length} {antes.length === 1 ? 'entrega aberta' : 'entregas abertas'} antes da janela{atrasadas ? `, ${atrasadas} atrasadas` : ''}
        </span>
      </span>
    </button>
  )
}

/* ------------------------------------------------------------------ Balanço */

const ORDEM: Estado[] = ['concluida', 'andamento', 'nao-iniciada', 'atrasada']

function Balanco({ lista, d }: { lista: Atividade[]; d: Derivados }) {
  const orgs: Organizacao[] = ['LG', 'Cereal Ouro']
  return (
    <div className="balanco">
      {orgs.map((o) => {
        const da = lista.filter((a) => a.organizacao === o && d.estados.get(a.id) !== 'na')
        const cont = Object.fromEntries(ORDEM.map((e) => [e, da.filter((a) => d.estados.get(a.id) === e).length])) as Record<Estado, number>
        return (
          <div key={o} className="balanco__linha">
            <div className="balanco__cab">
              <OrgTag org={o} />
              <span className="mono">
                {cont.concluida}/{da.length}
              </span>
            </div>
            <div className="balanco__barra" role="img" aria-label={ORDEM.map((e) => `${cont[e]} ${e}`).join(', ')}>
              {ORDEM.map((e) => (cont[e] ? <span key={e} className={`seg-${e}`} style={{ flexGrow: cont[e] }} title={`${cont[e]}`} /> : null))}
            </div>
            <div className="balanco__leg">
              <span className="txt-atrasada">{cont.atrasada} atrasadas</span>
              <span>{cont.andamento} em andamento</span>
              <span>{cont['nao-iniciada']} não iniciadas</span>
            </div>
          </div>
        )
      })}
    </div>
  )
}

/* -------------------------------------------------------------------- Feed */

const CAMPO: Record<string, string> = {
  status: 'status',
  termino: 'término',
  inicio: 'início',
  percentual: '%',
  responsavel: 'responsável',
  organizacao: 'organização',
  observacao: 'observação',
  titulo: 'título',
  dependencias: 'dependências',
  grupo: 'grupo',
  'criação': 'criação',
}

function valor(campo: string, v: string | null) {
  if (v == null || v === '') return 'vazio'
  if ((campo === 'termino' || campo === 'inicio') && /^\d{4}-\d{2}-\d{2}/.test(v)) return fmtCurta(v)
  if (campo === 'percentual') return `${v}%`
  return v.length > 40 ? `${v.slice(0, 39)}…` : v
}

function Feed({ c, abrir }: { c: Cronograma; abrir: (id: number) => void }) {
  const itens = [
    ...(c.dados?.historico ?? []).filter((h) => h.campo !== 'observacao').map((h) => ({ tipo: 'h' as const, ts: h.criado_em, h })),
    ...(c.dados?.comentarios ?? []).map((m) => ({ tipo: 'c' as const, ts: m.criado_em, m })),
  ]
    .sort((x, y) => y.ts.localeCompare(x.ts))
    .slice(0, 9)
  if (!itens.length)
    return (
      <p className="feed__vazio">
        Nenhuma alteração registrada ainda. Cada mudança de status, prazo ou comentário aparece aqui no mesmo instante para todos que estão com o link aberto.
      </p>
    )
  return (
    <ol className="feed">
      {itens.map((it) =>
        it.tipo === 'h' ? (
          <li key={`h${it.h.id}`}>
            <button type="button" onClick={() => abrir(it.h.atividade_id)}>
              <span className="feed__ic">
                <Clock3 size={14} aria-hidden />
              </span>
              <span>
                <b>{it.h.autor}</b> alterou {CAMPO[it.h.campo] ?? it.h.campo} de <IdChip id={it.h.atividade_id} />
                <span className="feed__mud">
                  {valor(it.h.campo, it.h.valor_anterior)} <ArrowUpRight size={12} aria-hidden /> {valor(it.h.campo, it.h.valor_novo)}
                </span>
              </span>
              <time>{fmtRelativo(it.h.criado_em)}</time>
            </button>
          </li>
        ) : (
          <li key={`c${it.m.id}`}>
            <button type="button" onClick={() => abrir(it.m.atividade_id)}>
              <span className="feed__ic feed__ic--c">
                <MessageSquare size={14} aria-hidden />
              </span>
              <span>
                <b>{it.m.autor}</b> comentou em <IdChip id={it.m.atividade_id} />
                <span className="feed__mud">“{it.m.texto.length > 80 ? `${it.m.texto.slice(0, 79)}…` : it.m.texto}”</span>
              </span>
              <time>{fmtRelativo(it.m.criado_em)}</time>
            </button>
          </li>
        ),
      )}
    </ol>
  )
}

/* -------------------------------------------------------------------- Pulso */

export function Pulso({ c, lista, abrir, ir }: Props) {
  const d = c.d!
  const k = indicadores(lista, d)
  const marcos = lista.filter((a) => a.marco).sort((x, y) => (x.inicio ?? '').localeCompare(y.inicio ?? ''))
  const top = gargalos(lista, d, 5)
  const limite = somaDias(d.hoje, 14)
  const proximas = lista
    .filter((a) => aberta(d.estados.get(a.id)!) && d.estados.get(a.id) !== 'atrasada' && a.termino && a.termino >= d.hoje && a.termino <= limite)
    .sort((x, y) => (x.termino ?? '').localeCompare(y.termino ?? ''))
    .slice(0, 6)
  const delta = k.progresso - k.tempo
  const porOrg = (filtro: (a: Atividade) => boolean) => {
    const l = lista.filter(filtro)
    return `${l.filter((a) => a.organizacao === 'LG').length} LG · ${l.filter((a) => a.organizacao === 'Cereal Ouro').length} Cereal Ouro`
  }

  const kpis = [
    { rotulo: 'Atrasadas', valor: k.atrasadas, det: porOrg((a) => d.estados.get(a.id) === 'atrasada'), cls: 'kpi--atrasada', estado: 'atrasadas' as const, Ic: TriangleAlert },
    { rotulo: 'Vencem em 14 dias', valor: k.proximas, det: `até ${fmtCurta(limite)}`, cls: 'kpi--proximas', estado: 'proximas' as const, Ic: CalendarClock },
    { rotulo: 'Bloqueadas', valor: k.bloqueadas, det: 'aguardam predecessora', cls: 'kpi--bloq', estado: 'bloqueadas' as const, Ic: GitBranch },
    { rotulo: 'Em andamento', valor: k.andamento, det: `${k.naoIniciadas} ainda não iniciadas`, cls: 'kpi--andamento', estado: 'abertas' as const, Ic: Clock3 },
  ]

  return (
    <div className="pulso">
      <section className="hero reveal" style={stagger(0)} aria-labelledby="hero-tit">
        <div className="hero__medidor">
          <Medidor progresso={k.progresso} tempo={k.tempo} />
          <div className="hero__legenda">
            <span>
              <i className="dot dot--arco" /> Entrega <b className="mono">{pct(k.progresso)}</b>
            </span>
            <span>
              <i className="dot dot--ponteiro" /> Tempo <b className="mono">{pct(k.tempo)}</b>
            </span>
          </div>
        </div>
        <div className="hero__texto">
          <span className="eyebrow eyebrow--accent">Pulso do projeto · {fmtData(d.hoje)}</span>
          <h1 id="hero-tit">
            {Math.abs(delta) < 3 ? (
              <>Entrega no ritmo do calendário.</>
            ) : delta < 0 ? (
              <>
                A entrega está <em>{Math.round(-delta)} pontos</em> atrás do calendário.
              </>
            ) : (
              <>
                A entrega está <em>{Math.round(delta)} pontos</em> à frente do calendário.
              </>
            )}
          </h1>
          <p className="hero__sub">
            O arco mostra quanto já foi concluído. O ponteiro mostra quanto do prazo já passou, de {fmtData(d.inicioProjeto)} a {fmtData(d.fimProjeto)}. Quando o
            ponteiro corre à frente do arco, o cronograma está comprimindo.
          </p>
          <div className="golives">
            {marcos.map((m, i) => (
              <Contagem key={m.id} marco={m} lista={lista} d={d} abrir={abrir} i={i + 1} />
            ))}
          </div>
        </div>
      </section>

      <section className="kpis" aria-label="Indicadores">
        {kpis.map((x, i) => (
          <button key={x.rotulo} type="button" className={`kpi ${x.cls} reveal`} style={stagger(i + 2)} onClick={() => ir('lista', { estado: x.estado })}>
            <span className="kpi__topo">
              <x.Ic size={16} aria-hidden />
              {x.rotulo}
            </span>
            <span className="kpi__valor">{x.valor}</span>
            <span className="kpi__det">{x.det}</span>
          </button>
        ))}
      </section>

      <div className="pulso__grade">
        <section className="painel painel--gargalos reveal" style={stagger(6)} aria-labelledby="garg-tit">
          <header className="painel__cab">
            <div>
              <span className="eyebrow">Caminho crítico</span>
              <h2 id="garg-tit">Gargalos que seguram o projeto</h2>
            </div>
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => ir('linha-do-tempo', { estado: 'abertas' })}>
              Ver na linha do tempo
            </button>
          </header>
          {top.length ? (
            <ol className="gargalos">
              {top.map((a, i) => {
                const jus = (d.g.sucessoras.get(a.id) ?? []).filter((x) => aberta(d.estados.get(x)!))
                const n = d.impacto.get(a.id) ?? 0
                return (
                  <li key={a.id}>
                    <button type="button" className="gargalo" onClick={() => abrir(a.id)}>
                      <span className="gargalo__rank mono">{String(i + 1).padStart(2, '0')}</span>
                      <span className="gargalo__corpo">
                        <span className="gargalo__linha1">
                          <IdChip id={a.id} />
                          <EstadoPill estado={d.estados.get(a.id)!} compacto />
                          <span className="txt-muted">{prazoHumano(a, d)}</span>
                        </span>
                        <span className="gargalo__tit">{tituloCurto(a, 80)}</span>
                        <span className="gargalo__linha3">
                          <OrgTag org={a.organizacao} responsavel={a.responsavel} />
                          <span className="cadeia" aria-label="Destrava">
                            destrava {jus.map((x) => `#${x}`).join(' ')}
                            {n > jus.length ? ` e mais ${n - jus.length} em cadeia` : ''}
                          </span>
                        </span>
                      </span>
                      <span className="gargalo__impacto">
                        <b className="mono">{n}</b>
                        <small>{n === 1 ? 'atividade' : 'atividades'}</small>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ol>
          ) : (
            <p className="txt-muted">Nenhuma atividade aberta está segurando outras. Caminho livre.</p>
          )}
        </section>

        <section className="painel reveal" style={stagger(7)} aria-labelledby="prox-tit">
          <header className="painel__cab">
            <div>
              <span className="eyebrow">Próximos 14 dias</span>
              <h2 id="prox-tit">Entregas que vencem</h2>
            </div>
          </header>
          {proximas.length ? (
            <ul className="proximas">
              {proximas.map((a) => (
                <li key={a.id}>
                  <button type="button" onClick={() => abrir(a.id)}>
                    <span className="proximas__data mono">
                      {fmtCurta(a.termino)}
                      <small>{dias(d.hoje, a.termino!) === 0 ? 'hoje' : `${dias(d.hoje, a.termino!)}d`}</small>
                    </span>
                    <span className="proximas__tit">
                      {tituloCurto(a, 64)}
                      <OrgTag org={a.organizacao} responsavel={a.responsavel} />
                    </span>
                    <IdChip id={a.id} />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="txt-muted">Nada vence nas próximas duas semanas.</p>
          )}
        </section>

        <section className="painel reveal" style={stagger(8)} aria-labelledby="bal-tit">
          <header className="painel__cab">
            <div>
              <span className="eyebrow">Quem está com a bola</span>
              <h2 id="bal-tit">LG e Cereal Ouro</h2>
            </div>
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => ir('responsaveis')}>
              Por responsável
            </button>
          </header>
          <Balanco lista={lista} d={d} />
          <p className="nota">
            Maior atraso em aberto:{' '}
            {(() => {
              const pior = lista.filter((a) => d.estados.get(a.id) === 'atrasada').sort((x, y) => diasAtraso(y, d.hoje) - diasAtraso(x, d.hoje))[0]
              return pior ? (
                <button type="button" className="link" onClick={() => abrir(pior.id)}>
                  #{pior.id}, {diasAtraso(pior, d.hoje)} dias ({pior.organizacao})
                </button>
              ) : (
                'nenhum'
              )
            })()}
          </p>
        </section>

        <section className="painel painel--feed reveal" style={stagger(9)} aria-labelledby="feed-tit">
          <header className="painel__cab">
            <div>
              <span className="eyebrow">Ao vivo</span>
              <h2 id="feed-tit">O que mudou</h2>
            </div>
          </header>
          <Feed c={c} abrir={abrir} />
        </section>
      </div>
    </div>
  )
}
