/** Quadro por estado: arrastar o cartão muda o status (no modo edição). */
import { GripVertical } from 'lucide-react'
import { useState, type DragEvent } from 'react'
import type { Cronograma } from '../lib/useCronograma'
import type { Atividade, Estado, Status } from '../lib/types'
import { ROTULO_ESTADO, fmtCurta, prazoHumano } from '../lib/derive'
import { Bloqueio, OrgTag, Vazio } from '../components/ui'

interface Props {
  c: Cronograma
  lista: Atividade[]
  abrir: (id: number) => void
  pedirEdicao: () => void
}

const COLUNAS: { estado: Estado; status: Status; dica: string }[] = [
  { estado: 'nao-iniciada', status: 'Não iniciado', dica: 'Prazo ainda não venceu' },
  { estado: 'andamento', status: 'Em andamento', dica: 'Em execução, dentro do prazo' },
  { estado: 'atrasada', status: 'Atrasado', dica: 'Prazo vencido ou marcada como atrasada' },
  { estado: 'concluida', status: 'Concluído', dica: 'Entregue' },
]

export function Quadro({ c, lista, abrir, pedirEdicao }: Props) {
  const d = c.d!
  const [arrastando, setArrastando] = useState<number | null>(null)
  const [sobre, setSobre] = useState<Estado | null>(null)
  const [verTodas, setVerTodas] = useState(false)
  const na = lista.filter((a) => d.estados.get(a.id) === 'na').length

  const soltar = async (e: DragEvent, col: (typeof COLUNAS)[number]) => {
    e.preventDefault()
    setSobre(null)
    const id = Number(e.dataTransfer.getData('text/plain'))
    setArrastando(null)
    const a = d.porId.get(id)
    if (!a || a.status === col.status) return
    if (!c.editor) return pedirEdicao()
    const ok = await c.acoes.atualizar(id, { status: col.status }, `#${id} agora está ${col.status}.`)
    if (ok && col.estado !== 'atrasada' && col.estado !== 'concluida' && a.termino && a.termino < d.hoje) {
      c.avisar('info', `#${id} continua na coluna Atrasada porque o prazo venceu em ${fmtCurta(a.termino)}. Ajuste o término no detalhe se houver nova data.`)
    }
  }

  if (!lista.length) return <Vazio titulo="Nenhuma atividade com esses filtros" />

  return (
    <div className="quadro">
      {COLUNAS.map((col) => {
        let itens = lista.filter((a) => d.estados.get(a.id) === col.estado)
        const total = itens.length
        if (col.estado === 'concluida') itens = [...itens].sort((x, y) => (y.termino ?? '').localeCompare(x.termino ?? ''))
        else itens = [...itens].sort((x, y) => (x.termino ?? '9999').localeCompare(y.termino ?? '9999'))
        const cortar = col.estado === 'concluida' && !verTodas && itens.length > 12
        if (cortar) itens = itens.slice(0, 12)
        return (
          <section
            key={col.estado}
            className={`coluna coluna--${col.estado}${sobre === col.estado ? ' is-sobre' : ''}`}
            onDragOver={(e) => {
              e.preventDefault()
              setSobre(col.estado)
            }}
            onDragLeave={() => setSobre((s) => (s === col.estado ? null : s))}
            onDrop={(e) => void soltar(e, col)}
            aria-label={`${ROTULO_ESTADO[col.estado]}, ${total} atividades`}
          >
            <header className="coluna__cab">
              <span className={`coluna__ponto st-${col.estado}`} aria-hidden />
              <h3>{ROTULO_ESTADO[col.estado]}</h3>
              <span className="coluna__n mono">{total}</span>
              <p>{col.dica}</p>
            </header>
            <div className="coluna__lista">
              {itens.map((a) => {
                const bloq = d.bloqueios.get(a.id)
                const imp = d.impacto.get(a.id) ?? 0
                return (
                  <article
                    key={a.id}
                    className={`cartao${arrastando === a.id ? ' is-arrastando' : ''}${c.recentes.has(a.id) ? ' is-recente' : ''}`}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData('text/plain', String(a.id))
                      e.dataTransfer.effectAllowed = 'move'
                      setArrastando(a.id)
                    }}
                    onDragEnd={() => setArrastando(null)}
                  >
                    <button type="button" className="cartao__btn" onClick={() => abrir(a.id)}>
                      <span className="cartao__topo">
                        <span className="mono cartao__id">#{a.id}</span>
                        <span className="cartao__app">{a.aplicacao}</span>
                        {a.status !== col.status && col.estado === 'atrasada' && <span className="cartao__st">{a.status}</span>}
                        <GripVertical size={14} className="cartao__grip" aria-hidden />
                      </span>
                      <span className="cartao__tit">{a.titulo}</span>
                      <span className="cartao__meta">
                        <OrgTag org={a.organizacao} responsavel={a.responsavel} />
                      </span>
                      <span className="cartao__rodape">
                        <span className={col.estado === 'atrasada' ? 'txt-atrasada' : 'txt-muted'}>{prazoHumano(a, d)}</span>
                        {bloq && <Bloqueio ids={bloq} />}
                        {imp > 0 && col.estado !== 'concluida' && <span className="cartao__imp">segura {imp}</span>}
                      </span>
                      {col.estado !== 'concluida' && a.percentual > 0 && (
                        <span className="cartao__prog" aria-label={`${a.percentual}% concluído`}>
                          <span style={{ width: `${a.percentual}%` }} />
                        </span>
                      )}
                    </button>
                  </article>
                )
              })}
              {cortar && (
                <button type="button" className="btn btn--ghost btn--sm coluna__mais" onClick={() => setVerTodas(true)}>
                  Ver todas as {total} concluídas
                </button>
              )}
              {!total && <p className="coluna__vazia">Nada aqui</p>}
            </div>
          </section>
        )
      })}
      {na > 0 && <p className="quadro__nota">{na} atividades marcadas como Não se aplica ficam fora do quadro. Veja na Lista.</p>}
    </div>
  )
}
