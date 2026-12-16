/** Report semanal: atrasadas, reagendadas e concluídas da semana, no padrão do Prompt Mestre, pronto para colar no Outlook. */
import { CalendarRange, ClipboardCheck, Copy, FileText, ShieldCheck, TriangleAlert } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { Cronograma } from '../lib/useCronograma'
import { fmtData, somaDias } from '../lib/derive'
import { DIAS_DESATUALIZADA, calcularFatos, htmlEmail, listaIds, redigir, secoes, textoEmail } from '../lib/report'

interface Props {
  c: Cronograma
  abrir: (id: number) => void
}

const CHAVE_ANTERIOR = 'rota-go-live:report-anterior'
const LIMITE_PALAVRAS = 130

async function copiar(html: string | null, texto: string): Promise<void> {
  if (html && 'ClipboardItem' in window) {
    await navigator.clipboard.write([
      new ClipboardItem({
        'text/html': new Blob([html], { type: 'text/html' }),
        'text/plain': new Blob([texto], { type: 'text/plain' }),
      }),
    ])
    return
  }
  await navigator.clipboard.writeText(texto)
}

export function Report({ c, abrir }: Props) {
  const dados = c.dados!
  const posicao = c.hoje
  const [anterior, setAnterior] = useState(() => {
    const salvo = localStorage.getItem(CHAVE_ANTERIOR)
    return salvo && salvo < posicao ? salvo : somaDias(posicao, -7)
  })
  const [copiado, setCopiado] = useState<string | null>(null)

  const fatos = useMemo(
    () => calcularFatos(dados.atividades, dados.dependencias, dados.historico, dados.comentarios, posicao, anterior),
    [dados, posicao, anterior],
  )
  const email = useMemo(() => redigir(fatos), [fatos])
  const tabelas = useMemo(() => secoes(fatos), [fatos])

  const mudarAnterior = (v: string) => {
    if (!v || v >= posicao) return
    setAnterior(v)
    localStorage.setItem(CHAVE_ANTERIOR, v)
  }

  const acao = async (qual: string, html: string | null, texto: string) => {
    try {
      await copiar(html, texto)
      setCopiado(qual)
      c.avisar('ok', qual === 'assunto' ? 'Assunto copiado.' : 'E-mail copiado. Cole no corpo do Outlook.')
      setTimeout(() => setCopiado(null), 2400)
    } catch {
      c.avisar('erro', 'O navegador bloqueou a cópia. Selecione o texto da prévia e copie manualmente.')
    }
  }

  const soma = fatos.cereal + fatos.lg
  const conferencias = [
    { ok: soma === fatos.total, texto: `Soma por empresa (${fatos.cereal} + ${fatos.lg}) igual ao total (${fatos.total})` },
    { ok: fatos.linhas.length === fatos.total, texto: `Tabela com uma linha por atrasada (${fatos.linhas.length})` },
    { ok: email.palavras <= LIMITE_PALAVRAS, texto: `${email.palavras} palavras fora das tabelas (meta até ${LIMITE_PALAVRAS})` },
    { ok: fatos.reagendadas.every((r) => r.motivo), texto: `Motivo registrado em todas as reagendadas (${fatos.reagendadas.filter((r) => r.motivo).length} de ${fatos.reagendadas.length})` },
    { ok: !/[—–]/.test(textoEmail(email, fatos)), texto: 'Sem travessões no texto' },
  ]

  return (
    <div className="report">
      <section className="report__folha painel" aria-label="Prévia do e-mail">
        <header className="report__envelope">
          <span className="eyebrow">Assunto</span>
          <p className="report__assunto">{email.assunto}</p>
        </header>
        <div className="report__corpo">
          {email.paragrafos.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
          {tabelas.map((s) => (
            <div key={s.chave}>
              <h3>{s.titulo}</h3>
              {s.linhas.length ? (
                <div className={`report__tabela report__tabela--${s.chave}`}>
                  <table>
                    <thead>
                      <tr>
                        {s.colunas.map((col) => (
                          <th key={col} scope="col">
                            {col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {s.linhas.map((l, i) => (
                        <tr key={`${l.id}-${i}`} className={l.alerta ? 'is-desatualizada' : undefined}>
                          {l.celulas.map((cel, j) => (
                            <td key={j}>
                              {j === 0 ? (
                                <button type="button" className="link mono" onClick={() => abrir(l.id)} title="Abrir atividade">
                                  {cel}
                                </button>
                              ) : (
                                cel
                              )}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="nota">{s.vazio}</p>
              )}
            </div>
          ))}
          <p>{email.fechamento}</p>
          <p>Att.</p>
        </div>
      </section>

      <aside className="report__lado">
        <section className="painel report__ctl">
          <span className="eyebrow">
            <CalendarRange size={14} aria-hidden /> Edição
          </span>
          <div className="report__datas">
            <label>
              <span>Posição</span>
              <input className="campo campo--sm mono" type="text" value={fmtData(posicao)} readOnly />
            </label>
            <label>
              <span>Edição anterior</span>
              <input className="campo campo--sm mono" type="date" value={anterior} max={somaDias(posicao, -1)} onChange={(e) => mudarAnterior(e.target.value)} />
            </label>
          </div>
          <div className="report__botoes">
            <button type="button" className="btn btn--primario" onClick={() => acao('email', htmlEmail(email, fatos), textoEmail(email, fatos))}>
              {copiado === 'email' ? <ClipboardCheck size={16} aria-hidden /> : <Copy size={16} aria-hidden />}
              Copiar e-mail
            </button>
            <button type="button" className="btn btn--ghost" onClick={() => acao('assunto', null, email.assunto)}>
              {copiado === 'assunto' ? <ClipboardCheck size={16} aria-hidden /> : <FileText size={16} aria-hidden />}
              Copiar assunto
            </button>
          </div>
          <p className="nota">O e-mail vai formatado, com as tabelas prontas. A assinatura fica com o Outlook.</p>
        </section>

        <section className="painel report__nums">
          <div>
            <b className="mono txt-atrasada">{fatos.total}</b>
            <span>atrasadas</span>
          </div>
          <div>
            <b className="mono">{fatos.reagendadas.length}</b>
            <span>reagendadas na semana</span>
          </div>
          <div>
            <b className="mono">{fatos.concluidasSemana.length}</b>
            <span>concluídas na semana</span>
          </div>
          <div>
            <b className="mono">{fatos.desatualizadas.length}</b>
            <span>sem atualização há {DIAS_DESATUALIZADA}+ dias</span>
          </div>
        </section>

        <section className="painel report__verif">
          <span className="eyebrow">
            <ShieldCheck size={14} aria-hidden /> Conferência do e-mail
          </span>
          <ul>
            {conferencias.map((x) => (
              <li key={x.texto} className={x.ok ? 'is-ok' : 'is-falha'}>
                {x.texto}
              </li>
            ))}
          </ul>
        </section>

        <section className="painel report__verif">
          <span className="eyebrow">
            <TriangleAlert size={14} aria-hidden /> Verificações internas
          </span>
          {fatos.avisos.length ? (
            <ul>
              {fatos.avisos.map((a) => (
                <li key={a.codigo}>
                  <b className="mono">{a.codigo}</b> {a.texto}{' '}
                  <span className="report__ids">
                    {a.ids.length === 1 ? 'ID' : 'IDs'}{' '}
                    {a.ids.map((id, i) => (
                      <span key={id}>
                        {i > 0 && (i === a.ids.length - 1 ? ' e ' : ', ')}
                        <button type="button" className="link mono" onClick={() => abrir(id)}>
                          {id}
                        </button>
                      </span>
                    ))}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="nota">Nenhuma inconsistência encontrada.</p>
          )}
          <p className="nota">
            Ficam fora do e-mail. Critério de atrasada: prazo anterior a {fmtData(posicao)} e status diferente de Concluído e Não se aplica.
            {fatos.dependenciaResolvida.length > 0 && ` Dependência já resolvida: ${listaIds(fatos.dependenciaResolvida)}.`}
          </p>
        </section>
      </aside>
    </div>
  )
}
