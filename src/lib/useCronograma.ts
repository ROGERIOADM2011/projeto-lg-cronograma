/** Estado central: carga inicial, eventos em tempo real, edição otimista, presença e sessão de edição. */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { criarBackend } from './backend'
import { derivar, hojeISO } from './derive'
import type {
  Atividade,
  CamposEditaveis,
  Comentario,
  Conexao,
  Dependencia,
  Editor,
  EventoBanco,
  Historico,
  NovaAtividade,
  Presente,
  Snapshot,
} from './types'

const backend = criarBackend()
const CHAVE_NOME = 'rota-go-live:nome'
const CHAVE_CODIGO = 'rota-go-live:codigo'
const ID_SESSAO = crypto.randomUUID()

export type Toast = { id: number; tipo: 'ok' | 'erro' | 'info'; texto: string }

function aplicarEvento(s: Snapshot, e: EventoBanco): Snapshot {
  const novo = e.novo as Record<string, unknown> | null
  const antigo = e.antigo as Record<string, unknown> | null
  switch (e.tabela) {
    case 'atividades': {
      if (e.tipo === 'DELETE') return { ...s, atividades: s.atividades.filter((a) => a.id !== antigo?.id) }
      const a = novo as unknown as Atividade
      const existe = s.atividades.some((x) => x.id === a.id)
      const atividades = existe ? s.atividades.map((x) => (x.id === a.id ? { ...x, ...a } : x)) : [...s.atividades, a]
      return { ...s, atividades: atividades.sort((x, y) => x.ordem - y.ordem) }
    }
    case 'dependencias': {
      const alvo = (novo ?? antigo) as unknown as Dependencia
      const resto = s.dependencias.filter((d) => !(d.atividade_id === alvo.atividade_id && d.depende_de === alvo.depende_de))
      return { ...s, dependencias: e.tipo === 'DELETE' ? resto : [...resto, alvo] }
    }
    case 'comentarios': {
      if (e.tipo !== 'INSERT') return s
      const c = novo as unknown as Comentario
      return s.comentarios.some((x) => x.id === c.id) ? s : { ...s, comentarios: [c, ...s.comentarios] }
    }
    case 'historico': {
      if (e.tipo !== 'INSERT') return s
      const h = novo as unknown as Historico
      return s.historico.some((x) => x.id === h.id) ? s : { ...s, historico: [h, ...s.historico] }
    }
  }
}

