/** Painel lateral da atividade: edição com salvamento automático, dependências, comentários e histórico. */
import { ArrowRight, Check, Copy, History, Link2, Lock, MessageSquare, Plus, Send, X } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Cronograma } from '../lib/useCronograma'
import type { Organizacao } from '../lib/types'
import { STATUS } from '../lib/types'
import { ROTULO_ESTADO, alcance, aberta, diasAtraso, fmtCurta, fmtData, fmtRelativo, prazoHumano } from '../lib/derive'
import { PREFIXO_MOTIVO } from '../lib/report'
import { Avatar, EstadoPill, IdChip } from './ui'

interface Props {
  c: Cronograma
  id: number
  fechar: () => void
  abrir: (id: number) => void
  pedirEdicao: () => void
  link: string
}

function CampoTexto({
  valor,
  salvar,
  editavel,
  multilinha = false,
  placeholder,
  lista,
  rotulo,
  max,
}: {
  valor: string
  salvar: (v: string) => void
  editavel: boolean
  multilinha?: boolean
  placeholder?: string
  lista?: string
  rotulo: string
  max: number
}) {
  const [rascunho, setRascunho] = useState(valor)
  const focado = useRef(false)
  useEffect(() => {
    if (!focado.current) setRascunho(valor)
  }, [valor])
  const commit = () => {
    focado.current = false
    if (rascunho.trim() !== valor.trim()) salvar(rascunho.trim())
  }
  const comuns = {
    'aria-label': rotulo,
    value: rascunho,
    placeholder,
    readOnly: !editavel,
    maxLength: max,
    onFocus: () => (focado.current = true),
    onBlur: commit,
  }
  return multilinha ? (
    <textarea {...comuns} className="campo campo--area" rows={4} onChange={(e) => setRascunho(e.target.value)} />
  ) : (
    <input
      {...comuns}
      className="campo"
      list={lista}
      onChange={(e) => setRascunho(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
      }}
    />
  )
}

function Secao({ titulo, icone, children, extra }: { titulo: string; icone: ReactNode; children: ReactNode; extra?: ReactNode }) {
  return (
    <section className="dw-secao">
      <header>
        <h3>
          {icone}
          {titulo}
        </h3>
        {extra}
      </header>
      {children}
    </section>
  )
}

const CAMPO: Record<string, string> = {
  status: 'Status',
  termino: 'Término',
  inicio: 'Início',
  percentual: 'Percentual',
  responsavel: 'Responsável',
  organizacao: 'Organização',
  observacao: 'Observação',
  titulo: 'Título',
  dependencias: 'Dependências',
  grupo: 'Grupo',
  'criação': 'Criação',
  aplicacao: 'Aplicação',
  marco: 'Marco',
}

const fmtValor = (campo: string, v: string | null) => {
  if (v == null || v === '') return 'vazio'
  if ((campo === 'termino' || campo === 'inicio') && /^\d{4}-\d{2}-\d{2}/.test(v)) return fmtData(v.slice(0, 10))
  if (campo === 'percentual') return `${v}%`
  return v.length > 60 ? `${v.slice(0, 59)}…` : v
}

