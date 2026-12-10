import { CircleAlert, Command, Moon, PencilLine, RefreshCw, Search, Sun, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Drawer } from './components/Drawer'
import { Marca } from './components/Marca'
import { EntrarEdicao, NovaAtividade, Paleta } from './components/Modais'
import { Avatar, Segmentado } from './components/ui'
import { FILTROS_VAZIOS, VISTAS, aplicarFiltros, filtrosAtivos, useRota, type FiltroEstado, type Filtros, type Vista } from './lib/rota'
import { useCronograma } from './lib/useCronograma'
import { Gantt } from './views/Gantt'
import { Lista } from './views/Lista'
import { Pulso } from './views/Pulso'
import { Quadro } from './views/Quadro'
import { Report } from './views/Report'
import { Responsaveis } from './views/Responsaveis'

type Tema = 'escuro' | 'branca'

const ROT_CONEXAO = {
  'ao-vivo': 'Ao vivo',
  conectando: 'Conectando',
  offline: 'Reconectando',
  local: 'Demonstração local',
} as const

export default function App() {
  const c = useCronograma()
  const { rota, ir, linkPara } = useRota()
  const [tema, setTema] = useState<Tema>(() => (localStorage.getItem('rota-go-live:tema') as Tema) || 'escuro')
  const [modal, setModal] = useState<null | 'edicao' | 'paleta' | 'nova'>(null)
  const busca = useRef<HTMLInputElement>(null)

  useEffect(() => {
    document.documentElement.dataset.theme = tema
    localStorage.setItem('rota-go-live:tema', tema)
  }, [tema])

  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      const alvo = e.target as HTMLElement
      const digitando = /INPUT|TEXTAREA|SELECT/.test(alvo.tagName)
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setModal('paleta')
      } else if (e.key === '/' && !digitando) {
        e.preventDefault()
        busca.current?.focus()
      } else if (e.key === 'Escape' && !modal && rota.id && !digitando) {
        ir({ id: null })
      }
    }
    window.addEventListener('keydown', f)
    return () => window.removeEventListener('keydown', f)
  }, [modal, rota.id, ir])

  const abrir = useCallback((id: number) => ir({ id }), [ir])
  const irVista = useCallback((vista: Vista, filtros?: Partial<Filtros>) => ir({ vista, filtros: { ...FILTROS_VAZIOS, ...(filtros ?? {}) } }), [ir])
  const lista = useMemo(() => (c.dados && c.d ? aplicarFiltros(c.dados.atividades, rota.filtros, c.d) : []), [c.dados, c.d, rota.filtros])
  const responsaveis = useMemo(
    () => [...new Set((c.dados?.atividades ?? []).filter((a) => !rota.filtros.org || a.organizacao === rota.filtros.org).map((a) => a.responsavel ?? 'A definir'))].sort(),
    [c.dados, rota.filtros.org],
  )
  const f = rota.filtros
  const nFiltros = filtrosAtivos(f)

  useEffect(() => {
    const v = VISTAS.find((x) => x.id === rota.vista)?.rotulo
    document.title = rota.id && c.d?.porId.get(rota.id) ? `#${rota.id} · Projeto LG` : `${v} · Projeto LG · Cronograma`
  }, [rota.vista, rota.id, c.d])

  const visitantes = c.presentes.length
  return (
    <div className={`app${rota.id ? ' app--drawer' : ''}`}>
      <a className="pular" href="#conteudo">
        Pular para o conteúdo
      </a>
      <header className="topo">
        <div className="topo__marca">
          <img className="topo__cliente" src={`${import.meta.env.BASE_URL}logo-cerealouro.png`} alt="Cereal Ouro" width={72} height={36} />
          <span className="topo__sep" aria-hidden />
          <Marca />
          <div>
            <strong>Projeto LG</strong>
            <span>Cronograma de implantação · Folha e Ponto</span>
          </div>
        </div>
        <nav className="abas" aria-label="Visões">
          {VISTAS.map((v) => (
            <button key={v.id} type="button" className={`aba${rota.vista === v.id ? ' is-on' : ''}`} aria-current={rota.vista === v.id ? 'page' : undefined} onClick={() => ir({ vista: v.id })}>
              {v.rotulo}
            </button>
          ))}
        </nav>
        <div className="topo__dir">
          <span className={`conexao conexao--${c.conexao}`} title={c.modo === 'local' ? 'Sem Supabase configurado: dados de demonstração neste navegador' : 'Conexão em tempo real com o Supabase'}>
            <i aria-hidden />
            {ROT_CONEXAO[c.conexao]}
          </span>
          {c.modo === 'supabase' && visitantes > 0 && (
            <span className="presenca" aria-label={`${visitantes} ${visitantes === 1 ? 'pessoa' : 'pessoas'} com o cronograma aberto`}>
              {c.presentes.slice(0, 4).map((p) => (
                <Avatar key={p.id} nome={p.nome} editando={p.editando} tamanho={26} />
              ))}
              {visitantes > 4 && <span className="presenca__mais">+{visitantes - 4}</span>}
            </span>
          )}
          <button type="button" className="btn btn--ghost btn--sm topo__busca" onClick={() => setModal('paleta')} aria-label="Buscar atividade (Ctrl+K)">
            <Search size={15} aria-hidden />
            <span>Buscar</span>
            <kbd>
              <Command size={11} aria-hidden />K
            </kbd>
          </button>
          <button type="button" className="icone-btn" onClick={() => setTema(tema === 'escuro' ? 'branca' : 'escuro')} aria-label={tema === 'escuro' ? 'Usar tema claro' : 'Usar tema escuro'}>
            {tema === 'escuro' ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          {c.editor ? (
            <button type="button" className="btn btn--editando btn--sm" onClick={c.sairEdicao} title="Sair do modo edição">
              <Avatar nome={c.editor.autor} editando tamanho={22} />
              <span className="so-largo">Editando</span>
              <X size={14} aria-hidden />
            </button>
          ) : (
            <button type="button" className="btn btn--primario btn--sm" onClick={() => setModal('edicao')}>
              <PencilLine size={15} aria-hidden /> <span className="so-largo">Editar</span>
            </button>
          )}
        </div>
      </header>

      <div className="filtros" role="search" hidden={rota.vista === 'report'}>
        <label className="filtros__busca">
          <Search size={15} aria-hidden />
          <input ref={busca} value={f.q} onChange={(e) => ir({ filtros: { q: e.target.value } })} placeholder="Filtrar atividades" aria-label="Filtrar atividades" />
          {!f.q && <kbd>/</kbd>}
        </label>
        <Segmentado
          rotulo="Aplicação"
          valor={f.app}
          onChange={(v) => ir({ filtros: { app: v } })}
          opcoes={[
            { valor: '', rotulo: 'Folha e Ponto' },
            { valor: 'Folha', rotulo: 'Folha' },
            { valor: 'Ponto', rotulo: 'Ponto' },
          ]}
        />
        <Segmentado
          rotulo="Organização"
          valor={f.org}
          onChange={(v) => ir({ filtros: { org: v, resp: '' } })}
          opcoes={[
            { valor: '', rotulo: 'Todos' },
            { valor: 'LG', rotulo: 'LG' },
            { valor: 'Cereal Ouro', rotulo: 'Cereal Ouro' },
          ]}
        />
        <select className="campo campo--sm" value={f.estado} onChange={(e) => ir({ filtros: { estado: e.target.value as FiltroEstado } })} aria-label="Estado">
          <option value="">Todos os estados</option>
          <option value="abertas">Abertas</option>
          <option value="atrasadas">Atrasadas</option>
          <option value="proximas">Vencem em 14 dias</option>
          <option value="bloqueadas">Bloqueadas</option>
          <option value="concluidas">Concluídas</option>
        </select>
        <select className="campo campo--sm" value={f.resp} onChange={(e) => ir({ filtros: { resp: e.target.value } })} aria-label="Responsável">
          <option value="">Todos os responsáveis</option>
          {responsaveis.map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
        {nFiltros > 0 && (
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => ir({ filtros: FILTROS_VAZIOS })}>
            Limpar {nFiltros}
          </button>
        )}
        <span className="filtros__total mono" aria-live="polite">
          {c.dados ? `${lista.length} de ${c.dados.atividades.length}` : ''}
        </span>
      </div>

      <main id="conteudo" className={`conteudo conteudo--${rota.vista}`}>
        {c.erroCarga ? (
          <div className="erro-carga" role="alert">
            <CircleAlert size={28} aria-hidden />
            <h2>Não foi possível carregar o cronograma</h2>
            <p className="txt-muted">{c.erroCarga}</p>
            <button type="button" className="btn btn--primario" onClick={() => void c.recarregar()}>
              <RefreshCw size={15} aria-hidden /> Tentar novamente
            </button>
          </div>
        ) : !c.dados || !c.d ? (
          <div className="carregando" aria-busy="true" aria-label="Carregando">
            <div className="esq esq--hero" />
            <div className="esq-linha">
              <div className="esq" />
              <div className="esq" />
              <div className="esq" />
              <div className="esq" />
            </div>
          </div>
        ) : rota.vista === 'pulso' ? (
          <Pulso c={c} lista={lista} abrir={abrir} ir={irVista} />
        ) : rota.vista === 'linha-do-tempo' ? (
          <Gantt c={c} lista={lista} abrir={abrir} selecionado={rota.id} />
        ) : rota.vista === 'quadro' ? (
          <Quadro c={c} lista={lista} abrir={abrir} pedirEdicao={() => setModal('edicao')} />
        ) : rota.vista === 'lista' ? (
          <Lista c={c} lista={lista} abrir={abrir} novaAtividade={() => setModal('nova')} />
        ) : rota.vista === 'report' ? (
          <Report c={c} abrir={abrir} />
        ) : (
          <Responsaveis c={c} lista={lista} abrir={abrir} ir={irVista} />
        )}
      </main>

      <footer className="rodape">
        <span>Datas oficiais do cronograma LG. IDs e dependências da versão Cereal Ouro.</span>
        <span>Atrasada: prazo vencido e não concluída.</span>
        <span className="rodape__marca">
          <img src={`${import.meta.env.BASE_URL}logo-cerealouro.png`} alt="Cereal Ouro" width={48} height={24} />
          Projeto LG · Cronograma · identidade <b>Rogério Rocha DS</b>
        </span>
      </footer>

      {rota.id && c.d && (
        <>
          <div className="drawer-scrim" onClick={() => ir({ id: null })} aria-hidden />
          <Drawer c={c} id={rota.id} fechar={() => ir({ id: null })} abrir={abrir} pedirEdicao={() => setModal('edicao')} link={linkPara({ id: rota.id })} />
        </>
      )}

      {modal === 'edicao' && <EntrarEdicao c={c} fechar={() => setModal(null)} />}
      {modal === 'paleta' && c.dados && <Paleta c={c} fechar={() => setModal(null)} abrir={abrir} />}
      {modal === 'nova' && c.dados && <NovaAtividade c={c} fechar={() => setModal(null)} abrir={abrir} />}

      <div className="toasts" aria-live="polite">
        {c.toasts.map((t) => (
          <div key={t.id} className={`toast toast--${t.tipo}`} role={t.tipo === 'erro' ? 'alert' : 'status'}>
            {t.texto}
          </div>
        ))}
      </div>
    </div>
  )
}
