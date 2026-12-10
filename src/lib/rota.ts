/** Estado da navegação no hash da URL: cada visão, filtro e atividade aberta vira um link compartilhável. */
import { useCallback, useEffect, useState } from 'react'
import type { Aplicacao, Atividade, Organizacao } from './types'
import { aberta, normalizar, somaDias, type Derivados } from './derive'

export const VISTAS = [
  { id: 'pulso', rotulo: 'Pulso' },
  { id: 'linha-do-tempo', rotulo: 'Linha do tempo' },
  { id: 'quadro', rotulo: 'Quadro' },
  { id: 'lista', rotulo: 'Lista' },
  { id: 'responsaveis', rotulo: 'Responsáveis' },
  { id: 'report', rotulo: 'Report' },
] as const
export type Vista = (typeof VISTAS)[number]['id']

export type FiltroEstado = '' | 'abertas' | 'atrasadas' | 'proximas' | 'bloqueadas' | 'concluidas'

export interface Filtros {
  q: string
  app: '' | Aplicacao
  org: '' | Organizacao
  estado: FiltroEstado
  resp: string
}

export interface Rota {
  vista: Vista
  id: number | null
  filtros: Filtros
  extra: URLSearchParams
}

export const FILTROS_VAZIOS: Filtros = { q: '', app: '', org: '', estado: '', resp: '' }

function ler(): Rota {
  const [caminho, busca = ''] = location.hash.replace(/^#\/?/, '').split('?')
  const p = new URLSearchParams(busca)
  const vista = (VISTAS.find((v) => v.id === caminho)?.id ?? 'pulso') as Vista
  const id = Number(p.get('id')) || null
  const filtros: Filtros = {
    q: p.get('q') ?? '',
    app: (['Folha', 'Ponto'].includes(p.get('app') ?? '') ? p.get('app') : '') as Filtros['app'],
    org: (['LG', 'Cereal Ouro'].includes(p.get('org') ?? '') ? p.get('org') : '') as Filtros['org'],
    estado: (p.get('estado') ?? '') as FiltroEstado,
    resp: p.get('resp') ?? '',
  }
  const extra = new URLSearchParams()
  if (p.get('hoje')) extra.set('hoje', p.get('hoje')!)
  return { vista, id, filtros, extra }
}

function escrever(r: Rota): string {
  const p = new URLSearchParams(r.extra)
  for (const [k, v] of Object.entries(r.filtros)) if (v) p.set(k, v)
  if (r.id) p.set('id', String(r.id))
  const s = p.toString()
  return `#/${r.vista}${s ? `?${s}` : ''}`
}

export function useRota() {
  const [rota, setRota] = useState<Rota>(ler)
  useEffect(() => {
    const f = () => setRota(ler())
    window.addEventListener('hashchange', f)
    return () => window.removeEventListener('hashchange', f)
  }, [])
  const ir = useCallback((parcial: Partial<Omit<Rota, 'filtros'>> & { filtros?: Partial<Filtros> }) => {
    setRota((atual) => {
      const nova: Rota = { ...atual, ...parcial, filtros: { ...atual.filtros, ...(parcial.filtros ?? {}) } }
      const hash = escrever(nova)
      if (hash !== location.hash) history.replaceState(null, '', hash)
      return nova
    })
  }, [])
  return { rota, ir, linkPara: (r: Partial<Rota>) => `${location.origin}${location.pathname}${escrever({ ...rota, ...r })}` }
}

export function aplicarFiltros(lista: Atividade[], f: Filtros, d: Derivados): Atividade[] {
  const q = normalizar(f.q.trim())
  const limite = somaDias(d.hoje, 14)
  return lista.filter((a) => {
    if (f.app && a.aplicacao !== f.app) return false
    if (f.org && a.organizacao !== f.org) return false
    if (f.resp && (a.responsavel ?? 'A definir') !== f.resp) return false
    const e = d.estados.get(a.id)!
    if (f.estado === 'abertas' && !aberta(e)) return false
    if (f.estado === 'atrasadas' && e !== 'atrasada') return false
    if (f.estado === 'concluidas' && e !== 'concluida') return false
    if (f.estado === 'bloqueadas' && !d.bloqueios.has(a.id)) return false
    if (f.estado === 'proximas' && !(aberta(e) && e !== 'atrasada' && a.termino && a.termino >= d.hoje && a.termino <= limite)) return false
    if (q) {
      const alvo = normalizar(`${a.id} ${a.titulo} ${a.grupo} ${a.responsavel ?? ''} ${a.papel ?? ''} ${a.observacao ?? ''}`)
      if (!q.split(/\s+/).every((t) => alvo.includes(t))) return false
    }
    return true
  })
}

export const filtrosAtivos = (f: Filtros) => Object.values(f).filter(Boolean).length
