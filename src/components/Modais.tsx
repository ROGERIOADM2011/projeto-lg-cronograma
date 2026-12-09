/** Modais: entrada no modo edição, paleta de comandos (Ctrl+K) e nova atividade. */
import { KeyRound, Search, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import type { Cronograma } from '../lib/useCronograma'
import type { Aplicacao, Organizacao } from '../lib/types'
import { normalizar, prazoHumano } from '../lib/derive'
import { EstadoPill } from './ui'

function Modal({ titulo, fechar, children, largo = false }: { titulo: string; fechar: () => void; children: ReactNode; largo?: boolean }) {
  useEffect(() => {
    const f = (e: KeyboardEvent) => e.key === 'Escape' && fechar()
    window.addEventListener('keydown', f)
    return () => window.removeEventListener('keydown', f)
  }, [fechar])
  return (
    <div className="scrim" onMouseDown={(e) => e.target === e.currentTarget && fechar()}>
      <div className={`modal${largo ? ' modal--largo' : ''}`} role="dialog" aria-modal="true" aria-label={titulo}>
        {children}
      </div>
    </div>
  )
}

export function EntrarEdicao({ c, fechar }: { c: Cronograma; fechar: () => void }) {
  const [nome, setNome] = useState(() => localStorage.getItem('rota-go-live:nome') ?? '')
  const [codigo, setCodigo] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    setErro(null)
    setEnviando(true)
    try {
      await c.entrar(nome, codigo)
      c.avisar('ok', `Modo edição ativo. Suas alterações ficam registradas como ${nome.trim()}.`)
      fechar()
    } catch (er) {
      setErro((er as Error).message)
    } finally {
      setEnviando(false)
    }
  }
  return (
    <Modal titulo="Entrar no modo edição" fechar={fechar}>
      <form className="gate" onSubmit={(e) => void enviar(e)}>
        <button type="button" className="icone-btn gate__x" onClick={fechar} aria-label="Fechar">
          <X size={18} />
        </button>
        <span className="gate__icone">
          <KeyRound size={22} aria-hidden />
        </span>
        <h2>Modo edição</h2>
        <p className="txt-muted">
          Qualquer pessoa com o link vê o cronograma. Para alterar, use o código da equipe do projeto. Seu nome assina cada alteração no histórico.
        </p>
        <label className="dw-campo">
          <span className="rotulo">Seu nome</span>
          <input className="campo" autoFocus={!nome} value={nome} onChange={(e) => setNome(e.target.value)} maxLength={60} required minLength={2} autoComplete="name" placeholder="Ex.: Rogério Rocha" />
        </label>
        <label className="dw-campo">
          <span className="rotulo">Código da equipe</span>
          <input className="campo mono" autoFocus={!!nome} type="password" value={codigo} onChange={(e) => setCodigo(e.target.value)} required autoComplete="off" placeholder={c.modo === 'local' ? 'Demonstração: qualquer código' : '••••••'} />
        </label>
        {erro && (
          <p className="gate__erro" role="alert">
            {erro}
          </p>
        )}
        <button className="btn btn--primario btn--cheio" disabled={enviando}>
          {enviando ? 'Verificando' : 'Entrar no modo edição'}
        </button>
        {c.modo === 'local' && <p className="gate__nota">Modo demonstração local: as alterações ficam só neste navegador e sincronizam entre abas.</p>}
      </form>
    </Modal>
  )
}

export function Paleta({ c, fechar, abrir }: { c: Cronograma; fechar: () => void; abrir: (id: number) => void }) {
  const [q, setQ] = useState('')
  const [i, setI] = useState(0)
  const lista = useRef<HTMLUListElement>(null)
  const d = c.d!
  const res = useMemo(() => {
    const t = normalizar(q.trim())
    const todas = c.dados!.atividades
    if (!t) return todas.filter((a) => d.estados.get(a.id) === 'atrasada').slice(0, 30)
    return todas
      .filter((a) => normalizar(`${a.id} ${a.titulo} ${a.responsavel ?? ''} ${a.grupo}`).includes(t) || String(a.id) === t)
      .sort((x, y) => Number(String(y.id) === t) - Number(String(x.id) === t))
      .slice(0, 30)
  }, [q, c.dados, d])
  useEffect(() => setI(0), [q])
  useEffect(() => {
    lista.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [i])
  const ir = (id: number) => {
    abrir(id)
    fechar()
  }
  return (
    <Modal titulo="Buscar atividade" fechar={fechar} largo>
      <div className="paleta">
        <label className="paleta__busca">
          <Search size={18} aria-hidden />
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar por ID, atividade ou responsável"
            aria-label="Buscar atividade"
            role="combobox"
            aria-expanded
            aria-controls="paleta-lista"
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault()
                setI((x) => Math.min(res.length - 1, x + 1))
              }
              if (e.key === 'ArrowUp') {
                e.preventDefault()
                setI((x) => Math.max(0, x - 1))
              }
              if (e.key === 'Enter' && res[i]) ir(res[i].id)
            }}
          />
          <kbd>Esc</kbd>
        </label>
        {!q && <p className="paleta__dica">Atrasadas agora. Digite para buscar em todas.</p>}
        <ul className="paleta__lista" id="paleta-lista" role="listbox" ref={lista}>
          {res.map((a, k) => (
            <li key={a.id} role="option" aria-selected={k === i}>
              <button type="button" onMouseEnter={() => setI(k)} onClick={() => ir(a.id)}>
                <span className="mono paleta__id">#{a.id}</span>
                <span className="paleta__tit">
                  {a.titulo}
                  <small>
                    {a.aplicacao} · {a.organizacao}
                    {a.responsavel ? ` · ${a.responsavel}` : ''} · {prazoHumano(a, d)}
                  </small>
                </span>
                <EstadoPill estado={d.estados.get(a.id)!} compacto />
              </button>
            </li>
          ))}
          {!res.length && <li className="paleta__vazio">Nada encontrado para “{q}”.</li>}
        </ul>
      </div>
    </Modal>
  )
}