export function Drawer({ c, id, fechar, abrir, pedirEdicao, link }: Props) {
  const d = c.d!
  const a = d.porId.get(id)
  const [pctRasc, setPctRasc] = useState<number | null>(null)
  const [novaDep, setNovaDep] = useState('')
  const [comentario, setComentario] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [copiado, setCopiado] = useState(false)
  const [prazoRasc, setPrazoRasc] = useState<string | null>(null)
  const [motivo, setMotivo] = useState('')
  const painel = useRef<HTMLElement>(null)

  useEffect(() => {
    painel.current?.focus()
    setPctRasc(null)
    setNovaDep('')
    setPrazoRasc(null)
    setMotivo('')
  }, [id])

  if (!a)
    return (
      <aside className="drawer" ref={painel} tabIndex={-1} aria-label="Atividade não encontrada">
        <div className="drawer__cab">
          <p>Atividade #{id} não encontrada.</p>
          <button type="button" className="icone-btn" onClick={fechar} aria-label="Fechar">
            <X size={18} />
          </button>
        </div>
      </aside>
    )

  const e = d.estados.get(a.id)!
  const ed = !!c.editor
  const salvar = (campos: Parameters<typeof c.acoes.atualizar>[1]) => (ed ? void c.acoes.atualizar(a.id, campos) : pedirEdicao())
  const pre = d.g.predecessoras.get(a.id) ?? []
  const suc = d.g.sucessoras.get(a.id) ?? []
  const cadeia = alcance(a.id, d.g.sucessoras).filter((x) => aberta(d.estados.get(x)!))
  const comentarios = (c.dados?.comentarios ?? []).filter((x) => x.atividade_id === a.id)
  const hist = (c.dados?.historico ?? []).filter((x) => x.atividade_id === a.id).slice(0, 40)
  const pessoas = [...new Set((c.dados?.atividades ?? []).filter((x) => x.organizacao === a.organizacao && x.responsavel).map((x) => x.responsavel!))].sort()
  const sugestoesDep = (c.dados?.atividades ?? []).filter((x) => x.id !== a.id && !pre.includes(x.id))

  const banner = (() => {
    if (e === 'atrasada') return { cls: 'atrasada', txt: `Atrasada há ${diasAtraso(a, d.hoje)} dias. Prazo era ${fmtData(a.termino)}.` }
    if (e === 'concluida') return { cls: 'concluida', txt: `Concluída. Prazo ${fmtData(a.termino)}.` }
    if (e === 'na') return { cls: 'na', txt: 'Marcada como Não se aplica.' }
    if (d.bloqueios.has(a.id)) return { cls: 'bloq', txt: `Aguarda ${d.bloqueios.get(a.id)!.map((x) => `#${x}`).join(', ')} para avançar. ${prazoHumano(a, d)}.` }
    return { cls: e, txt: `${ROTULO_ESTADO[e]}. ${prazoHumano(a, d)[0].toUpperCase()}${prazoHumano(a, d).slice(1)}.` }
  })()

  const adicionarDep = async () => {
    const n = Number(novaDep.replace('#', ''))
    if (!n || !d.porId.has(n)) return c.avisar('erro', `Não existe atividade #${novaDep}.`)
    if (await c.acoes.dependencias(a.id, [...pre, n])) setNovaDep('')
  }

  /** Prazo só muda com motivo: grava a data e registra o motivo como comentário, que o report lê. */
  const reagendar = async () => {
    if (prazoRasc === null || motivo.trim().length < 5) return
    setEnviando(true)
    const de = a.termino
    const para = prazoRasc || null
    if (await c.acoes.atualizar(a.id, { termino: para })) {
      await c.acoes.comentar(a.id, `${PREFIXO_MOTIVO} ${fmtData(de)} para ${fmtData(para)}. Motivo: ${motivo.trim()}`)
      setPrazoRasc(null)
      setMotivo('')
    }
    setEnviando(false)
  }

  const enviar = async () => {
    if (!comentario.trim()) return
    setEnviando(true)
    if (await c.acoes.comentar(a.id, comentario)) setComentario('')
    setEnviando(false)
  }

  return (
    <aside className="drawer" ref={painel} tabIndex={-1} aria-labelledby="dw-tit" onKeyDown={(ev) => ev.key === 'Escape' && fechar()}>
      <div className="drawer__cab">
        <div className="drawer__meta">
          <IdChip id={a.id} />
          <span>
            {a.aplicacao} · {a.grupo || 'Geral'}
          </span>
          {a.marco && <span className="tag-marco">Go Live</span>}
        </div>
        <div className="drawer__acoes">
          <button
            type="button"
            className="icone-btn"
            aria-label="Copiar link da atividade"
            onClick={() => {
              void navigator.clipboard.writeText(link)
              setCopiado(true)
              setTimeout(() => setCopiado(false), 1600)
            }}
          >
            {copiado ? <Check size={17} /> : <Copy size={17} />}
          </button>
          <button type="button" className="icone-btn" onClick={fechar} aria-label="Fechar painel">
            <X size={18} />
          </button>
        </div>
      </div>

      <div className="drawer__corpo">
        <div className="dw-titulo" id="dw-tit">
          {ed ? <CampoTexto rotulo="Título" valor={a.titulo} editavel salvar={(v) => v.length >= 2 && salvar({ titulo: v })} max={300} /> : <h2>{a.titulo}</h2>}
        </div>
        <div className={`dw-banner dw-banner--${banner.cls}`}>
          <EstadoPill estado={e} />
          <span>{banner.txt}</span>
        </div>

        {!ed && (
          <button type="button" className="dw-cta" onClick={pedirEdicao}>
            <Lock size={15} aria-hidden /> Somente leitura. Entre no modo edição para atualizar esta atividade.
          </button>
        )}

        <div className="dw-grade">
          <div className="dw-campo dw-campo--cheio">
            <span className="rotulo">Status</span>
            <div className="status-opcoes" role="radiogroup" aria-label="Status">
              {STATUS.map((s) => (
                <button
                  key={s}
                  type="button"
                  role="radio"
                  aria-checked={a.status === s}
                  className={`status-op${a.status === s ? ' is-on' : ''}`}
                  data-status={s}
                  onClick={() => a.status !== s && salvar({ status: s })}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          <label className="dw-campo">
            <span className="rotulo">Início</span>
            <input type="date" className="campo mono" value={a.inicio ?? ''} readOnly={!ed} onChange={(ev) => salvar({ inicio: ev.target.value || null })} />
          </label>
          <label className="dw-campo">
            <span className="rotulo">Término</span>
            <input
              type="date"
              className={`campo mono${e === 'atrasada' ? ' campo--alerta' : ''}`}
              value={prazoRasc ?? a.termino ?? ''}
              readOnly={!ed}
              onChange={(ev) => (ed ? setPrazoRasc(ev.target.value) : pedirEdicao())}
            />
          </label>

          {prazoRasc !== null && prazoRasc !== (a.termino ?? '') && (
            <div className="dw-campo dw-campo--cheio dw-reagenda" role="group" aria-label="Confirmar mudança de prazo">
              <span className="rotulo">
                Prazo {fmtData(a.termino)} para {fmtData(prazoRasc || null)}. Motivo obrigatório, vai para os comentários e para o report semanal.
              </span>
              <textarea
                className="campo"
                rows={2}
                maxLength={1500}
                placeholder="Por que o prazo mudou?"
                value={motivo}
                onChange={(ev) => setMotivo(ev.target.value)}
                autoFocus
              />
              <div className="dw-reagenda__botoes">
                <button type="button" className="btn btn--sm" disabled={motivo.trim().length < 5 || enviando} onClick={() => void reagendar()}>
                  Salvar prazo
                </button>
                <button type="button" className="btn btn--sm btn--ghost" onClick={() => (setPrazoRasc(null), setMotivo(''))}>
                  Cancelar
                </button>
              </div>
            </div>
          )}

          <div className="dw-campo dw-campo--cheio">
            <span className="rotulo">
              Percentual <b className="mono">{pctRasc ?? a.percentual}%</b>
            </span>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              className="faixa"
              value={pctRasc ?? a.percentual}
              disabled={!ed}
              aria-label="Percentual concluído"
              onChange={(ev) => setPctRasc(Number(ev.target.value))}
              onPointerUp={() => pctRasc != null && pctRasc !== a.percentual && (salvar({ percentual: pctRasc }), setPctRasc(null))}
              onKeyUp={() => pctRasc != null && pctRasc !== a.percentual && (salvar({ percentual: pctRasc }), setPctRasc(null))}
            />
          </div>

          <div className="dw-campo">
            <span className="rotulo">Organização</span>
            <div className="seg seg--cheio" role="radiogroup" aria-label="Organização">
              {(['LG', 'Cereal Ouro'] as Organizacao[]).map((o) => (
                <button key={o} type="button" role="radio" aria-checked={a.organizacao === o} className={`seg__opt${a.organizacao === o ? ' is-on' : ''}`} onClick={() => a.organizacao !== o && salvar({ organizacao: o })}>
                  {o}
                </button>
              ))}
            </div>
          </div>
          <label className="dw-campo">
            <span className="rotulo">{a.organizacao === 'LG' ? 'Consultor responsável' : 'Departamento responsável'}</span>
            <CampoTexto
              rotulo="Responsável"
              valor={a.responsavel ?? ''}
              editavel={ed}
              lista={`pessoas-${a.id}`}
              placeholder={a.organizacao === 'LG' ? 'Ex.: Claudia, Fabian, Luana' : 'Ex.: RH, TI, Contábil'}
              salvar={(v) => salvar({ responsavel: v || null })}
              max={80}
            />
            <datalist id={`pessoas-${a.id}`}>
              {pessoas.map((p) => (
                <option key={p} value={p} />
              ))}
            </datalist>
          </label>
          {a.papel && (
            <div className="dw-campo dw-campo--cheio">
              <span className="rotulo">Papel no cronograma LG</span>
              <span className="dw-papel">{a.papel}</span>
            </div>
          )}
          <label className="dw-campo dw-campo--cheio">
            <span className="rotulo">Observação</span>
            <CampoTexto rotulo="Observação" valor={a.observacao ?? ''} editavel={ed} multilinha placeholder="Sem observação" salvar={(v) => salvar({ observacao: v || null })} max={4000} />
          </label>
        </div>

        <Secao titulo="Dependências" icone={<Link2 size={15} aria-hidden />}>
          <div className="deps">
            <div>
              <span className="rotulo">Depende de</span>
              <div className="deps__chips">
                {pre.length ? (
                  pre.map((p) => {
                    const pa = d.porId.get(p)
                    const ok = d.estados.get(p) === 'concluida'
                    return (
                      <span key={p} className={`dep${ok ? ' dep--ok' : ''}`}>
                        <button type="button" onClick={() => abrir(p)} title={pa?.titulo}>
                          <b className="mono">#{p}</b> {pa ? (pa.titulo.length > 34 ? `${pa.titulo.slice(0, 33)}…` : pa.titulo) : ''}
                          <small>{ok ? 'concluída' : ROTULO_ESTADO[d.estados.get(p) ?? 'nao-iniciada'].toLowerCase()}</small>
                        </button>
                        {ed && (
                          <button type="button" className="dep__x" aria-label={`Remover dependência ${p}`} onClick={() => void c.acoes.dependencias(a.id, pre.filter((x) => x !== p))}>
                            <X size={13} />
                          </button>
                        )}
                      </span>
                    )
                  })
                ) : (
                  <span className="txt-muted">Nenhuma</span>
                )}
              </div>
              {ed && (
                <div className="deps__add">
                  <input
                    className="campo mono"
                    list={`deps-${a.id}`}
                    placeholder="ID da predecessora"
                    value={novaDep}
                    inputMode="numeric"
                    aria-label="Adicionar dependência por ID"
                    onChange={(ev) => setNovaDep(ev.target.value.replace(/[^\d]/g, ''))}
                    onKeyDown={(ev) => ev.key === 'Enter' && void adicionarDep()}
                  />
                  <datalist id={`deps-${a.id}`}>
                    {sugestoesDep.map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.titulo}
                      </option>
                    ))}
                  </datalist>
                  <button type="button" className="btn btn--sm" onClick={() => void adicionarDep()} disabled={!novaDep}>
                    <Plus size={14} aria-hidden /> Ligar
                  </button>
                </div>
              )}
            </div>
            <div>
              <span className="rotulo">Destrava</span>
              <div className="deps__chips">
                {suc.length ? (
                  suc.map((s) => (
                    <span key={s} className="dep dep--suc">
                      <button type="button" onClick={() => abrir(s)} title={d.porId.get(s)?.titulo}>
                        <ArrowRight size={13} aria-hidden /> <b className="mono">#{s}</b> {d.porId.get(s)?.titulo.slice(0, 34)}
                      </button>
                    </span>
                  ))
                ) : (
                  <span className="txt-muted">Nenhuma atividade depende desta</span>
                )}
              </div>
              {cadeia.length > suc.length && <p className="nota">Em cadeia, segura {cadeia.length} atividades abertas: {cadeia.map((x) => `#${x}`).join(', ')}.</p>}
            </div>
          </div>
        </Secao>

        <Secao titulo={`Comentários${comentarios.length ? ` (${comentarios.length})` : ''}`} icone={<MessageSquare size={15} aria-hidden />}>
          {ed ? (
            <div className="comentar">
              <textarea
                className="campo campo--area"
                rows={2}
                maxLength={2000}
                placeholder="Escreva um comentário. Ctrl+Enter envia."
                value={comentario}
                aria-label="Novo comentário"
                onChange={(ev) => setComentario(ev.target.value)}
                onKeyDown={(ev) => (ev.ctrlKey || ev.metaKey) && ev.key === 'Enter' && void enviar()}
              />
              <button type="button" className="btn btn--sm" onClick={() => void enviar()} disabled={!comentario.trim() || enviando}>
                <Send size={14} aria-hidden /> {enviando ? 'Enviando' : 'Comentar'}
              </button>
            </div>
          ) : (
            <button type="button" className="link" onClick={pedirEdicao}>
              Entre no modo edição para comentar
            </button>
          )}
          <ol className="comentarios">
            {comentarios.map((m) => (
              <li key={m.id}>
                <Avatar nome={m.autor} tamanho={28} />
                <div>
                  <span className="comentarios__cab">
                    <b>{m.autor}</b>
                    <time title={new Date(m.criado_em).toLocaleString('pt-BR')}>{fmtRelativo(m.criado_em)}</time>
                  </span>
                  <p>{m.texto}</p>
                </div>
              </li>
            ))}
          </ol>
        </Secao>

        <Secao titulo="Histórico" icone={<History size={15} aria-hidden />}>
          {hist.length ? (
            <ol className="historico">
              {hist.map((h) => (
                <li key={h.id}>
                  <span className="historico__quando" title={new Date(h.criado_em).toLocaleString('pt-BR')}>
                    {fmtRelativo(h.criado_em)}
                  </span>
                  <span>
                    <b>{h.autor}</b> alterou <i>{CAMPO[h.campo] ?? h.campo}</i>
                    {h.campo !== 'observacao' && h.campo !== 'criação' && (
                      <span className="historico__mud">
                        <s>{fmtValor(h.campo, h.valor_anterior)}</s> <ArrowRight size={12} aria-hidden /> {fmtValor(h.campo, h.valor_novo)}
                      </span>
                    )}
                  </span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="txt-muted">
              Sem alterações registradas desde a importação{a.atualizado_por ? `. Última atualização por ${a.atualizado_por}` : ''}. Origem: cronograma oficial LG, término {fmtCurta(a.termino)}.
            </p>
          )}
        </Secao>
      </div>
    </aside>
  )
}
