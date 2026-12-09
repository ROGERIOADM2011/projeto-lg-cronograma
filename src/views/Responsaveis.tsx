/** Visão por responsável: LG por consultor, Cereal Ouro por departamento. */
import type { Cronograma } from '../lib/useCronograma'
import type { Atividade, Organizacao } from '../lib/types'
import type { Filtros, Vista } from '../lib/rota'
import { aberta, diasAtraso, prazoHumano } from '../lib/derive'
import { Avatar, Vazio } from '../components/ui'

interface Props {
  c: Cronograma
  lista: Atividade[]
  abrir: (id: number) => void
  ir: (v: Vista, f?: Partial<Filtros>) => void
}

export function Responsaveis({ c, lista, abrir, ir }: Props) {
  const d = c.d!
  const orgs: { org: Organizacao; subtitulo: string }[] = [
    { org: 'LG', subtitulo: 'Consultores e gerente de projeto' },
    { org: 'Cereal Ouro', subtitulo: 'Departamentos' },
  ]
  if (!lista.length) return <Vazio titulo="Nenhuma atividade com esses filtros" />
  return (
    <div className="resp">
      {orgs.map(({ org, subtitulo }) => {
        const doOrg = lista.filter((a) => a.organizacao === org)
        const pessoas = new Map<string, Atividade[]>()
        doOrg.forEach((a) => pessoas.set(a.responsavel ?? 'A definir', [...(pessoas.get(a.responsavel ?? 'A definir') ?? []), a]))
        const ordenadas = [...pessoas.entries()]
          .map(([nome, atvs]) => ({
            nome,
            atvs,
            abertas: atvs.filter((a) => aberta(d.estados.get(a.id)!)),
            atrasadas: atvs.filter((a) => d.estados.get(a.id) === 'atrasada'),
            concl: atvs.filter((a) => d.estados.get(a.id) === 'concluida').length,
          }))
          .sort((x, y) => y.atrasadas.length - x.atrasadas.length || y.abertas.length - x.abertas.length)
        const abertasOrg = doOrg.filter((a) => aberta(d.estados.get(a.id)!)).length
        return (
          <section key={org} className={`resp__org resp__org--${org === 'LG' ? 'lg' : 'co'}`}>
            <header className="resp__cab">
              <div>
                <span className="eyebrow">{subtitulo}</span>
                <h2>{org}</h2>
              </div>
              <div className="resp__tot">
                <span>
                  <b className="mono">{abertasOrg}</b> abertas
                </span>
                <span className="txt-atrasada">
                  <b className="mono">{doOrg.filter((a) => d.estados.get(a.id) === 'atrasada').length}</b> atrasadas
                </span>
              </div>
            </header>
            <div className="resp__pessoas">
              {ordenadas.map((p) => (
                <article key={p.nome} className="pessoa">
                  <header>
                    <Avatar nome={p.nome === 'A definir' ? '?' : p.nome} tamanho={36} />
                    <div>
                      <button type="button" className="pessoa__nome" onClick={() => ir('lista', { org, resp: p.nome })}>
                        {p.nome}
                      </button>
                      <span className="txt-muted">
                        {p.abertas.length} abertas · {p.concl} concluídas de {p.atvs.length}
                      </span>
                    </div>
                    {p.atrasadas.length > 0 && <span className="pessoa__alerta mono">{p.atrasadas.length}</span>}
                  </header>
                  <div className="pessoa__barra" aria-hidden>
                    <span style={{ width: `${(p.concl / p.atvs.length) * 100}%` }} />
                  </div>
                  {p.abertas.length > 0 && (
                    <ul>
                      {[...p.abertas]
                        .sort((x, y) => diasAtraso(y, d.hoje) - diasAtraso(x, d.hoje) || (x.termino ?? '9').localeCompare(y.termino ?? '9'))
                        .slice(0, 5)
                        .map((a) => (
                          <li key={a.id}>
                            <button type="button" onClick={() => abrir(a.id)}>
                              <span className={`dot st-${d.estados.get(a.id)}`} aria-hidden />
                              <span className="mono pessoa__id">{a.id}</span>
                              <span className="pessoa__tit">{a.titulo}</span>
                              <span className={d.estados.get(a.id) === 'atrasada' ? 'txt-atrasada' : 'txt-muted'}>{prazoHumano(a, d)}</span>
                            </button>
                          </li>
                        ))}
                      {p.abertas.length > 5 && (
                        <li>
                          <button type="button" className="link" onClick={() => ir('lista', { org, resp: p.nome, estado: 'abertas' })}>
                            mais {p.abertas.length - 5}
                          </button>
                        </li>
                      )}
                    </ul>
                  )}
                </article>
              ))}
            </div>
          </section>
        )
      })}
    </div>
  )
}