export function useCronograma() {
  const [dados, setDados] = useState<Snapshot | null>(null)
  const [erroCarga, setErroCarga] = useState<string | null>(null)
  const [conexao, setConexao] = useState<Conexao>('conectando')
  const [presentes, setPresentes] = useState<Presente[]>([])
  const [toasts, setToasts] = useState<Toast[]>([])
  const [recentes, setRecentes] = useState<Map<number, number>>(new Map())
  const [editor, setEditor] = useState<Editor | null>(() => {
    const autor = localStorage.getItem(CHAVE_NOME)
    const codigo = sessionStorage.getItem(CHAVE_CODIGO)
    return autor && codigo ? { autor, codigo } : null
  })
  const presenca = useRef<ReturnType<typeof backend.presenca> | null>(null)
  const hoje = useMemo(hojeISO, [])

  const avisar = useCallback((tipo: Toast['tipo'], texto: string) => {
    const id = Date.now() + Math.random()
    setToasts((t) => [...t.slice(-3), { id, tipo, texto }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), tipo === 'erro' ? 7000 : 4200)
  }, [])

  const marcarRecente = useCallback((id: number) => {
    setRecentes((m) => new Map(m).set(id, Date.now()))
    setTimeout(() => setRecentes((m) => {
      const n = new Map(m)
      if (Date.now() - (n.get(id) ?? 0) >= 2400) n.delete(id)
      return n
    }), 2500)
  }, [])

  const carregar = useCallback(async () => {
    try {
      setErroCarga(null)
      setDados(await backend.carregar())
    } catch (e) {
      setErroCarga((e as Error).message)
    }
  }, [])

  useEffect(() => {
    void carregar()
    const sair = backend.assinar(
      (e) => {
        setDados((s) => (s ? aplicarEvento(s, e) : s))
        const id = (e.novo?.atividade_id ?? e.novo?.id ?? e.antigo?.atividade_id) as number | undefined
        if (e.tabela === 'atividades' && typeof e.novo?.id === 'number') marcarRecente(e.novo.id)
        else if (typeof id === 'number' && e.tabela !== 'historico') marcarRecente(id)
      },
      (c) => {
        setConexao((antes) => {
          if (antes === 'offline' && c === 'ao-vivo') void carregar()
          return c
        })
      },
    )
    return sair
  }, [carregar, marcarRecente])

  useEffect(() => {
    const eu: Presente = { id: ID_SESSAO, nome: localStorage.getItem(CHAVE_NOME) ?? 'Visitante', editando: false }
    presenca.current = backend.presenca(eu, setPresentes)
    return () => presenca.current?.sair()
  }, [])

  useEffect(() => {
    presenca.current?.atualizar({ id: ID_SESSAO, nome: editor?.autor ?? localStorage.getItem(CHAVE_NOME) ?? 'Visitante', editando: !!editor })
  }, [editor])

  const entrar = useCallback(async (autor: string, codigo: string) => {
    const ed = { autor: autor.trim(), codigo }
    await backend.verificar(ed)
    localStorage.setItem(CHAVE_NOME, ed.autor)
    sessionStorage.setItem(CHAVE_CODIGO, codigo)
    setEditor(ed)
  }, [])

  const sairEdicao = useCallback(() => {
    sessionStorage.removeItem(CHAVE_CODIGO)
    setEditor(null)
  }, [])

  const exigir = useCallback((): Editor => {
    if (!editor) throw new Error('Entre no modo edição para alterar o cronograma.')
    return editor
  }, [editor])

  const tratarErro = useCallback(
    (e: unknown) => {
      const msg = (e as Error).message
      avisar('erro', msg)
      if (/código de edição inválido/i.test(msg)) sairEdicao()
    },
    [avisar, sairEdicao],
  )

  /** Atualização otimista: aplica na tela, grava, e desfaz se o banco recusar. */
  const atualizar = useCallback(
    async (id: number, campos: CamposEditaveis, msg?: string) => {
      let anterior: Atividade | undefined
      try {
        const ed = exigir()
        setDados((s) => {
          if (!s) return s
          anterior = s.atividades.find((a) => a.id === id)
          return { ...s, atividades: s.atividades.map((a) => (a.id === id ? { ...a, ...campos } : a)) }
        })
        await backend.atualizar(ed, id, campos)
        if (msg) avisar('ok', msg)
        return true
      } catch (e) {
        if (anterior) {
          const a = anterior
          setDados((s) => (s ? { ...s, atividades: s.atividades.map((x) => (x.id === id ? a : x)) } : s))
        }
        tratarErro(e)
        return false
      }
    },
    [exigir, avisar, tratarErro],
  )

  const acoes = useMemo(
    () => ({
      atualizar,
      async criar(campos: NovaAtividade) {
        try {
          const id = await backend.criar(exigir(), campos)
          avisar('ok', `Atividade ${id} criada.`)
          if (backend.modo === 'supabase') void carregar()
          return id
        } catch (e) {
          tratarErro(e)
          return null
        }
      },
      async dependencias(id: number, ids: number[]) {
        try {
          await backend.dependencias(exigir(), id, ids)
          avisar('ok', 'Dependências atualizadas.')
          return true
        } catch (e) {
          tratarErro(e)
          return false
        }
      },
      async comentar(id: number, texto: string) {
        try {
          await backend.comentar(exigir(), id, texto)
          return true
        } catch (e) {
          tratarErro(e)
          return false
        }
      },
    }),
    [atualizar, exigir, avisar, tratarErro, carregar],
  )

  const d = useMemo(() => (dados ? derivar(dados.atividades, dados.dependencias, hoje) : null), [dados, hoje])

  return {
    modo: backend.modo,
    dados,
    d,
    hoje,
    erroCarga,
    recarregar: carregar,
    conexao,
    presentes,
    editor,
    entrar,
    sairEdicao,
    acoes,
    toasts,
    avisar,
    recentes,
  }
}

export type Cronograma = ReturnType<typeof useCronograma>
