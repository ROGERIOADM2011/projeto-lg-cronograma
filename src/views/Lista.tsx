/** Lista tabular com ordenação, status editável em linha e exportação CSV. */
import { ArrowDown, ArrowUp, Download, Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { Cronograma } from '../lib/useCronograma'
import type { Atividade } from '../lib/types'
import { STATUS } from '../lib/types'
import { diasAtraso, fmtCurta, prazoHumano } from '../lib/derive'
import { Bloqueio, EstadoPill, OrgTag, Vazio } from '../components/ui'

interface Props {
  c: Cronograma
  lista: Atividade[]
  abrir: (id: number) => void
  novaAtividade: () => void
}

type Coluna = 'id' | 'titulo' | 'responsavel' | 'inicio' | 'termino' | 'atraso' | 'percentual' | 'estado'

export function Lista({ c, lista, abrir, novaAtividade }: Props) {
  const d = c.d!
  const [ord, setOrd] = useState<{ col: Coluna; asc: boolean }>({ col: 'termino', asc: true })

  const linhas = useMemo(() => {
    const val = (a: Atividade): string | number => {
      switch (ord.col) {
        case 'id':
          return a.id
        case 'titulo':
          return a.titulo
        case 'responsavel':
          return `${a.organizacao} ${a.responsavel ?? '~'}`
        case 'inicio':
          return a.inicio ?? '9999'
        case 'termino':
          return a.termino ?? '9999'
        case 'atraso':
          return d.estados.get(a.id) === 'atrasada' ? diasAtraso(a, d.hoje) : -1
        case 'percentual':
          return a.percentual
        case 'estado':
          return d.estados.get(a.id)!
      }
    }
    return [...lista].sort((x, y) => {
      const a = val(x)
      const b = val(y)
      const r = typeof a === 'number' && typeof b === 'number' ? a - b : String(a).localeCompare(String(b), 'pt-BR')
      return ord.asc ? r : -r
    })
  }, [lista, ord, d])

  const exportar = () => {
    const cab = ['ID', 'Aplicação', 'Grupo', 'Atividade', 'Organização', 'Responsável', 'Início', 'Término', '%', 'Status', 'Estado', 'Dias de atraso', 'Depende de', 'Observação']
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`
    const corpo = linhas.map((a) =>
      [
        a.id,
        a.aplicacao,
        a.grupo,
        a.titulo,
        a.organizacao,
        a.responsavel ?? '',
        a.inicio ?? '',
        a.termino ?? '',
        a.percentual,
        a.status,
        d.estados.get(a.id),
        d.estados.get(a.id) === 'atrasada' ? diasAtraso(a, d.hoje) : '',
        (d.g.predecessoras.get(a.id) ?? []).join(' '),
        a.observacao ?? '',
      ]
        .map(esc)
        .join(';'),
    )
    const blob = new Blob([`﻿${cab.map(esc).join(';')}\n${corpo.join('\n')}`], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const el = document.createElement('a')
    el.href = url
    el.download = `rota-go-live-${d.hoje}.csv`
    el.click()
    URL.revokeObjectURL(url)
  }

  const Cab = ({ col, children, cls }: { col: Coluna; children: string; cls?: string }) => (
    <th className={cls} aria-sort={ord.col === col ? (ord.asc ? 'ascending' : 'descending') : 'none'}>
      <button type="button" onClick={() => setOrd((o) => ({ col, asc: o.col === col ? !o.asc : true }))}>
        {children}
        {ord.col === col && (ord.asc ? <ArrowUp size={12} aria-hidden /> : <ArrowDown size={12} aria-hidden />)}
      </button>
    </th>
  )

  return (
    <div className="lista">
      <div className="lista__barra">
        <span className="txt-muted">
          <b className="mono">{lista.length}</b> atividades
        </span>
        <div className="lista__acoes">
          {c.editor && (
            <button type="button" className="btn btn--sm" onClick={novaAtividade}>
              <Plus size={14} aria-hidden /> Nova atividade
            </button>
          )}
          <button type="button" className="btn btn--ghost btn--sm" onClick={exportar}>
            <Download size={14} aria-hidden /> Exportar CSV
          </button>
        </div>
      </div>
      {!lista.length ? (
        <Vazio titulo="Nenhuma atividade com esses filtros" />
      ) : (
        <div className="tabela-wrap">
          <table className="tabela">
            <thead>
              <tr>
                <Cab col="id" cls="c-id">ID</Cab>
                <Cab col="titulo">Atividade</Cab>
                <Cab col="responsavel">Responsável</Cab>
                <Cab col="inicio" cls="c-data">Início</Cab>
                <Cab col="termino" cls="c-data">Término</Cab>
                <Cab col="atraso" cls="c-prazo">Prazo</Cab>
                <Cab col="percentual" cls="c-num">%</Cab>
                <Cab col="estado">Status</Cab>
              </tr>
            </thead>
            <tbody>
              {linhas.map((a) => {
                const e = d.estados.get(a.id)!
                const bloq = d.bloqueios.get(a.id)
                return (
                  <tr key={a.id} className={c.recentes.has(a.id) ? 'is-recente' : ''}>
                    <td className="c-id mono">{a.id}</td>
                    <td>
                      <button type="button" className="tabela__tit" onClick={() => abrir(a.id)}>
                        {a.marco && <span className="tag-marco">Go Live</span>}
                        {a.titulo}
                      </button>
                      <span className="tabela__sub">
                        {a.aplicacao} · {a.grupo || 'Geral'}
                        {bloq && <Bloqueio ids={bloq} />}
                      </span>
                    </td>
                    <td>
                      <OrgTag org={a.organizacao} responsavel={a.responsavel} />
                    </td>
                    <td className="c-data mono">{fmtCurta(a.inicio)}</td>
                    <td className="c-data mono">{fmtCurta(a.termino)}</td>
                    <td className={`c-prazo ${e === 'atrasada' ? 'txt-atrasada' : 'txt-muted'}`}>{prazoHumano(a, d)}</td>
                    <td className="c-num mono">{a.percentual}</td>
                    <td>
                      {c.editor ? (
                        <select
                          className={`sel-status st-borda-${e}`}
                          value={a.status}
                          aria-label={`Status de ${a.id}`}
                          onChange={(ev) => void c.acoes.atualizar(a.id, { status: ev.target.value as Atividade['status'] }, `#${a.id} atualizado.`)}
                        >
                          {STATUS.map((s) => (
                            <option key={s}>{s}</option>
                          ))}
                        </select>
                      ) : (
                        <EstadoPill estado={e} />
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