export function NovaAtividade({ c, fechar, abrir }: { c: Cronograma; fechar: () => void; abrir: (id: number) => void }) {
  const [app, setApp] = useState<Aplicacao>('Folha')
  const [grupo, setGrupo] = useState('')
  const [titulo, setTitulo] = useState('')
  const [org, setOrg] = useState<Organizacao>('LG')
  const [resp, setResp] = useState('')
  const [inicio, setInicio] = useState('')
  const [termino, setTermino] = useState('')
  const [salvando, setSalvando] = useState(false)
  const grupos = [...new Set(c.dados!.atividades.filter((a) => a.aplicacao === app).map((a) => a.grupo))].filter(Boolean)
  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    if (inicio && termino && inicio > termino) return c.avisar('erro', 'O início precisa ser anterior ao término.')
    setSalvando(true)
    const id = await c.acoes.criar({ aplicacao: app, grupo, titulo: titulo.trim(), organizacao: org, responsavel: resp.trim() || null, inicio: inicio || null, termino: termino || null })
    setSalvando(false)
    if (id) {
      fechar()
      abrir(id)
    }
  }
  return (
    <Modal titulo="Nova atividade" fechar={fechar}>
      <form className="gate gate--form" onSubmit={(e) => void enviar(e)}>
        <button type="button" className="icone-btn gate__x" onClick={fechar} aria-label="Fechar">
          <X size={18} />
        </button>
        <h2>Nova atividade</h2>
        <div className="dw-grade">
          <label className="dw-campo">
            <span className="rotulo">Aplicação</span>
            <select className="campo" value={app} onChange={(e) => setApp(e.target.value as Aplicacao)}>
              <option>Folha</option>
              <option>Ponto</option>
            </select>
          </label>
          <label className="dw-campo">
            <span className="rotulo">Grupo</span>
            <input className="campo" list="grupos-nova" value={grupo} onChange={(e) => setGrupo(e.target.value)} required placeholder="Escolha ou digite" />
            <datalist id="grupos-nova">
              {grupos.map((g) => (
                <option key={g} value={g} />
              ))}
            </datalist>
          </label>
          <label className="dw-campo dw-campo--cheio">
            <span className="rotulo">Atividade</span>
            <input className="campo" value={titulo} onChange={(e) => setTitulo(e.target.value)} required minLength={2} maxLength={300} />
          </label>
          <label className="dw-campo">
            <span className="rotulo">Organização</span>
            <select className="campo" value={org} onChange={(e) => setOrg(e.target.value as Organizacao)}>
              <option>LG</option>
              <option>Cereal Ouro</option>
            </select>
          </label>
          <label className="dw-campo">
            <span className="rotulo">{org === 'LG' ? 'Consultor' : 'Departamento'}</span>
            <input className="campo" value={resp} onChange={(e) => setResp(e.target.value)} maxLength={80} />
          </label>
          <label className="dw-campo">
            <span className="rotulo">Início</span>
            <input className="campo mono" type="date" value={inicio} onChange={(e) => setInicio(e.target.value)} />
          </label>
          <label className="dw-campo">
            <span className="rotulo">Término</span>
            <input className="campo mono" type="date" value={termino} onChange={(e) => setTermino(e.target.value)} />
          </label>
        </div>
        <button className="btn btn--primario btn--cheio" disabled={salvando}>
          {salvando ? 'Criando' : 'Criar atividade'}
        </button>
      </form>
    </Modal>
  )
}
